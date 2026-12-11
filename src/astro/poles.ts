import type { Planet } from "./elements";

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
 * is where its equator crosses Earth's equator going north (the IAU's Q, at α₀ + 90°). Spin is
 * measured from `node`, so the spin round needs it as well as the pole.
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
