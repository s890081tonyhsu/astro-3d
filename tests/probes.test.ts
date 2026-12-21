import { describe, expect, it } from "vitest";

import {
  BLEND_END_DAYS,
  BLEND_FULL_DAYS,
  COARSE_STEP,
  CRUISE_STEP,
  encounterWeight,
  FINE_STEP,
  hasDataAt,
  pathTimes,
} from "@/astro/probes";
import { assertJulianDate } from "@/astro/time";

import type { ProbeRecord } from "@/astro/probes";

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

describe("pathTimes", () => {
  const record: ProbeRecord = {
    command: "",
    first: 0,
    last: 400,
    encounters: [
      { kind: "launch", planet: "earth", jd: 0 },
      { kind: "flyby", planet: "jupiter", jd: 200 },
    ],
  };

  function walk(record: ProbeRecord) {
    const times = pathTimes(record);
    const steps = times.slice(1).map((t, i) => ({ from: times[i], size: t - times[i] }));
    return { times, steps };
  }

  function expectStepsIn(
    lo: number,
    hi: number,
    size: number,
    steps: { from: number; size: number }[],
  ) {
    const inRange = steps.filter(({ from }) => lo <= from && from < hi);
    expect(inRange.length).toBeGreaterThan(0);
    inRange.forEach(({ size: rangeSize }) => expect(rangeSize).toBeCloseTo(size, 9));
  }

  it("starts at first + FINE_STEP and ends at last, ascending", () => {
    const { times, steps } = walk(record);

    expect(times[0]).toBe(record.first + FINE_STEP);
    expect(times.at(-1)).toBe(record.last);
    steps.forEach(({ size }) => {
      expect(size).toBeGreaterThan(0);
    });
  });

  it("steps CRUISE_STEP away from encounters", () => {
    const { steps } = walk(record);
    expectStepsIn(29, 169, CRUISE_STEP, steps);
    expectStepsIn(229, 399, CRUISE_STEP, steps);
  });

  it("steps COARSE_STEP within BLEND_END_DAYS of an encounter, FINE_STEP within FINE_DAYS", () => {
    const { steps } = walk(record);

    expectStepsIn(1, 29, COARSE_STEP, steps);
    expectStepsIn(171, 199, COARSE_STEP, steps);
    expectStepsIn(201, 229, COARSE_STEP, steps);

    expectStepsIn(1 / 144, 1, FINE_STEP, steps);
    expectStepsIn(199, 201, FINE_STEP, steps);
  });

  it("puts a point on every zone's start and end", () => {
    const { times } = walk(record);
    const bounds = [1, 29, 171, 199, 201, 229, 400];

    bounds.forEach((bound) => {
      expect(times, `bound ${bound}`).toContain(bound);
    });
  });

  it("covers only the days after a launch", () => {
    const launchRecord: ProbeRecord = {
      ...record,
      encounters: [
        { kind: "launch", planet: "earth", jd: 100 },
        { kind: "flyby", planet: "jupiter", jd: 200 },
      ],
    };

    const { times, steps } = walk(launchRecord);

    expect(times).not.toContain(71);
    expect(times).not.toContain(99);
    expectStepsIn(100, 101, FINE_STEP, steps);
  });
});

const SAMPLE_RECORD: ProbeRecord = {
  command: "",
  first: 2443366.5,
  last: 2461000.5,
  encounters: [],
};

describe("hasDataAt", () => {
  it("is false before launch", () => {
    expect(hasDataAt(SAMPLE_RECORD, SAMPLE_RECORD.first - 1)).toBe(false);
    expect(hasDataAt(SAMPLE_RECORD, SAMPLE_RECORD.first - 1e-6)).toBe(false);
  });

  it("is true at launch and at the end of the data", () => {
    expect(hasDataAt(SAMPLE_RECORD, SAMPLE_RECORD.first)).toBe(true);
    expect(hasDataAt(SAMPLE_RECORD, SAMPLE_RECORD.last)).toBe(true);
  });

  it("is true between launch and the end of the data", () => {
    const mid = (SAMPLE_RECORD.first + SAMPLE_RECORD.last) / 2;
    expect(hasDataAt(SAMPLE_RECORD, mid)).toBe(true);
  });

  it("is false after the data ends", () => {
    expect(hasDataAt(SAMPLE_RECORD, SAMPLE_RECORD.last + 1e-6)).toBe(false);
    expect(hasDataAt(SAMPLE_RECORD, SAMPLE_RECORD.last + 1)).toBe(false);
  });
});
