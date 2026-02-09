import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getConnectorAdapter } from "@/lib/connectors";
import { canManageMember } from "@/lib/member-access";
import { mapBiomarkerName } from "@/lib/biomarker-mapper";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const adapter = getConnectorAdapter(provider);

  if (!adapter) {
    return NextResponse.json({ error: "Unsupported connector provider" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    memberId?: string;
    connectionId?: string;
    idempotencyKey?: string;
  };

  const memberId = body.memberId ?? user.id;
  if (!body.connectionId) {
    return NextResponse.json({ error: "connectionId is required" }, { status: 400 });
  }

  const canManage = await canManageMember(supabase, user.id, memberId);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: connection, error: connectionError } = await supabase
    .from("source_connections")
    .select("*")
    .eq("id", body.connectionId)
    .eq("user_id", memberId)
    .eq("provider", adapter.provider)
    .single();

  if (connectionError || !connection) {
    return NextResponse.json({ error: "Connection not found" }, { status: 404 });
  }

  const idempotencyKey = body.idempotencyKey ?? `${adapter.provider}:${crypto.randomUUID()}`;

  const { data: syncRun, error: runError } = await supabase
    .from("sync_runs")
    .insert({
      connection_id: connection.id,
      user_id: memberId,
      provider: adapter.provider,
      idempotency_key: idempotencyKey,
      status: "running",
    })
    .select()
    .single();

  if (runError) {
    if (runError.code === "23505") {
      const { data: existingRun } = await supabase
        .from("sync_runs")
        .select("*")
        .eq("connection_id", connection.id)
        .eq("idempotency_key", idempotencyKey)
        .single();

      return NextResponse.json({
        status: "duplicate",
        syncRun: existingRun,
      });
    }

    return NextResponse.json({ error: `Failed to start sync run: ${runError.message}` }, { status: 500 });
  }

  try {
    const result = await adapter.sync({
      userId: memberId,
      connectionId: connection.id,
      cursor: connection.cursor,
      idempotencyKey,
    });

    const mapped = result.observations
      .map((observation) => ({
        ...observation,
        mappedSlug: observation.biomarkerSlug || mapBiomarkerName(observation.biomarkerSlug),
      }))
      .filter((observation) => observation.mappedSlug);

    const uniqueSlugs = [...new Set(mapped.map((observation) => observation.mappedSlug!))];

    let insertedCount = 0;
    if (uniqueSlugs.length > 0) {
      const { data: types } = await supabase
        .from("biomarker_types")
        .select("id, slug")
        .in("slug", uniqueSlugs);

      const slugToTypeId = new Map(types?.map((type) => [type.slug, type.id]) ?? []);

      const rows = mapped
        .map((observation) => ({
          user_id: memberId,
          biomarker_type_id: slugToTypeId.get(observation.mappedSlug!),
          value: observation.value,
          unit: observation.unit,
          recorded_at: observation.recordedAt,
          source: "fhir" as const,
        }))
        .filter((row) => row.biomarker_type_id);

      if (rows.length > 0) {
        const { data: inserted, error: insertError } = await supabase
          .from("biomarker_readings")
          .insert(rows)
          .select("id");

        if (insertError) {
          throw new Error(insertError.message);
        }

        insertedCount = inserted?.length ?? 0;
      }
    }

    await supabase
      .from("source_connections")
      .update({
        cursor: result.nextCursor ?? connection.cursor,
        last_synced_at: new Date().toISOString(),
      })
      .eq("id", connection.id);

    await supabase
      .from("sync_runs")
      .update({
        status: "completed",
        records_fetched: result.recordsFetched,
        records_upserted: insertedCount,
        finished_at: new Date().toISOString(),
      })
      .eq("id", syncRun.id);

    return NextResponse.json({
      status: "completed",
      syncRunId: syncRun.id,
      recordsFetched: result.recordsFetched,
      recordsUpserted: insertedCount,
      nextCursor: result.nextCursor ?? null,
    });
  } catch (error) {
    await supabase
      .from("sync_runs")
      .update({
        status: "failed",
        error_message: error instanceof Error ? error.message : "Sync failed",
        finished_at: new Date().toISOString(),
      })
      .eq("id", syncRun.id);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 500 }
    );
  }
}
