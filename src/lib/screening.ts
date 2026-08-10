import { addDays, differenceInDays } from "date-fns";
import { getAppCalendarDate } from "@/lib/calendar-date";
import type {
  Profile,
  ProfileSmokingHistory,
  ProfileSubstanceUse,
  ScreeningRecord,
} from "@/lib/types";

export type ScreeningStatus = "due-now" | "overdue" | "due-soon" | "upcoming";

export type GlobalScreeningItem = {
  slug: string;
  name: string;
  category: string;
  reason: string;
  intervalDays: number;
  lastCompletedAt: string | null;
  dueAt: string;
  daysUntilDue: number;
  status: ScreeningStatus;
};

type ScreeningContext = {
  profile: Profile;
  age: number | null;
  hasCervix: boolean;
  heavySmokingHistory: boolean;
  hasAnySmokingHistory: boolean;
  hasAnyDrugUse: boolean;
};

type ScreeningRule = {
  slug: string;
  name: string;
  category: string;
  intervalDays: number;
  applies: (context: ScreeningContext) => { eligible: boolean; reason: string };
};

const GLOBAL_SCREENING_RULES: ScreeningRule[] = [
  {
    slug: "bowel-cancer-ifobt",
    name: "Bowel Cancer (iFOBT/FIT)",
    category: "Cancer",
    intervalDays: 365 * 2,
    applies: ({ age }) => ({
      eligible: age != null && age >= 45 && age <= 75,
      reason: "Adults 45-75 are generally eligible for regular stool-based colorectal screening.",
    }),
  },
  {
    slug: "breast-cancer-mammogram",
    name: "Breast Cancer (Mammogram)",
    category: "Cancer",
    intervalDays: 365 * 2,
    applies: ({ age, profile }) => ({
      eligible: profile.sex === "female" && age != null && age >= 50 && age <= 74,
      reason: "Women 50-74 are generally eligible for regular mammography screening.",
    }),
  },
  {
    slug: "cervical-hpv",
    name: "Cervical Screening (HPV)",
    category: "Cancer",
    intervalDays: 365 * 5,
    applies: ({ age, hasCervix }) => ({
      eligible: hasCervix && age != null && age >= 25 && age <= 65,
      reason: "People with a cervix aged 25-65 are generally eligible for periodic HPV-based screening.",
    }),
  },
  {
    slug: "prostate-psa-average",
    name: "Prostate Cancer (PSA - average risk)",
    category: "Cancer",
    intervalDays: 365 * 2,
    applies: ({ age, profile }) => ({
      eligible:
        profile.sex === "male" &&
        profile.prostate_cancer_risk === "average" &&
        age != null &&
        age >= 50 &&
        age <= 69,
      reason: "Average-risk men 50-69 can consider PSA screening after informed discussion.",
    }),
  },
  {
    slug: "prostate-psa-moderate",
    name: "Prostate Cancer (PSA - moderate risk)",
    category: "Cancer",
    intervalDays: 365 * 2,
    applies: ({ age, profile }) => ({
      eligible:
        profile.sex === "male" &&
        profile.prostate_cancer_risk === "moderate" &&
        age != null &&
        age >= 45 &&
        age <= 69,
      reason: "Moderate-risk men 45-69 are candidates for earlier PSA screening.",
    }),
  },
  {
    slug: "prostate-psa-high",
    name: "Prostate Cancer (PSA - high risk)",
    category: "Cancer",
    intervalDays: 365 * 2,
    applies: ({ age, profile }) => ({
      eligible:
        profile.sex === "male" &&
        profile.prostate_cancer_risk === "high" &&
        age != null &&
        age >= 40 &&
        age <= 69,
      reason: "High-risk men 40-69 are candidates for earlier PSA screening.",
    }),
  },
  {
    slug: "lung-cancer-ldct",
    name: "Lung Cancer (Low-dose CT)",
    category: "Cancer",
    intervalDays: 365,
    applies: ({ age, profile, heavySmokingHistory }) => ({
      eligible:
        age != null &&
        age >= 50 &&
        age <= 80 &&
        (profile.high_risk_lung_cancer || heavySmokingHistory),
      reason:
        "Adults 50-80 with heavy smoking history (or flagged high risk) are generally eligible for annual LDCT screening.",
    }),
  },
  {
    slug: "skin-cancer-check",
    name: "Skin Cancer Check",
    category: "Cancer",
    intervalDays: 365,
    applies: ({ profile }) => ({
      eligible: profile.skin_cancer_high_risk,
      reason: "Higher-risk individuals should have regular skin case-finding exams.",
    }),
  },
  {
    slug: "blood-pressure",
    name: "Blood Pressure",
    category: "Cardiovascular",
    intervalDays: 365,
    applies: ({ age }) => ({
      eligible: age != null && age >= 18,
      reason: "Adults should have blood pressure checked regularly.",
    }),
  },
  {
    slug: "cvd-risk-assessment",
    name: "CVD Risk Assessment",
    category: "Cardiovascular",
    intervalDays: 365 * 5,
    applies: ({ age, profile }) => ({
      eligible:
        age != null &&
        age >= (profile.diabetes_diagnosed ? 35 : 40) &&
        age <= 79,
      reason:
        "Global risk calculators are usually repeated every 5 years, earlier and more frequent with diabetes/risk changes.",
    }),
  },
  {
    slug: "lipids",
    name: "Lipids/Cholesterol",
    category: "Cardiovascular",
    intervalDays: 365 * 5,
    applies: ({ age }) => ({
      eligible: age != null && age >= 40,
      reason: "Lipid testing is commonly performed from midlife as part of CVD risk review.",
    }),
  },
  {
    slug: "diabetes-screen",
    name: "Diabetes Screening",
    category: "Metabolic",
    intervalDays: 365 * 3,
    applies: ({ age }) => ({
      eligible: age != null && age >= 35,
      reason: "Periodic glucose/HbA1c risk screening is generally recommended from mid-adulthood.",
    }),
  },
  {
    slug: "kidney-function-egfr-acr",
    name: "Kidney Function (eGFR + ACR)",
    category: "Metabolic",
    intervalDays: 365,
    applies: ({ age, profile, hasAnySmokingHistory }) => ({
      eligible:
        age != null &&
        age >= 18 &&
        (profile.diabetes_diagnosed ||
          profile.kidney_risk_factors ||
          profile.high_risk_lung_cancer ||
          hasAnySmokingHistory),
      reason:
        "Annual renal surveillance is advised for people with kidney risk factors (for example diabetes, hypertension, smoking history).",
    }),
  },
  {
    slug: "sti-chlamydia-gonorrhea",
    name: "STI Screening (Chlamydia/Gonorrhea)",
    category: "Infectious",
    intervalDays: 365,
    applies: ({ age, profile }) => ({
      eligible:
        (age != null && age >= 15 && age <= 29 && profile.sexually_active !== false) ||
        profile.ongoing_sti_risk,
      reason:
        "Screen annually in younger sexually active adults, or at any age with ongoing risk.",
    }),
  },
  {
    slug: "hepatitis-b-c-screen",
    name: "Hepatitis B & C Screen",
    category: "Infectious",
    intervalDays: 365 * 2,
    applies: ({ hasAnyDrugUse }) => ({
      eligible: hasAnyDrugUse,
      reason: "People with substance-related risk factors should have periodic hepatitis screening.",
    }),
  },
  {
    slug: "osteoporosis-dexa",
    name: "Osteoporosis (DEXA)",
    category: "Musculoskeletal",
    intervalDays: 365 * 5,
    applies: ({ age, profile }) => ({
      eligible:
        age != null &&
        ((profile.sex === "female" && (profile.postmenopausal || age >= 55)) ||
          (profile.sex === "male" && age >= 70)),
      reason:
        "DEXA screening is recommended after menopause in women and from older age in men.",
    }),
  },
  {
    slug: "mental-health-screen",
    name: "Mental Health Screen",
    category: "Mental Health",
    intervalDays: 365,
    applies: ({ age }) => ({
      eligible: age != null && age >= 18,
      reason: "Depression/anxiety screening is typically repeated in adult preventive care.",
    }),
  },
  {
    slug: "alcohol-use-audit-c",
    name: "Alcohol Use (AUDIT-C)",
    category: "Lifestyle",
    intervalDays: 365,
    applies: ({ age }) => ({
      eligible: age != null && age >= 18,
      reason: "Alcohol risk screening is part of routine adult preventive care.",
    }),
  },
  {
    slug: "vision-screen",
    name: "Vision Screening",
    category: "Sensory",
    intervalDays: 365 * 2,
    applies: ({ age }) => ({
      eligible: age != null && age >= 40,
      reason: "Regular vision checks are advised from mid-adulthood, with higher priority at older ages.",
    }),
  },
  {
    slug: "hearing-screen",
    name: "Hearing Screening",
    category: "Sensory",
    intervalDays: 365 * 2,
    applies: ({ age }) => ({
      eligible: age != null && age >= 50,
      reason: "Hearing screening is advised from later adulthood and with noise-exposure risk.",
    }),
  },
];

