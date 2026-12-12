import { describe, expect, it } from "vitest";

import { kmToWorld } from "@/scene/units";

describe("kmToWorld", () => {
  it("maps one au in km to 1", () => {
    const km = 149_597_870.7; // 1 AU in km
    expect(kmToWorld(km)).toBeCloseTo(1, 10);
  });

  it("maps Earth's mean radius to about 4.25875e-5", () => {
    const radius = 6371; // earth radius in km
    expect(kmToWorld(radius) / 4.25875e-5).toBeCloseTo(1, 5);
  });

  it("is linear: twice the km, twice the world length", () => {
    expect(kmToWorld(2) / kmToWorld(1)).toBeCloseTo(2);
  });
});
