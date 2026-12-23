import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission, AuthorizationDeniedError } from "@/server/auth/dal";
import { checkoutSale, listRecentSales } from "@/server/services/sales-service";

export async function GET() {
  try {
    const actor = await requireApiPermission("sales:read:own");
    const canReadAll = actor.permissions.includes("sales:read:all");
    return NextResponse.json(await listRecentSales(50, canReadAll ? undefined : actor.id));
  } catch (error) {
    if (error instanceof AuthorizationDeniedError) {
      try {
        await requireApiPermission("sales:read:all");
        return NextResponse.json(await listRecentSales(50));
      } catch (nested) {
        return apiError(nested);
      }
    }
    return apiError(error);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  }
  try {
    const actor = await requireApiPermission("sales:create");
    const body: unknown = await request.json();
    return NextResponse.json(await checkoutSale(actor, body), { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

function apiError(error: unknown) {
  if (typeof error === "object" && error !== null && "name" in error) {
    if (error.name === "AuthenticationRequiredError") return NextResponse.json({ error: "Session requise." }, { status: 401 });
    if (error.name === "AuthorizationDeniedError") return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const message = error instanceof Error ? error.message : "Impossible de traiter la vente.";
  const status = /insuffisant|disponible|remise|panier|paiement|montant|quantité|autorisé|initialisés|supérieur|invalide|session|journée|clôturée/i.test(message) ? 400 : 500;
  return NextResponse.json({ error: message }, { status });
}
