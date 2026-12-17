// Pure: turns a probe's record into the ephemeris tracks scripts/fetch-ephemeris.ts fetches.

import {
  ENCOUNTER_CENTER,
  ENCOUNTER_DAYS,
  FINE_DAYS,
  PROBE_CENTER,
  PROBE_RECORDS,
} from "../src/astro/probes.ts";
import { alignRange } from "./horizonsVectors.ts";

import type { Probe } from "../src/astro/probes.ts";
import type { Track } from "./horizonsVectors.ts";

/** Steps (days) from the step experiments in plan.md: cruise, then an encounter's two layers. */
export const CRUISE_STEP = 5;
export const COARSE_STEP = 0.25;
export const FINE_STEP = 1 / 144;

/**
 * The probe's tracks, each on its step's grid from EPHEMERIS_START_JD and inside the probe's data:
 * - `<probe>`: heliocentric (PROBE_CENTER) cruise, CRUISE_STEP, from `first` to `last`.
 * - per encounter, relative to ENCOUNTER_CENTER[planet]: `<probe>-<planet>` at COARSE_STEP over
 *   ENCOUNTER_DAYS, and `<probe>-<planet>-fine` at FINE_STEP over FINE_DAYS. A launch reaches after
 *   its `jd`, a flyby either side of it.
 */
export function probeTracks(probe: Probe): Track[] {
  const { command, first, last, encounters } = PROBE_RECORDS[probe];

  const cruiseRange = alignRange(first, last, CRUISE_STEP);
  const cruiseTrack: Track = {
    name: probe,
    command,
    center: PROBE_CENTER,
    step: CRUISE_STEP,
    start: cruiseRange.start,
    stop: cruiseRange.stop,
  };

  const encounterTracks: Track[] = encounters
    .map(({ kind, planet, jd }) => {
      if (kind === "launch") {
        return [
          { type: "coarse", planet, rawFrom: jd, rawTo: jd + ENCOUNTER_DAYS },
          { type: "fine", planet, rawFrom: jd, rawTo: jd + FINE_DAYS },
        ];
      }

      return [
        { type: "coarse", planet, rawFrom: jd - ENCOUNTER_DAYS, rawTo: jd + ENCOUNTER_DAYS },
        { type: "fine", planet, rawFrom: jd - FINE_DAYS, rawTo: jd + FINE_DAYS },
      ];
    })
    .flat()
    .map(({ type, planet, rawFrom, rawTo }) => {
      const from = Math.max(rawFrom, first);
      const to = Math.min(rawTo, last);
      const step = type === "coarse" ? COARSE_STEP : FINE_STEP;
      const { start, stop } = alignRange(from, to, step);

      return {
        name: type === "coarse" ? `${probe}-${planet}` : `${probe}-${planet}-fine`,
        command,
        center: ENCOUNTER_CENTER[planet],
        step,
        start,
        stop,
      };
    });

  return [cruiseTrack, ...encounterTracks];
}
