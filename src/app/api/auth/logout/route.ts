import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth-constants";
import { getAppUrl, isSameOrigin } from "@/server/auth/env";
import { revokeSession } from "@/server/auth/session";

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return new NextResponse("Origine de requête non autorisée.", {
      status: 403,
    });
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await revokeSession(token);
  }

  const appUrl = getAppUrl();
  const response = NextResponse.redirect(
    new URL("/login?status=logout", appUrl),
    { status: 303 },
  );

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: appUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });

  return response;
}
