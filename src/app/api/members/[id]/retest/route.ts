import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canAccessMember } from "@/lib/member-access";
import { getLatestReadings } from "@/lib/queries";
import { evaluateRetestRule } from "@/lib/retest-evaluator";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: memberId } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const canAccess = await canAccessMember(supabase, user.id, memberId);
  if (!canAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [latestReadings, retestRulesResponse] = await Promise.all([
    getLatestReadings(supabase, memberId),
    supabase
      .from("retest_rules")
      .select("biomarker_type_id, interval_days, due_soon_window_days, reason")
      .eq("user_id", memberId)
      .eq("active", true),
  ]);

  if (retestRulesResponse.error) {
    return NextResponse.json({ error: retestRulesResponse.error.message }, { status: 500 });
  }

  const now = new Date();
  const rulesByBiomarker = new Map(
    (retestRulesResponse.data ?? []).map((rule) => [rule.biomarker_type_id, rule])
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
    await supabase.from("retest_recommendations").upsert(recommendations, {
      onConflict: "user_id,biomarker_type_id",
      ignoreDuplicates: false,
    });
  }

  return NextResponse.json({
    memberId,
    recommendations,
  });
}
