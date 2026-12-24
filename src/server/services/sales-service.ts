import "server-only";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { checkoutSchema } from "@/lib/sale-validation";
import { calculateEarnedPoints } from "@/lib/loyalty";

function decimal(value: string | number | { toString(): string }): Decimal {
  return new Decimal(value.toString());
}

async function serializable<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(work, { isolationLevel: "Serializable" });
    } catch (error) {
      const retryable = typeof error === "object" && error !== null && "code" in error && error.code === "P2034";
      if (!retryable || attempt >= 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
}

export async function listPosProducts() {
  const products = await prisma.product.findMany({
    where: { isActive: true, archivedAt: null, quantityOnHand: { gt: 0 } },
    select: { id: true, name: true, reference: true, barcode: true, salePrice: true, quantityOnHand: true, unit: true, category: { select: { name: true } } },
    orderBy: [{ name: "asc" }],
  });
  return products.map((product) => ({
    id: product.id, name: product.name, reference: product.reference,
    barcode: product.barcode, salePrice: product.salePrice.toString(),
    quantityOnHand: product.quantityOnHand.toString(), unit: product.unit,
    category: product.category.name,
  }));
}

export async function listRecentSales(limit = 50, cashierId?: string) {
  const sales = await prisma.sale.findMany({
    where: cashierId ? { cashierId } : {},
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      cashier: { select: { fullName: true } },
      receipt: { select: { number: true } },
      payments: { select: { method: true, amount: true } },
      items: { select: { productName: true, quantity: true, lineTotal: true } },
    },
  });
  return sales.map((sale) => ({
    id: sale.id,
    receiptNumber: sale.receipt?.number.toString() ?? "—",
    createdAt: sale.createdAt,
    cashier: sale.cashier.fullName,
    total: sale.total.toString(),
    status: sale.status,
    payments: sale.payments.map((payment) => ({ method: payment.method, amount: payment.amount.toString() })),
    items: sale.items.map((item) => ({ name: item.productName, quantity: item.quantity.toString(), total: item.lineTotal.toString() })),
  }));
}

