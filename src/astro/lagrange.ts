// Type imports only: scripts/fetch-ephemeris.ts loads this file under plain node, which erases them.

import type { ProbeRecord } from "./probes.ts";

/** Spacecraft at the Sun–Earth L1 (SOHO) and L2 points, by launch date. */
export const lagrangeCraft = ["soho", "jwst", "euclid", "roman"] as const;
export type LagrangeCraft = (typeof lagrangeCraft)[number];

/**
 * Horizons CENTER of their main ephemeris: the Earth–Moon barycenter, as for the Moon, so the
 * scene can hang them under Earth's system.
 */
export const LAGRANGE_CENTER = "500@3";

/** Main step (days), from the step experiments in docs/guide/explanation/lagrange.md. */
export const LAGRANGE_STEP = 1;

// `first` is Horizons' first data time (TDB, about 69 s after UT), except SOHO's: its data starts
// some 8 hours before launch, on a back-extrapolated path, so it starts at launch (08:08 UT).
// `last` is Horizons' last data time in UT. Each record has one launch, from Earth, at `first`.
export const LAGRANGE_RECORDS: Record<LagrangeCraft, ProbeRecord> = {
  soho: {
    command: "-21",
    first: 2450053.838889,
    last: 2461438.493056,
    encounters: [{ kind: "launch", planet: "earth", jd: 2450053.838889 }],
  },
  jwst: {
    command: "-170",
    first: 2459574.042467,
    last: 2463214.5,
    encounters: [{ kind: "launch", planet: "earth", jd: 2459574.042467 }],
  },
  euclid: {
    command: "-680",
    first: 2460127.161901,
    last: 2463144.499199,
    encounters: [{ kind: "launch", planet: "earth", jd: 2460127.161901 }],
  },
  roman: {
    command: "-211",
    first: 2461282.999412,
    last: 2462119.041667,
    encounters: [{ kind: "launch", planet: "earth", jd: 2461282.999412 }],
  },
};

/** Narrows a body id to a Lagrange-point spacecraft. */
export function isLagrangeCraft(body: string): body is LagrangeCraft {
  return (lagrangeCraft as readonly string[]).includes(body);
}
