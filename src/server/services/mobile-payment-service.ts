import "server-only";
import { randomUUID } from "node:crypto";
import Decimal from "decimal.js";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { checkoutSchema } from "@/lib/sale-validation";
import { mapPayGatePaymentStatus, mobilePaymentStartSchema, type PayGatePaymentStatus } from "@/lib/mobile-payment";
import { getPayGatePaymentStatus, initiatePayGatePayment } from "@/server/payments/paygate-client";
import { checkoutSale } from "@/server/services/sales-service";

function normalizePhone(value: string) {
  const phone = value.trim();
  if (phone.startsWith("+228")) return phone.slice(4);
  if (phone.startsWith("228") && phone.length > 8) return phone.slice(3);
  return phone;
}

async function flagPaymentForReview(intent: {
  id: string; cashierId: string; identifier: string; amount: { toString(): string }; method: string;
}, reason: string) {
  await prisma.mobilePaymentIntent.update({ where: { id: intent.id }, data: { status: "REVIEW_REQUIRED" } });
  const managers = await prisma.user.findMany({
    where: { status: "ACTIVE", role: { key: { in: ["ADMINISTRATOR", "MANAGER"] } } },
    select: { id: true },
  });
  if (managers.length) {
    await prisma.notification.createMany({
      data: managers.map(({ id }) => ({
        userId: id, type: "SALE" as const, title: "Paiement mobile à rapprocher",
        message: `${intent.method} · ${intent.amount.toString()} FCFA · ${reason}`.slice(0, 500),
        entityType: "MobilePaymentIntent", entityId: intent.id,
      })),
    });
  }
  await prisma.auditLog.create({
    data: {
      actorId: intent.cashierId, action: "MOBILE_PAYMENT_REVIEW_REQUIRED",
      entityType: "MobilePaymentIntent", entityId: intent.id,
      afterState: { identifier: intent.identifier, amount: intent.amount.toString(), method: intent.method, reason },
    },
  });
}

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
  if (discount.gt(0)) {
    if (!actor.permissions.includes("discount:apply")) throw new Error("Vous n’êtes pas autorisé à appliquer une remise.");
    const settings = await prisma.shopSettings.findUnique({ where: { id: "singleton" } });
    if (!settings) throw new Error("Les paramètres de la boutique ne sont pas initialisés.");
    const limit = actor.roleKey === "ADMINISTRATOR" ? new Decimal(100)
      : actor.roleKey === "MANAGER" ? new Decimal(settings.managerDiscountLimitPercent)
      : actor.roleKey === "EMPLOYEE" && settings.allowEmployeeDiscounts ? new Decimal(settings.employeeDiscountLimitPercent) : new Decimal(0);
    if (discount.gt(subtotal.mul(limit).div(100).toDecimalPlaces(0, Decimal.ROUND_FLOOR))) throw new Error("La remise dépasse la limite autorisée pour votre rôle.");
  }
  const now = new Date();
  const businessDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (await prisma.dailyClosing.findUnique({ where: { businessDate }, select: { id: true } })) throw new Error("La journée est clôturée. Aucune nouvelle vente n’est autorisée.");
  if (!await prisma.cashSession.findFirst({ where: { openedById: actor.id, status: "OPEN" }, select: { id: true } })) throw new Error("Ouvrez une session de caisse avant de demander un paiement mobile.");
  const amount = subtotal.minus(discount);
  if (!amount.isInteger() || !amount.gt(0) || amount.gt(Number.MAX_SAFE_INTEGER)) throw new Error("Montant de paiement invalide.");
  return { parsed: parsed.data, amount: amount.toNumber(), method: parsed.data.payments[0].method as "TMONEY" | "FLOOZ" };
}

export async function startMobilePayment(actor: AuthenticatedUser, input: unknown) {
  const request = mobilePaymentStartSchema.safeParse(input);
  if (!request.success) throw new Error(request.error.issues[0]?.message ?? "Informations de paiement invalides.");
  if (!process.env.PAYGATE_GLOBAL_API_TOKEN) throw new Error("Les paiements mobiles ne sont pas configurés. Ajoutez PAYGATE_GLOBAL_API_TOKEN.");
  const phoneNumber = normalizePhone(request.data.phoneNumber);
  const { parsed, amount, method } = await calculateMobileAmount(actor, request.data.checkout);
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
  } catch {
    await flagPaymentForReview(intent, "Réponse du prestataire incertaine. Vérifier le tableau de bord marchand avant toute nouvelle demande.");
    return { intentId: intent.id, status: "REVIEW_REQUIRED" as const, message: "Le prestataire n’a pas retourné une réponse exploitable. Un responsable a été averti ; ne relancez pas le paiement avant rapprochement." };
  }
}

export async function refreshMobilePayment(actor: AuthenticatedUser, intentId: string) {
  const intent = await prisma.mobilePaymentIntent.findFirst({ where: { id: intentId, cashierId: actor.id } });
  if (!intent) throw new Error("Demande de paiement introuvable.");
  if (intent.status === "PAID") return { intentId, status: "PAID" as const, saleId: intent.completedSaleId };
  if (intent.status === "FAILED" || intent.status === "EXPIRED") return { intentId, status: intent.status as PayGatePaymentStatus };
  if (intent.status === "REVIEW_REQUIRED") return { intentId, status: "REVIEW_REQUIRED" as const };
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
  if (providerResult.amount !== undefined && providerResult.amount !== null) {
    const confirmedAmount = new Decimal(String(providerResult.amount));
    if (!confirmedAmount.isFinite() || !confirmedAmount.eq(intent.amount)) {
      await flagPaymentForReview(intent, "Le montant confirmé diffère du montant attendu.");
      return { intentId, status: "REVIEW_REQUIRED" as const, message: "Le montant confirmé diffère du montant attendu. Un responsable a été averti pour rapprochement." };
    }
  }
  const checkout = checkoutSchema.parse(intent.checkoutPayload);
  let sale: Awaited<ReturnType<typeof checkoutSale>>;
  try {
    sale = await checkoutSale(actor, checkout, { verifiedMobilePayment: true });
  } catch {
    await flagPaymentForReview(intent, "Paiement confirmé mais vente non finalisée.");
    return { intentId, status: "REVIEW_REQUIRED" as const, message: "Paiement confirmé, mais vente non finalisée. Un responsable a été averti ; aucun article ne doit être remis avant rapprochement." };
  }
  await prisma.mobilePaymentIntent.update({
    where: { id: intent.id },
    data: { status: "PAID", completedSaleId: sale.saleId,
      paymentReference: typeof providerResult.payment_reference === "string" ? providerResult.payment_reference.slice(0, 120) : null },
  });
  return { intentId, status: "PAID" as const, saleId: sale.saleId, receiptNumber: sale.receiptNumber, total: sale.total };
}
