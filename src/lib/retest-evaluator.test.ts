import { describe, expect, it } from "vitest";
import { evaluateRetestRule } from "@/lib/retest-evaluator";

describe("evaluateRetestRule", () => {
  const now = new Date("2026-02-09T00:00:00.000Z");

  it("returns overdue when due date has passed", () => {
    const result = evaluateRetestRule({
      lastRecordedAt: "2025-01-01T00:00:00.000Z",
      intervalDays: 365,
      dueSoonWindowDays: 30,
      now,
    });

    expect(result.status).toBe("overdue");
    expect(result.daysUntilDue).toBeLessThan(0);
  });

  it("returns due-soon within override window", () => {
    const result = evaluateRetestRule({
      lastRecordedAt: "2025-03-20T00:00:00.000Z",
      intervalDays: 365,
      dueSoonWindowDays: 45,
      now,
    });

    expect(result.status).toBe("due-soon");
    expect(result.daysUntilDue).toBeGreaterThanOrEqual(0);
    expect(result.daysUntilDue).toBeLessThanOrEqual(45);
  });

  it("returns upcoming outside due-soon window", () => {
    const result = evaluateRetestRule({
      lastRecordedAt: "2025-09-01T00:00:00.000Z",
      intervalDays: 365,
      dueSoonWindowDays: 30,
      now,
    });

    expect(result.status).toBe("upcoming");
    expect(result.daysUntilDue).toBeGreaterThan(30);
  });
});
