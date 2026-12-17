import { describe, expect, it } from "vitest";

import { BLEND_END_DAYS, BLEND_FULL_DAYS, encounterWeight } from "@/astro/probes";
import { assertJulianDate } from "@/astro/time";

type WeightCase = {
  jd: number;
  expected: number;
};

describe("encounterWeight", () => {
  const flyByEncounter = { kind: "flyby" as const, planet: "jupiter" as const, jd: 1000 };
  const midOffset = (BLEND_FULL_DAYS + BLEND_END_DAYS) / 2;

  it("is 1 within BLEND_FULL_DAYS of a flyby's closest approach, on either side", () => {
    const cases: WeightCase[] = [
      { jd: 1000 - BLEND_FULL_DAYS, expected: 1 },
      { jd: 1000 + BLEND_FULL_DAYS, expected: 1 },
    ];
    cases.forEach(({ jd, expected }) => {
      assertJulianDate(jd);
      expect(encounterWeight(flyByEncounter, jd)).toBe(expected);
    });
  });

  it("falls linearly from 1 to 0 between BLEND_FULL_DAYS and BLEND_END_DAYS", () => {
    const cases: WeightCase[] = [
      { jd: 1000 - midOffset, expected: 0.5 },
      { jd: 1000 + midOffset, expected: 0.5 },
    ];
    cases.forEach(({ jd, expected }) => {
      assertJulianDate(jd);
      expect(encounterWeight(flyByEncounter, jd)).toBeCloseTo(expected, 10);
    });
  });

  it("is 0 from BLEND_END_DAYS on", () => {
    const cases: WeightCase[] = [
      { jd: 1000 - BLEND_END_DAYS, expected: 0 },
      { jd: 1000 + BLEND_END_DAYS, expected: 0 },
      { jd: 1000 - 365, expected: 0 },
      { jd: 1000 + 365, expected: 0 },
    ];
    cases.forEach(({ jd, expected }) => {
      assertJulianDate(jd);
      expect(encounterWeight(flyByEncounter, jd)).toBe(expected);
    });
  });

  it("counts a launch only from its jd on", () => {
    const launchEncounter = { kind: "launch" as const, planet: "earth" as const, jd: 1000 };
    const cases: WeightCase[] = [
      { jd: 999, expected: 0 },
      { jd: 999.999, expected: 0 },
      { jd: 1000, expected: 1 },
      { jd: 1000 + BLEND_FULL_DAYS - 1, expected: 1 },
      { jd: 1000 + midOffset, expected: 0.5 },
      { jd: 1000 + BLEND_END_DAYS + 1, expected: 0 },
    ];
    cases.forEach(({ jd, expected }, idx) => {
      assertJulianDate(jd);
      expect(encounterWeight(launchEncounter, jd), `index: ${idx}`).toBeCloseTo(expected, 10);
    });
  });
});
