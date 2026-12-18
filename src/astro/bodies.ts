import { planets } from "./elements";
import { lagrangeCraft } from "./lagrange";
import { moons } from "./moons";
import { probes } from "./probes";
import { smallBodies } from "./smallBodies";

import type { Planet } from "./elements";
import type { LagrangeCraft } from "./lagrange";
import type { Moon } from "./moons";
import type { Probe } from "./probes";
import type { SmallBody } from "./smallBodies";

/**
 * Every body the scene draws: the Sun, the planets outward, the moons, the small bodies, the
 * probes, then the Lagrange-point spacecraft.
 */
export type Body = "sun" | Planet | Moon | SmallBody | Probe | LagrangeCraft;

export const bodies: readonly Body[] = [
  "sun",
  ...planets,
  ...moons,
  ...smallBodies,
  ...probes,
  ...lagrangeCraft,
];

// Mean radii (km), NASA Planetary Fact Sheet
export const SUN_RADIUS_KM = 695_700;

export const PLANET_RADIUS_KM: Record<Planet, number> = {
  mercury: 2_439.7,
  venus: 6_051.8,
  earth: 6_371.0, // Earth's own radius; the position is the Earth-Moon barycenter
  mars: 3_389.5,
  jupiter: 69_911,
  saturn: 58_232,
  uranus: 25_362,
  neptune: 24_622,
};

// Radii (km) that the ring texture spans: C ring inner edge to F ring. Read off the texture: the
// Cassini division (117,580–122,170 km) falls at 0.67–0.71 of its width.
export const SATURN_RING_KM = { inner: 74_500, outer: 140_220 } as const;
