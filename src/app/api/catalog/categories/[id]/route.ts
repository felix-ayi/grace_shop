import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { updateCategory } from "@/server/services/catalog-service";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: "Origine de requête non autorisée." },
      { status: 403 },
    );
  }
  try {
    const actor = await requireApiPermission("products:manage");
    const { id } = await context.params;
    const category = await updateCategory(actor, id, await request.json());
    return NextResponse.json({ category });
  } catch (error) {
    return categoryError(error);
  }
}

function categoryError(error: unknown): NextResponse {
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
      { error: "Cette catégorie existe déjà." },
      { status: 409 },
    );
  }
  const message =
    error instanceof Error ? error.message : "Impossible de modifier la catégorie.";
  return NextResponse.json({ error: message }, { status: 400 });
}
