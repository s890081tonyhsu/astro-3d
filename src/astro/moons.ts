import { planets } from "./elements";

import type { Planet } from "./elements";

export const moons = ["moon", "io", "europa", "ganymede", "callisto"] as const;
export type Moon = (typeof moons)[number];

/** Each moon's planet. The ephemeris is centered on that planet's system barycenter. */
export const MOON_PARENT: Record<Moon, Planet> = {
  moon: "earth",
  io: "jupiter",
  europa: "jupiter",
  ganymede: "jupiter",
  callisto: "jupiter",
};

/** Horizons CENTER of each ephemeris file, checked when its header loads. */
export const MOON_CENTER: Record<Moon, string> = {
  moon: "500@3",
  io: "500@5",
  europa: "500@5",
  ganymede: "500@5",
  callisto: "500@5",
};

/**
 * Semi-major axis (km), NASA Moon and Jovian Satellite Fact Sheets. The innermost moon of each
 * system sizes it in the illustrative scale.
 */
export const MOON_SEMI_MAJOR_KM: Record<Moon, number> = {
  moon: 384_400,
  io: 421_800,
  europa: 671_100,
  ganymede: 1_070_400,
  callisto: 1_882_700,
};

/**
 * Planet/moon mass ratio for moons heavy enough to pull their planet visibly off the barycenter:
 * the planet sits at −r / ratio, r being the moon's offset. Earth/Moon is EMRAT from JPL DE430.
 * Jupiter is left out: its moons move it at most 219 km from the barycenter (docs/guide/explanation/moons.md).
 */
export const PLANET_MOON_MASS_RATIO: Partial<Record<Moon, number>> = { moon: 81.30056907 };

/** Narrows a body id to a moon. */
export function isMoon(body: string): body is Moon {
  return (moons as readonly string[]).includes(body);
}

export const MOONS_OF = Object.fromEntries(
  planets.map((planet) => [planet, moons.filter((moon) => MOON_PARENT[moon] === planet)]),
) as Record<Planet, Moon[]>;
