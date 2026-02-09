import { describe, it, expect } from "vitest";
import {
  calculateRetestInfo,
  getUrgencyLabel,
} from "./retest-schedule";

describe("calculateRetestInfo", () => {
  const now = new Date("2026-02-09");

  it("identifies overdue biomarkers", () => {
    // Last tested 400 days ago with 365-day interval
    const info = calculateRetestInfo("2025-01-05", 365, now);
    expect(info.urgency).toBe("overdue");
    expect(info.daysUntilDue).toBeLessThan(0);
  });

  it("identifies due-soon biomarkers (within 30 days)", () => {
    // Last tested 345 days ago with 365-day interval -> 20 days until due
    const info = calculateRetestInfo("2025-03-01", 365, now);
    expect(info.urgency).toBe("due-soon");
    expect(info.daysUntilDue).toBeGreaterThanOrEqual(0);
    expect(info.daysUntilDue).toBeLessThanOrEqual(30);
  });

  it("identifies upcoming biomarkers (31-90 days)", () => {
    // Last tested 300 days ago with 365-day interval -> 65 days until due
    const info = calculateRetestInfo("2025-04-15", 365, now);
    expect(info.urgency).toBe("upcoming");
    expect(info.daysUntilDue).toBeGreaterThan(30);
    expect(info.daysUntilDue).toBeLessThanOrEqual(90);
  });

  it("identifies not-due biomarkers (>90 days)", () => {
    // Last tested 100 days ago with 365-day interval -> 265 days until due
    const info = calculateRetestInfo("2025-11-01", 365, now);
    expect(info.urgency).toBe("not-due");
    expect(info.daysUntilDue).toBeGreaterThan(90);
  });

  it("works with Date objects", () => {
    const info = calculateRetestInfo(new Date("2025-01-01"), 180, now);
    expect(info.urgency).toBe("overdue");
  });
});

describe("getUrgencyLabel", () => {
  it("returns correct labels", () => {
    expect(getUrgencyLabel("overdue")).toBe("Overdue");
    expect(getUrgencyLabel("due-soon")).toBe("Due Soon");
    expect(getUrgencyLabel("upcoming")).toBe("Upcoming");
    expect(getUrgencyLabel("not-due")).toBe("Not Due");
  });
});
