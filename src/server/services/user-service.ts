import "server-only";
import argon2 from "argon2";
import { prisma } from "@/server/db";
import type { AuthenticatedUser } from "@/server/auth/session";
import { SYSTEM_ROLES } from "@/server/auth/permission-catalog";
import { createManagedUserSchema, resetManagedPasswordSchema, updateManagedUserSchema } from "@/lib/user-validation";

export async function listManagedUsers() {
  const users = await prisma.user.findMany({
    orderBy: [{ status: "asc" }, { fullName: "asc" }],
    select: {
      id: true, username: true, fullName: true, status: true, createdAt: true, lastLoginAt: true,
      role: { select: { key: true, label: true } },
      sessions: {
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { lastSeenAt: "desc" },
        select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true, userAgent: true },
      },
    },
  });
  return {
    roles: SYSTEM_ROLES,
    users: users.map((user) => ({
      ...user,
      sessions: user.sessions.map((session) => ({ ...session })),
    })),
  };
}

export async function createManagedUser(actor: AuthenticatedUser, input: unknown) {
  const parsed = createManagedUserSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Informations du compte invalides.");
  const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
  return prisma.$transaction(async (tx) => {
    const role = await tx.role.findUnique({ where: { key: parsed.data.roleKey } });
    if (!role) throw new Error("Rôle introuvable. Relancez l’initialisation des rôles.");
    const user = await tx.user.create({
      data: { fullName: parsed.data.fullName, username: parsed.data.username, passwordHash, roleId: role.id },
      select: { id: true, username: true, fullName: true, status: true },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "USER_CREATED", entityType: "User", entityId: user.id, afterState: { username: user.username, roleKey: role.key } },
    });
    return { id: user.id };
  });
}

export async function updateManagedUser(actor: AuthenticatedUser, userId: string, input: unknown) {
  const parsed = updateManagedUserSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Modification de compte invalide.");
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw\`SELECT pg_advisory_xact_lock(741290441::bigint)\`;
    const target = await tx.user.findUnique({ where: { id: userId }, include: { role: true } });
    if (!target) throw new Error("Compte introuvable.");
    if (target.id === actor.id && (parsed.data.action === "DISABLE" || (parsed.data.action === "ROLE" && parsed.data.roleKey !== "ADMINISTRATOR"))) {
      throw new Error("Vous ne pouvez pas désactiver ou retirer vos propres droits d’administration.");
    }
    const nextRoleKey = parsed.data.action === "ROLE" ? parsed.data.roleKey : target.role.key;
    const removesActiveAdmin = target.status === "ACTIVE" && target.role.key === "ADMINISTRATOR" &&
      (parsed.data.action === "DISABLE" || nextRoleKey !== "ADMINISTRATOR");
    if (removesActiveAdmin) {
      const activeAdmins = await tx.user.count({ where: { status: "ACTIVE", role: { key: "ADMINISTRATOR" } } });
      if (activeAdmins <= 1) throw new Error("Impossible de désactiver ou rétrograder la dernière administratrice active.");
    }
    const role = parsed.data.action === "ROLE"
      ? await tx.role.findUnique({ where: { key: parsed.data.roleKey } })
      : target.role;
    if (!role) throw new Error("Rôle introuvable.");
    const updated = await tx.user.update({
      where: { id: userId },
      data: {
        status: parsed.data.action === "DISABLE" ? "DISABLED" : parsed.data.action === "ENABLE" ? "ACTIVE" : target.status,
        roleId: role.id,
        disabledAt: parsed.data.action === "DISABLE" ? new Date() : parsed.data.action === "ENABLE" ? null : target.disabledAt,
      },
    });
    if (parsed.data.action === "DISABLE") {
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "USER_UPDATED", entityType: "User", entityId: userId, beforeState: { status: target.status, roleKey: target.role.key }, afterState: { status: updated.status, roleKey: role.key } },
    });
    return { id: updated.id, status: updated.status, roleKey: role.key };
  });
}

export async function resetManagedPassword(actor: AuthenticatedUser, userId: string, input: unknown) {
  const parsed = resetManagedPasswordSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Nouveau mot de passe invalide.");
  const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new Error("Compte introuvable.");
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "USER_PASSWORD_RESET", entityType: "User", entityId: userId },
    });
    return { success: true };
  });
}

export async function revokeManagedSessions(actor: AuthenticatedUser, userId: string) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new Error("Compte introuvable.");
    const result = await tx.session.updateMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "USER_SESSIONS_REVOKED", entityType: "User", entityId: userId, afterState: { revokedCount: result.count } },
    });
    return { revokedCount: result.count };
  });
}
