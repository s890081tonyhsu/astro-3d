import { RingGeometry } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { applyRadialUvs } from "@/scene/ringUv";

const INNER = 1;
const OUTER = 3;

// phiSegments = 4 puts rings at these radii
const EXPECTED_U: [radius: number, u: number][] = [
  [1, 0],
  [1.5, 0.25],
  [2, 0.5],
  [2.5, 0.75],
  [3, 1],
];

describe("applyRadialUvs", () => {
  let geometry: RingGeometry;

  beforeAll(() => {
    geometry = new RingGeometry(INNER, OUTER, 8, 4);
    applyRadialUvs(geometry, INNER, OUTER);
  });

  it("gives u = 0 to every vertex on the inner edge", () => {
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;

    const us = Array.from({ length: pos.count }, (_, i) => uv.getX(i)).filter((_, idx) => {
      const radius = Math.hypot(pos.getX(idx), pos.getY(idx));
      return Math.abs(radius - INNER) <= 1e-6;
    });

    expect(us.length).toBe(9);
    us.forEach((u) => expect(u).toBeCloseTo(0));
  });

  it("gives u = 1 to every vertex on the outer edge", () => {
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;

    const us = Array.from({ length: pos.count }, (_, i) => uv.getX(i)).filter((_, idx) => {
      const radius = Math.hypot(pos.getX(idx), pos.getY(idx));
      return Math.abs(OUTER - radius) <= 1e-6;
    });

    expect(us.length).toBe(9);
    us.forEach((u) => expect(u).toBeCloseTo(1));
  });

  it("grows u linearly with the radius in between", () => {
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;

    const sets = Array.from({ length: pos.count }, (_, i) => ({
      radius: Math.hypot(pos.getX(i), pos.getY(i)),
      u: uv.getX(i),
    }));

    expect(sets.length).toBe(45); // (8 + 1) * (4 + 1)
    sets.forEach(({ radius, u }, i) => {
      const row = EXPECTED_U.find(([r]) => Math.abs(r - radius) <= 1e-6);
      expect(row, `vertex ${i}: r = ${radius}`).toBeDefined();
      expect(u).toBeCloseTo(row![1]);
    });
  });

  it("keeps every u within [0, 1]", () => {
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;

    const us = Array.from({ length: pos.count }, (_, i) => uv.getX(i));

    expect(us.length).toBe(45); // (8 + 1) * (4 + 1)
    us.forEach((u, i) => {
      expect(u, `u[${i}]`).toBeGreaterThanOrEqual(0);
      expect(u, `u[${i}]`).toBeLessThanOrEqual(1);
    });
  });
});
