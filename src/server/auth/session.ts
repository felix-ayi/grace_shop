import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "@/lib/auth-constants";
import { prisma } from "../db";

const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export type AuthenticatedUser = {
  id: string;
  username: string;
  fullName: string;
  roleKey: string;
  permissions: string[];
};

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function createSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function sessionExpiry(from = new Date()): Date {
  return new Date(from.getTime() + SESSION_LIFETIME_MS);
}

export async function revokeSession(token: string): Promise<void> {
  await prisma.session.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export const getCurrentUser = cache(
  async (): Promise<AuthenticatedUser | null> => {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;

    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
      return null;
    }

    const session = await prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      select: {
        id: true,
        expiresAt: true,
        lastSeenAt: true,
        revokedAt: true,
        user: {
          select: {
            id: true,
            username: true,
            fullName: true,
            status: true,
            role: {
              select: {
                key: true,
                permissions: {
                  select: { permission: { select: { key: true } } },
                },
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      session.user.status !== "ACTIVE"
    ) {
      return null;
    }

    const now = new Date();
    if (!session.lastSeenAt || now.getTime() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
      const touched = await prisma.session.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { lastSeenAt: now },
      });
      if (touched.count !== 1) return null;
    }

    return {
      id: session.user.id,
      username: session.user.username,
      fullName: session.user.fullName,
      roleKey: session.user.role.key,
      permissions: session.user.role.permissions.map(
        ({ permission }) => permission.key,
      ),
    };
  },
);
