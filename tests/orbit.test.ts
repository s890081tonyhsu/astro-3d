import { describe, expect, it } from "vitest";

import { J2000_JD } from "@/astro/constants";
import { getOrbitPoints, getPlanetPosition } from "@/astro/kepler";
import { assertJulianDate } from "@/astro/time";
import { elements } from "@/astro/elements";

describe("getOrbitPoints", () => {
  const planet = "mercury";
  // J2000 gives T = 0, so elements[planet] are the elements at `jd` with no rates applied.
  const jd = J2000_JD;
  const segment = 256;

  assertJulianDate(jd);

  it("returns segments + 1 points, with the last equal to the first", () => {
    const points = getOrbitPoints(planet, jd, segment);
    expect(points.length).toBe(segment + 1);

    const first = points[0];
    const last = points[points.length - 1];
    expect(Math.abs(first[0] - last[0])).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(first[1] - last[1])).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(first[2] - last[2])).toBeLessThanOrEqual(1e-9);
  });

  // Perihelion distance is a(1 − e), aphelion a(1 + e).
  it("keeps every point between perihelion and aphelion distance", () => {
    const points = getOrbitPoints(planet, jd, segment);

    const { a, e } = elements[planet];
    const perihelion = a * (1 - e);
    const aphelion = a * (1 + e);
    const epsilon = 1e-9;

    points.forEach(([x, y, z]) => {
      const r = Math.hypot(x, y, z);
      expect(r).toBeGreaterThanOrEqual(perihelion - epsilon);
      expect(r).toBeLessThanOrEqual(aphelion + epsilon);
    });
  });

  // Not J2000: there T = 0, so building the orbit from the J2000 elements by mistake would pass.
  it("passes through the planet's position at the same jd", () => {
    const customJd = 2461379.5;
    assertJulianDate(customJd);

    const planetCenter = getPlanetPosition(planet, customJd);
    const points = getOrbitPoints(planet, customJd, segment);

    expect(points[0]).toEqual(planetCenter);
  });
});