export async function checkoutSale(actor: AuthenticatedUser, input: unknown, options: { verifiedMobilePayment?: boolean } = {}) {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Vente invalide.");
  if (!options.verifiedMobilePayment && parsed.data.payments.some((payment) => payment.method !== "CASH")) {
    throw new Error("Les paiements TMoney et Flooz doivent être confirmés par le prestataire avant la validation de la vente.");
  }

  const existing = await prisma.sale.findUnique({
    where: { idempotencyKey: parsed.data.idempotencyKey },
    include: { receipt: true },
  });
  if (existing) return { saleId: existing.id, receiptNumber: existing.receipt?.number.toString() ?? null, total: existing.total.toString(), duplicate: true };

  try {
    return await serializable(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(741290442::bigint)`;
    const duplicate = await tx.sale.findUnique({
      where: { idempotencyKey: parsed.data.idempotencyKey },
      include: { receipt: true },
    });
    if (duplicate) return { saleId: duplicate.id, receiptNumber: duplicate.receipt?.number.toString() ?? null, total: duplicate.total.toString(), duplicate: true };

    const now = new Date();
    const businessDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const closedDay = await tx.dailyClosing.findUnique({ where: { businessDate }, select: { id: true } });
    if (closedDay) throw new Error("La journée est clôturée. Aucune nouvelle vente n’est autorisée.");

    const settings = await tx.shopSettings.findUnique({ where: { id: "singleton" } });
    if (!settings) throw new Error("Les paramètres de la boutique ne sont pas initialisés.");

    const products = [];
    for (const item of [...parsed.data.items].sort((a, b) => a.productId.localeCompare(b.productId))) {
      await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${item.productId}::uuid FOR UPDATE`;
      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product || !product.isActive || product.archivedAt) throw new Error("Un produit du panier n’est plus disponible.");
      const quantity = decimal(item.quantity);
      if (product.quantityOnHand.lt(quantity)) throw new Error("Stock insuffisant pour " + product.name + ".");
      products.push({ product, quantity });
    }

    const lineSubtotals = products.map(({ product, quantity }) =>
      product.salePrice.mul(quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP),
    );
    const subtotal = lineSubtotals.reduce((sum, line) => sum.plus(line), new Decimal(0));
    const discount = decimal(parsed.data.discountAmount);
    if (discount.isNegative() || discount.gt(subtotal)) throw new Error("Remise supérieure au montant du panier.");

    if (discount.gt(0)) {
      if (!actor.permissions.includes("discount:apply")) throw new Error("Vous n’êtes pas autorisé à appliquer une remise.");
      let limit = new Decimal(0);
      if (actor.roleKey === "ADMINISTRATOR") limit = new Decimal(100);
      else if (actor.roleKey === "MANAGER") limit = decimal(settings.managerDiscountLimitPercent);
      else if (actor.roleKey === "EMPLOYEE" && settings.allowEmployeeDiscounts) limit = decimal(settings.employeeDiscountLimitPercent);
      const maxDiscount = subtotal.mul(limit).div(100).toDecimalPlaces(0, Decimal.ROUND_FLOOR);
      if (discount.gt(maxDiscount)) throw new Error("La remise dépasse la limite autorisée pour votre rôle.");
    }

    const total = subtotal.minus(discount);
    if (!total.gt(0)) throw new Error("Le total de la vente doit être supérieur à zéro.");
    const paymentTotal = parsed.data.payments.reduce((sum, payment) => sum.plus(payment.amount), new Decimal(0));
    if (!paymentTotal.eq(total)) throw new Error("La somme des paiements doit être égale au total à payer.");
    for (const payment of parsed.data.payments) {
      if (payment.method === "CASH" && payment.cashReceived && decimal(payment.cashReceived).lt(payment.amount)) {
        throw new Error("Le montant reçu en espèces est insuffisant.");
      }
    }

    const session = await tx.cashSession.findFirst({
      where: { openedById: actor.id, status: "OPEN" },
      orderBy: { openedAt: "desc" },
      select: { id: true },
    });

    if (!session) throw new Error("Ouvrez une session de caisse avant d’encaisser une vente.");

    const sale = await tx.sale.create({
      data: {
        cashierId: actor.id,
        customerId: parsed.data.customerId || null,
        cashSessionId: session?.id ?? null,
        idempotencyKey: parsed.data.idempotencyKey,
        subtotal,
        discountAmount: discount,
        total,
        note: parsed.data.note || null,
      },
    });

    let remainingDiscount = discount;
    for (let index = 0; index < products.length; index += 1) {
      const { product, quantity } = products[index];
      const lineSubtotal = lineSubtotals[index];
      const lineDiscount = index === products.length - 1
        ? remainingDiscount
        : (subtotal.isZero() ? new Decimal(0) : Decimal.min(discount.mul(lineSubtotal).div(subtotal).toDecimalPlaces(0, Decimal.ROUND_HALF_UP), remainingDiscount));
      remainingDiscount = remainingDiscount.minus(lineDiscount);
      const lineTotal = lineSubtotal.minus(lineDiscount);
      const before = product.quantityOnHand;
      const after = before.minus(quantity);
      const saleItem = await tx.saleItem.create({
        data: {
          saleId: sale.id,
          productId: product.id,
          productName: product.name,
          productRef: product.reference,
          unit: product.unit,
          quantity,
          unitPrice: product.salePrice,
          unitCost: product.purchasePrice,
          lineSubtotal,
          discountAmount: lineDiscount,
          lineTotal,
        },
      });
      await tx.product.update({ where: { id: product.id }, data: { quantityOnHand: after } });
      await tx.stockMovement.create({
        data: {
          productId: product.id,
          createdById: actor.id,
          saleItemId: saleItem.id,
          type: "SALE",
          quantity,
          stockBefore: before,
          stockAfter: after,
          unitCost: product.purchasePrice,
          reason: "Vente " + sale.id,
        },
      });
      if (after.lte(product.alertThreshold)) {
        await tx.notification.create({
          data: {
            userId: actor.id,
            type: after.isZero() ? "OUT_OF_STOCK" : "LOW_STOCK",
            title: after.isZero() ? "Rupture de stock" : "Stock faible",
            message: product.name + (after.isZero() ? " est en rupture." : " atteint son seuil d’alerte."),
            entityType: "Product",
            entityId: product.id,
          },
        });
      }
    }

    for (const payment of parsed.data.payments) {
      const cashReceived = payment.method === "CASH"
        ? decimal(payment.cashReceived ?? payment.amount)
        : null;
      await tx.payment.create({
        data: {
          saleId: sale.id,
          method: payment.method,
          amount: decimal(payment.amount),
          cashReceived,
          changeGiven: cashReceived ? cashReceived.minus(payment.amount) : null,
        },
      });
    }

    let pointsAwarded = 0;
    if (parsed.data.customerId) {
      const customer = await tx.customer.findUnique({ where: { id: parsed.data.customerId } });
      if (!customer) throw new Error("Client introuvable. Actualisez la liste des clients.");
      pointsAwarded = calculateEarnedPoints(total.toNumber());
      await tx.customer.update({ where: { id: customer.id }, data: { pointsBalance: { increment: pointsAwarded }, totalSpent: { increment: total } } });
      if (pointsAwarded > 0) await tx.loyaltyEntry.create({ data: { customerId: customer.id, saleId: sale.id, type: "EARN", points: pointsAwarded, description: "Achat — 1 point par tranche de 1 000 FCFA" } });
      await tx.sale.update({ where: { id: sale.id }, data: { pointsAwarded } });
    }

    const receipt = await tx.receipt.create({
      data: {
        saleId: sale.id,
        shopName: settings.name,
        shopPhone: settings.phone,
        shopAddress: settings.address,
        cashierName: actor.fullName,
        footerMessage: settings.receiptFooter,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SALE_COMPLETED",
        entityType: "Sale",
        entityId: sale.id,
        afterState: { total: total.toString(), itemCount: products.length, receiptNumber: receipt.number.toString() },
      },
    });
    return { saleId: sale.id, receiptNumber: receipt.number.toString(), total: total.toString(), pointsAwarded, duplicate: false };
    });
  } catch (error) {
    const isUniqueConflict = typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
    if (isUniqueConflict) {
      const committed = await prisma.sale.findUnique({
        where: { idempotencyKey: parsed.data.idempotencyKey },
        include: { receipt: true },
      });
      if (committed) return { saleId: committed.id, receiptNumber: committed.receipt?.number.toString() ?? null, total: committed.total.toString(), duplicate: true };
    }
    throw error;
  }
}


