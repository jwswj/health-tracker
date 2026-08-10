import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import {
  getScreeningRecords,
  getUserProfile,
  getUserSmokingHistory,
  getUserSubstanceUse,
} from "@/lib/queries";
import {
  buildGlobalScreeningSchedule,
  getScreeningStatusLabel,
} from "@/lib/screening";
import { CompleteScreeningButton } from "@/components/screening/complete-screening-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function getStatusBadgeClass(status: "due-now" | "overdue" | "due-soon" | "upcoming") {
  switch (status) {
    case "overdue":
      return "border-[#ab5c62] bg-[#f4dde0] text-[#5f2a30]";
    case "due-now":
      return "border-[#b9784e] bg-[#f7e2d2] text-[#5f2f14]";
    case "due-soon":
      return "border-[#a47a7f] bg-[#efdee3] text-[#4d3139]";
    case "upcoming":
      return "border-[#7f8da0] bg-[#dce4ee] text-[#32475f]";
  }
}

export default async function ScreeningsPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <p className="text-muted-foreground">Sign in to view your screening schedule.</p>
      </div>
    );
  }

  const db = await getDb();

  const [profile, smokingHistory, substanceUse, records] = await Promise.all([
    getUserProfile(db, user.id),
    getUserSmokingHistory(db, user.id),
    getUserSubstanceUse(db, user.id),
    getScreeningRecords(db, user.id),
  ]);

  if (!profile) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <p className="text-muted-foreground">Profile not found.</p>
      </div>
    );
  }

  const schedule = buildGlobalScreeningSchedule({
    profile,
    smokingHistory,
    substanceUse,
    records,
  });

  return (
    <div className="space-y-8">
      <div className="border-b border-black/75 pb-4">
        <h1 className="text-3xl font-semibold uppercase tracking-[0.03em]">
          Global Screening Schedule
        </h1>
        <p className="mt-1 text-muted-foreground">
          Personalized preventive screening checklist based on age, sex, risk profile, smoking history, and substance use.
        </p>
      </div>

      {schedule.length === 0 ? (
        <Card className="border-black/70 bg-background/70">
          <CardHeader>
            <CardTitle>No eligible screenings yet</CardTitle>
            <CardDescription>
              Add profile and risk details in Details to generate your screening schedule.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-3">
          {schedule.map((item) => (
            <Card key={item.slug} className="border-black/70 bg-background/70">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">{item.name}</CardTitle>
                    <CardDescription>{item.category}</CardDescription>
                  </div>
                  <Badge variant="outline" className={getStatusBadgeClass(item.status)}>
                    {getScreeningStatusLabel(item.status)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">{item.reason}</p>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span>
                    <strong className="text-foreground">Interval:</strong> {Math.round(item.intervalDays / 365 * 10) / 10} years
                  </span>
                  <span>
                    <strong className="text-foreground">Last completed:</strong> {item.lastCompletedAt ?? "Never"}
                  </span>
                  <span>
                    <strong className="text-foreground">Next due:</strong> {item.dueAt}
                  </span>
                </div>
                <CompleteScreeningButton
                  memberId={user.id}
                  screeningSlug={item.slug}
                  screeningName={item.name}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
