import "server-only";
import { redirect } from "next/navigation";
import type { PermissionKey } from "./permission-catalog";
import { hasPermission } from "./permission-catalog";
import { getCurrentUser, type AuthenticatedUser } from "./session";

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("Une session active est requise.");
    this.name = "AuthenticationRequiredError";
  }
}

export class AuthorizationDeniedError extends Error {
  constructor(permission: PermissionKey) {
    super(`Permission refusée : ${permission}`);
    this.name = "AuthorizationDeniedError";
  }
}

export async function requireApiPermission(
  permission: PermissionKey,
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) {
    throw new AuthenticationRequiredError();
  }

  if (!hasPermission(user.permissions, permission)) {
    throw new AuthorizationDeniedError(permission);
  }

  return user;
}

export async function requirePagePermission(
  permission: PermissionKey,
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!hasPermission(user.permissions, permission)) {
    redirect("/forbidden");
  }

  return user;
}
