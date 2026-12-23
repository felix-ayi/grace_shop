import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { createProduct, listCatalog } from "@/server/services/catalog-service";

export async function GET(request: Request) {
  try {
    await requireApiPermission("products:read");
    const url = new URL(request.url);
    const data = await listCatalog({
      q: url.searchParams.get("q") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      state: url.searchParams.get("state") ?? undefined,
      sort: url.searchParams.get("sort") ?? undefined,
      view: url.searchParams.get("view") ?? undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    return catalogError(error);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: "Origine de requête non autorisée." },
      { status: 403 },
    );
  }
  try {
    const actor = await requireApiPermission("products:manage");
    const product = await createProduct(actor, await request.json());
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return catalogError(error);
  }
}

function catalogError(error: unknown): NextResponse {
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AuthenticationRequiredError"
  ) {
    return NextResponse.json({ error: "Session requise." }, { status: 401 });
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AuthorizationDeniedError"
  ) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  ) {
    return NextResponse.json(
      { error: "Cette référence ou ce code-barres existe déjà." },
      { status: 409 },
    );
  }
  const message =
    error instanceof Error ? error.message : "Impossible de traiter le catalogue.";
  return NextResponse.json({ error: message }, { status: 400 });
}
