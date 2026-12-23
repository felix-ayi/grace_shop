import "server-only";
import { z } from "zod";

export function getAppUrl(): URL {
  const parsed = z.string().url().safeParse(process.env.APP_URL);

  if (!parsed.success) {
    throw new Error("APP_URL doit contenir l’URL publique de l’application.");
  }

  const appUrl = new URL(parsed.data);

  if (
    (appUrl.protocol !== "https:" && appUrl.protocol !== "http:") ||
    (process.env.NODE_ENV === "production" && appUrl.protocol !== "https:")
  ) {
    throw new Error("APP_URL doit utiliser HTTPS en production.");
  }

  return appUrl;
}

export function getAuthSecret(): Buffer {
  const secret = process.env.AUTH_SECRET;

  if (
    !secret ||
    secret.startsWith("replace-") ||
    Buffer.byteLength(secret, "utf8") < 32
  ) {
    throw new Error(
      "AUTH_SECRET doit être un secret aléatoire d’au moins 32 octets.",
    );
  }

  return Buffer.from(secret, "utf8");
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");

  if (!origin) {
    return false;
  }

  let originUrl: URL;

  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }

  return (
    originUrl.origin === getAppUrl().origin &&
    request.headers.get("sec-fetch-site") !== "cross-site"
  );
}
