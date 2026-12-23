import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { cashSessionSchema } from "@/lib/cash-validation";
import { closeCashSession, getCashOverview, openCashSession } from "@/server/services/cash-service";

export async function GET() {
  try {
    const actor = await requireApiPermission("sales:create");
    return NextResponse.json(await getCashOverview(actor));
  } catch (error) {
    return apiError(error);
  }
}
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  try {
    const parsed = cashSessionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Données de caisse invalides." }, { status: 400 });
    }
    const body = parsed.data;
    if (body.action === "OPEN") {
      const actor = await requireApiPermission("sales:create");
      return NextResponse.json(await openCashSession(actor, body.openingFloat), { status: 201 });
    }
    let actor;
    try { actor = await requireApiPermission("cash:close"); }
    catch { actor = await requireApiPermission("cash:close:own"); }
    return NextResponse.json(await closeCashSession(actor, body), { status: 200 });
  } catch (error) {
    return apiError(error);
  }
}
function apiError(error: unknown) {
  if (typeof error === "object" && error !== null && "name" in error) {
    if (error.name === "AuthenticationRequiredError") return NextResponse.json({ error: "Session requise." }, { status: 401 });
    if (error.name === "AuthorizationDeniedError") return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const message = error instanceof Error ? error.message : "Impossible de traiter la caisse.";
  const status = /invalide|positif|ouverte|introuvable|obligatoire|clôturée|journée/i.test(message) ? 400 : 500;
  return NextResponse.json({ error: message }, { status });
}
