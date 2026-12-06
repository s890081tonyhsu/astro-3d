import type { Planet } from "./elements";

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
