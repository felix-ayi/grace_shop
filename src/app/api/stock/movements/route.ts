import { NextResponse } from "next/server";
import { requireApiPermission } from "@/server/auth/dal";
import { listStockMovements } from "@/server/services/stock-service";

export async function GET() {
  try {
    await requireApiPermission("stock:read");
    return NextResponse.json({ movements: await listStockMovements() });
  } catch (error) {
    return stockError(error);
  }
}

function stockError(error: unknown): NextResponse {
  if (error instanceof Error && error.name === "AuthenticationRequiredError") {
    return NextResponse.json({ error: "Session requise." }, { status: 401 });
  }
  if (error instanceof Error && error.name === "AuthorizationDeniedError") {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  return NextResponse.json(
    { error: error instanceof Error ? error.message : "Impossible de charger le stock." },
    { status: 400 },
  );
}
