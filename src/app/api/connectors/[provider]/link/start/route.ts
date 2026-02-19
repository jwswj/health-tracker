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
    redirectUri?: string;
    metadata?: Record<string, unknown>;
  };

  const memberId = body.memberId ?? user.id;
  const redirectUri = body.redirectUri;

  if (!redirectUri) {
    return NextResponse.json({ error: "redirectUri is required" }, { status: 400 });
  }

  const canManage = await canManageMember(supabase, user.id, memberId);
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const link = await adapter.startLink({
    userId: memberId,
    redirectUri,
    metadata: body.metadata,
  });

  return NextResponse.json({
    provider: adapter.provider,
    ...link,
  });
}
