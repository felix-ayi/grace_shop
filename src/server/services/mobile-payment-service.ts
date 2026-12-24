import "server-only";
import { randomUUID } from "node:crypto";
import Decimal from "decimal.js";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { checkoutSchema } from "@/lib/sale-validation";
import { mapPayGatePaymentStatus, type PayGatePaymentStatus } from "@/lib/mobile-payment";
import { getPayGatePaymentStatus, initiatePayGatePayment } from "@/server/payments/paygate-client";
import { checkoutSale } from "@/server/services/sales-service";

function normalizePhone(value: string) { return value.trim().replace(/^\\+?228/, ""); }

async function calculateMobileAmount(actor: AuthenticatedUser, input: unknown) {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Vente invalide.");
  if (parsed.data.payments.length !== 1 || !["TMONEY", "FLOOZ"].includes(parsed.data.payments[0].method)) {
    throw new Error("Un paiement mobile doit être utilisé seul pour cette première version. Les paiements mixtes restent disponibles en caisse classique.");
  }
  const ids = parsed.data.items.map((item) => item.productId);
  const products = await prisma.product.findMany({ where: { id: { in: ids }, isActive: true, archivedAt: null } });
  if (products.length !== ids.length) throw new Error("Un produit du panier n’est plus disponible.");
  let subtotal = new Decimal(0);
  for (const item of parsed.data.items) {
    const product = products.find((row) => row.id === item.productId);
    if (!product) throw new Error("Produit introuvable.");
    const quantity = new Decimal(item.quantity);
    if (product.quantityOnHand.lt(quantity)) throw new Error("Stock insuffisant pour " + product.name + ".");
    subtotal = subtotal.plus(product.salePrice.mul(quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP));
  }
  const discount = new Decimal(parsed.data.discountAmount);
  if (discount.isNegative() || discount.greaterThan(subtotal)) throw new Error("Remise supérieure au montant du panier.");
  if (discount.gt(0) && !actor.permissions.includes("discount:apply")) throw new Error("Vous n’êtes pas autorisé à appliquer une remise.");
  const amount = subtotal.minus(discount);
  if (!amount.isInteger() || !amount.gt(0) || amount.gt(Number.MAX_SAFE_INTEGER)) throw new Error("Montant de paiement invalide.");
  return { parsed: parsed.data, amount: amount.toNumber(), method: parsed.data.payments[0].method as "TMONEY" | "FLOOZ" };
}

export async function startMobilePayment(actor: AuthenticatedUser, input: unknown) {
  if (!input || typeof input !== "object" || !("checkout" in input) || !("phoneNumber" in input) || typeof input.phoneNumber !== "string") {
    throw new Error("Informations de paiement invalides.");
  }
  const phoneNumber = normalizePhone(input.phoneNumber);
  if (!/^[0-9]{8,10}$/.test(phoneNumber)) throw new Error("Numéro de téléphone togolais invalide.");
  const { parsed, amount, method } = await calculateMobileAmount(actor, input.checkout);
  const identifier = "SB-" + randomUUID();
  const checkoutPayload = { ...parsed, payments: [{ method, amount: String(amount) }] };
  const intent = await prisma.mobilePaymentIntent.create({
    data: {
      identifier, cashierId: actor.id, method, amount, phoneNumber,
      checkoutPayload, expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
  });
  try {
    const initiated = await initiatePayGatePayment({ phoneNumber, amount, identifier, network: method });
    await prisma.mobilePaymentIntent.update({ where: { id: intent.id }, data: { txReference: initiated.txReference } });
    return { intentId: intent.id, status: "PENDING" as const, amount: String(amount), method };
  } catch (error) {
    await prisma.mobilePaymentIntent.update({ where: { id: intent.id }, data: { status: "FAILED" } });
    throw error;
  }
}

export async function refreshMobilePayment(actor: AuthenticatedUser, intentId: string) {
  const intent = await prisma.mobilePaymentIntent.findFirst({ where: { id: intentId, cashierId: actor.id } });
  if (!intent) throw new Error("Demande de paiement introuvable.");
  if (intent.status === "PAID") return { intentId, status: "PAID" as const, saleId: intent.completedSaleId };
  if (intent.status === "FAILED" || intent.status === "EXPIRED") return { intentId, status: intent.status as PayGatePaymentStatus };
  if (!intent.txReference) throw new Error("La référence du paiement n’est pas encore disponible.");
  if (intent.expiresAt <= new Date()) {
    await prisma.mobilePaymentIntent.update({ where: { id: intent.id }, data: { status: "EXPIRED" } });
    return { intentId, status: "EXPIRED" as const };
  }
  const providerResult = await getPayGatePaymentStatus(intent.txReference);
  const providerStatus = mapPayGatePaymentStatus(providerResult.status);
  if (providerStatus === "PENDING") return { intentId, status: "PENDING" as const };
  if (providerStatus !== "PAID") {
    await prisma.mobilePaymentIntent.update({ where: { id: intent.id }, data: { status: providerStatus } });
    return { intentId, status: providerStatus };
  }
  const checkout = checkoutSchema.parse(intent.checkoutPayload);
  const sale = await checkoutSale(actor, checkout, { verifiedMobilePayment: true });
  await prisma.mobilePaymentIntent.update({
    where: { id: intent.id },
    data: { status: "PAID", completedSaleId: sale.saleId,
      paymentReference: typeof providerResult.payment_reference === "string" ? providerResult.payment_reference.slice(0, 120) : null },
  });
  return { intentId, status: "PAID" as const, saleId: sale.saleId, receiptNumber: sale.receiptNumber, total: sale.total };
}
