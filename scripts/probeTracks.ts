// Pure: turns a probe's or a Lagrange-point spacecraft's record into the ephemeris tracks
// scripts/fetch-ephemeris.ts fetches.

import {
  COARSE_STEP,
  ENCOUNTER_CENTER,
  ENCOUNTER_DAYS,
  FINE_DAYS,
  FINE_STEP,
} from "../src/astro/probes.ts";
import { alignRange } from "./horizonsVectors.ts";

import type { ProbeRecord } from "../src/astro/probes.ts";
import type { Track } from "./horizonsVectors.ts";

/** Horizons CENTER and step (days) of the track that spans a record's whole data. */
export type CruiseTrack = { center: string; step: number };

/**
 * The tracks of `record`, named after `probe`, each on its step's grid from EPHEMERIS_START_JD
 * and inside the data:
 * - `<probe>`: the cruise, relative to `cruise.center` at `cruise.step`, from `first` to `last`.
 *   Heliocentric every CRUISE_STEP for a probe; Earth–Moon barycentric every LAGRANGE_STEP for a
 *   Lagrange-point spacecraft.
 * - per encounter, relative to ENCOUNTER_CENTER[planet]: `<probe>-<planet>` at COARSE_STEP over
 *   ENCOUNTER_DAYS, and `<probe>-<planet>-fine` at FINE_STEP over FINE_DAYS. A launch reaches after
 *   its `jd`, a flyby either side of it.
 */
export function probeTracks(probe: string, record: ProbeRecord, cruise: CruiseTrack): Track[] {
  const { command, first, last, encounters } = record;

  const cruiseRange = alignRange(first, last, cruise.step);
  const cruiseTrack: Track = {
    name: probe,
    command,
    center: cruise.center,
    step: cruise.step,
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
