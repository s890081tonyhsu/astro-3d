import { Matrix4, Quaternion, Vector3 } from "three";

import { bodyAxes } from "@/astro/poles";

import type { Body } from "@/astro/poles";

type Euler = [number, number, number];

/**
 * SolarSystemRoot's rotation. Children use J2000 ecliptic coordinates (Z = north ecliptic pole);
 * −90° about X maps them to three.js Y-up: (x, y, z) → (x, z, −y).
 */
export const ECLIPTIC_TO_Y_UP: Euler = [-Math.PI / 2, 0, 0];

/**
 * Turns a sphere under SolarSystemRoot so its poles (three.js local Y) lie along the body's pole,
 * and its local X along the body's node, where the spin round measures the prime meridian from.
 */
export function bodyQuaternion(body: Body): Quaternion {
  const { pole, node } = bodyAxes(body);

  const X = new Vector3(...node);
  const Y = new Vector3(...pole);
  const Z = new Vector3().crossVectors(X, Y);
  const matrix = new Matrix4().makeBasis(X, Y, Z);

  return new Quaternion().setFromRotationMatrix(matrix);
}
