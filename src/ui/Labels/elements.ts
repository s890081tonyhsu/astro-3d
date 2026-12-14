import type { Body } from "@/astro/bodies";

/** Label buttons by body: `<Labels>` fills it through refs, `<LabelTracker>` moves them. */
export const labelElements = new Map<Body, HTMLElement>();
