import { NextRequest, NextResponse } from "next/server";
import {
  buildGoogleAuthUrl,
  generateRandomToken,
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
  isGoogleOAuthConfigured,
} from "@/lib/auth/google";

export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=google_not_configured`);
  }

  const state = generateRandomToken();
  const codeVerifier = generateRandomToken();

  const authUrl = await buildGoogleAuthUrl({
    state,
    codeVerifier,
    redirectUri: `${origin}/api/auth/callback`,
  });

  const response = NextResponse.redirect(authUrl);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 10,
  };
  response.cookies.set(GOOGLE_STATE_COOKIE, state, cookieOptions);
  response.cookies.set(GOOGLE_VERIFIER_COOKIE, codeVerifier, cookieOptions);
  return response;
}
