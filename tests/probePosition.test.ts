import { describe, expect, it } from "vitest";

import { AU_KM } from "@/astro/constants";
import { getPlanetPosition } from "@/astro/kepler";
import { assertJulianDate } from "@/astro/time";
import { BEHIND_DAYS, directionBehind, sampleProbe } from "@/scene/probePosition";

import type { Planet } from "@/astro/elements";
import type { Position } from "@/astro/kepler";
import type { JulianDate } from "@/astro/time";
import type { Sampler } from "@/scene/ephemerisCache";
import type { ProbeSamplers } from "@/scene/probePosition";

/** A fake sampler: a fixed position over [from, to], false outside it, as a real one is unloaded. */
function fixedSampler(position: Position, from = -Infinity, to = Infinity): Sampler {
  return (jd, out) => {
    if (jd < from || jd > to) return false;
    out[0] = position[0];
    out[1] = position[1];
    out[2] = position[2];
    return true;
  };
}

function getPlanetKm(planet: Planet, jd: JulianDate): Position {
  const planetPos = getPlanetPosition(planet, jd);
  return [planetPos[0] * AU_KM, planetPos[1] * AU_KM, planetPos[2] * AU_KM];
}

const SIGNS: Record<string, Position> = {
  CRUISE: [1e8, 2e8, 0],
  LAUNCH_COARSE: [0, 5e5, 0],
  LAUNCH_FINE: [0, 0, 5e3],
  FLYBY_COARSE: [0, 1e6, 0],
  FLYBY_FINE: [0, 0, 1e4],
};

const launchEncounter = { kind: "launch" as const, planet: "earth" as const, jd: 1000 };

const flyByEncounter = { kind: "flyby" as const, planet: "jupiter" as const, jd: 2000 };

const samplers: ProbeSamplers = {
  cruise: fixedSampler(SIGNS.CRUISE, 0, 3000),
  encounters: [
    {
      encounter: launchEncounter,
      coarse: fixedSampler(SIGNS.LAUNCH_COARSE, 1000, 1200),
      fine: fixedSampler(SIGNS.LAUNCH_FINE, 1000, 1000.5),
    },
    {
      encounter: flyByEncounter,
      coarse: fixedSampler(SIGNS.FLYBY_COARSE, 1800, 2200),
      fine: fixedSampler(SIGNS.FLYBY_FINE, 1999.5, 2000.5),
    },
  ],
};

describe("sampleProbe", () => {
  it("gives the cruise position away from every encounter", () => {
    const jd = 1500;
    assertJulianDate(jd);

    const out: Position = [0, 0, 0];
    expect(sampleProbe(samplers, jd, out)).toBe(true);
    expect(out).toEqual(SIGNS.CRUISE);
  });

  it("puts the probe on the approximate planet plus the relative position near an encounter", () => {
    const jd = 2001;
    assertJulianDate(jd);

    const planetKm: Position = getPlanetKm(flyByEncounter.planet, jd);
    const expected: Position = [
      planetKm[0] + SIGNS.FLYBY_COARSE[0],
      planetKm[1] + SIGNS.FLYBY_COARSE[1],
      planetKm[2] + SIGNS.FLYBY_COARSE[2],
    ];

    const out: Position = [0, 0, 0];
    expect(sampleProbe(samplers, jd, out)).toBe(true);
    expect(out[0]).toBeCloseTo(expected[0], 6);
    expect(out[1]).toBeCloseTo(expected[1], 6);
    expect(out[2]).toBeCloseTo(expected[2], 6);
  });

  it("blends the two by the encounter's weight in between", () => {
    const jd = 2019.5;
    assertJulianDate(jd);

    const w = 0.5;
    const planetKm: Position = getPlanetKm(flyByEncounter.planet, jd);
    const expected: Position = [
      (1 - w) * SIGNS.CRUISE[0] + w * (planetKm[0] + SIGNS.FLYBY_COARSE[0]),
      (1 - w) * SIGNS.CRUISE[1] + w * (planetKm[1] + SIGNS.FLYBY_COARSE[1]),
      (1 - w) * SIGNS.CRUISE[2] + w * (planetKm[2] + SIGNS.FLYBY_COARSE[2]),
    ];

    const out: Position = [0, 0, 0];
    expect(sampleProbe(samplers, jd, out)).toBe(true);
    expect(out[0]).toBeCloseTo(expected[0], 6);
    expect(out[1]).toBeCloseTo(expected[1], 6);
    expect(out[2]).toBeCloseTo(expected[2], 6);
  });

  it("prefers the fine layer and falls back to the coarse one where the fine doesn't cover jd", () => {
    const jd = 2000.25;
    assertJulianDate(jd);

    const planetKm: Position = getPlanetKm(flyByEncounter.planet, jd);
    const expected: Position = [
      planetKm[0] + SIGNS.FLYBY_FINE[0],
      planetKm[1] + SIGNS.FLYBY_FINE[1],
      planetKm[2] + SIGNS.FLYBY_FINE[2],
    ];

    const out: Position = [0, 0, 0];
    expect(sampleProbe(samplers, jd, out)).toBe(true);
    expect(out[0]).toBeCloseTo(expected[0], 6);
    expect(out[1]).toBeCloseTo(expected[1], 6);
    expect(out[2]).toBeCloseTo(expected[2], 6);
  });

  it("needs no cruise sample where the weight is 1, as on launch day", () => {
    const jd = 1000;
    assertJulianDate(jd);

    const noCruiseSamplers: ProbeSamplers = {
      ...samplers,
      cruise: fixedSampler(SIGNS.CRUISE, Infinity, -Infinity),
    };

    const planetKm: Position = getPlanetKm(launchEncounter.planet, jd);
    const expected: Position = [
      planetKm[0] + SIGNS.LAUNCH_FINE[0],
      planetKm[1] + SIGNS.LAUNCH_FINE[1],
      planetKm[2] + SIGNS.LAUNCH_FINE[2],
    ];

    const out: Position = [0, 0, 0];
    expect(sampleProbe(noCruiseSamplers, jd, out)).toBe(true);
    expect(out[0]).toBeCloseTo(expected[0], 6);
    expect(out[1]).toBeCloseTo(expected[1], 6);
    expect(out[2]).toBeCloseTo(expected[2], 6);
  });

  it("returns false while a sample with a nonzero share is missing", () => {
    const noCruiseSamplers: ProbeSamplers = {
      ...samplers,
      cruise: fixedSampler(SIGNS.CRUISE, Infinity, -Infinity),
    };

    const out: Position = [0, 0, 0];

    // w = 0 (cruise occupies all), false for lacking cruise
    const cruiseJd = 1500;
    assertJulianDate(cruiseJd);
    expect(sampleProbe(noCruiseSamplers, cruiseJd, out)).toBe(false);

    // 0 < w < 1 (cruise occupies partial), false for lacking cruise
    const blendJd = 2019.5;
    assertJulianDate(blendJd);
    expect(sampleProbe(noCruiseSamplers, blendJd, out)).toBe(false);

    const missingRelSamplers: ProbeSamplers = {
      ...samplers,
      encounters: [
        samplers.encounters[0],
        {
          encounter: flyByEncounter,
          coarse: fixedSampler(SIGNS.FLYBY_COARSE, Infinity, -Infinity),
          fine: fixedSampler(SIGNS.FLYBY_FINE, Infinity, -Infinity),
        },
      ],
    };
    const encounterJd = 2000;
    assertJulianDate(encounterJd);
    expect(sampleProbe(missingRelSamplers, encounterJd, out)).toBe(false);
  });
});

