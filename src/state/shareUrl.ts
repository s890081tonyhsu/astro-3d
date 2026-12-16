import { VALID_JD_MAX, VALID_JD_MIN } from "@/astro/elements";
import { dateToJd, jdToDate } from "@/astro/time";
import { FOCUS_TARGETS, SCALE_MODES } from "@/state/store";

import type { JulianDate } from "@/astro/time";
import type { FocusTarget, ScaleMode } from "@/state/store";

/** What a shared link restores. Playback is left out: a link always opens paused. */
export type SharedView = {
  jd: JulianDate;
  focus: FocusTarget;
  scale: ScaleMode;
};

/** `jd` as a UTC instant to the second, e.g. "2026-12-16T05:32:10Z". */
export function formatInstant(jd: JulianDate): string {
  const ms = jdToDate(jd).getTime();

  return new Date(Math.round(ms / 1000) * 1000).toISOString().replace(".000Z", "Z");
}

/** The query string (without "?") that `parseShareQuery` reads back into `view`. */
export function formatShareQuery(view: SharedView): string {
  return new URLSearchParams({
    t: formatInstant(view.jd),
    focus: view.focus,
    scale: view.scale,
  }).toString();
}

const INSTANT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

function isValidInstant(str: string): boolean {
  if (!INSTANT_RE.test(str)) {
    return false;
  }

  const date = new Date(str);
  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return formatInstant(dateToJd(date)) === str;
}

/**
 * The parts of a shared view that `search` (location.search, with or without "?") names validly.
 * Each parameter stands alone: a missing or invalid one is left out and keeps its default.
 * `t` must be exactly what `formatInstant` writes, a real calendar instant inside
 * VALID_JD_MIN–VALID_JD_MAX; `focus` one of FOCUS_TARGETS; `scale` one of SCALE_MODES.
 */
export function parseShareQuery(search: string): Partial<SharedView> {
  const searchParams = new URLSearchParams(search);
  const result: Partial<SharedView> = {};

  const tString = searchParams.get("t") ?? "";
  if (isValidInstant(tString)) {
    const jd = dateToJd(new Date(tString));
    if (VALID_JD_MIN <= jd && jd <= VALID_JD_MAX) result.jd = jd;
  }

  const focusString = searchParams.get("focus");
  const focus = FOCUS_TARGETS.find((target) => target === focusString);
  if (focus !== undefined) result.focus = focus;

  const scaleString = searchParams.get("scale");
  const scale = SCALE_MODES.find((mode) => mode === scaleString);
  if (scale !== undefined) result.scale = scale;

  return result;
}
