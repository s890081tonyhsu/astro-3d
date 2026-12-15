import { planets } from "./elements";

import type { Planet } from "./elements";

export const moons = ["moon"] as const;
export type Moon = (typeof moons)[number];

/** Each moon's planet. The ephemeris is centered on that planet's system barycenter. */
export const MOON_PARENT: Record<Moon, Planet> = { moon: "earth" };

/** Horizons CENTER of each ephemeris file, checked when its header loads. */
export const MOON_CENTER: Record<Moon, string> = { moon: "500@3" };

/** Semi-major axis (km), NASA Moon Fact Sheet. Sizes the moon system in the illustrative scale. */
export const MOON_SEMI_MAJOR_KM: Record<Moon, number> = { moon: 384_400 };

/**
 * Planet/moon mass ratio for moons heavy enough to pull their planet visibly off the barycenter:
 * the planet sits at −r / ratio, r being the moon's offset. Earth/Moon is EMRAT from JPL DE430.
 */
export const PLANET_MOON_MASS_RATIO: Partial<Record<Moon, number>> = { moon: 81.30056907 };

export const MOONS_OF = Object.fromEntries(
  planets.map((planet) => [planet, moons.filter((moon) => MOON_PARENT[moon] === planet)]),
) as Record<Planet, Moon[]>;
