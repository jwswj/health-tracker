import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId } from "@/lib/db";
import { getConnectorAdapter } from "@/lib/connectors";
import { canManageMember } from "@/lib/member-access";

type SourceConnectionRow = {
  id: string;
  user_id: string;
  provider: string;
  cursor: string | null;
};

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const adapter = getConnectorAdapter(provider);

  if (!adapter) {
    return NextResponse.json({ error: "Unsupported connector provider" }, { status: 400 });
  }

  const user = await getCurrentUser();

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

  const db = await getDb();
  const canManage = await canManageMember(db, user.id, memberId);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const connection = await db
    .prepare(
      `SELECT id, user_id, provider, cursor
       FROM source_connections
       WHERE id = ?1 AND user_id = ?2 AND provider = ?3`
    )
    .bind(body.connectionId, memberId, adapter.provider)
    .first<SourceConnectionRow>();

  if (!connection) {
    return NextResponse.json({ error: "Connection not found" }, { status: 404 });
  }

  const idempotencyKey = body.idempotencyKey ?? `${adapter.provider}:${crypto.randomUUID()}`;
  const syncRunId = newId();

  try {
    await db
      .prepare(
        `INSERT INTO sync_runs (id, connection_id, user_id, provider, idempotency_key, status)
         VALUES (?1, ?2, ?3, ?4, ?5, 'running')`
      )
      .bind(syncRunId, connection.id, memberId, adapter.provider, idempotencyKey)
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";

    if (message.includes("UNIQUE constraint failed")) {
      const existingRun = await db
        .prepare(
          `SELECT * FROM sync_runs WHERE connection_id = ?1 AND idempotency_key = ?2`
        )
        .bind(connection.id, idempotencyKey)
        .first();

      return NextResponse.json({
        status: "duplicate",
        syncRun: existingRun,
      });
    }

    return NextResponse.json(
      { error: `Failed to start sync run: ${message}` },
      { status: 500 }
    );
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
        mappedSlug: observation.biomarkerSlug || null,
      }))
      .filter((observation) => observation.mappedSlug);

    const uniqueSlugs = [...new Set(mapped.map((observation) => observation.mappedSlug!))];

    let insertedCount = 0;
    if (uniqueSlugs.length > 0) {
      const placeholders = uniqueSlugs.map((_, index) => `?${index + 1}`).join(", ");
      const { results: types } = await db
        .prepare(`SELECT id, slug FROM biomarker_types WHERE slug IN (${placeholders})`)
        .bind(...uniqueSlugs)
        .all<{ id: string; slug: string }>();

      const slugToTypeId = new Map((types ?? []).map((type) => [type.slug, type.id]));

      const rows = mapped
        .map((observation) => ({
          user_id: memberId,
          biomarker_type_id: slugToTypeId.get(observation.mappedSlug!),
          value: observation.value,
          unit: observation.unit,
          recorded_at: observation.recordedAt,
        }))
        .filter(
          (row): row is typeof row & { biomarker_type_id: string } =>
            Boolean(row.biomarker_type_id)
        );

      if (rows.length > 0) {
        await db.batch(
          rows.map((row) =>
            db
              .prepare(
                `INSERT INTO biomarker_readings (
                   id, user_id, biomarker_type_id, value, unit, recorded_at, source
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'fhir')`
              )
              .bind(
                newId(),
                row.user_id,
                row.biomarker_type_id,
                row.value,
                row.unit,
                row.recorded_at
              )
          )
        );

        insertedCount = rows.length;
      }
    }

    await db
      .prepare(
        `UPDATE source_connections SET cursor = ?2, last_synced_at = ?3 WHERE id = ?1`
      )
      .bind(connection.id, result.nextCursor ?? connection.cursor, new Date().toISOString())
      .run();

    await db
      .prepare(
        `UPDATE sync_runs SET
           status = 'completed', records_fetched = ?2, records_upserted = ?3, finished_at = ?4
         WHERE id = ?1`
      )
      .bind(syncRunId, result.recordsFetched, insertedCount, new Date().toISOString())
      .run();

    return NextResponse.json({
      status: "completed",
      syncRunId,
      recordsFetched: result.recordsFetched,
      recordsUpserted: insertedCount,
      nextCursor: result.nextCursor ?? null,
    });
  } catch (error) {
    await db
      .prepare(
        `UPDATE sync_runs SET status = 'failed', error_message = ?2, finished_at = ?3 WHERE id = ?1`
      )
      .bind(
        syncRunId,
        error instanceof Error ? error.message : "Sync failed",
        new Date().toISOString()
      )
      .run();

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 500 }
    );
  }
}
