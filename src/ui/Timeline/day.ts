import { dateToJd, jdToDate } from "@/astro/time";

import type { JulianDate } from "@/astro/time";

/** The Kepler elements in use are valid for 1800–2050 (plan.md). */
export const MIN_DAY = "1800-01-01";
export const MAX_DAY = "2050-12-31";

/** `jd` as a UTC calendar day, "YYYY-MM-DD", the format `<input type="date">` uses. */
export function formatDay(jd: JulianDate): string {
  const date = jdToDate(jd);

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** JD at 00:00 UTC of a "YYYY-MM-DD" day; null when the input is empty or invalid. */
export function parseDay(value: string): JulianDate | null {
  if (!DATE_RE.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const utc = Date.UTC(year, month - 1, day);
  const date = new Date(utc);

  return dateToJd(date);
}
