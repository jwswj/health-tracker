import { describe, expect, it } from "vitest";
import {
  buildGlobalScreeningSchedule,
  calculateCigarettePackYears,
} from "@/lib/screening";
import type {
  Profile,
  ProfileSmokingHistory,
  ProfileSubstanceUse,
  ScreeningRecord,
} from "@/lib/types";

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "u1",
    full_name: "Test User",
    date_of_birth: "1974-06-15",
    sex: "female",
    has_cervix: true,
    sexually_active: true,
    ongoing_sti_risk: false,
    postmenopausal: false,
    prostate_cancer_risk: "average",
    diabetes_diagnosed: false,
    kidney_risk_factors: false,
    high_risk_lung_cancer: false,
    skin_cancer_high_risk: false,
    background_free_text: null,
    background_ai_summary: null,
    background_last_parsed_at: null,
    previous_surgeries: null,
    current_medications: null,
    chronic_conditions: null,
    allergies: null,
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeSmoking(overrides: Partial<ProfileSmokingHistory> = {}): ProfileSmokingHistory {
  return {
    id: "s1",
    user_id: "u1",
    product_type: "cigarettes",
    started_on: "1995-01-01",
    ended_on: "2020-01-01",
    is_current: false,
    units_per_day: 20,
    unit_label: "cigarettes/day",
    notes: null,
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeSubstance(overrides: Partial<ProfileSubstanceUse> = {}): ProfileSubstanceUse {
  return {
    id: "d1",
    user_id: "u1",
    substance: "alcohol",
    usage_status: "current",
    frequency: "weekly",
    started_on: "2010-01-01",
    ended_on: null,
    is_current: true,
    notes: null,
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeRecord(overrides: Partial<ScreeningRecord> = {}): ScreeningRecord {
  return {
    id: "r1",
    user_id: "u1",
    screening_slug: "blood-pressure",
    screening_name: "Blood Pressure",
    completed_at: "2025-01-01",
    outcome: null,
    notes: null,
    result_value: null,
    result_unit: null,
    source: "manual",
    metadata: {},
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("calculateCigarettePackYears", () => {
  it("calculates pack years from smoking duration and cigarettes/day", () => {
    const packYears = calculateCigarettePackYears(
      [
        makeSmoking({
          started_on: "2000-01-01",
          ended_on: "2020-01-01",
          units_per_day: 20,
        }),
      ],
      new Date("2026-02-20T00:00:00Z")
    );

    expect(packYears).toBeGreaterThan(19);
    expect(packYears).toBeLessThan(21);
  });
});

describe("buildGlobalScreeningSchedule", () => {
  const now = new Date("2026-02-20T00:00:00Z");

  it("includes core women screening items", () => {
    const schedule = buildGlobalScreeningSchedule({
      profile: makeProfile(),
      smokingHistory: [],
      substanceUse: [],
      records: [],
      now,
    });

    const slugs = new Set(schedule.map((item) => item.slug));
    expect(slugs.has("bowel-cancer-ifobt")).toBe(true);
    expect(slugs.has("breast-cancer-mammogram")).toBe(true);
    expect(slugs.has("cervical-hpv")).toBe(true);
  });

  it("uses prostate risk tier to choose PSA rule", () => {
    const schedule = buildGlobalScreeningSchedule({
      profile: makeProfile({
        sex: "male",
        date_of_birth: "1980-01-15",
        prostate_cancer_risk: "moderate",
        has_cervix: false,
      }),
      smokingHistory: [],
      substanceUse: [],
      records: [],
      now,
    });

    const slugs = new Set(schedule.map((item) => item.slug));
    expect(slugs.has("prostate-psa-moderate")).toBe(true);
    expect(slugs.has("prostate-psa-average")).toBe(false);
  });

  it("enables lung CT for heavy smoking history", () => {
    const schedule = buildGlobalScreeningSchedule({
      profile: makeProfile({
        sex: "male",
        date_of_birth: "1968-04-01",
        has_cervix: false,
      }),
      smokingHistory: [makeSmoking()],
      substanceUse: [],
      records: [],
      now,
    });

    const lung = schedule.find((item) => item.slug === "lung-cancer-ldct");
    expect(lung).toBeTruthy();
    expect(lung?.reason.toLowerCase()).toContain("pack-years");
  });

  it("marks completed annual screens as due-soon or upcoming based on due date", () => {
    const schedule = buildGlobalScreeningSchedule({
      profile: makeProfile({ date_of_birth: "1985-01-01" }),
      smokingHistory: [],
      substanceUse: [makeSubstance()],
      records: [
        makeRecord({
          screening_slug: "blood-pressure",
          completed_at: "2025-03-10",
        }),
      ],
      now,
    });

    const bp = schedule.find((item) => item.slug === "blood-pressure");
    expect(bp).toBeTruthy();
    expect(["due-soon", "upcoming", "overdue"]).toContain(bp?.status);
  });

  it("includes hepatitis screening for non-alcohol substance risk", () => {
    const schedule = buildGlobalScreeningSchedule({
      profile: makeProfile({ date_of_birth: "1990-01-01" }),
      smokingHistory: [],
      substanceUse: [
        makeSubstance({
          substance: "ketamine",
          usage_status: "former",
          is_current: false,
        }),
      ],
      records: [],
      now,
    });

    const slugs = new Set(schedule.map((item) => item.slug));
    expect(slugs.has("hepatitis-b-c-screen")).toBe(true);
  });
});
