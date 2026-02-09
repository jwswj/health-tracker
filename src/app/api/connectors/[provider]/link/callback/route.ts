import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  const canManage = await canManageMember(supabase, user.id, memberId);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const callback = await adapter.handleCallback({
    userId: memberId,
    code: body.code,
    state: body.state,
    metadata: body.metadata,
  });

  const { data: connection, error: connectionError } = await supabase
    .from("source_connections")
    .upsert(
      {
        user_id: memberId,
        provider: adapter.provider,
        external_account_id: callback.externalAccountId,
        encrypted_access_token: callback.encryptedAccessToken,
        encrypted_refresh_token: callback.encryptedRefreshToken,
        status: "active",
        metadata: callback.metadata ?? {},
      },
      { onConflict: "user_id,provider,external_account_id" }
    )
    .select()
    .single();

  if (connectionError) {
    return NextResponse.json(
      { error: `Failed to persist connector link: ${connectionError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    provider: adapter.provider,
    connection,
  });
}
