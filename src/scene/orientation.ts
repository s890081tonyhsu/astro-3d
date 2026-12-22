import { Matrix4, Quaternion, Vector3 } from "three";

import { DEG_TO_RAD } from "@/astro/constants";
import { bodyAxes, OBLIQUITY_J2000_DEG } from "@/astro/poles";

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
 * scene.backgroundRotation that lays the star map, drawn in J2000 equatorial coordinates, onto the
 * scene's sky. The map has RA 0h at its center, RA increasing to the left and north up. three.js
 * reads an equirectangular background along a direction (x, y, z) as: +x at the image center, +y
 * at the top, +z a quarter turn right of the center. backgroundRotation turns the background the
 * way an object's rotation would turn the object.
 */
export const STAR_MAP_ROTATION: Euler = [-(OBLIQUITY_J2000_DEG * DEG_TO_RAD), 0, 0];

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

const w1 = new Vector3();
const w2 = new Vector3();
const w3 = new Vector3();
const l3 = new Vector3();

const worldMatrix = new Matrix4();
const localMatrix = new Matrix4();

/**
 * Writes into `out` the rotation that points a model's local `axis` along `direction`, turned about
 * that line so the model's local `up` leans as far toward `worldUp` as it can. All four are unit
 * vectors; `up` is perpendicular to `axis`, and `direction` must not be parallel to `worldUp`. A
 * spacecraft takes the direction its operations fix, such as an antenna toward Earth; the lean
 * toward ecliptic north only stands in for the roll, which has no data.
 */
export function pointAlong(
  axis: Vector3,
  up: Vector3,
  direction: Vector3,
  worldUp: Vector3,
  out: Quaternion,
): Quaternion {
  w1.copy(direction);
  w2.copy(worldUp).addScaledVector(w1, -worldUp.dot(w1)).normalize();
  w3.crossVectors(w1, w2);

  l3.crossVectors(axis, up);

  worldMatrix.makeBasis(w1, w2, w3);
  localMatrix.makeBasis(axis, up, l3).transpose();

  worldMatrix.multiply(localMatrix);
  return out.setFromRotationMatrix(worldMatrix);
}

const sideScratch = new Vector3();
const fallbackAxisScratch = new Vector3();

/**
 * `current` turned to exactly `angle` (radians) from `axis`, staying on `current`'s side of it as
 * far as it can. Both are unit vectors. The camera's direction from a spacecraft it flies to.
 */
export function directionAtAngle(
  current: Vector3,
  axis: Vector3,
  angle: number,
  out: Vector3,
): Vector3 {
  const dot = Math.max(-1, Math.min(1, current.dot(axis)));

  sideScratch.copy(current).addScaledVector(axis, -dot);
  const perpLenSq = sideScratch.lengthSq();

  if (perpLenSq < 1e-12) {
    // Collinear with axis (aligned or anti-parallel): plane is undefined,
    // pick an arbitrary unit side.
    if (Math.abs(axis.y) < 0.9) {
      fallbackAxisScratch.set(0, 1, 0);
    } else {
      fallbackAxisScratch.set(1, 0, 0);
    }

    sideScratch.crossVectors(axis, fallbackAxisScratch).normalize();
  } else {
    sideScratch.multiplyScalar(1 / Math.sqrt(perpLenSq));
  }

  const cosAngle = Math.cos(angle);
  const sinAngle = Math.sin(angle);

  out.copy(axis).multiplyScalar(cosAngle).addScaledVector(sideScratch, sinAngle);
  return out.normalize();
}
