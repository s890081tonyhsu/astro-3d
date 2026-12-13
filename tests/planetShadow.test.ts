import { describe, expect, it } from "vitest";

import { sunRayClosestApproach } from "@/scene/planetShadow";

describe("sunRayClosestApproach", () => {
  it("returns the closest distance when Saturn lies between the point and the Sun", () => {
    const point = { x: -3, y: 4, z: 0 };
    const sun = { x: 5, y: 0, z: 0 };

    expect(sunRayClosestApproach(point, sun)).toBeCloseTo(Math.sqrt(5));
  });

  it("returns 0 when the ray passes through Saturn's center", () => {
    const point = { x: -2, y: -4, z: 0 };
    const sun = { x: 4, y: 8, z: 0 };

    expect(sunRayClosestApproach(point, sun)).toBeCloseTo(0);
  });

  it("returns null when the point is on the Sun's side of Saturn", () => {
    const point = { x: 2, y: 0, z: 0 };
    const sun = { x: 10, y: 0, z: 0 };

    expect(sunRayClosestApproach(point, sun)).toBeNull();
  });
});
