import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb, newId } from "@/lib/db";
import { getConnectorAdapter } from "@/lib/connectors";
import { canManageMember } from "@/lib/member-access";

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
    code?: string;
    state?: string;
    metadata?: Record<string, unknown>;
  };

  const memberId = body.memberId ?? user.id;

  if (!body.code) {
    return NextResponse.json({ error: "code is required" }, { status: 400 });
  }

  const db = await getDb();
  const canManage = await canManageMember(db, user.id, memberId);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const callback = await adapter.handleCallback({
    userId: memberId,
    code: body.code,
    state: body.state,
    metadata: body.metadata,
  });

  try {
    const connection = await db
      .prepare(
        `INSERT INTO source_connections (
           id, user_id, provider, external_account_id,
           encrypted_access_token, encrypted_refresh_token, status, metadata
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'active', ?7)
         ON CONFLICT (user_id, provider, external_account_id) DO UPDATE SET
           encrypted_access_token = excluded.encrypted_access_token,
           encrypted_refresh_token = excluded.encrypted_refresh_token,
           status = 'active',
           metadata = excluded.metadata
         RETURNING *`
      )
      .bind(
        newId(),
        memberId,
        adapter.provider,
        callback.externalAccountId,
        callback.encryptedAccessToken,
        callback.encryptedRefreshToken,
        JSON.stringify(callback.metadata ?? {})
      )
      .first();

    return NextResponse.json({
      provider: adapter.provider,
      connection,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: `Failed to persist connector link: ${error instanceof Error ? error.message : "unknown error"}`,
      },
      { status: 500 }
    );
  }
}
