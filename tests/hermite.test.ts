import { describe, expect, it } from "vitest";

import { cubicHermite, cubicHermiteVelocity } from "@/astro/hermite";

describe("cubicHermite", () => {
  it("gives p0 at s = 0 and p1 at s = 1", () => {
    const p = [10, 25];
    const v = [5, -8];
    const h = 2;

    const start = cubicHermite(p[0], v[0], p[1], v[1], h, 0);
    const end = cubicHermite(p[0], v[0], p[1], v[1], h, 1);
    expect(start).toBeCloseTo(p[0]);
    expect(end).toBeCloseTo(p[1]);
  });

  it("reproduces any cubic exactly, given its values and slopes at both ends", () => {
    // f(t) = t³ - 2t² + 3t + 4, t = 0 ~ 2
    const p = [4, 10];
    const v = [3, 7];
    const h = 2;

    const cases = [
      [0.25, 5.125],
      [0.5, 6],
      [0.75, 7.375],
    ];
    cases.forEach(([s, e]) => {
      const result = cubicHermite(p[0], v[0], p[1], v[1], h, s);
      expect(result).toBeCloseTo(e);
    });
  });

  it("has slope v0 at the start and v1 at the end, in position per unit time", () => {
    const p = [0, 10];
    const v = [6, -4];
    const h = 2;

    const deltaT = 0.0001;
    const deltaS = deltaT / h;
    const d1 =
      cubicHermite(p[0], v[0], p[1], v[1], h, deltaS) - cubicHermite(p[0], v[0], p[1], v[1], h, 0);
    expect(d1 / deltaT).toBeCloseTo(v[0]);
    const d2 =
      cubicHermite(p[0], v[0], p[1], v[1], h, 1) -
      cubicHermite(p[0], v[0], p[1], v[1], h, 1 - deltaS);
    expect(d2 / deltaT).toBeCloseTo(v[1]);
  });

  it("gives the same curve when h and both velocities are rescaled together", () => {
    const p = [5, 20];
    const vBase = [6, -3];
    const hBase = 2;

    const ratio = 2;

    const v = vBase.map((vi) => vi / ratio);
    const h = hBase * ratio;

    const s = 0.4;
    const r1 = cubicHermite(p[0], vBase[0], p[1], vBase[1], hBase, s);
    const r2 = cubicHermite(p[0], v[0], p[1], v[1], h, s);

    expect(r1).toBeCloseTo(r2);
  });
});

describe("cubicHermiteVelocity", () => {
  // f(t) = t³ − 2t² + 3t + 4 over t = 0 … 2, so f′(t) = 3t² − 4t + 3
  const p = [4, 10];
  const v = [3, 7];
  const h = 2;

  it("gives v0 at s = 0 and v1 at s = 1", () => {
    expect(cubicHermiteVelocity(p[0], v[0], p[1], v[1], h, 0)).toBeCloseTo(v[0]);
    expect(cubicHermiteVelocity(p[0], v[0], p[1], v[1], h, 1)).toBeCloseTo(v[1]);
  });

  it("is the derivative of the cubic cubicHermite reproduces", () => {
    const cases = [
      [0.25, 1.75],
      [0.5, 2],
      [0.75, 3.75],
    ];
    cases.forEach(([s, slope]) => {
      expect(cubicHermiteVelocity(p[0], v[0], p[1], v[1], h, s)).toBeCloseTo(slope);
    });
  });
});
