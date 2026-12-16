/** Small bodies, outward by semi-major axis: Ceres 2.77 au, Halley 17.8 au, Pluto 39.5 au. */
export const smallBodies = ["ceres", "halley", "pluto"] as const;
export type SmallBody = (typeof smallBodies)[number];

/** Horizons CENTER of every small body's ephemeris: the Sun, so positions are heliocentric. */
export const SMALL_BODY_CENTER = "500@10";

/** Narrows a body id to a small body. */
export function isSmallBody(body: string): body is SmallBody {
  return (smallBodies as readonly string[]).includes(body);
}
