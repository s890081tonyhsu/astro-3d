import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { AU_M, cameraOffsetMeters, LIT_VIEW_ANGLE, litViewDirection } from "@/scene/closeUp";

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

describe("litViewDirection", () => {
  function expectTurnedToAngle(current: Vector3, toSun: Vector3, out: Vector3) {
    expect(out.angleTo(toSun)).toBeCloseTo(LIT_VIEW_ANGLE, 5);
    expect(out.length()).toBeCloseTo(1, 5);

    const normal = new Vector3().crossVectors(current, toSun);
    expect(Math.abs(out.dot(normal))).toBeLessThanOrEqual(1e-6);

    const expectedDelta = Math.abs(current.angleTo(toSun) - LIT_VIEW_ANGLE);
    expect(out.angleTo(current)).toBeCloseTo(expectedDelta, 5);
  }

  it("turns a nearer direction out to exactly maxAngle, on its own side of the Sun", () => {
    const toSun = new Vector3(1, 0, 0).normalize();
    const initialAngle = LIT_VIEW_ANGLE * 0.5;
    const current = new Vector3(Math.cos(initialAngle), Math.sin(initialAngle), 0).normalize();
    const out = new Vector3();

    litViewDirection(current, toSun, LIT_VIEW_ANGLE, out);

    expectTurnedToAngle(current, toSun, out);
  });

  it("turns a farther direction to exactly maxAngle, on its own side of the Sun", () => {
    const toSun = new Vector3(0, 1, 0).normalize();
    const initialAngle = LIT_VIEW_ANGLE + 0.6;
    const current = new Vector3(Math.sin(initialAngle), Math.cos(initialAngle), 0).normalize();
    const out = new Vector3();

    litViewDirection(current, toSun, LIT_VIEW_ANGLE, out);

    expectTurnedToAngle(current, toSun, out);
  });

  it("turns a direction straight away from the Sun to maxAngle from it", () => {
    const toSun = new Vector3(0, 0, 1).normalize();
    const current = toSun.clone().negate();
    const out = new Vector3();

    litViewDirection(current, toSun, LIT_VIEW_ANGLE, out);

    expect(out.angleTo(toSun)).toBeCloseTo(LIT_VIEW_ANGLE, 5);
    expect(out.length()).toBeCloseTo(1, 5);
  });

  it("turns a direction straight toward the Sun to maxAngle from it", () => {
    const toSun = new Vector3(0, 0, 1).normalize();
    const current = toSun.clone();
    const out = new Vector3();

    litViewDirection(current, toSun, LIT_VIEW_ANGLE, out);

    expect(out.angleTo(toSun)).toBeCloseTo(LIT_VIEW_ANGLE, 5);
    expect(out.length()).toBeCloseTo(1, 5);
  });

  it("writes into out and returns it", () => {
    const toSun = new Vector3(1, 0, 0).normalize();
    const current = new Vector3(-0.4, 0.916515138991168, 0).normalize();
    const out = new Vector3(0, 0, 0);

    const returned = litViewDirection(current, toSun, LIT_VIEW_ANGLE, out);

    expect(returned).toBe(out);
    expect(out.angleTo(toSun)).toBeCloseTo(LIT_VIEW_ANGLE, 5);
  });
});
