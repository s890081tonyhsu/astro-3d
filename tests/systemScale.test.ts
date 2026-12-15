import { describe, expect, it } from "vitest";

import { systemScale } from "@/scene/systemScale";

describe("systemScale", () => {
  it("puts the innermost moon margin enlarged planet radii from the center", () => {
    const k = systemScale(10, 2, 5, 3);
    expect(k).toBe(12);
    expect(5 * k).toBe(3 * 10 * 2);
  });

  it("never shrinks the system below true scale (k ≥ 1)", () => {
    expect(systemScale(2, 1, 20, 1.5)).toBe(1);
    expect(systemScale(5, 2, 30, 3)).toBe(1);
  });
});
