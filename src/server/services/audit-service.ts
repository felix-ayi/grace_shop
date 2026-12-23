import "server-only";
import { prisma } from "@/server/db";

export async function listAuditEvents(limit = 100) {
  const events = await prisma.auditLog.findMany({
    take: limit,
    orderBy: { occurredAt: "desc" },
    include: { actor: { select: { fullName: true, username: true } } },
  });
  return events.map((event) => ({
    id: event.id, action: event.action, entityType: event.entityType, entityId: event.entityId,
    occurredAt: event.occurredAt, actor: event.actor?.fullName ?? "Système",
    actorUsername: event.actor?.username ?? null,
    beforeState: event.beforeState,
    afterState: event.afterState,
  }));
}
