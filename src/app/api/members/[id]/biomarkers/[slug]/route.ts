import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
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
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const canAccess = await canAccessMember(db, user.id, memberId);
  if (!canAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const biomarker = await getBiomarkerBySlug(db, slug);
  if (!biomarker) {
    return NextResponse.json({ error: "Biomarker not found" }, { status: 404 });
  }

  const [readings, profile] = await Promise.all([
    getReadingsForBiomarker(db, memberId, biomarker.id),
    getUserProfile(db, memberId),
  ]);

  const ranges = await getReferenceRanges(db, biomarker.id, profile?.sex ?? null);

  return NextResponse.json({
    memberId,
    biomarker,
    readings,
    referenceRanges: ranges,
  });
}
