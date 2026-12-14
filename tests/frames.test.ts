import { describe, expect, it } from "vitest";

import { toSpherical } from "@/astro/frames";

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
