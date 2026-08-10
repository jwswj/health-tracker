import { describe, expect, it } from "vitest";
import { getAppCalendarDate } from "@/lib/calendar-date";

describe("getAppCalendarDate", () => {
  it("uses Melbourne's next calendar day across the UTC boundary", () => {
    expect(getAppCalendarDate(new Date("2026-08-10T15:30:00Z"))).toBe("2026-08-11");
  });

  it("keeps the Melbourne date before local midnight", () => {
    expect(getAppCalendarDate(new Date("2026-08-10T13:30:00Z"))).toBe("2026-08-10");
  });
});
