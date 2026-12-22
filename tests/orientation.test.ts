import { Euler, Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { DEG_TO_RAD, J2000_JD } from "@/astro/constants";
import { bodyAxes, equatorialToEcliptic, rotationAngle } from "@/astro/poles";
import { assertJulianDate } from "@/astro/time";
import {
  applySpin,
  bodyQuaternion,
  directionAtAngle,
  ECLIPTIC_TO_Y_UP,
  pointAlong,
  STAR_MAP_ROTATION,
} from "@/scene/orientation";

import type { Direction } from "@/astro/poles";

describe("applySpin", () => {
  let tilt: Quaternion;

  beforeAll(() => {
    tilt = bodyQuaternion("earth");
  });

  it("leaves the tilt unchanged at W = 0", () => {
    const target = new Quaternion();
    applySpin(target, tilt, 0);

    const expectedX = new Vector3(1, 0, 0).applyQuaternion(tilt);
    const expectedY = new Vector3(0, 1, 0).applyQuaternion(tilt);
    const actualX = new Vector3(1, 0, 0).applyQuaternion(target);
    const actualY = new Vector3(0, 1, 0).applyQuaternion(target);

    expect(actualX.x).toBeCloseTo(expectedX.x, 8);
    expect(actualX.y).toBeCloseTo(expectedX.y, 8);
    expect(actualX.z).toBeCloseTo(expectedX.z, 8);
    expect(actualY.x).toBeCloseTo(expectedY.x, 8);
    expect(actualY.y).toBeCloseTo(expectedY.y, 8);
    expect(actualY.z).toBeCloseTo(expectedY.z, 8);
  });

  // Local +X is the texture's prime meridian (u = 0.5); after applySpin it must point where
  // rotationAngle says: cos W · node + sin W · (pole × node). This pins the sign of the spin.
  it("turns local +X onto cos W · node + sin W · (pole × node)", () => {
    const jd = J2000_JD + 0.25;
    assertJulianDate(jd);
    const wDeg = rotationAngle("earth", jd);
    const wRad = wDeg * DEG_TO_RAD;

    const target = new Quaternion();
    applySpin(target, tilt, wDeg);

    const cosW = Math.cos(wRad);
    const sinW = Math.sin(wRad);

    const { pole, node } = bodyAxes("earth");
    const poleVec = new Vector3(...pole);
    const nodeVec = new Vector3(...node);
    const normalVec = new Vector3().crossVectors(poleVec, nodeVec).normalize();

    const expectedX = new Vector3().addVectors(
      new Vector3().copy(nodeVec).multiplyScalar(cosW),
      new Vector3().copy(normalVec).multiplyScalar(sinW),
    );
    const actualX = new Vector3(1, 0, 0).applyQuaternion(target);

    expect(actualX.x).toBeCloseTo(expectedX.x, 8);
    expect(actualX.y).toBeCloseTo(expectedX.y, 8);
    expect(actualX.z).toBeCloseTo(expectedX.z, 8);
  });

  it("keeps local +Y on the pole whatever W is", () => {
    const angles = [0, 37.5, 90, -123.4, 270, 720];
    const { pole } = bodyAxes("earth");
    const target = new Quaternion();

    angles.forEach((wDeg) => {
      applySpin(target, tilt, wDeg);
      const actualY = new Vector3(0, 1, 0).applyQuaternion(target);

      expect(actualY.x, `wDeg=${wDeg} x`).toBeCloseTo(pole[0], 8);
      expect(actualY.y, `wDeg=${wDeg} y`).toBeCloseTo(pole[1], 8);
      expect(actualY.z, `wDeg=${wDeg} z`).toBeCloseTo(pole[2], 8);
    });
  });
});

function raDecToEquatorial(raDeg: number, decDeg: number): Direction {
  const ra = raDeg * DEG_TO_RAD;
  const dec = decDeg * DEG_TO_RAD;
  return [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
}

function applyEuler(vec: Direction, euler: readonly [number, number, number]): Vector3 {
  return new Vector3(...vec).applyEuler(new Euler(...euler));
}

describe("STAR_MAP_ROTATION", () => {
  const CASES = [
    ["vernal equinox (RA 0, Dec 0)", 0, 0],
    ["north celestial pole (arbitrary RA, Dec +90)", 123.4, 90],
    ["Aldebaran (RA 68.98, Dec +16.51)", 68.98, 16.51],
  ] as const;

  it.each(CASES)("puts %s where the scene draws its direction", (_label, raDeg, decDeg) => {
    const [x, y, z] = raDecToEquatorial(raDeg, decDeg);

    const onMap = applyEuler([x, z, -y], STAR_MAP_ROTATION);
    const inScene = applyEuler(equatorialToEcliptic([x, y, z]), ECLIPTIC_TO_Y_UP);

    expect(onMap.distanceTo(inScene)).toBeLessThanOrEqual(1e-6);
  });
});

const VOYAGER_AXIS = new Vector3(0, 1, 0);
const VOYAGER_UP = new Vector3(0, 0, 1);
const WORLD_UP = new Vector3(0, 1, 0);

describe("pointAlong", () => {
  function expectVecClose(actual: Vector3, expected: Vector3, tol = 1e-6) {
    expect(actual.distanceTo(expected)).toBeLessThanOrEqual(tol);
  }

  it("turns axis onto direction", () => {
    const direction = new Vector3(0.4, -0.7, 0.58309518948453).normalize();
    const out = new Quaternion();

    pointAlong(VOYAGER_AXIS, VOYAGER_UP, direction, WORLD_UP, out);
    const rotatedAxis = VOYAGER_AXIS.clone().applyQuaternion(out);
    expectVecClose(rotatedAxis, direction);
  });

  it("leans up toward worldUp, perpendicular to direction", () => {
    const direction = new Vector3(0.4, -0.7, 0.58309518948453).normalize();
    const out = new Quaternion();

    pointAlong(VOYAGER_AXIS, VOYAGER_UP, direction, WORLD_UP, out);

    const rotatedUp = VOYAGER_UP.clone().applyQuaternion(out);
    const expectedUp = WORLD_UP.clone()
      .addScaledVector(direction, -WORLD_UP.dot(direction))
      .normalize();

    expect(Math.abs(rotatedUp.dot(direction))).toBeLessThanOrEqual(1e-6);
    expectVecClose(rotatedUp, expectedUp);
  });

  it("gives the identity when axis and up already match direction and worldUp", () => {
    const direction = new Vector3(1, 0, 0);
    const worldUp = new Vector3(0, 1, 0);
    const out = new Quaternion();

    pointAlong(direction, worldUp, direction, worldUp, out);

    const identity = new Quaternion();
    expect(Math.abs(out.dot(identity))).toBeGreaterThanOrEqual(1 - 1e-6);
  });

  it("writes into out and returns it", () => {
    const direction = new Vector3(0.3, 0.8, -0.5196152422706632).normalize();
    const out = new Quaternion(0.2, -0.4, 0.6, 0.5).normalize();

    const returned = pointAlong(VOYAGER_AXIS, VOYAGER_UP, direction, WORLD_UP, out);

    expect(returned).toBe(out);
    expectVecClose(VOYAGER_AXIS.clone().applyQuaternion(out), direction);
  });
});

const ANGLE = 45 * DEG_TO_RAD;

describe("directionAtAngle", () => {
  function expectTurnedToAngle(current: Vector3, axis: Vector3, out: Vector3) {
    expect(out.angleTo(axis)).toBeCloseTo(ANGLE, 5);
    expect(out.length()).toBeCloseTo(1, 5);

    const normal = new Vector3().crossVectors(current, axis);
    expect(Math.abs(out.dot(normal))).toBeLessThanOrEqual(1e-6);

    const expectedDelta = Math.abs(current.angleTo(axis) - ANGLE);
    expect(out.angleTo(current)).toBeCloseTo(expectedDelta, 5);
  }

  it("turns a nearer direction out to exactly the angle, on its own side of the axis", () => {
    const axis = new Vector3(1, 0, 0).normalize();
    const initialAngle = ANGLE * 0.5;
    const current = new Vector3(Math.cos(initialAngle), Math.sin(initialAngle), 0).normalize();
    const out = new Vector3();

    directionAtAngle(current, axis, ANGLE, out);

    expectTurnedToAngle(current, axis, out);
  });

  it("turns a farther direction to exactly the angle, on its own side of the axis", () => {
    const axis = new Vector3(0, 1, 0).normalize();
    const initialAngle = ANGLE + 0.6;
    const current = new Vector3(Math.sin(initialAngle), Math.cos(initialAngle), 0).normalize();
    const out = new Vector3();

    directionAtAngle(current, axis, ANGLE, out);

    expectTurnedToAngle(current, axis, out);
  });

  it("turns a direction straight against the axis to the angle from it", () => {
    const axis = new Vector3(0, 0, 1).normalize();
    const current = axis.clone().negate();
    const out = new Vector3();

    directionAtAngle(current, axis, ANGLE, out);

    expect(out.angleTo(axis)).toBeCloseTo(ANGLE, 5);
    expect(out.length()).toBeCloseTo(1, 5);
  });

  it("turns a direction straight along the axis to the angle from it", () => {
    const axis = new Vector3(0, 0, 1).normalize();
    const current = axis.clone();
    const out = new Vector3();

    directionAtAngle(current, axis, ANGLE, out);

    expect(out.angleTo(axis)).toBeCloseTo(ANGLE, 5);
    expect(out.length()).toBeCloseTo(1, 5);
  });

  it("writes into out and returns it", () => {
    const axis = new Vector3(1, 0, 0).normalize();
    const current = new Vector3(-0.4, 0.916515138991168, 0).normalize();
    const out = new Vector3(0, 0, 0);

    const returned = directionAtAngle(current, axis, ANGLE, out);

    expect(returned).toBe(out);
    expect(out.angleTo(axis)).toBeCloseTo(ANGLE, 5);
  });
});
