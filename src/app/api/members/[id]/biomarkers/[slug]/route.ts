import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canAccessMember } from "@/lib/member-access";
import {
  getBiomarkerBySlug,
  getReadingsForBiomarker,
  getReferenceRanges,
  getUserProfile,
} from "@/lib/queries";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; slug: string }> }
) {
  const { id: memberId, slug } = await context.params;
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

  const biomarker = await getBiomarkerBySlug(supabase, slug);
  if (!biomarker) {
    return NextResponse.json({ error: "Biomarker not found" }, { status: 404 });
  }

  const [readings, profile] = await Promise.all([
    getReadingsForBiomarker(supabase, memberId, biomarker.id),
    getUserProfile(supabase, memberId),
  ]);

  const ranges = await getReferenceRanges(supabase, biomarker.id, profile?.sex ?? null);

  return NextResponse.json({
    memberId,
    biomarker,
    readings,
    referenceRanges: ranges,
  });
}
