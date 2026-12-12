import { Matrix4, Quaternion, Vector3 } from "three";

import { DEG_TO_RAD } from "@/astro/constants";
import { bodyAxes } from "@/astro/poles";

import type { Body } from "@/astro/poles";

const LOCAL_Y_AXIS = new Vector3(0, 1, 0);
const spinScratch = new Quaternion();

type Euler = [number, number, number];

/**
 * SolarSystemRoot's rotation. Children use J2000 ecliptic coordinates (Z = north ecliptic pole);
 * −90° about X maps them to three.js Y-up: (x, y, z) → (x, z, −y).
 */
export const ECLIPTIC_TO_Y_UP: Euler = [-Math.PI / 2, 0, 0];

/**
 * Turns a sphere under SolarSystemRoot so its poles (three.js local Y) lie along the body's pole,
 * and its local X along the body's node, where W is measured from.
 */
export function bodyQuaternion(body: Body): Quaternion {
  const { pole, node } = bodyAxes(body);

  const X = new Vector3(...node);
  const Y = new Vector3(...pole);
  const Z = new Vector3().crossVectors(X, Y);
  const matrix = new Matrix4().makeBasis(X, Y, Z);

  return new Quaternion().setFromRotationMatrix(matrix);
}

/**
 * Writes `tilt` followed by a spin of `wDeg` about the sphere's own pole into `target`. The texture's
 * prime meridian (u = 0.5) sits on local +X, so W turns it away from the node as the IAU defines.
 * Called every frame, so it reuses a scratch quaternion.
 */
export function applySpin(target: Quaternion, tilt: Quaternion, wDeg: number): void {
  const wRad = wDeg * DEG_TO_RAD;
  spinScratch.setFromAxisAngle(LOCAL_Y_AXIS, wRad);
  target.multiplyQuaternions(tilt, spinScratch);
}