export function getGlobalScreeningName(slug: string): string {
  return GLOBAL_SCREENING_RULES.find((rule) => rule.slug === slug)?.name ?? slug;
}

export function isGlobalScreeningSlug(slug: string): boolean {
  return GLOBAL_SCREENING_RULES.some((rule) => rule.slug === slug);
}

function toDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function calculateAge(dateOfBirth: string | null, now: Date = new Date()): number | null {
  if (!dateOfBirth) return null;
  const dob = toDate(dateOfBirth);
  if (!dob) return null;

  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const hasHadBirthdayThisYear =
    now.getUTCMonth() > dob.getUTCMonth() ||
    (now.getUTCMonth() === dob.getUTCMonth() && now.getUTCDate() >= dob.getUTCDate());

  if (!hasHadBirthdayThisYear) age -= 1;
  return age >= 0 ? age : null;
}

export function calculateCigarettePackYears(
  smokingHistory: ProfileSmokingHistory[],
  now: Date = new Date()
): number {
  let totalPackYears = 0;

  for (const entry of smokingHistory) {
    if (entry.product_type !== "cigarettes") continue;
    if (!entry.units_per_day || entry.units_per_day <= 0) continue;

    const started = toDate(entry.started_on);
    if (!started) continue;

    const ended = entry.is_current ? now : toDate(entry.ended_on ?? "");
    if (!ended || ended.getTime() < started.getTime()) continue;

    const days = Math.max(1, differenceInDays(ended, started));
    const years = days / 365.25;
    const packsPerDay = entry.units_per_day / 20;
    totalPackYears += packsPerDay * years;
  }

  return Number(totalPackYears.toFixed(2));
}

