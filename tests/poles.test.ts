import { describe, expect, it } from "vitest";

import { J2000_JD } from "@/astro/constants";
import { elements, planets } from "@/astro/elements";
import { getPlanetPosition } from "@/astro/kepler";
import {
  bodyAxes,
  equatorialToEcliptic,
  OBLIQUITY_J2000_DEG,
  rotationAngle,
  SPIN,
} from "@/astro/poles";
import { assertJulianDate, dateToJd } from "@/astro/time";

import type { Planet } from "@/astro/elements";
import type { Direction } from "@/astro/poles";

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

// NASA Planetary Fact Sheet, obliquity to orbit. IAU puts Venus's and Uranus's north pole on the
// other side, so they appear as 180° minus the listed value.
const OBLIQUITY_DEG: Record<Planet, number> = {
  mercury: 0.034,
  venus: 180 - 177.4,
  earth: 23.44,
  mars: 25.19,
  jupiter: 3.13,
  saturn: 26.73,
  uranus: 180 - 97.77,
  neptune: 28.32,
};

function dot(a: Direction, b: Direction): number {
  const [ax, ay, az] = a;
  const [bx, by, bz] = b;
  return ax * bx + ay * by + az * bz;
}

function cross(a: Direction, b: Direction): Direction {
  const [ax, ay, az] = a;
  const [bx, by, bz] = b;
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function normalize(v: Direction): Direction {
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
}

function projectOntoPlane(v: Direction, normal: Direction): Direction {
  const proj = dot(v, normal);
  return normalize([v[0] - proj * normal[0], v[1] - proj * normal[1], v[2] - proj * normal[2]]);
}

function angleBetweenDeg(a: Direction, b: Direction): number {
  const ua = normalize(a);
  const ub = normalize(b);
  const cosTheta = Math.min(1, Math.max(-1, dot(ua, ub)));
  return Math.acos(cosTheta) * RAD_TO_DEG;
}

describe("equatorialToEcliptic", () => {
  it("keeps the vernal equinox direction (1, 0, 0) fixed", () => {
    const eq: Direction = [1, 0, 0];

    const ec = equatorialToEcliptic(eq);
    expect(ec[0]).toBeCloseTo(eq[0], 10);
    expect(ec[1]).toBeCloseTo(eq[1], 10);
    expect(ec[2]).toBeCloseTo(eq[2], 10);
  });

  it("moves the celestial north pole to (0, sin ε, cos ε)", () => {
    const eq: Direction = [0, 0, 1];

    const rad = OBLIQUITY_J2000_DEG * DEG_TO_RAD;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const ec = equatorialToEcliptic(eq);
    expect(ec[0]).toBeCloseTo(0, 10);
    expect(ec[1]).toBeCloseTo(sin, 10);
    expect(ec[2]).toBeCloseTo(cos, 10);
  });
});

describe("bodyAxes", () => {
  it("returns unit vectors with the node perpendicular to the pole", () => {
    planets.forEach((planet) => {
      const { pole, node } = bodyAxes(planet);
      const result = dot(pole, node);

      expect(result, `dot pole and node on ${planet}`).toBeCloseTo(0, 10);
      expect(dot(pole, pole), `|pole| on ${planet}`).toBeCloseTo(1, 10);
      expect(dot(node, node), `|node| on ${planet}`).toBeCloseTo(1, 10);
    });
  });

  it("puts every node on Earth's equator, i.e. perpendicular to Earth's pole", () => {
    const { pole: earthPole } = bodyAxes("earth");

    planets.forEach((planet) => {
      const { node } = bodyAxes(planet);
      const result = dot(earthPole, node);

      expect(result, `dot earth pole to ${planet} node`).toBeCloseTo(0, 10);
    });
  });

  it("tilts each planet's pole from its orbit normal by its obliquity", () => {
    planets.forEach((planet) => {
      const { I, longNode } = elements[planet];

      const Irad = I * DEG_TO_RAD;
      const longNodeRad = longNode * DEG_TO_RAD;

      const normal: Direction = [
        Math.sin(Irad) * Math.sin(longNodeRad),
        -Math.sin(Irad) * Math.cos(longNodeRad),
        Math.cos(Irad),
      ];

      const { pole } = bodyAxes(planet);
      const result = dot(normal, pole);
      const deg = Math.acos(result) * RAD_TO_DEG;

      expect(deg, `${planet} tilts`).toBeCloseTo(OBLIQUITY_DEG[planet], 1);
    });
  });

  it("tilts the Sun's pole 7.25° from the ecliptic pole", () => {
    const sunNormal: Direction = [0, 0, 1];
    const { pole } = bodyAxes("sun");

    const result = dot(sunNormal, pole);
    const deg = Math.acos(result) * RAD_TO_DEG;

    expect(deg).toBeCloseTo(7.25);
  });
});

describe("rotationAngle", () => {
  it("returns w0 at J2000", () => {
    const jd = J2000_JD;
    assertJulianDate(jd);

    planets.forEach((planet) => {
      const angle = rotationAngle(planet, jd);
      const { w0 } = SPIN[planet];
      expect(angle, `angle of ${planet}`).toBeCloseTo(w0, 10);
    });
  });

  it("keeps W within [0, 360) before J2000 and for retrograde bodies", () => {
    const jd = J2000_JD - 10;
    assertJulianDate(jd);

    planets.forEach((planet) => {
      const angle = rotationAngle(planet, jd);
      expect(angle, `angle of ${planet}`).toBeGreaterThanOrEqual(0);
      expect(angle, `angle of ${planet}`).toBeLessThan(360);
    });
  });

  it("turns Venus and Uranus backwards", () => {
    const jd = J2000_JD + 0.1; // Uranus turns ~50° in 0.1 julian time
    assertJulianDate(jd);

    (["venus", "uranus"] satisfies Planet[]).forEach((planet) => {
      const angle = rotationAngle(planet, jd);
      const { w0 } = SPIN[planet];

      const delta = ((angle - w0 + 540) % 360) - 180;
      expect(delta).toBeLessThan(0);
    });
  });

  // Independent check: the prime meridian is cos W · node + sin W · (pole × node). Project it and
  // the Sun direction (−Earth's position) onto Earth's equator; the equation of time keeps them
  // within ~4.1° at 12:00 UTC on any day.
  it("faces Greenwich toward the Sun at 12:00 UTC and away at 00:00 UTC", () => {
    const { pole, node } = bodyAxes("earth");
    const east = cross(pole, node);

    const sampleDates = [
      [2000, 1, 1],
      [2026, 3, 20],
      [2026, 6, 21],
      [2026, 9, 23],
      [2026, 11, 3],
      [2026, 12, 21],
    ] as const;

    const probeTimeWithAngle: [hour: number, deg: number][] = [
      [12, 0],
      [0, 180],
    ] as const;

    const maxOffsetDeg = 5;

    for (const [year, month, day] of sampleDates) {
      for (const [hour, expectedAngleDeg] of probeTimeWithAngle) {
        const jd = dateToJd(new Date(Date.UTC(year, month - 1, day, hour, 0, 0, 0)));
        assertJulianDate(jd);

        const w = rotationAngle("earth", jd);
        const wRad = w * DEG_TO_RAD;
        const cosW = Math.cos(wRad);
        const sinW = Math.sin(wRad);

        const primeMeridian: Direction = [
          cosW * node[0] + sinW * east[0],
          cosW * node[1] + sinW * east[1],
          cosW * node[2] + sinW * east[2],
        ];

        const earthPos = getPlanetPosition("earth", jd);
        const sunDir: Direction = [-earthPos[0], -earthPos[1], -earthPos[2]];

        const primeEq = projectOntoPlane(primeMeridian, pole);
        const sunEq = projectOntoPlane(sunDir, pole);

        const actualAngleDeg = angleBetweenDeg(primeEq, sunEq);
        const offsetDeg = Math.abs(actualAngleDeg - expectedAngleDeg);

        expect(offsetDeg, `${year}-${month}-${day} ${hour}:00 UTC`).toBeLessThanOrEqual(
          maxOffsetDeg,
        );
      }
    }
  });
});
