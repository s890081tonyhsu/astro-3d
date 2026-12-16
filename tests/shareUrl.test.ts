import { describe, expect, it } from "vitest";

import { VALID_JD_MAX, VALID_JD_MIN } from "@/astro/elements";
import { assertJulianDate, dateToJd } from "@/astro/time";
import { formatInstant, formatShareQuery, parseShareQuery } from "@/state/shareUrl";

const jdOf = (iso: string) => dateToJd(new Date(iso));

describe("formatInstant", () => {
  it("writes a UTC instant to the second", () => {
    expect(formatInstant(jdOf("2026-12-16T05:32:10Z"))).toBe("2026-12-16T05:32:10Z");
  });

  it("rounds to the nearest second", () => {
    expect(formatInstant(jdOf("2026-12-16T05:32:10.6Z"))).toBe("2026-12-16T05:32:11Z");
  });
});

describe("formatShareQuery", () => {
  it("writes t, focus and scale", () => {
    const query = formatShareQuery({
      jd: jdOf("2026-12-16T05:32:10Z"),
      focus: "jupiter",
      scale: "real",
    });

    expect(query).toBe("t=2026-12-16T05%3A32%3A10Z&focus=jupiter&scale=real");
  });
});

describe("parseShareQuery", () => {
  it("reads back what formatShareQuery writes", () => {
    const view = {
      jd: dateToJd(new Date("2026-01-01T00:00:00Z")),
      focus: "jupiter" as const,
      scale: "real" as const,
    };
    const str = formatShareQuery(view);

    expect(parseShareQuery(str)).toEqual(view);
  });

  it("accepts the search string with or without the leading ?", () => {
    const cases = ["t=2026-01-01T00:00:00Z", "?t=2026-01-01T00:00:00Z"];
    const jd = dateToJd(new Date("2026-01-01T00:00:00Z"));

    cases.forEach((str) => {
      expect(parseShareQuery(str)).toEqual({ jd });
    });
  });

  it("returns an empty object for an empty query", () => {
    const cases = ["", "?"];

    cases.forEach((str) => {
      expect(parseShareQuery(str)).toEqual({});
    });
  });

  it("drops an unknown focus or scale and keeps the valid parameters", () => {
    const case1 = "?t=2026-01-01T00:00:00Z&focus=not-a-planet&scale=giant";
    const jd = dateToJd(new Date("2026-01-01T00:00:00Z"));

    expect(parseShareQuery(case1)).toEqual({ jd });

    const case2 = `?focus=jupiter&scale=invalid`;
    expect(parseShareQuery(case2)).toEqual({ focus: "jupiter" });
  });

  it("drops a t that is not in the YYYY-MM-DDTHH:MM:SSZ form", () => {
    const cases = [
      "?t=2026-01-01",
      "?t=2026-01-01T00:00:00",
      "?t=2026-01-01T00:00:00.000Z",
      "?t=2026-01-01T00:00:00+00:00",
    ];

    cases.forEach((str) => {
      expect(parseShareQuery(str)).toEqual({});
    });
  });

  it("drops a t that names no real calendar instant, such as 2026-02-30T00:00:00Z", () => {
    const cases = [
      "?t=2026-02-30T00:00:00Z",
      "?t=2026-02-29T00:00:00Z",
      "?t=2026-13-01T00:00:00Z",
      "?t=2026-01-01T25:00:00Z",
    ];

    cases.forEach((str) => {
      expect(parseShareQuery(str)).toEqual({});
    });
  });

  it("drops a t outside VALID_JD_MIN–VALID_JD_MAX", () => {
    const cases = [VALID_JD_MIN - 1, VALID_JD_MAX + 1];

    cases.forEach((jd) => {
      assertJulianDate(jd);

      const str = `?t=${formatInstant(jd)}`;
      expect(parseShareQuery(str)).toEqual({});
    });
  });
});
