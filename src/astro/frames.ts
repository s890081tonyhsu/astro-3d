import { RAD_TO_DEG } from "./constants";

import type { Position } from "./kepler";

/** Spherical ecliptic coordinates. */
export type Spherical = {
  /** Ecliptic longitude λ, degrees, in [0, 360). */
  lon: number;
  /** Ecliptic latitude β, degrees, in [−90, 90]. */
  lat: number;
  /** Distance, in the input's unit. */
  r: number;
};

/** Rectangular ecliptic (x, y, z) to λ, β, r. The origin gives all zeros. */
export function toSpherical(position: Position): Spherical {
  const [x, y, z] = position;

  const r = Math.hypot(x, y, z);
  if (r === 0) return { lon: 0, lat: 0, r: 0 };

  let lon = Math.atan2(y, x) * RAD_TO_DEG;
  if (lon < 0) lon += 360;
  if (lon >= 360) lon = 0;

  const xyDist = Math.hypot(x, y);
  const lat = Math.atan2(z, xyDist) * RAD_TO_DEG;

  return { lon, lat, r };
}

/**
 * Writes `offset`, a position relative to the Earth–Moon barycenter, into `out` in the Sun–Earth
 * rotating frame of that moment: turned about the ecliptic pole by −λ, λ being the ecliptic
 * longitude of `barycenter`, the barycenter's heliocentric position at the same moment. So +x
 * points away from the Sun, +y along Earth's motion, and z stays. Units are the caller's; only
 * the direction of `barycenter` matters. `out` may be `offset`.
 */
export function toRotatingFrame(offset: Position, barycenter: Position, out: Position): void {
  const lon = Math.atan2(barycenter[1], barycenter[0]);
  const cos = Math.cos(lon);
  const sin = Math.sin(lon);

  const x = offset[0];
  const y = offset[1];
  const z = offset[2];

  out[0] = x * cos + y * sin;
  out[1] = -x * sin + y * cos;
  out[2] = z;
}
