import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth-constants";
import { authenticateCredentials } from "@/server/auth/credentials";
import { getAppUrl, isSameOrigin } from "@/server/auth/env";

function redirectToLogin(error?: string): NextResponse {
  const url = new URL("/login", getAppUrl());

  if (error) {
    url.searchParams.set("error", error);
  }

  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return new NextResponse("Origine de requête non autorisée.", {
      status: 403,
    });
  }

  const formData = await request.formData();
  const session = await authenticateCredentials({
    username: formData.get("username"),
    password: formData.get("password"),
  }, {
    userAgent: request.headers.get("user-agent"),
  });

  if (!session) {
    return redirectToLogin("invalid");
  }

  const appUrl = getAppUrl();
  const response = NextResponse.redirect(new URL("/app", appUrl), {
    status: 303,
  });

  response.cookies.set(SESSION_COOKIE_NAME, session.token, {
    httpOnly: true,
    secure: appUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    expires: session.expiresAt,
  });

  return response;
}
