import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  validateSessionToken,
  type SessionUser,
} from "@/lib/auth/session";

/**
 * Returns the authenticated user for the current request, or null.
 *
 * Replaces `supabase.auth.getUser()`: reads the session cookie and validates
 * it against the sessions table in D1.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = await getDb();
  const session = await validateSessionToken(db, token);
  return session?.user ?? null;
}
