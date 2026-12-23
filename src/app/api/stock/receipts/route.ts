import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { createStockReceipt } from "@/server/services/stock-service";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  }

  try {
    const actor = await requireApiPermission("stock:manage");
    const receipt = await createStockReceipt(actor, await request.json());
    return NextResponse.json({ receipt }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "AuthenticationRequiredError") {
      return NextResponse.json({ error: "Session requise." }, { status: 401 });
    }
    if (error instanceof Error && error.name === "AuthorizationDeniedError") {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Impossible d’enregistrer la réception." },
      { status: 400 },
    );
  }
}
