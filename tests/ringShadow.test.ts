import { describe, expect, it } from "vitest";

import { ringPlaneCrossing } from "@/scene/ringShadow";

describe("ringPlaneCrossing", () => {
  it("returns the crossing radius when the point is above the plane and the Sun below", () => {
    const point = { x: 0, y: 2, z: 0 };
    const sun = { x: 6, y: -2, z: 8 };

    expect(ringPlaneCrossing(point, sun)).toBe(5);
  });

  it("returns null when the point and the Sun are on the same side", () => {
    const point = { x: 1, y: 2, z: 3 };
    const sun = { x: 4, y: 6, z: 5 };

    expect(ringPlaneCrossing(point, sun)).toBeNull();
  });

  it("returns null when the ray runs parallel to the plane", () => {
    const point = { x: 0, y: 3, z: 0 };
    const sun = { x: 10, y: 3, z: 10 };

    expect(ringPlaneCrossing(point, sun)).toBeNull();
  });
});
