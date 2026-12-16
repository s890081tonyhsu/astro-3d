import { describe, expect, it } from "vitest";

import { AU_KM } from "@/astro/constants";
import { orbitPointsOf } from "@/astro/kepler";
import { stateToElement } from "@/astro/osculating";

import fixture from "./fixtures/horizons-small-body-elements.json";

/**
 * Heliocentric state vectors (km, km/d) and Horizons' osculating elements at the same instant.
 * Each case carries the GM Horizons used: the Sun's for Ceres and Halley, the Sun's plus the Pluto
 * system's for Pluto. `elements` has e, i, node (Ω), argPeri (ω), meanAnomaly (M) in degrees and a
 * in km. halley-perihelion (1986-02-09) has the sharpest turn; Halley's I ≈ 162° is retrograde.
 */
const cases = Object.entries(fixture.cases).map(([name, value]) => ({ name, ...value }));

function toVector(arr: readonly number[]): [number, number, number] {
  if (arr.length !== 3) {
    throw new Error(`Expected 3D vector, got length ${arr.length}`);
  }
  return [arr[0], arr[1], arr[2]];
}

function angleDiffDeg(a: number, b: number): number {
  const diff = ((((a - b) % 360) + 540) % 360) - 180;
  return Math.abs(diff);
}

describe("stateToElement", () => {
  it.each(cases)(
    "matches Horizons' a (in au) and e ($name)",
    ({ position, velocity, gmKm3PerDay2, elements }) => {
      const el = stateToElement(toVector(position), toVector(velocity), gmKm3PerDay2);

      const { a, e } = elements;
      expect(el.a).toBeCloseTo(a / AU_KM, 6);
      expect(el.e).toBeCloseTo(e, 8);
    },
  );

  it.each(cases)(
    "matches Horizons' inclination I, including Halley's retrograde orbit ($name)",
    ({ position, velocity, gmKm3PerDay2, elements }) => {
      const el = stateToElement(toVector(position), toVector(velocity), gmKm3PerDay2);

      const { i } = elements;
      expect(el.I).toBeCloseTo(i, 6);
    },
  );

  it.each(cases)(
    "matches Horizons' Ω, and ϖ = Ω + ω ($name)",
    ({ position, velocity, gmKm3PerDay2, elements }) => {
      const el = stateToElement(toVector(position), toVector(velocity), gmKm3PerDay2);

      const { node, argPeri } = elements;
      const expectedLongPeri = node + argPeri;
      expect(angleDiffDeg(el.longNode, node)).toBeLessThan(1e-6);
      expect(angleDiffDeg(el.longPeri, expectedLongPeri)).toBeLessThan(1e-6);
    },
  );

  it.each(cases)(
    "matches Horizons' mean longitude L = Ω + ω + M ($name)",
    ({ position, velocity, gmKm3PerDay2, elements }) => {
      const el = stateToElement(toVector(position), toVector(velocity), gmKm3PerDay2);

      const { node, argPeri, meanAnomaly } = elements;
      const expectedL = node + argPeri + meanAnomaly;
      expect(angleDiffDeg(el.L, expectedL)).toBeLessThan(1e-5);
    },
  );

  it.each(cases)(
    "gives an orbit that orbitPointsOf draws through the body's position ($name)",
    ({ position, velocity, gmKm3PerDay2 }) => {
      const el = stateToElement(toVector(position), toVector(velocity), gmKm3PerDay2);
      const points = orbitPointsOf(el);
      const posAu: readonly [number, number, number] = [
        position[0] / AU_KM,
        position[1] / AU_KM,
        position[2] / AU_KM,
      ];

      const minDist = points.reduce((acc, point) => {
        const dist = Math.hypot(point[0] - posAu[0], point[1] - posAu[1], point[2] - posAu[2]);
        return acc <= dist ? acc : dist;
      }, Infinity);

      expect(minDist).toBeLessThan(1e-6);
    },
  );
});
