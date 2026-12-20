import { describe, expect, it } from "vitest";

import { AU_KM, DEG_TO_RAD } from "@/astro/constants";
import { toRotatingFrame, toSpherical } from "@/astro/frames";

import type { Position } from "@/astro/kepler";

describe("toSpherical", () => {
  it("gives λ = 90° on the +y axis", () => {
    const pos: Position = [0, 1, 0];

    const { lon } = toSpherical(pos);
    expect(lon).toBeCloseTo(90);
  });

  it("keeps λ in [0, 360) for points with negative y", () => {
    const pos1: Position = [0, -1, 0];

    const { lon: lon1 } = toSpherical(pos1);
    expect(lon1).toBeGreaterThanOrEqual(0);
    expect(lon1).toBeLessThan(360);

    const pos2: Position = [1, -1e-20, 0];
    const { lon: lon2 } = toSpherical(pos2);
    expect(lon2).toBeGreaterThanOrEqual(0);
    expect(lon2).toBeLessThan(360);
  });

  it("gives β = 90° on the +z axis", () => {
    const pos: Position = [0, 0, 1];

    const { lat } = toSpherical(pos);
    expect(lat).toBeCloseTo(90);
  });

  it("gives r as the vector's length", () => {
    const pos: Position = [3, 4, 12];

    const { r } = toSpherical(pos);
    expect(r).toBeCloseTo(13);
  });

  it("gives all zeros at the origin", () => {
    const pos: Position = [0, 0, 0];

    const { lon, lat, r } = toSpherical(pos);
    expect(lon).toBe(0);
    expect(lat).toBe(0);
    expect(r).toBe(0);
  });
});

describe("toRotatingFrame", () => {
  const lambda = 120 * DEG_TO_RAD;
  const r = AU_KM;
  const barycenter: Position = [r * Math.cos(lambda), r * Math.sin(lambda), 0];

  function expectVecClose(actual: Position, expected: Position, tol = 1e-9) {
    const dist = Math.hypot(
      actual[0] - expected[0],
      actual[1] - expected[1],
      actual[2] - expected[2],
    );
    expect(dist).toBeLessThanOrEqual(tol);
  }

  it("puts a point beyond the barycenter, away from the Sun, on +x", () => {
    const offset: Position = [10 * Math.cos(lambda), 10 * Math.sin(lambda), 0];
    const out: Position = [0, 0, 0];

    toRotatingFrame(offset, barycenter, out);
    expectVecClose(out, [10, 0, 0]);
  });

  it("puts a point ahead of the barycenter along Earth's motion on +y", () => {
    const ahead: Position = [25 * -Math.sin(lambda), 25 * Math.cos(lambda), 0];
    const out: Position = [0, 0, 0];

    toRotatingFrame(ahead, barycenter, out);
    expectVecClose(out, [0, 25, 0]);
  });

  it("keeps z and the distance from the barycenter", () => {
    const offset: Position = [3, -7, 42.5];
    const out: Position = [0, 0, 0];

    toRotatingFrame(offset, barycenter, out);

    expect(out[2]).toBeCloseTo(offset[2], 9);
    const beforeDist = Math.hypot(offset[0], offset[1], offset[2]);
    const afterDist = Math.hypot(out[0], out[1], out[2]);
    expect(afterDist).toBeCloseTo(beforeDist, 9);
  });

  it("gives the same result when out is offset", () => {
    const offset: Position = [12, -5, -9.25];
    const expected: Position = [0, 0, 0];
    toRotatingFrame(offset, barycenter, expected);

    const aliased: Position = [...offset];
    toRotatingFrame(aliased, barycenter, aliased);

    expectVecClose(aliased, expected);
  });
});
