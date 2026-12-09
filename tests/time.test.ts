import { describe, expect, it } from "vitest";

import { J2000_JD, UNIX_EPOCH_JD } from "@/astro/constants";
import { dateToJd, jdToCenturies, assertJulianDate, jdToDate } from "@/astro/time";

describe("dateToJd", () => {
  it("converts unix epoch into JD 2440587.5", () => {
    const date = new Date("1970-01-01T00:00:00Z");
    expect(dateToJd(date)).toBeCloseTo(UNIX_EPOCH_JD, 6);
  });

  it("converts J2000.0 into JD 2451545.0", () => {
    const date = new Date("2000-01-01T12:00:00Z");
    expect(dateToJd(date)).toBeCloseTo(J2000_JD, 6);
  });
});

describe("jdToDate", () => {
  it("converts JD 2451545.0 into J2000.0 (2000-01-01T12:00:00Z)", () => {
    const jd = 2451545.0;

    assertJulianDate(jd);
    const date = jdToDate(jd);
    expect(date).toEqual(new Date("2000-01-01T12:00:00Z"));
  });

  it("converts JD 2378496.5 into 1800-01-01T00:00:00Z, before the unix epoch", () => {
    const jd = 2378496.5;

    assertJulianDate(jd);
    const date = jdToDate(jd);
    expect(date).toEqual(new Date("1800-01-01T00:00:00Z"));
  });

  it("round-trips with dateToJd", () => {
    const date = new Date("1999-12-31T23:59:59.999Z");
    const jd = dateToJd(date);
    const dateBack = jdToDate(jd);
    expect(dateBack).toEqual(date);
  });
});

describe("jdToCenturies", () => {
  it("converts J2000.0 into 0", () => {
    const jd = 2451545.0; // JD at J2000

    assertJulianDate(jd);
    expect(jdToCenturies(jd)).toBeCloseTo(0, 12);
  });

  it("converts one Julian century after J2000.0 into 1", () => {
    const jd = 2488070.0; // JD at J2000 + 100 Julian years
    assertJulianDate(jd);
    expect(jdToCenturies(jd)).toBeCloseTo(1, 12);
  });

  it("converts half a century after J2000.0 into 0.5", () => {
    const jd = 2469807.5; // JD at J2000 + 50 Julian years

    assertJulianDate(jd);
    expect(jdToCenturies(jd)).toBeCloseTo(0.5, 12);
  });
});
