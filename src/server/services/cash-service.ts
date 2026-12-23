import "server-only";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";

async function transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(work, { isolationLevel: "Serializable" });
}

export async function getCashOverview(actor: AuthenticatedUser) {
  const session = await prisma.cashSession.findFirst({
    where: { openedById: actor.id, status: "OPEN" },
    orderBy: { openedAt: "desc" },
  });
  if (!session) return { session: null };
  const [cashPayments, salesCount] = await Promise.all([
    prisma.payment.aggregate({
      where: { method: "CASH", sale: { cashSessionId: session.id } },
      _sum: { amount: true },
    }),
    prisma.sale.count({ where: { cashSessionId: session.id } }),
  ]);
  const cashSales = cashPayments._sum.amount ?? new Decimal(0);
  const expectedCash = session.openingFloat.plus(cashSales);
  return {
    session: {
      id: session.id,
      openedAt: session.openedAt,
      openingFloat: session.openingFloat.toString(),
      cashSales: cashSales.toString(),
      expectedCash: expectedCash.toString(),
      salesCount,
    },
  };
}

export async function openCashSession(actor: AuthenticatedUser, openingFloatInput: unknown) {
  const openingFloat = new Decimal(String(openingFloatInput ?? ""));
  if (!openingFloat.isFinite() || openingFloat.isNegative() || !openingFloat.isInteger()) {
    throw new Error("Le fond de caisse doit être un montant entier positif ou nul.");
  }
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(741290442::bigint)`;
    const now = new Date();
    const businessDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const closedDay = await tx.dailyClosing.findUnique({ where: { businessDate }, select: { id: true } });
    if (closedDay) throw new Error("La journée est clôturée. Vous ne pouvez plus ouvrir de session.");
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${actor.id})::bigint)`;
    const existing = await tx.cashSession.findFirst({
      where: { openedById: actor.id, status: "OPEN" },
      select: { id: true },
    });
    if (existing) throw new Error("Vous avez déjà une session de caisse ouverte.");
    const session = await tx.cashSession.create({
      data: { openedById: actor.id, openingFloat },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id, action: "CASH_SESSION_OPENED", entityType: "CashSession", entityId: session.id,
        afterState: { openingFloat: openingFloat.toString() },
      },
    });
    return { sessionId: session.id };
  });
}

export async function closeCashSession(actor: AuthenticatedUser, input: unknown) {
  if (typeof input !== "object" || input === null) throw new Error("Données de clôture invalides.");
  const value = input as { sessionId?: unknown; countedCash?: unknown; reason?: unknown };
  if (typeof value.sessionId !== "string" || !/^[0-9a-f-]{36}$/i.test(value.sessionId)) throw new Error("Session de caisse invalide.");
  const sessionId = value.sessionId;
  const countedCash = new Decimal(String(value.countedCash ?? ""));
  if (!countedCash.isFinite() || countedCash.isNegative() || !countedCash.isInteger()) {
    throw new Error("Le montant compté doit être un montant entier positif ou nul.");
  }
  const reason = typeof value.reason === "string" ? value.reason.trim() : "";
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(741290442::bigint)`;
    await tx.$queryRaw`SELECT "id" FROM "CashSession" WHERE "id" = ${sessionId}::uuid FOR UPDATE`;
    const session = await tx.cashSession.findFirst({
      where: { id: sessionId, openedById: actor.id, status: "OPEN" },
    });
    if (!session) throw new Error("Session ouverte introuvable pour cet utilisateur.");
    const payments = await tx.payment.aggregate({
      where: { method: "CASH", sale: { cashSessionId: session.id } },
      _sum: { amount: true },
    });
    const cashSales = payments._sum.amount ?? new Decimal(0);
    const expectedCash = session.openingFloat.plus(cashSales);
    const variance = countedCash.minus(expectedCash);
    const closed = await tx.cashSession.update({
      where: { id: session.id },
      data: { status: "CLOSED", closingCash: countedCash, closedById: actor.id, closedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id, action: "CASH_SESSION_CLOSED", entityType: "CashSession", entityId: session.id,
        beforeState: { status: "OPEN" },
        afterState: {
          expectedCash: expectedCash.toString(),
          countedCash: countedCash.toString(),
          variance: variance.toString(),
          reason: reason || null,
        },
      },
    });
    return { sessionId: closed.id, expectedCash: expectedCash.toString(), countedCash: countedCash.toString(), variance: variance.toString() };
  });
}
