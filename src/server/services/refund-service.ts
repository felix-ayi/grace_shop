import "server-only";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { refundProcessSchema, refundRequestSchema } from "@/lib/refund-validation";

async function serializable<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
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

export async function getRefundPageData(actor: AuthenticatedUser, canReadAll: boolean) {
  const [sales, refunds] = await Promise.all([
    prisma.sale.findMany({
      where: { ...(canReadAll ? {} : { cashierId: actor.id }), status: { in: ["COMPLETED", "PARTIALLY_REFUNDED"] } },
      take: 50,
      orderBy: { createdAt: "desc" },
      include: { receipt: { select: { number: true } }, items: { select: { id: true, productName: true, productRef: true, quantity: true, lineTotal: true } } },
    }),
    prisma.refund.findMany({
      where: canReadAll ? {} : { sale: { cashierId: actor.id } },
      take: 50,
      orderBy: { createdAt: "desc" },
      include: {
        sale: { select: { id: true, cashier: { select: { fullName: true } }, receipt: { select: { number: true } } } },
        createdBy: { select: { fullName: true } },
        items: { include: { saleItem: { select: { productName: true, productRef: true } } } },
      },
    }),
  ]);
  return {
    sales: sales.map((sale) => ({
      id: sale.id, receiptNumber: sale.receipt?.number.toString() ?? "—",
      createdAt: sale.createdAt, total: sale.total.toString(), refundedAmount: sale.refundedAmount.toString(),
      items: sale.items.map((item) => ({ id: item.id, name: item.productName, reference: item.productRef, quantity: item.quantity.toString(), total: item.lineTotal.toString() })),
    })),
    refunds: refunds.map((refund) => ({
      id: refund.id, saleId: refund.sale.id, receiptNumber: refund.sale.receipt?.number.toString() ?? "—",
      cashier: refund.sale.cashier.fullName, requestedBy: refund.createdBy.fullName,
      status: refund.status, amount: refund.amount.toString(), reason: refund.reason, refundMethod: refund.refundMethod, createdAt: refund.createdAt,
      items: refund.items.map((item) => ({ name: item.saleItem.productName, reference: item.saleItem.productRef, quantity: item.quantity.toString(), amount: item.amount.toString() })),
    })),
  };
}

export async function requestRefund(actor: AuthenticatedUser, input: unknown) {
  const parsed = refundRequestSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Demande de remboursement invalide.");
  return serializable(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Sale" WHERE "id" = ${parsed.data.saleId}::uuid FOR UPDATE`;
    const sale = await tx.sale.findFirst({
      where: { id: parsed.data.saleId, ...(actor.permissions.includes("sales:read:all") ? {} : { cashierId: actor.id }), status: { in: ["COMPLETED", "PARTIALLY_REFUNDED"] } },
      include: { items: true },
    });
    if (!sale) throw new Error("Vente introuvable ou non accessible.");
    const seen = new Set<string>();
    let refundTotal = new Decimal(0);
    const rows: { saleItemId: string; quantity: Decimal; amount: Decimal }[] = [];
    for (const requested of parsed.data.items) {
      if (seen.has(requested.saleItemId)) throw new Error("Un article ne peut apparaître qu’une seule fois.");
      seen.add(requested.saleItemId);
      const saleItem = sale.items.find((item) => item.id === requested.saleItemId);
      if (!saleItem) throw new Error("Article de vente introuvable.");
      const quantity = new Decimal(requested.quantity);
      const prior = await tx.refundItem.aggregate({
        where: { saleItemId: saleItem.id, refund: { status: { in: ["PENDING", "COMPLETED"] } } },
        _sum: { quantity: true },
      });
      const alreadyRequested = prior._sum.quantity ?? new Decimal(0);
      if (alreadyRequested.plus(quantity).gt(saleItem.quantity)) throw new Error("La quantité demandée dépasse la quantité encore remboursable.");
      const amount = saleItem.lineTotal.mul(quantity).div(saleItem.quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
      if (!amount.gt(0)) throw new Error("Cet article ne génère aucun montant remboursable.");
      refundTotal = refundTotal.plus(amount);
      rows.push({ saleItemId: saleItem.id, quantity, amount });
    }
    const reserved = await tx.refund.aggregate({
      where: { saleId: sale.id, status: { in: ["PENDING", "COMPLETED"] } },
      _sum: { amount: true },
    });
    if ((reserved._sum.amount ?? new Decimal(0)).plus(refundTotal).gt(sale.total)) throw new Error("Le montant demandé dépasse le solde remboursable.");
    const refund = await tx.refund.create({
      data: {
        saleId: sale.id, createdById: actor.id, amount: refundTotal, reason: parsed.data.reason,
        items: { create: rows },
      },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "REFUND_REQUESTED", entityType: "Refund", entityId: refund.id, afterState: { amount: refundTotal.toString(), reason: parsed.data.reason } },
    });
    return { refundId: refund.id, amount: refundTotal.toString(), status: refund.status };
  });
}

