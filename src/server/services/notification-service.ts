import "server-only";
import { prisma } from "@/server/db";
import type { AuthenticatedUser } from "@/server/auth/session";

export async function listNotifications(actor: AuthenticatedUser) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: actor.id },
      take: 60,
      orderBy: { createdAt: "desc" },
    }),
    prisma.notification.count({ where: { userId: actor.id, readAt: null } }),
  ]);
  return {
    unreadCount,
    notifications: items.map((item) => ({
      id: item.id, type: item.type, title: item.title, message: item.message,
      entityType: item.entityType, entityId: item.entityId,
      createdAt: item.createdAt, readAt: item.readAt,
    })),
  };
}
export async function markNotificationsRead(actor: AuthenticatedUser, input: unknown) {
  const value = typeof input === "object" && input !== null ? input as { id?: unknown; all?: unknown } : {};
  if (value.all === true) {
    const result = await prisma.notification.updateMany({ where: { userId: actor.id, readAt: null }, data: { readAt: new Date() } });
    return { updatedCount: result.count };
  }
  if (typeof value.id !== "string" || !/^[0-9a-f-]{36}$/i.test(value.id)) throw new Error("Notification invalide.");
  const result = await prisma.notification.updateMany({ where: { id: value.id, userId: actor.id, readAt: null }, data: { readAt: new Date() } });
  return { updatedCount: result.count };
}
