export type DateSource =
  | "exact"
  | "year_month_default_day"
  | "year_default_jan_first"
  | "parsed_default_month_first"
  | "missing_default_current_month"
  | "invalid_default_current_month";

export type NormalizedDate = {
  value: string;
  source: DateSource;
};

export function isIsoDate(value: string | null | undefined): boolean {
  if (!value) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime());
}

export function startOfCurrentMonth() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

export function normalizeDateWithFallback(
  value: string | null | undefined,
  fallbackLabel: string,
  warnings: string[]
): NormalizedDate {
  const raw = value?.trim() ?? "";

  if (!raw) {
    const fallback = startOfCurrentMonth();
    warnings.push(`${fallbackLabel}: date missing, defaulted to ${fallback}.`);
    return { value: fallback, source: "missing_default_current_month" };
  }

  if (isIsoDate(raw)) {
    return { value: raw, source: "exact" };
  }

  const yearMonthMatch = raw.match(/^(\d{4})-(\d{2})$/);
  if (yearMonthMatch) {
    const normalized = `${yearMonthMatch[1]}-${yearMonthMatch[2]}-01`;
    warnings.push(`${fallbackLabel}: day missing, defaulted to ${normalized}.`);
    return { value: normalized, source: "year_month_default_day" };
  }

  const yearMatch = raw.match(/^(\d{4})$/);
  if (yearMatch) {
    const normalized = `${yearMatch[1]}-01-01`;
    warnings.push(`${fallbackLabel}: month/day missing, defaulted to ${normalized}.`);
    return { value: normalized, source: "year_default_jan_first" };
  }

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    const normalized = `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, "0")}-01`;
    warnings.push(`${fallbackLabel}: parsed as ${normalized}.`);
    return { value: normalized, source: "parsed_default_month_first" };
  }

  const fallback = startOfCurrentMonth();
  warnings.push(`${fallbackLabel}: invalid date "${raw}", defaulted to ${fallback}.`);
  return { value: fallback, source: "invalid_default_current_month" };
}
