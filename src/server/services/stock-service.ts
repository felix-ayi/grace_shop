import "server-only";
import Decimal from "decimal.js";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { stockAdjustmentSchema, stockReceiptSchema } from "@/lib/stock-validation";

function decimal(value: string | Decimal | number): Decimal {
  return new Decimal(value.toString());
}

export async function listStockMovements(limit = 100) {
  const rows = await prisma.stockMovement.findMany({
    take: Math.min(Math.max(limit, 1), 200),
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    include: {
      product: { select: { id: true, name: true, reference: true, unit: true } },
      createdBy: { select: { id: true, fullName: true, username: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    quantity: row.quantity.toString(),
    stockBefore: row.stockBefore.toString(),
    stockAfter: row.stockAfter.toString(),
    unitCost: row.unitCost?.toString() ?? null,
    reason: row.reason,
    occurredAt: row.occurredAt,
    product: row.product,
    createdBy: row.createdBy.fullName,
  }));
}

export async function createStockReceipt(actor: AuthenticatedUser, input: unknown) {
  const parsed = stockReceiptSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Réception invalide.");
  }

  return prisma.$transaction(async (tx) => {
    const receipt = await tx.stockReceipt.create({
      data: {
        createdById: actor.id,
        reason: parsed.data.reason || null,
      },
    });

    const movements = [];
    for (const item of parsed.data.items) {
      const product = await tx.product.findFirst({
        where: { id: item.productId, isActive: true, archivedAt: null },
        select: { id: true, name: true, quantityOnHand: true, purchasePrice: true },
      });
      if (!product) throw new Error("Un produit est introuvable ou archivé.");

      const before = decimal(product.quantityOnHand);
      const quantity = decimal(item.quantity);
      const after = before.plus(quantity);
      const unitCost = decimal(item.unitCost ?? product.purchasePrice);

      const weightedPurchasePrice = before.plus(quantity).gt(0)
        ? before.mul(product.purchasePrice).plus(quantity.mul(unitCost)).div(before.plus(quantity)).toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
        : unitCost;
      await tx.product.update({
        where: { id: product.id },
        data: {
          quantityOnHand: { increment: quantity.toString() },
          purchasePrice: weightedPurchasePrice.toString(),
        },
      });
      const movement = await tx.stockMovement.create({
        data: {
          productId: product.id,
          createdById: actor.id,
          stockReceiptId: receipt.id,
          type: "RECEIPT",
          quantity,
          stockBefore: before,
          stockAfter: after,
          unitCost,
          reason: parsed.data.reason || "Entrée de stock",
        },
        select: { id: true, productId: true, quantity: true, stockBefore: true, stockAfter: true },
      });
      movements.push(movement);
    }

    const totalCost = movements.reduce((total, movement) => {
      const line = parsed.data.items.find((item) => item.productId === movement.productId);
      const productCost = line?.unitCost;
      return total.plus(decimal(line?.quantity ?? "0").mul(productCost ?? "0"));
    }, new Decimal(0));
    await tx.stockReceipt.update({ where: { id: receipt.id }, data: { totalCost } });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "STOCK_RECEIPT_CREATE",
        entityType: "StockReceipt",
        entityId: receipt.id,
        afterState: {
          reason: parsed.data.reason || null,
          lineCount: movements.length,
          movements: movements.map((movement) => ({
            productId: movement.productId,
            quantity: movement.quantity.toString(),
          })),
        },
      },
    });

    return { id: receipt.id, receivedAt: receipt.receivedAt, totalCost: totalCost.toString(), movements };
  }, { isolationLevel: "Serializable" });
}

export async function adjustStock(actor: AuthenticatedUser, input: unknown) {
  const parsed = stockAdjustmentSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Ajustement invalide.");
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id: parsed.data.productId, isActive: true, archivedAt: null },
      select: { id: true, quantityOnHand: true },
    });
    if (!product) throw new Error("Produit introuvable ou archivé.");

    const before = decimal(product.quantityOnHand);
    const quantity = decimal(parsed.data.quantity);
    const after = parsed.data.direction === "INCREASE"
      ? before.plus(quantity)
      : before.minus(quantity);

    if (after.isNegative()) {
      throw new Error("Stock insuffisant pour effectuer cette sortie.");
    }

    await tx.product.update({
      where: { id: product.id },
      data: { quantityOnHand: after.toString() },
    });

    const movement = await tx.stockMovement.create({
      data: {
        productId: product.id,
        createdById: actor.id,
        type: parsed.data.type,
        quantity: parsed.data.direction === "DECREASE" ? quantity.negated() : quantity,
        stockBefore: before,
        stockAfter: after,
        reason: parsed.data.reason,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "STOCK_ADJUSTMENT",
        entityType: "StockMovement",
        entityId: movement.id,
        beforeState: { quantityOnHand: before.toString() },
        afterState: {
          quantityOnHand: after.toString(),
          type: parsed.data.type,
          reason: parsed.data.reason,
        },
      },
    });

    return movement;
  }, { isolationLevel: "Serializable" });
}
