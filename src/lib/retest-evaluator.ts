import { addDays, differenceInDays } from "date-fns";

export type RetestStatus = "upcoming" | "due-soon" | "overdue";

export type RetestEvaluationInput = {
  lastRecordedAt: string | Date;
  intervalDays: number;
  dueSoonWindowDays: number;
  now?: Date;
};

export type RetestEvaluationResult = {
  dueAt: string;
  daysUntilDue: number;
  status: RetestStatus;
};

export function evaluateRetestRule({
  lastRecordedAt,
  intervalDays,
  dueSoonWindowDays,
  now = new Date(),
}: RetestEvaluationInput): RetestEvaluationResult {
  const lastDate = typeof lastRecordedAt === "string" ? new Date(lastRecordedAt) : lastRecordedAt;
  const dueAt = addDays(lastDate, intervalDays);
  const daysUntilDue = differenceInDays(dueAt, now);

  let status: RetestStatus = "upcoming";
  if (daysUntilDue < 0) {
    status = "overdue";
  } else if (daysUntilDue <= dueSoonWindowDays) {
    status = "due-soon";
  }

  return {
    dueAt: dueAt.toISOString(),
    daysUntilDue,
    status,
  };
}