function hasAnyDrugUse(substanceUse: ProfileSubstanceUse[]) {
  return substanceUse.some(
    (entry) =>
      entry.substance !== "alcohol" &&
      entry.usage_status !== "never" &&
      (entry.is_current || entry.usage_status === "former" || entry.usage_status === "occasional")
  );
}

function findLatestCompletion(records: ScreeningRecord[], slug: string): ScreeningRecord | null {
  let latest: ScreeningRecord | null = null;

  for (const record of records) {
    if (record.screening_slug !== slug) continue;
    if (!latest) {
      latest = record;
      continue;
    }
    if (record.completed_at > latest.completed_at) {
      latest = record;
    }
  }

  return latest;
}

export function buildGlobalScreeningSchedule(params: {
  profile: Profile;
  smokingHistory: ProfileSmokingHistory[];
  substanceUse: ProfileSubstanceUse[];
  records: ScreeningRecord[];
  now?: Date;
}): GlobalScreeningItem[] {
  const now = params.now ?? new Date();
  const today = getAppCalendarDate(now);
  const age = calculateAge(params.profile.date_of_birth, now);
  const hasCervix =
    params.profile.has_cervix ??
    (params.profile.sex === "female" ? true : false);
  const packYears = calculateCigarettePackYears(params.smokingHistory, now);
  const heavySmokingHistory = packYears >= 20;
  const anySmokingHistory = params.smokingHistory.length > 0;

  const context: ScreeningContext = {
    profile: params.profile,
    age,
    hasCervix,
    heavySmokingHistory,
    hasAnySmokingHistory: anySmokingHistory,
    hasAnyDrugUse: hasAnyDrugUse(params.substanceUse),
  };

  const items: GlobalScreeningItem[] = [];

  for (const rule of GLOBAL_SCREENING_RULES) {
    const eligibility = rule.applies(context);
    if (!eligibility.eligible) continue;

    const latest = findLatestCompletion(params.records, rule.slug);
    const dueAt = latest
      ? addDays(new Date(`${latest.completed_at}T00:00:00Z`), rule.intervalDays)
          .toISOString()
          .slice(0, 10)
      : today;

    const daysUntilDue = differenceInDays(
      new Date(`${dueAt}T00:00:00Z`),
      new Date(`${today}T00:00:00Z`)
    );

    let status: ScreeningStatus;
    if (!latest) {
      status = "due-now";
    } else if (daysUntilDue < 0) {
      status = "overdue";
    } else if (daysUntilDue <= 60) {
      status = "due-soon";
    } else {
      status = "upcoming";
    }

    items.push({
      slug: rule.slug,
      name: rule.name,
      category: rule.category,
      reason:
        rule.slug === "lung-cancer-ldct" && heavySmokingHistory
          ? `${eligibility.reason} Estimated smoking exposure: ${packYears} pack-years.`
          : eligibility.reason,
      intervalDays: rule.intervalDays,
      lastCompletedAt: latest?.completed_at ?? null,
      dueAt,
      daysUntilDue,
      status,
    });
  }

  return items.sort((a, b) => {
    const statusPriority: Record<ScreeningStatus, number> = {
      overdue: 0,
      "due-now": 1,
      "due-soon": 2,
      upcoming: 3,
    };

    const statusDiff = statusPriority[a.status] - statusPriority[b.status];
    if (statusDiff !== 0) return statusDiff;
    return a.dueAt.localeCompare(b.dueAt);
  });
}

export function getScreeningStatusLabel(status: ScreeningStatus) {
  switch (status) {
    case "due-now":
      return "Due Now";
    case "overdue":
      return "Overdue";
    case "due-soon":
      return "Due Soon";
    case "upcoming":
      return "Upcoming";
  }
}
