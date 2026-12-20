import { isLagrangeCraft } from "@/astro/lagrange";
import { isProbe } from "@/astro/probes";
import { isSmallBody } from "@/astro/smallBodies";

import type { Body } from "@/astro/bodies";
import type { FocusTarget } from "@/state/store";

/** Label text: a short name where one exists, or always the full article title. */
export type LabelLength = "short" | "full";

export const LABEL_LENGTHS = ["short", "full"] as const satisfies readonly LabelLength[];

/**
 * What the display toggles hide: every label, every orbit, path and trail, the probes with the
 * Lagrange-point spacecraft, and the small bodies. The Sun, the planets and the moons always show.
 */
export type DisplayLayer = "labels" | "tracks" | "probes" | "smallBodies";

export const DISPLAY_LAYERS = [
  "labels",
  "tracks",
  "probes",
  "smallBodies",
] as const satisfies readonly DisplayLayer[];

/** Which layers are on. */
export type Shown = Readonly<Record<DisplayLayer, boolean>>;

/** The parts of a body drawn on their own: its point or sphere, its label, its orbit or path. */
export type BodyPart = "point" | "label" | "track";

/**
 * Whether `part` of `body` is drawn under the toggles in `shown`. The focused body shows whole,
 * whatever the toggles. Says nothing about data: a shown part still hides while its data loads.
 */
export function isShown(body: Body, part: BodyPart, shown: Shown, focus: FocusTarget): boolean {
  // practice: the focused body always shows. A probe or Lagrange craft hides with "probes", a
  // small body with "smallBodies"; the Sun, planets and moons have no such layer. A label also
  // needs "labels", a track "tracks". isProbe, isLagrangeCraft and isSmallBody tell the groups.
  if (focus === body) return true;

  if ((isProbe(body) || isLagrangeCraft(body)) && !shown.probes) return false;
  if (isSmallBody(body) && !shown.smallBodies) return false;

  if (part === "label") return shown.labels;
  if (part === "track") return shown.tracks;
  return true;
}
