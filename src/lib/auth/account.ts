import type { D1Database } from "@cloudflare/workers-types";
import { newId, nowIso } from "@/lib/db";

export type UserRow = {
  id: string;
  email: string;
  password_hash: string | null;
  full_name: string | null;
  google_id: string | null;
  email_confirmed_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function findUserByEmail(
  db: D1Database,
  email: string
): Promise<UserRow | null> {
  return db
    .prepare("SELECT * FROM users WHERE email = ?1 COLLATE NOCASE")
    .bind(email.trim().toLowerCase())
    .first<UserRow>();
}

export async function findUserByGoogleId(
  db: D1Database,
  googleId: string
): Promise<UserRow | null> {
  return db
    .prepare("SELECT * FROM users WHERE google_id = ?1")
    .bind(googleId)
    .first<UserRow>();
}

export type CreateUserInput = {
  email: string;
  passwordHash?: string | null;
  fullName?: string | null;
  googleId?: string | null;
  emailConfirmed?: boolean;
};

/**
 * Creates a user with its profile and a default household where the user is
 * admin. Mirrors the former Supabase `handle_new_user` trigger plus the
 * household backfill from migration 00010.
 */
export async function createUserWithProfile(
  db: D1Database,
  input: CreateUserInput
): Promise<UserRow> {
  const userId = newId();
  const householdId = newId();
  const now = nowIso();
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName?.trim() || null;
  const householdName = fullName || "My Household";

  await db.batch([
    db
      .prepare(
        `INSERT INTO users (id, email, password_hash, full_name, google_id, email_confirmed_at, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)`
      )
      .bind(
        userId,
        email,
        input.passwordHash ?? null,
        fullName,
        input.googleId ?? null,
        input.emailConfirmed ? now : null,
        now
      ),
    db
      .prepare(
        `INSERT INTO profiles (id, full_name, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?3)`
      )
      .bind(userId, fullName, now),
    db
      .prepare(
        `INSERT INTO households (id, name, created_by, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?4)`
      )
      .bind(householdId, householdName, userId, now),
    db
      .prepare(
        `INSERT INTO household_members (household_id, user_id, role, invited_by, created_at)
         VALUES (?1, ?2, 'admin', ?2, ?3)`
      )
      .bind(householdId, userId, now),
  ]);

  const user = await db
    .prepare("SELECT * FROM users WHERE id = ?1")
    .bind(userId)
    .first<UserRow>();

  if (!user) throw new Error("Failed to create user");
  return user;
}

export async function updateUserPasswordHash(
  db: D1Database,
  userId: string,
  passwordHash: string
): Promise<void> {
  await db
    .prepare(
      "UPDATE users SET password_hash = ?1, updated_at = ?2 WHERE id = ?3"
    )
    .bind(passwordHash, nowIso(), userId)
    .run();
}

export async function linkGoogleAccount(
  db: D1Database,
  userId: string,
  googleId: string
): Promise<void> {
  await db
    .prepare(
      `UPDATE users
       SET google_id = ?1, email_confirmed_at = COALESCE(email_confirmed_at, ?2), updated_at = ?2
       WHERE id = ?3`
    )
    .bind(googleId, nowIso(), userId)
    .run();
}