export async function processRefund(actor: AuthenticatedUser, input: unknown) {
  const parsed = refundProcessSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Décision de remboursement invalide.");
  return serializable(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(741290442::bigint)`;
    const now = new Date();
    const businessDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const closedDay = await tx.dailyClosing.findUnique({ where: { businessDate }, select: { id: true } });
    if (closedDay) throw new Error("La journée est clôturée. Le remboursement doit être traité avant la clôture journalière.");
    const refundHead = await tx.refund.findUnique({ where: { id: parsed.data.refundId }, select: { saleId: true } });
    if (!refundHead) throw new Error("Demande de remboursement introuvable.");
    await tx.$queryRaw`SELECT "id" FROM "Sale" WHERE "id" = ${refundHead.saleId}::uuid FOR UPDATE`;
    const refund = await tx.refund.findUnique({
      where: { id: parsed.data.refundId },
      include: { sale: true, items: { include: { saleItem: true } } },
    });
    if (!refund || refund.status !== "PENDING") throw new Error("Cette demande a déjà été traitée.");
    if (parsed.data.decision === "REJECT") {
      await tx.refund.update({ where: { id: refund.id }, data: { status: "REJECTED", processedAt: new Date() } });
      await tx.auditLog.create({
        data: { actorId: actor.id, action: "REFUND_REJECTED", entityType: "Refund", entityId: refund.id, afterState: { reason: parsed.data.reason || null } },
      });
      return { refundId: refund.id, status: "REJECTED" };
    }
    const completed = await tx.refund.aggregate({
      where: { saleId: refund.saleId, status: "COMPLETED" },
      _sum: { amount: true },
    });
    if ((completed._sum.amount ?? new Decimal(0)).plus(refund.amount).gt(refund.sale.total)) throw new Error("Le solde de la vente ne permet plus ce remboursement.");
    const orderedItems = [...refund.items].sort((a,b) => a.saleItem.productId.localeCompare(b.saleItem.productId));
    for (const item of orderedItems) {
      await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${item.saleItem.productId}::uuid FOR UPDATE`;
      const product = await tx.product.findUnique({ where: { id: item.saleItem.productId } });
      if (!product) throw new Error("Produit d’origine introuvable.");
      const before = product.quantityOnHand;
      const after = before.plus(item.quantity);
      await tx.product.update({ where: { id: product.id }, data: { quantityOnHand: after } });
      await tx.stockMovement.create({
        data: {
          productId: product.id, createdById: actor.id, refundItemId: item.id,
          type: "RETURN", quantity: item.quantity, stockBefore: before, stockAfter: after,
          unitCost: item.saleItem.unitCost, reason: "Retour après remboursement " + refund.id,
        },
      });
    }
    const refundedAmount = refund.sale.refundedAmount.plus(refund.amount);
    await tx.sale.update({
      where: { id: refund.saleId },
      data: { refundedAmount, status: refundedAmount.gte(refund.sale.total) ? "REFUNDED" : "PARTIALLY_REFUNDED" },
    });
    if (refund.sale.customerId) {
      const targetReversed = refund.sale.pointsAwarded > 0
        ? new Decimal(refund.sale.pointsAwarded).mul(refundedAmount).div(refund.sale.total).toDecimalPlaces(0, Decimal.ROUND_FLOOR).toNumber()
        : refund.sale.pointsReversed;
      const pointsToReverse = Math.max(0, targetReversed - refund.sale.pointsReversed);
      await tx.customer.update({ where: { id: refund.sale.customerId }, data: { totalSpent: { decrement: refund.amount }, ...(pointsToReverse > 0 ? { pointsBalance: { decrement: pointsToReverse } } : {}) } });
      if (pointsToReverse > 0) {
        await tx.loyaltyEntry.create({ data: { customerId: refund.sale.customerId, refundId: refund.id, type: "REFUND_REVERSAL", points: -pointsToReverse, description: "Retrait des points après remboursement" } });
        await tx.sale.update({ where: { id: refund.saleId }, data: { pointsReversed: targetReversed } });
      }
    }
    await tx.refund.update({ where: { id: refund.id }, data: { status: "COMPLETED", refundMethod: parsed.data.paymentMethod, processedAt: new Date() } });
    await tx.notification.create({
      data: {
        userId: refund.sale.cashierId, type: "REFUND", title: "Remboursement traité",
        message: "Le remboursement de " + refund.amount.toString() + " FCFA a été validé.",
        entityType: "Refund", entityId: refund.id,
      },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "REFUND_COMPLETED", entityType: "Refund", entityId: refund.id, afterState: { amount: refund.amount.toString(), refundedAmount: refundedAmount.toString() } },
    });
    return { refundId: refund.id, status: "COMPLETED", amount: refund.amount.toString() };
  });
}
