import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { adjustStock, listStockOverview, receiveStock } from "@/server/services/stock-service";

export async function GET() {
  try {
    const actor = await requireApiPermission("stock:read");
    const canViewCost = actor.permissions.includes("products:cost:read");
    return NextResponse.json(await listStockOverview(canViewCost));
  } catch (error) {
    return stockError(error);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  }
  try {
    const actor = await requireApiPermission("stock:manage");
    const body: unknown = await request.json();
    if (typeof body === "object" && body !== null && "items" in body) {
      return NextResponse.json(await receiveStock(actor, body), { status: 201 });
    }
    return NextResponse.json(await adjustStock(actor, body), { status: 201 });
  } catch (error) {
    return stockError(error);
  }
}

function stockError(error: unknown): NextResponse {
  if (typeof error === "object" && error !== null && "name" in error) {
    if (error.name === "AuthenticationRequiredError") {
      return NextResponse.json({ error: "Session requise." }, { status: 401 });
    }
    if (error.name === "AuthorizationDeniedError") {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }
  }
  const message = error instanceof Error ? error.message : "Impossible de traiter le stock.";
  const status = /introuvable|insuffisant|négatif|invalide|obligatoire|ajoutez/i.test(message) ? 400 : 500;
  return NextResponse.json({ error: message }, { status });
}
