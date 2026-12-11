import { describe, expect, it } from "vitest";

import { elements, planets } from "@/astro/elements";
import { bodyAxes, equatorialToEcliptic, OBLIQUITY_J2000_DEG } from "@/astro/poles";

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
