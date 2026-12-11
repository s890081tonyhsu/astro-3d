import { J2000_JD } from "./constants";

import type { Planet } from "./elements";
import type { JulianDate } from "./time";

const DEG_TO_RAD = Math.PI / 180;

export type Body = Planet | "sun";

/** Unit vector, dimensionless */
export type Direction = [number, number, number];

/** Mean obliquity of the ecliptic at J2000, deg: the angle between Earth's equator and the ecliptic. */
export const OBLIQUITY_J2000_DEG = 23.43928;

/**
 * North pole directions in J2000 equatorial coordinates (ICRF), deg: right ascension α₀ and
 * declination δ₀. IAU WGCCRE 2015 report (Archinal et al. 2018), evaluated at J2000 (T = 0) with the
 * periodic terms included, which moves Mars by ~1.5°. The century rates are dropped: over
 * 1800–2050 they move a pole by at most ~0.5°.
 *
 * The IAU "north" pole is the one on the north side of the invariable plane, so Venus and Uranus
 * get tilts of 2.6° and 82.2° with retrograde spin, not 177.4° and 97.8°.
 */
export const POLES: Record<Body, { ra: number; dec: number }> = {
  sun: { ra: 286.13, dec: 63.87 },
  mercury: { ra: 281.0103, dec: 61.4155 },
  venus: { ra: 272.76, dec: 67.16 },
  earth: { ra: 0, dec: 90 },
  mars: { ra: 317.6811, dec: 52.8863 },
  jupiter: { ra: 268.0566, dec: 64.4953 },
  saturn: { ra: 40.589, dec: 83.537 },
  uranus: { ra: 257.311, dec: -15.175 },
  neptune: { ra: 299.3337, dec: 42.9504 },
};

/** Rotates a J2000 equatorial vector into the J2000 ecliptic frame: −ε about the shared X axis. */
export function equatorialToEcliptic([x, y, z]: Direction): Direction {
  const rad = OBLIQUITY_J2000_DEG * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);

  return [x, y * c + z * s, -y * s + z * c];
}

/**
 * A body's axes in the J2000 ecliptic frame, as unit vectors: `pole` is its north pole and `node`
 * is where its equator crosses Earth's equator going north (the IAU's Q, at α₀ + 90°), which
 * `rotationAngle` is measured from.
 */
export function bodyAxes(body: Body): { pole: Direction; node: Direction } {
  const { ra, dec } = POLES[body];
  const a0 = ra * DEG_TO_RAD;
  const d0 = dec * DEG_TO_RAD;

  const cosD0 = Math.cos(d0);
  const sinD0 = Math.sin(d0);
  const cosA0 = Math.cos(a0);
  const sinA0 = Math.sin(a0);

  const poleEq: Direction = [cosD0 * cosA0, cosD0 * sinA0, sinD0];

  const nodeEq: Direction = [-sinA0, cosA0, 0];

  return { pole: equatorialToEcliptic(poleEq), node: equatorialToEcliptic(nodeEq) };
}

/**
 * Prime meridian angle W = w0 + rate · d, deg, with d in days from J2000; same IAU report. Only
 * the linear terms: the periodic ones are at most 0.5° (Neptune). Negative rates are retrograde
 * (Venus, Uranus). Neptune's rate is Karkoschka's 15.97 h period, not the Fact Sheet's 16.11 h.
 */
export const SPIN: Record<Body, { w0: number; rate: number }> = {
  sun: { w0: 84.176, rate: 14.1844 },
  mercury: { w0: 329.5988, rate: 6.1385108 },
  venus: { w0: 160.2, rate: -1.4813688 },
  earth: { w0: 190.147, rate: 360.9856235 },
  mars: { w0: 176.049863, rate: 350.891982443297 },
  jupiter: { w0: 284.95, rate: 870.536 },
  saturn: { w0: 38.9, rate: 810.7939024 },
  uranus: { w0: 203.81, rate: -501.1600928 },
  neptune: { w0: 249.978, rate: 541.1397757 },
};

/**
 * W at `jd`, deg in [0, 360): the angle from `node` to the prime meridian, counterclockwise seen
 * from the north pole. `jd` is UTC where IAU wants TDB; the 69 s turns Earth by only 0.3°.
 */
export function rotationAngle(body: Body, jd: JulianDate): number {
  const { w0, rate } = SPIN[body];

  const d = jd - J2000_JD;
  const w = w0 + rate * d;
  const wrapped = ((w % 360) + 360) % 360;

  return wrapped;
}
