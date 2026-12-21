import { Euler, Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { DEG_TO_RAD, J2000_JD } from "@/astro/constants";
import { bodyAxes, equatorialToEcliptic, rotationAngle } from "@/astro/poles";
import { assertJulianDate } from "@/astro/time";
import {
  applySpin,
  bodyQuaternion,
  ECLIPTIC_TO_Y_UP,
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
