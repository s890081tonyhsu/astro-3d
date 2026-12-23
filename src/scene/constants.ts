/** Width × height segments: at 3R the outline's sagitta stays under a pixel (32×16 shows facets). */
export const SPHERE_SEGMENTS = [64, 32] as const;

/**
 * Smallest on-screen planet radius in the illustrative scale, in CSS pixels. At the default
 * ×1000 the overview shows Mercury at about 1.2 px and Mars at 1.7 px.
 */
export const MIN_PIXEL_RADIUS = 3;

/** Ambient light intensity: lights the night sides, and sets how dark shadows get. */
export const AMBIENT_INTENSITY = 0.05;

/** On-screen diameter of a moon's or small body's point, in CSS pixels. */
export const POINT_DIAMETER = 4;

/** Default distance of the innermost moon in the illustrative scale, in enlarged planet radii. */
export const MOON_MARGIN = 1.5;

/** Color of the planets' and small bodies' orbits. */
export const ORBIT_COLOR = "#555";

/** Color of a probe's traveled path: blue, brighter than the gray orbits so the two read apart. */
export const PROBE_PATH_COLOR = "#4f9fe0";

/** Color of the focused body's orbit or path, apart from the gray orbits and blue paths. */
export const FOCUS_TRACK_COLOR = "#f5c542";

/**
 * Opacity of an unfocused small body's orbit: the planets' orbits, in the same gray, stay the
 * overview's structure. Picked from screenshots; see docs/project/roadmap.md item 11.
 */
export const SMALL_BODY_ORBIT_OPACITY = 0.35;

/**
 * Opacity of an unfocused probe path or Lagrange trail: above a small body's orbit's, since it is
 * the line that leads back to the Solar System.
 */
export const SPACECRAFT_TRACK_OPACITY = 0.6;
