import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { getCurrentUser } from "@/server/auth/session";
import { getRefundPageData, processRefund, requestRefund } from "@/server/services/refund-service";

export async function GET() {
  try {
    let actor;
    try { actor = await requireApiPermission("sales:refund:request"); }
    catch { actor = await requireApiPermission("sales:refund:process"); }
    return NextResponse.json(await getRefundPageData(actor, actor.permissions.includes("sales:read:all")));
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  try {
    const actor = await getCurrentUser();
    if (!actor) return NextResponse.json({ error: "Session requise." }, { status: 401 });
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || !("action" in body)) {
      return NextResponse.json({ error: "Action invalide." }, { status: 400 });
    }
    if (body.action === "REQUEST") {
      await requireApiPermission("sales:refund:request");
      return NextResponse.json(await requestRefund(actor, body), { status: 201 });
    }
    if (body.action === "PROCESS") {
      await requireApiPermission("sales:refund:process");
      return NextResponse.json(await processRefund(actor, body), { status: 200 });
    }
    return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  } catch (error) { return apiError(error); }
}

function apiError(error: unknown) {
  if (typeof error === "object" && error !== null && "name" in error) {
    if (error.name === "AuthenticationRequiredError") return NextResponse.json({ error: "Session requise." }, { status: 401 });
    if (error.name === "AuthorizationDeniedError") return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const message = error instanceof Error ? error.message : "Impossible de traiter le remboursement.";
  const status = /introuvable|invalide|dépasse|quantité|déjà été|accessible|article|remboursable|solde|clôturée/i.test(message) ? 400 : 500;
  return NextResponse.json({ error: message }, { status });
}
