import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { AU_M, cameraOffsetMeters } from "@/scene/closeUp";

const VOYAGER_1_AU = new Vector3(-32.26, 99.457, 137.464);

describe("cameraOffsetMeters", () => {
  it("gives the offset in meters for a camera 25 m from the craft", () => {
    const craft = new Vector3(1.5, -0.25, 0.1);
    const deltaMeters = new Vector3(25, 0, 0);
    const camera = craft.clone().addScaledVector(deltaMeters, 1 / AU_M);
    const out = new Vector3();

    cameraOffsetMeters(camera, craft, out);

    expect(out.distanceTo(deltaMeters)).toBeLessThan(1e-3);
  });

  it("keeps the offset to a few millimetres at Voyager 1's distance", () => {
    const expectedMeters = new Vector3(1200, -450, 80);
    const camera = VOYAGER_1_AU.clone().addScaledVector(expectedMeters, 1 / AU_M);
    const out = new Vector3();

    cameraOffsetMeters(camera, VOYAGER_1_AU, out);

    expect(out.distanceTo(expectedMeters)).toBeLessThan(0.01);
  });

  it("writes into out and returns it", () => {
    const craft = new Vector3(1, 2, 3);
    const deltaMeters = new Vector3(10, 0, 0);
    const camera = craft.clone().addScaledVector(deltaMeters, 1 / AU_M);
    const out = new Vector3(999, 999, 999);

    const returned = cameraOffsetMeters(camera, craft, out);

    expect(returned).toBe(out);
    expect(out.distanceTo(deltaMeters)).toBeLessThan(1e-3);

    const aliased = camera.clone();
    const sameRef = cameraOffsetMeters(aliased, craft, aliased);
    expect(sameRef).toBe(aliased);
    expect(aliased.distanceTo(deltaMeters)).toBeLessThan(1e-3);
  });
});
