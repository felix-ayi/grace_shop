import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { startMobilePayment } from "@/server/services/mobile-payment-service";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  try {
    const actor = await requireApiPermission("sales:create");
    return NextResponse.json(await startMobilePayment(actor, await request.json()), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de démarrer le paiement mobile.";
    const errorName = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "";
    const status = errorName === "AuthenticationRequiredError" ? 401 : errorName === "AuthorizationDeniedError" ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
