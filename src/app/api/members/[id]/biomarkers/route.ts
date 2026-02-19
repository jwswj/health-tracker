import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canAccessMember } from "@/lib/member-access";
import { getLatestReadings } from "@/lib/queries";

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

  const readings = await getLatestReadings(supabase, memberId);
  return NextResponse.json({ memberId, readings });
}
