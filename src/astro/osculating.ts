import { AU_KM, RAD_TO_DEG, TWO_PI } from "./constants";

import type { Element } from "./elements";

/** A vector in km or km/d, J2000 ecliptic. */
type Vector = readonly [number, number, number];

/** The Sun's GM, km³/d²: DE440's 132,712,440,041.279419 km³/s², the value Horizons uses for small bodies. */
export const GM_SUN_KM3_PER_DAY2 = 132_712_440_041.279419 * 86_400 ** 2;

function dot(a: Vector, b: Vector): number {
  const [ax, ay, az] = a;
  const [bx, by, bz] = b;
  return ax * bx + ay * by + az * bz;
}

function cross(a: Vector, b: Vector): Vector {
  const [ax, ay, az] = a;
  const [bx, by, bz] = b;
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function linearCombination(a: Vector, b: Vector, ta: number, tb: number): Vector {
  return [ta * a[0] + tb * b[0], ta * a[1] + tb * b[1], ta * a[2] + tb * b[2]];
}

function innerAngle(a: Vector, b: Vector): number {
  const aDotB = dot(a, b);
  const da = Math.hypot(a[0], a[1], a[2]);
  const db = Math.hypot(b[0], b[1], b[2]);

  const val = aDotB / (da * db);
  const clamp = Math.min(Math.max(val, -1), 1);
  return Math.acos(clamp);
}

function normalizeRad2Pi(angle: number): number {
  const result = angle - TWO_PI * Math.floor(angle / TWO_PI);
  // Float rounding: a tiny negative angle can come out as exactly 2π.
  return result >= TWO_PI || result < 0 ? 0 : result;
}

/**
 * Osculating elements: the two-body ellipse that passes through `position` (km) with `velocity`
 * (km/d) around a center of gravitational parameter `mu` (km³/d²). Elliptic orbits only (e < 1).
 *
 * Returned in the shape of JPL's approximate elements, so kepler.ts draws them like a planet's:
 * a in au; I, Ω (longNode), ϖ = Ω + ω (longPeri) and L = ϖ + M in degrees. Ω is undefined for an
 * orbit in the ecliptic plane (I = 0); none of the small bodies has one.
 */
export function stateToElement(position: Vector, velocity: Vector, mu: number): Element {
  const r = Math.hypot(position[0], position[1], position[2]);
  const v = Math.hypot(velocity[0], velocity[1], velocity[2]);
  const rDotV = dot(position, velocity);

  const h = cross(position, velocity);
  const n = cross([0, 0, 1], h);
  const eVec = linearCombination(position, velocity, (v * v - mu / r) / mu, -rDotV / mu);

  const a = 1 / (2 / r - (v * v) / mu) / AU_KM;
  const e = Math.hypot(eVec[0], eVec[1], eVec[2]);

  const I = Math.acos(h[2] / Math.hypot(h[0], h[1], h[2])) * RAD_TO_DEG;
  const longNode = normalizeRad2Pi(Math.atan2(n[1], n[0])) * RAD_TO_DEG;

  const omegaAngle = innerAngle(n, eVec);
  const omegaRad = dot(cross(n, eVec), h) < 0 ? TWO_PI - omegaAngle : omegaAngle;
  const omegaDeg = omegaRad * RAD_TO_DEG;
  const longPeri = (((longNode + omegaDeg) % 360) + 360) % 360;

  const nuAngle = innerAngle(eVec, position);
  const nu = rDotV < 0 ? TWO_PI - nuAngle : nuAngle;

  const E = normalizeRad2Pi(Math.atan2(Math.sqrt(1 - e * e) * Math.sin(nu), e + Math.cos(nu)));
  const M = (E - e * Math.sin(E)) * RAD_TO_DEG;

  const L = (((longPeri + M) % 360) + 360) % 360;

  return { a, e, I, L, longPeri, longNode };
}