function makeLinearSamplers(
  launchJd: number,
  endJd: number,
  velocityPerDay: Position,
): ProbeSamplers {
  const cruise: Sampler = (jd: number, out: Position): boolean => {
    if (jd < launchJd || jd > endJd) return false;

    const dt = jd - launchJd;
    out[0] = velocityPerDay[0] * dt;
    out[1] = velocityPerDay[1] * dt;
    out[2] = velocityPerDay[2] * dt;
    return true;
  };

  return { cruise, encounters: [] };
}

describe("directionBehind", () => {
  function expectCloseTo(actual: Position, expected: Position, tol = 1e-6) {
    expect(Math.abs(actual[0] - expected[0])).toBeLessThanOrEqual(tol);
    expect(Math.abs(actual[1] - expected[1])).toBeLessThanOrEqual(tol);
    expect(Math.abs(actual[2] - expected[2])).toBeLessThanOrEqual(tol);
  }

  it("points from the position now back to the position BEHIND_DAYS earlier", () => {
    const samplers = makeLinearSamplers(100, 200, [3, -4, 0]);
    const out: Position = [0, 0, 0];

    const jd = 150;
    assertJulianDate(jd);
    const ok = directionBehind(samplers, jd, out);

    expect(ok).toBe(true);
    expectCloseTo(out, [-0.6, 0.8, 0]);
  });

  it("returns a unit vector", () => {
    const samplers = makeLinearSamplers(100, 200, [1.2, -3.4, 5.6]);
    const out: Position = [0, 0, 0];

    const jd = 160;
    assertJulianDate(jd);
    const ok = directionBehind(samplers, jd, out);

    expect(ok).toBe(true);
    const len = Math.hypot(out[0], out[1], out[2]);
    expect(len).toBeCloseTo(1, 6);
  });

  it("returns false when the earlier sample is missing, just after launch", () => {
    const launchJd = 100;
    const samplers = makeLinearSamplers(launchJd, 200, [1, 0, 0]);
    const sentinel: Position = [9, 9, 9];
    const out: Position = [...sentinel];

    const jd = launchJd + BEHIND_DAYS * 0.5;
    assertJulianDate(jd);
    const ok = directionBehind(samplers, jd, out);

    expect(ok).toBe(false);
    expect(out).toEqual(sentinel);
  });

  it("returns false when the sample now is missing", () => {
    const endJd = 200;
    const samplers = makeLinearSamplers(100, endJd, [1, 0, 0]);
    const sentinel: Position = [9, 9, 9];
    const out: Position = [...sentinel];

    const jd = endJd + BEHIND_DAYS * 0.5;
    assertJulianDate(jd);
    const ok = directionBehind(samplers, jd, out);

    expect(ok).toBe(false);
    expect(out).toEqual(sentinel);
  });
});
