import { NextResponse } from "next/server";
import { requireApiPermission } from "@/server/auth/dal";
import { exportReportCsv } from "@/server/services/report-service";

export async function GET(request: Request) {
  try {
    const actor = await requireApiPermission("reports:read:own").catch(async () => {
      return requireApiPermission("reports:read:partial").catch(() => requireApiPermission("reports:read:full"));
    });
    const url = new URL(request.url);
    const csv = await exportReportCsv(actor, url.searchParams.get("start") ?? undefined, url.searchParams.get("end") ?? undefined);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="rapport-la-grace-shop.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "name" in error) {
      if (error.name === "AuthenticationRequiredError") return NextResponse.json({ error: "Session requise." }, { status: 401 });
      if (error.name === "AuthorizationDeniedError") return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }
    const message = error instanceof Error ? error.message : "Export impossible.";
    return NextResponse.json({ error: message }, { status: /invalide|dépasser|précéder/i.test(message) ? 400 : 500 });
  }
}
