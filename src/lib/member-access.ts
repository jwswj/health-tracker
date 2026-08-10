import type { D1Database } from "@cloudflare/workers-types";

/**
 * Household-based access control. These checks replace the former Postgres
 * RLS policies (`can_access_member_profile` / `can_manage_member_profile`):
 * every route that reads or writes another member's data must call them
 * explicitly before touching the database.
 */

/** True when the requester shares a household with the member (or is the member). */
export async function canAccessMember(
  db: D1Database,
  requesterId: string,
  memberId: string
): Promise<boolean> {
  if (requesterId === memberId) return true;

  const row = await db
    .prepare(
      `SELECT 1 AS ok
       FROM household_members me
       JOIN household_members target ON target.household_id = me.household_id
       WHERE me.user_id = ?1 AND target.user_id = ?2
       LIMIT 1`
    )
    .bind(requesterId, memberId)
    .first<{ ok: number }>();

  return Boolean(row);
}

/** True when the requester is the member, or a household admin of the member. */
export async function canManageMember(
  db: D1Database,
  requesterId: string,
  memberId: string
): Promise<boolean> {
  if (requesterId === memberId) return true;

  const row = await db
    .prepare(
      `SELECT 1 AS ok
       FROM household_members me
       JOIN household_members target ON target.household_id = me.household_id
       WHERE me.user_id = ?1 AND me.role = 'admin' AND target.user_id = ?2
       LIMIT 1`
    )
    .bind(requesterId, memberId)
    .first<{ ok: number }>();

  return Boolean(row);
}
