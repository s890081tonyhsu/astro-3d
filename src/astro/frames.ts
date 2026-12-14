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
