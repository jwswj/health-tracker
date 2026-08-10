import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createUserWithProfile, findUserByEmail } from "@/lib/auth/account";
import { hashPassword } from "@/lib/auth/password";
import { createSession, sessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth/session";

type SignUpPayload = {
  email?: string;
  password?: string;
  fullName?: string;
};

export async function POST(request: NextRequest) {
  const { email, password, fullName } = (await request.json()) as SignUpPayload;

  if (!email || !password || password.length < 6) {
    return NextResponse.json(
      { error: "email and password (min 6 chars) are required" },
      { status: 400 }
    );
  }

  try {
    const db = await getDb();

    const existing = await findUserByEmail(db, email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 }
      );
    }

    const user = await createUserWithProfile(db, {
      email,
      passwordHash: await hashPassword(password),
      fullName: fullName ?? null,
      emailConfirmed: true,
    });

    const session = await createSession(db, user.id);

    const response = NextResponse.json({ userId: user.id, created: true });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      session.token,
      sessionCookieOptions(session.expiresAt)
    );
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sign up failed" },
      { status: 500 }
    );
  }
}
