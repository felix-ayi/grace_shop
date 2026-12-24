import { NextResponse } from "next/server";
import { requireApiPermission } from "@/server/auth/dal";
import { refreshMobilePayment } from "@/server/services/mobile-payment-service";

type Context = { params: Promise<{ intentId: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const actor = await requireApiPermission("sales:create");
    const { intentId } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(intentId)) return NextResponse.json({ error: "Référence invalide." }, { status: 400 });
    return NextResponse.json(await refreshMobilePayment(actor, intentId));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de vérifier le paiement mobile.";
    const errorName = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "";
    const status = errorName === "AuthenticationRequiredError" ? 401 : errorName === "AuthorizationDeniedError" ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
