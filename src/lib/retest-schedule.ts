import { differenceInDays } from "date-fns";

export type RetestUrgency = "overdue" | "due-soon" | "upcoming" | "not-due";

export type RetestInfo = {
  urgency: RetestUrgency;
  daysSinceLastTest: number;
  daysUntilDue: number;
  retestIntervalDays: number;
};

export function calculateRetestInfo(
  lastTestedAt: string | Date,
  retestIntervalDays: number,
  now: Date = new Date()
): RetestInfo {
  const lastTest =
    typeof lastTestedAt === "string" ? new Date(lastTestedAt) : lastTestedAt;
  const daysSinceLastTest = differenceInDays(now, lastTest);
  const daysUntilDue = retestIntervalDays - daysSinceLastTest;

  let urgency: RetestUrgency;
  if (daysUntilDue < 0) {
    urgency = "overdue";
  } else if (daysUntilDue <= 30) {
    urgency = "due-soon";
  } else if (daysUntilDue <= 90) {
    urgency = "upcoming";
  } else {
    urgency = "not-due";
  }

  return {
    urgency,
    daysSinceLastTest,
    daysUntilDue,
    retestIntervalDays,
  };
}

export function getUrgencyLabel(urgency: RetestUrgency): string {
  switch (urgency) {
    case "overdue":
      return "Overdue";
    case "due-soon":
      return "Due Soon";
    case "upcoming":
      return "Upcoming";
    case "not-due":
      return "Not Due";
  }
}

export function getUrgencyColor(urgency: RetestUrgency): string {
  switch (urgency) {
    case "overdue":
      return "text-out-of-range";
    case "due-soon":
      return "text-suboptimal";
    case "upcoming":
      return "text-muted-foreground";
    case "not-due":
      return "text-optimal";
  }
}
