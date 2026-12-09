import { assert, describe, expect, it } from "vitest";

import { J2000_JD } from "@/astro/constants";
import { assertJulianDate, dateToJd } from "@/astro/time";
import { formatDay, parseDay } from "@/ui/Timeline/day";

const jdOf = (iso: string) => dateToJd(new Date(iso));

describe("formatDay", () => {
  it("formats JD 2451545.0 (J2000.0) as 2000-01-01", () => {
    const jd = J2000_JD;

    assertJulianDate(jd);
    const formatted = formatDay(jd);
    expect(formatted).toBe("2000-01-01");
  });

  // In UTC+8 this instant is already 2026-12-10; a local-time getter would show that.
  it("uses the UTC day for 2026-12-09T20:00:00Z, not the local one", () => {
    const jd = jdOf("2026-12-09T20:00:00Z");

    const formatted = formatDay(jd);
    expect(formatted).toBe("2026-12-09");
  });

  // getUTCDay() is 0 on a Sunday, which would print 2026-12-00.
  it("formats Sunday 2026-12-13 as the day of the month", () => {
    const jd = jdOf("2026-12-13T00:00:00Z");

    const formatted = formatDay(jd);
    expect(formatted).toBe("2026-12-13");
  });

  it("pads single-digit months and days, as in 2026-01-05", () => {
    const jd = jdOf("2026-01-05T00:00:00Z");

    const formatted = formatDay(jd);
    expect(formatted).toBe("2026-01-05");
  });
});

describe("parseDay", () => {
  it("parses 2026-12-09 as the JD of 2026-12-09T00:00:00Z, not local midnight", () => {
    const jd = jdOf("2026-12-09T00:00:00Z");

    const parsed = parseDay("2026-12-09");
    expect(parsed).toBe(jd);
  });

  it("parses 1800-01-01, before the unix epoch, as JD 2378496.5", () => {
    const jd = 2378496.5;

    const parsed = parseDay("1800-01-01");
    expect(parsed).toBe(jd);
  });

  // Clearing a segment of <input type="date"> gives an empty value.
  it("returns null for an empty string", () => {
    const parsed = parseDay("");
    expect(parsed).toBe(null);
  });

  it("returns null for an invalid string", () => {
    const parsed = parseDay("invalid string");
    expect(parsed).toBe(null);
  });

  it("round-trips with formatDay", () => {
    const parsed = parseDay("2026-12-09");
    assert(parsed !== null, "2026-12-09 should parse");

    const formatted = formatDay(parsed);
    expect(formatted).toBe("2026-12-09");
  });
});
