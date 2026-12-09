import { DAYS_PER_JULIAN_CENTURY, J2000_JD, MS_PER_DAY, UNIX_EPOCH_JD } from "./constants";

export type JulianDate = number & { readonly __brand: "JulianDate" };
export type JulianCenturies = number & { readonly __brand: "JulianCenturies" };

export function assertJulianDate(val: number): asserts val is JulianDate {
  if (!Number.isFinite(val)) {
    throw new Error("Invalid Julian Date");
  }
}

export function dateToJd(date: Date): JulianDate {
  const ms = date.getTime();
  const jd = ms / MS_PER_DAY + UNIX_EPOCH_JD;

  assertJulianDate(jd);
  return jd;
}

/** The instant `jd` names, the inverse of `dateToJd`. */
export function jdToDate(jd: JulianDate): Date {
  const ms = (jd - UNIX_EPOCH_JD) * MS_PER_DAY;

  return new Date(Math.round(ms));
}

function assertJulianCenturies(val: number): asserts val is JulianCenturies {
  if (!Number.isFinite(val)) {
    throw new Error("Invalid Julian centuries");
  }
}

export function jdToCenturies(jd: JulianDate): JulianCenturies {
  const t = (jd - J2000_JD) / DAYS_PER_JULIAN_CENTURY;

  assertJulianCenturies(t);
  return t;
}
