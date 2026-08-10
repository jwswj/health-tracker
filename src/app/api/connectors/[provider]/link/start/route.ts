import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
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
    redirectUri?: string;
    metadata?: Record<string, unknown>;
  };

  const memberId = body.memberId ?? user.id;
  const redirectUri = body.redirectUri;

  if (!redirectUri) {
    return NextResponse.json({ error: "redirectUri is required" }, { status: 400 });
  }

  const db = await getDb();
  const canManage = await canManageMember(db, user.id, memberId);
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
