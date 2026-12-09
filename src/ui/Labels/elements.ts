import type { Planet } from "@/astro/elements";

/** Label buttons by planet: `<Labels>` fills it through refs, `<LabelTracker>` moves them. */
export const labelElements = new Map<Planet, HTMLElement>();
