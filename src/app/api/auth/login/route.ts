import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { findUserByEmail, updateUserPasswordHash } from "@/lib/auth/account";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, sessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth/session";

type LoginPayload = {
  email?: string;
  password?: string;
};

export async function POST(request: NextRequest) {
  const { email, password } = (await request.json()) as LoginPayload;

  if (!email || !password) {
    return NextResponse.json(
      { error: "email and password are required" },
      { status: 400 }
    );
  }

  const db = await getDb();
  const user = await findUserByEmail(db, email);

  if (!user || !user.password_hash) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  const verification = await verifyPassword(password, user.password_hash);
  if (!verification.valid) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  // Transparently upgrade legacy (Supabase bcrypt) hashes to PBKDF2.
  if (verification.needsRehash) {
    await updateUserPasswordHash(db, user.id, await hashPassword(password));
  }

  const session = await createSession(db, user.id);

  const response = NextResponse.json({ userId: user.id });
  response.cookies.set(
    SESSION_COOKIE_NAME,
    session.token,
    sessionCookieOptions(session.expiresAt)
  );
  return response;
}
