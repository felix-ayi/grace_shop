import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { createExpense, listExpenses } from "@/server/services/expense-service";

export async function GET() {
  try {
    await requireApiPermission("expenses:read");
    return NextResponse.json(await listExpenses());
  } catch (error) {
    return apiError(error);
  }
}
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  try {
    const actor = await requireApiPermission("expenses:create");
    return NextResponse.json(await createExpense(actor, await request.json()), { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
function apiError(error: unknown) {
  if (typeof error === "object" && error !== null && "name" in error) {
    if (error.name === "AuthenticationRequiredError") return NextResponse.json({ error: "Session requise." }, { status: 401 });
    if (error.name === "AuthorizationDeniedError") return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const message = error instanceof Error ? error.message : "Impossible de traiter la dépense.";
  const status = /invalide|introuvable|supérieur|obligatoire|clôturée/i.test(message) ? 400 : 500;
  return NextResponse.json({ error: message }, { status });
}
