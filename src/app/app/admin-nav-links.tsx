import { hasPermission } from "@/server/auth/permission-catalog";
import { getCurrentUser } from "@/server/auth/session";

export default async function AdminNavLinks() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <>
      {hasPermission(user.permissions, "users:manage") ? <a href="/app/users">Équipe</a> : null}
      {hasPermission(user.permissions, "settings:manage") ? <a href="/app/settings">Paramètres</a> : null}
      {hasPermission(user.permissions, "audit:read") ? <a href="/app/audit">Audit</a> : null}
    </>
  );
}