export async function getSaleReceipt(saleId: string, cashierId?: string) {
  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    include: {
      cashier: { select: { fullName: true } },
      receipt: true,
      items: true,
      payments: true,
    },
  });
  if (!sale || (cashierId && sale.cashierId !== cashierId)) return null;
  return {
    id: sale.id,
    status: sale.status,
    subtotal: sale.subtotal.toString(),
    discountAmount: sale.discountAmount.toString(),
    total: sale.total.toString(),
    createdAt: sale.createdAt,
    cashier: sale.cashier.fullName,
    receipt: sale.receipt ? {
      number: sale.receipt.number.toString(),
      shopName: sale.receipt.shopName,
      shopPhone: sale.receipt.shopPhone,
      shopAddress: sale.receipt.shopAddress,
      footerMessage: sale.receipt.footerMessage,
      issuedAt: sale.receipt.issuedAt,
    } : null,
    items: sale.items.map((item) => ({
      name: item.productName,
      reference: item.productRef,
      unit: item.unit,
      quantity: item.quantity.toString(),
      unitPrice: item.unitPrice.toString(),
      lineSubtotal: item.lineSubtotal.toString(),
      discountAmount: item.discountAmount.toString(),
      lineTotal: item.lineTotal.toString(),
    })),
    payments: sale.payments.map((payment) => ({
      method: payment.method,
      amount: payment.amount.toString(),
      cashReceived: payment.cashReceived?.toString() ?? null,
      changeGiven: payment.changeGiven?.toString() ?? null,
    })),
  };
}
