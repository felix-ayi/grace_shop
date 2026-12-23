import "server-only";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import type { AuthenticatedUser } from "@/server/auth/session";
import { stockAdjustmentSchema, stockReceiptSchema } from "@/lib/stock-validation";

function parsePositive(value: string, label: string): Decimal {
  const parsed = new Decimal(value);
  if (!parsed.isFinite() || parsed.lte(0)) throw new Error(label);
  return parsed;
}

async function runStockTransaction<T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(work, { isolationLevel: "Serializable" });
    } catch (error) {
      const retryable = typeof error === "object" && error !== null && "code" in error && error.code === "P2034";
      if (!retryable || attempt >= 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
    }
  }
}

async function lockProduct(tx: Prisma.TransactionClient, productId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${productId}::uuid FOR UPDATE`;
  const product = await tx.product.findUnique({ where: { id: productId } });
  if (!product || !product.isActive || product.archivedAt) {
    throw new Error("Produit introuvable ou archivé.");
  }
  return product;
}

export async function listStockOverview(canViewCost = false) {
  const [products, movements] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, archivedAt: null },
      select: {
        id: true, name: true, reference: true, unit: true,
        quantityOnHand: true, alertThreshold: true, purchasePrice: true,
        category: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.stockMovement.findMany({
      take: 30,
      orderBy: { occurredAt: "desc" },
      include: {
        product: { select: { name: true, reference: true, unit: true } },
        createdBy: { select: { fullName: true } },
      },
    }),
  ]);

  return {
    products: products.map((product) => ({
      id: product.id,
      name: product.name,
      reference: product.reference,
      unit: product.unit,
      category: product.category,
      ...(canViewCost ? { purchasePrice: product.purchasePrice.toString() } : {}),
      quantityOnHand: product.quantityOnHand.toString(),
      alertThreshold: product.alertThreshold.toString(),
      stockState: (product.quantityOnHand.lte(0)
        ? "out"
        : product.quantityOnHand.lte(product.alertThreshold) ? "low" : "ok") as "out" | "low" | "ok",
    })),
    movements: movements.map((movement) => ({
      id: movement.id,
      productName: movement.product.name,
      reference: movement.product.reference,
      unit: movement.product.unit,
      type: movement.type,
      quantity: movement.quantity.toString(),
      stockBefore: movement.stockBefore.toString(),
      stockAfter: movement.stockAfter.toString(),
      ...(canViewCost ? { unitCost: movement.unitCost?.toString() ?? null } : {}),
      reason: movement.reason,
      occurredAt: movement.occurredAt,
      createdBy: movement.createdBy.fullName,
    })),
  };
}

export async function receiveStock(actor: AuthenticatedUser, input: unknown) {
  const parsed = stockReceiptSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Entrée de stock invalide.");

  return runStockTransaction(async (tx) => {
    const receipt = await tx.stockReceipt.create({
      data: { createdById: actor.id, reason: parsed.data.reason || "Réapprovisionnement" },
    });
    let totalCost = new Decimal(0);
    for (const item of parsed.data.items) {
      const quantity = parsePositive(item.quantity, "Quantité invalide.");
      const product = await lockProduct(tx, item.productId);
      const cost = new Decimal(item.unitCost ?? product.purchasePrice.toString());
      if (!cost.isFinite() || cost.isNegative()) throw new Error("Le coût unitaire ne peut pas être négatif.");
      const before = product.quantityOnHand;
      const after = before.plus(quantity);
      const previousValue = before.mul(product.purchasePrice);
      const nextAverageCost = after.isZero()
        ? cost
        : previousValue.plus(quantity.mul(cost)).div(after).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
      await tx.product.update({
        where: { id: product.id },
        data: { quantityOnHand: after, purchasePrice: nextAverageCost },
      });
      await tx.stockMovement.create({
        data: {
          productId: product.id, createdById: actor.id, stockReceiptId: receipt.id,
          type: "RECEIPT", quantity, stockBefore: before, stockAfter: after,
          unitCost: cost, reason: parsed.data.reason || "Réapprovisionnement",
        },
      });
      if (after.lte(product.alertThreshold)) {
        await tx.notification.create({
          data: {
            userId: actor.id,
            type: after.isZero() ? "OUT_OF_STOCK" : "LOW_STOCK",
            title: after.isZero() ? "Rupture de stock" : "Stock faible",
            message: product.name + (after.isZero() ? " est en rupture." : " reste sous son seuil d’alerte."),
            entityType: "Product", entityId: product.id,
          },
        });
      }
      totalCost = totalCost.plus(quantity.mul(cost));
    }
    await tx.stockReceipt.update({ where: { id: receipt.id }, data: { totalCost } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id, action: "STOCK_RECEIPT", entityType: "StockReceipt",
        entityId: receipt.id,
        afterState: { itemCount: parsed.data.items.length, totalCost: totalCost.toString() },
      },
    });
    return { receiptId: receipt.id, totalCost: totalCost.toString() };
  });
}

export async function adjustStock(actor: AuthenticatedUser, input: unknown) {
  const parsed = stockAdjustmentSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Ajustement invalide.");
  const quantity = parsePositive(parsed.data.quantity, "Quantité invalide.");

  return runStockTransaction(async (tx) => {
    const product = await lockProduct(tx, parsed.data.productId);
    const before = product.quantityOnHand;
    const after = parsed.data.direction === "INCREASE"
      ? before.plus(quantity)
      : before.minus(quantity);
    if (after.isNegative()) throw new Error("Stock insuffisant pour cette opération.");
    await tx.product.update({ where: { id: product.id }, data: { quantityOnHand: after } });
    const movement = await tx.stockMovement.create({
      data: {
        productId: product.id, createdById: actor.id, type: parsed.data.type,
        quantity: parsed.data.direction === "DECREASE" ? quantity.negated() : quantity,
        stockBefore: before, stockAfter: after, unitCost: product.purchasePrice,
        reason: parsed.data.reason,
      },
    });
    if (after.lte(product.alertThreshold)) {
      await tx.notification.create({
        data: {
          userId: actor.id,
          type: after.isZero() ? "OUT_OF_STOCK" : "LOW_STOCK",
          title: after.isZero() ? "Rupture de stock" : "Stock faible",
          message: product.name + (after.isZero() ? " est en rupture." : " atteint son seuil d’alerte."),
          entityType: "Product", entityId: product.id,
        },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id, action: "STOCK_ADJUSTMENT", entityType: "StockMovement",
        entityId: movement.id,
        beforeState: { quantityOnHand: before.toString() },
        afterState: {
          quantityOnHand: after.toString(), type: parsed.data.type,
          reason: parsed.data.reason,
        },
      },
    });
    return { movementId: movement.id, quantityOnHand: after.toString() };
  });
}
