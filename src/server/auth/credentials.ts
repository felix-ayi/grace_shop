import "server-only";
import { createHmac } from "node:crypto";
import argon2 from "argon2";
import { loginCredentialsSchema } from "@/lib/auth-validation";
import { prisma } from "../db";
import { getAuthSecret } from "./env";
import {
  createSessionToken,
  hashSessionToken,
  sessionExpiry,
} from "./session";

const UNKNOWN_ACCOUNT_KEY = "__unknown_account__";
const THROTTLE_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_WINDOW = 5;
const dummyPasswordHash = argon2.hash(
  createSessionToken(),
  { type: argon2.argon2id },
);

type ThrottleState = {
  blockedUntil: Date | null;
};

function throttleKey(username: string): string {
  return createHmac("sha256", getAuthSecret())
    .update(`login:${username}`, "utf8")
    .digest("hex");
}

async function registerAttempt(keyHash: string): Promise<boolean> {
  const now = new Date();
  const windowThreshold = new Date(now.getTime() - THROTTLE_WINDOW_MS);
  const blockedUntil = new Date(now.getTime() + THROTTLE_WINDOW_MS);

  const rows = await prisma.$queryRaw<ThrottleState[]>`
    INSERT INTO "LoginThrottle" ("keyHash", "windowStartedAt", "updatedAt")
    VALUES (${keyHash}, ${now}, ${now})
    ON CONFLICT ("keyHash") DO UPDATE SET
      "attempts" = CASE
        WHEN "LoginThrottle"."blockedUntil" > ${now}
          THEN "LoginThrottle"."attempts"
        WHEN "LoginThrottle"."windowStartedAt" <= ${windowThreshold}
          THEN 1
        ELSE "LoginThrottle"."attempts" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "LoginThrottle"."blockedUntil" > ${now}
          THEN "LoginThrottle"."windowStartedAt"
        WHEN "LoginThrottle"."windowStartedAt" <= ${windowThreshold}
          THEN ${now}
        ELSE "LoginThrottle"."windowStartedAt"
      END,
      "blockedUntil" = CASE
        WHEN "LoginThrottle"."blockedUntil" > ${now}
          THEN "LoginThrottle"."blockedUntil"
        WHEN "LoginThrottle"."windowStartedAt" <= ${windowThreshold}
          THEN NULL
        WHEN "LoginThrottle"."attempts" >= ${MAX_ATTEMPTS_PER_WINDOW}
          THEN ${blockedUntil}
        ELSE NULL
      END,
      "updatedAt" = ${now}
    RETURNING "blockedUntil"
  `;

  if (rows.length !== 1) {
    throw new Error("La limitation des tentatives de connexion a échoué.");
  }

  return rows[0].blockedUntil === null || rows[0].blockedUntil <= now;
}

export async function authenticateCredentials(
  rawCredentials: unknown,
  metadata?: { userAgent?: string | null },
): Promise<{ token: string; expiresAt: Date } | null> {
  const parsed = loginCredentialsSchema.safeParse(rawCredentials);

  if (!parsed.success) {
    return null;
  }

  const { username, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true, passwordHash: true, status: true },
  });
  const loginKey = user?.username ?? UNKNOWN_ACCOUNT_KEY;
  const keyHash = throttleKey(loginKey);

  if (!(await registerAttempt(keyHash))) {
    return null;
  }

  const passwordMatches = await argon2.verify(
    user?.passwordHash ?? (await dummyPasswordHash),
    password,
  );
  const isValidAccount = user?.status === "ACTIVE" && passwordMatches;

  if (!isValidAccount || !user) {
    await prisma.loginHistory.create({
      data: {
        userId: user?.id,
        attemptedIdentifier: username,
        succeeded: false,
        failureReason: !user
          ? "UNKNOWN_ACCOUNT"
          : user.status !== "ACTIVE"
            ? "ACCOUNT_DISABLED"
            : "INVALID_CREDENTIALS",
      },
    });
    return null;
  }

  const token = createSessionToken();
  const expiresAt = sessionExpiry();
  const loggedInAt = new Date();

  const created = await prisma.$transaction(async (transaction) => {
    const activeUser = await transaction.user.updateMany({
      where: { id: user.id, status: "ACTIVE" },
      data: { lastLoginAt: loggedInAt },
    });

    if (activeUser.count !== 1) {
      await transaction.loginHistory.create({
        data: {
          userId: user.id,
          attemptedIdentifier: username,
          succeeded: false,
          failureReason: "ACCOUNT_DISABLED",
        },
      });
      return false;
    }

    await transaction.session.create({
      data: {
        userId: user.id,
        tokenHash: hashSessionToken(token),
        expiresAt,
        userAgent: metadata?.userAgent?.slice(0, 500) ?? null,
      },
    });
    await transaction.loginHistory.create({
      data: {
        userId: user.id,
        attemptedIdentifier: username,
        succeeded: true,
      },
    });
    await transaction.loginThrottle.deleteMany({ where: { keyHash } });

    return true;
  });

  return created ? { token, expiresAt } : null;
}
