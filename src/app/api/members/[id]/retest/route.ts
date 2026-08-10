import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId, nowIso } from "@/lib/db";
import { canAccessMember } from "@/lib/member-access";
import { getLatestReadings } from "@/lib/queries";
import { evaluateRetestRule } from "@/lib/retest-evaluator";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: memberId } = await context.params;
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const canAccess = await canAccessMember(db, user.id, memberId);
  if (!canAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [latestReadings, retestRules] = await Promise.all([
    getLatestReadings(db, memberId),
    db
      .prepare(
        `SELECT biomarker_type_id, interval_days, due_soon_window_days, reason
         FROM retest_rules
         WHERE user_id = ?1 AND active = 1`
      )
      .bind(memberId)
      .all<{
        biomarker_type_id: string;
        interval_days: number;
        due_soon_window_days: number;
        reason: string | null;
      }>(),
  ]);

  const now = new Date();
  const rulesByBiomarker = new Map(
    (retestRules.results ?? []).map((rule) => [rule.biomarker_type_id, rule])
  );

  const recommendations = latestReadings.map((reading) => {
    const override = rulesByBiomarker.get(reading.biomarker_type_id);
    const intervalDays = override?.interval_days ?? reading.retest_interval_days ?? 365;
    const dueSoonWindow = override?.due_soon_window_days ?? 30;
    const evaluated = evaluateRetestRule({
      lastRecordedAt: reading.recorded_at,
      intervalDays,
      dueSoonWindowDays: dueSoonWindow,
      now,
    });

    return {
      user_id: memberId,
      biomarker_type_id: reading.biomarker_type_id,
      latest_reading_id: reading.reading_id,
      due_at: evaluated.dueAt,
      status: evaluated.status,
      days_until_due: evaluated.daysUntilDue,
      reason: override?.reason ?? `Default ${intervalDays}-day cadence`,
      last_evaluated_at: now.toISOString(),
    };
  });

  if (recommendations.length > 0) {
    const createdAt = nowIso();
    await db.batch(
      recommendations.map((rec) =>
        db
          .prepare(
            `INSERT INTO retest_recommendations (
               id, user_id, biomarker_type_id, latest_reading_id, due_at,
               status, days_until_due, reason, last_evaluated_at, created_at, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10)
             ON CONFLICT (user_id, biomarker_type_id) DO UPDATE SET
               latest_reading_id = excluded.latest_reading_id,
               due_at = excluded.due_at,
               status = excluded.status,
               days_until_due = excluded.days_until_due,
               reason = excluded.reason,
               last_evaluated_at = excluded.last_evaluated_at,
               updated_at = excluded.updated_at`
          )
          .bind(
            newId(),
            rec.user_id,
            rec.biomarker_type_id,
            rec.latest_reading_id,
            rec.due_at,
            rec.status,
            rec.days_until_due,
            rec.reason,
            rec.last_evaluated_at,
            createdAt
          )
      )
    );
  }

  return NextResponse.json({
    memberId,
    recommendations,
  });
}
