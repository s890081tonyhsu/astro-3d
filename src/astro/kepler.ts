import { DAYS_PER_JULIAN_CENTURY, DEG_TO_RAD, J2000_JD, TWO_PI } from "./constants";
import { elements, rates } from "./elements";

import type { Element, Planet } from "./elements";
import type { JulianDate } from "./time";

function normalizeDeg180(angle: number): number {
  const a = ((angle % 360) + 360) % 360;

  if (a > 180) return a - 360;
  return a;
}

function normalizeRad2Pi(angle: number): number {
  const result = angle - TWO_PI * Math.floor(angle / TWO_PI);
  // Float rounding: a tiny negative angle can come out as exactly 2π.
  return result >= TWO_PI || result < 0 ? 0 : result;
}

const MAX_ATTEMPT = 30;
/** Convergence threshold for E, in rad (1e-6 deg). */
const KEPLER_TOLERANCE = DEG_TO_RAD * 0.000001;

/** Solves Kepler's equation M = E − e·sin E for the eccentric anomaly E. Angles in rad. */
function solveKepler(meanRad: number, e: number): number {
  let eccRad = meanRad + e * Math.sin(meanRad);

  for (let _attempt = 0; _attempt < MAX_ATTEMPT; _attempt += 1) {
    const deltaMeanRad = meanRad - (eccRad - e * Math.sin(eccRad));
    const deltaEccRad = deltaMeanRad / (1 - e * Math.cos(eccRad));
    if (Math.abs(deltaEccRad) <= KEPLER_TOLERANCE) return eccRad;

    eccRad += deltaEccRad;
  }

  throw new Error("Still over tolerance, cannot solve.");
}

function getEccRad(element: Element): number {
  const { e, L, longPeri } = element;
  const meanDeg = normalizeDeg180(L - longPeri); // MVP: without b, c, s, f

  const meanRad = meanDeg * DEG_TO_RAD;
  return normalizeRad2Pi(solveKepler(meanRad, e));
}

/** Heliocentric J2000 ecliptic coordinates (x, y, z), in au. */
export type Position = [number, number, number];

/** A planet's orbital elements at `jd`: each J2000 value plus its century rate × T. */
export function getElementsAt(planet: Planet, jd: JulianDate): Element {
  const element = elements[planet];
  const rate = rates[planet];

  const t = (jd - J2000_JD) / DAYS_PER_JULIAN_CENTURY;
  return {
    a: element.a + rate.a * t,
    e: element.e + rate.e * t,
    I: element.I + rate.I * t,
    L: element.L + rate.L * t,
    longPeri: element.longPeri + rate.longPeri * t,
    longNode: element.longNode + rate.longNode * t,
  };
}

/**
 * Heliocentric J2000 ecliptic position, in au, at eccentric anomaly `eccRad`.
 * Places (x′, y′) on the orbital plane, then rotates it by ω, I and Ω.
 */
function getPositionAtE(element: Element, eccRad: number): Position {
  const { a, e, I, longPeri, longNode } = element;

  const argPeriDeg = longPeri - longNode; // ω
  const argPeriRad = argPeriDeg * DEG_TO_RAD;
  const longNodeRad = longNode * DEG_TO_RAD; // Ω
  const incRad = I * DEG_TO_RAD; // I

  // In the orbital plane, au
  const [x, y]: Position = [
    a * (Math.cos(eccRad) - e),
    a * Math.sqrt(1 - Math.pow(e, 2)) * Math.sin(eccRad),
    0,
  ];

  return [
    (Math.cos(argPeriRad) * Math.cos(longNodeRad) -
      Math.sin(argPeriRad) * Math.sin(longNodeRad) * Math.cos(incRad)) *
      x +
      (-Math.sin(argPeriRad) * Math.cos(longNodeRad) -
        Math.cos(argPeriRad) * Math.sin(longNodeRad) * Math.cos(incRad)) *
        y,
    (Math.cos(argPeriRad) * Math.sin(longNodeRad) +
      Math.sin(argPeriRad) * Math.cos(longNodeRad) * Math.cos(incRad)) *
      x +
      (-Math.sin(argPeriRad) * Math.sin(longNodeRad) +
        Math.cos(argPeriRad) * Math.cos(longNodeRad) * Math.cos(incRad)) *
        y,
    Math.sin(argPeriRad) * Math.sin(incRad) * x + Math.cos(argPeriRad) * Math.sin(incRad) * y,
  ];
}

/** The planet's position at `jd`. */
export function getPlanetPosition(planet: Planet, jd: JulianDate): Position {
  const element: Element = getElementsAt(planet, jd);
  const eccRad = getEccRad(element);

  return getPositionAtE(element, eccRad);
}

/** One full orbit of the planet's elements at `jd`; see `orbitPointsOf`. */
export function getOrbitPoints(planet: Planet, jd: JulianDate, segments = 256): Position[] {
  return orbitPointsOf(getElementsAt(planet, jd), segments);
}

/**
 * One full orbit of `element`, as `segments + 2` points.
 *
 * Points sit on a fixed grid E = i · 2π / `segments` (i = 0 … segments), so the line stays put in
 * space as the body moves and does not slide along with it. The body's position at E₀, from the
 * mean longitude L, is inserted between its two neighbouring grid points, so the line passes
 * through it. The last grid point (E = 2π) closes the loop.
 */
export function orbitPointsOf(element: Element, segments = 256): Position[] {
  const eccRad = getEccRad(element);
  const step = TWO_PI / segments;

  const kth = Math.floor(eccRad / step) + 1;
  const position = getPositionAtE(element, eccRad);

  const points = Array.from({ length: segments + 1 }, (_, i) => getPositionAtE(element, i * step));
  return [...points.slice(0, kth), position, ...points.slice(kth)];
}
