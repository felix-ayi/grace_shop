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
    const status = /session requise/i.test(message) ? 401 : /permission refusée/i.test(message) ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
