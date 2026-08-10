import type { D1Database } from "@cloudflare/workers-types";

// Note: keep this module dependency-free (types only) — it is imported by
// src/middleware.ts, which runs in the edge middleware bundle.
export const SESSION_COOKIE_NAME = "session";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000; // renew when < 15 days left

export type SessionUser = {
  id: string;
  email: string;
  full_name: string | null;
};

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}

export async function createSession(
  db: D1Database,
  userId: string
): Promise<{ token: string; expiresAt: Date }> {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const sessionId = await hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db
    .prepare(
      "INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)"
    )
    .bind(sessionId, userId, expiresAt.toISOString(), new Date().toISOString())
    .run();

  return { token, expiresAt };
}

/**
 * Validates a session token. Returns the user when the session is live,
 * deleting expired sessions and sliding the expiry forward on active use.
 */
export async function validateSessionToken(
  db: D1Database,
  token: string
): Promise<{ user: SessionUser; expiresAt: Date; renewed: boolean } | null> {
  const sessionId = await hashToken(token);

  const row = await db
    .prepare(
      `SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.full_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ?1`
    )
    .bind(sessionId)
    .first<{
      session_id: string;
      expires_at: string;
      id: string;
      email: string;
      full_name: string | null;
    }>();

  if (!row) return null;

  let expiresAt = new Date(row.expires_at);
  if (expiresAt.getTime() <= Date.now()) {
    await db.prepare("DELETE FROM sessions WHERE id = ?1").bind(sessionId).run();
    return null;
  }

  let renewed = false;
  if (expiresAt.getTime() - Date.now() < SESSION_RENEW_THRESHOLD_MS) {
    expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await db
      .prepare("UPDATE sessions SET expires_at = ?1 WHERE id = ?2")
      .bind(expiresAt.toISOString(), sessionId)
      .run();
    renewed = true;
  }

  return {
    user: { id: row.id, email: row.email, full_name: row.full_name },
    expiresAt,
    renewed,
  };
}

export async function invalidateSession(
  db: D1Database,
  token: string
): Promise<void> {
  const sessionId = await hashToken(token);
  await db.prepare("DELETE FROM sessions WHERE id = ?1").bind(sessionId).run();
}
