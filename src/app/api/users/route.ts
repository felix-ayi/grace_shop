import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { createManagedUser, listManagedUsers } from "@/server/services/user-service";

export async function GET() {
  try {
    await requireApiPermission("users:manage");
    return NextResponse.json(await listManagedUsers());
  } catch (error) { return apiError(error); }
}
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  try {
    const actor = await requireApiPermission("users:manage");
    return NextResponse.json(await createManagedUser(actor, await request.json()), { status: 201 });
  } catch (error) { return apiError(error); }
}
function apiError(error: unknown) {
  if (typeof error === "object" && error !== null && "name" in error) {
    if (error.name === "AuthenticationRequiredError") return NextResponse.json({ error: "Session requise." }, { status: 401 });
    if (error.name === "AuthorizationDeniedError") return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    if ("code" in error && error.code === "P2002") return NextResponse.json({ error: "Cet identifiant est déjà utilisé." }, { status: 409 });
  }
  const message = error instanceof Error ? error.message : "Impossible de gérer les comptes.";
  const status = /invalide|introuvable|au moins|ne peut|doit|obligatoire|rôle/i.test(message) ? 400 : 500;
  return NextResponse.json({ error: message }, { status });
}
