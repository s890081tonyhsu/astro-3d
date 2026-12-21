// No imports: scripts/fetch-ephemeris.ts loads this file under plain node.

/** Probes, by launch date. */
export const probes = ["voyager2", "voyager1", "newHorizons"] as const;
export type Probe = (typeof probes)[number];

/** Horizons CENTER of every probe's cruise ephemeris: the Sun, so positions are heliocentric. */
export const PROBE_CENTER = "500@10";

/**
 * Horizons CENTER of each planet a probe launches from or flies by: its system barycenter, which
 * the approximate planet elements describe, as for the moons.
 */
export const ENCOUNTER_CENTER = {
  earth: "500@3",
  jupiter: "500@5",
  saturn: "500@6",
  uranus: "500@7",
  neptune: "500@8",
} as const;

export type EncounterPlanet = keyof typeof ENCOUNTER_CENTER;

/**
 * A launch or a flyby, fetched relative to `planet` because the approximate planet is off by more
 * than the probe's distance to it. `jd` (UT) is the launch's first data JD or the flyby's closest
 * approach; a launch covers the ENCOUNTER_DAYS after it, a flyby the ENCOUNTER_DAYS either side.
 */
export type Encounter = { kind: "launch" | "flyby"; planet: EncounterPlanet; jd: number };

/** Days an encounter reaches from its `jd`, and days of it sampled at the fine step. */
export const ENCOUNTER_DAYS = 30;
export const FINE_DAYS = 1;

/**
 * Steps (days) from the step experiments in docs/guide/explanation/probes.md: the cruise, then an encounter's two layers.
 * scripts/probeTracks.ts fetches at them; the scene's paths put their points at them.
 */
export const CRUISE_STEP = 5;
export const COARSE_STEP = 0.25;
export const FINE_STEP = 1 / 144;

/** Days from an encounter's `jd` over which the shown position is wholly planet-relative. */
export const BLEND_FULL_DAYS = 10;

/**
 * Days from an encounter's `jd` at which the planet-relative share reaches 0. A day short of
 * ENCOUNTER_DAYS: alignRange trims up to one coarse step (6 h) off the fetched window, so the
 * blend has to end inside the data.
 */
export const BLEND_END_DAYS = ENCOUNTER_DAYS - 1;

export type ProbeRecord = {
  command: string;
  /** First and last JD (UT) Horizons has data for, or the timeline's end if later. */
  first: number;
  last: number;
  encounters: readonly Encounter[];
};

// `first` is Horizons' first data time (TDB, 48–64 s after UT): fetches start on the first grid
// point after it, so the offset never matters. Closest approaches were found at a 5-minute step.
export const PROBE_RECORDS: Record<Probe, ProbeRecord> = {
  voyager2: {
    command: "-32",
    first: 2443376.147595,
    last: 2470171.5,
    encounters: [
      { kind: "launch", planet: "earth", jd: 2443376.147595 },
      { kind: "flyby", planet: "jupiter", jd: 2444064.4375 },
      { kind: "flyby", planet: "saturn", jd: 2444842.642361 },
      { kind: "flyby", planet: "uranus", jd: 2446455.25 },
      { kind: "flyby", planet: "neptune", jd: 2447763.663194 },
    ],
  },
  voyager1: {
    command: "-31",
    first: 2443392.082921,
    last: 2470171.5,
    encounters: [
      { kind: "launch", planet: "earth", jd: 2443392.082921 },
      { kind: "flyby", planet: "jupiter", jd: 2443938.003472 },
      { kind: "flyby", planet: "saturn", jd: 2444556.489583 },
    ],
  },
  // Horizons' prediction ends 2049-12-31 23:58:50 UT.
  newHorizons: {
    command: "-98",
    first: 2453755.327295,
    last: 2469807.499199,
    encounters: [
      { kind: "launch", planet: "earth", jd: 2453755.327295 },
      { kind: "flyby", planet: "jupiter", jd: 2454159.739583 },
    ],
  },
};

/** Narrows a body id to a probe. */
export function isProbe(body: string): body is Probe {
  return (probes as readonly string[]).includes(body);
}

/** Whether the spacecraft of `record` has data at `jd` (UT): launched, and its data not yet ended. */
export function hasDataAt(record: ProbeRecord, jd: number): boolean {
  return jd >= record.first && jd <= record.last;
}

/**
 * The share w of the probe's shown position that comes from its planet-relative data at `jd`
 * (UT): 1 within BLEND_FULL_DAYS of a flyby's closest approach, on either side, falling linearly
 * to 0 at BLEND_END_DAYS, and 0 beyond. A launch counts only from its `jd` on: 1 for the first
 * BLEND_FULL_DAYS, then the same fall; 0 before it.
 */
export function encounterWeight(encounter: Encounter, jd: number): number {
  if (encounter.kind === "launch" && jd < encounter.jd) return 0;

  const dt = encounter.kind === "launch" ? jd - encounter.jd : Math.abs(jd - encounter.jd);

  if (dt <= BLEND_FULL_DAYS) return 1;
  if (dt >= BLEND_END_DAYS) return 0;
  return (BLEND_END_DAYS - dt) / (BLEND_END_DAYS - BLEND_FULL_DAYS);
}
/** Days within which a step lands on the next bound: sums of 1/144 drift by ~1e-7. */
const SNAP = 1e-6;

function stepAfter(t: number, encounters: readonly Encounter[]): number {
  let step = CRUISE_STEP;

  for (const { kind, jd } of encounters) {
    const lo = kind === "launch" ? jd : jd - FINE_DAYS;
    if (lo <= t && t < jd + FINE_DAYS) return FINE_STEP;

    const coarseLo = kind === "launch" ? jd : jd - BLEND_END_DAYS;
    if (coarseLo <= t && t < jd + BLEND_END_DAYS) step = COARSE_STEP;
  }

  return step;
}

/**
 * Times (JD, UT) of a probe's path points, ascending, from `first` + FINE_STEP to `last` inclusive:
 * the fetched data starts on the first 10-minute grid point after `first`, so `first` itself has
 * no sample, while `first` + FINE_STEP always does. Each encounter has two zones: within
 * BLEND_END_DAYS of its `jd` (after it, for a launch) and, inside that, within FINE_DAYS. The step
 * after a time is FINE_STEP in a fine zone, COARSE_STEP in a coarse one, CRUISE_STEP elsewhere; a
 * step never passes a zone's start or end, which is itself a point, so a denser zone starts where
 * it should.
 */
export function pathTimes(record: ProbeRecord): number[] {
  const { first, last, encounters } = record;
  const start = first + FINE_STEP;

  const bounds = encounters
    .flatMap(({ kind, jd }) =>
      kind === "launch"
        ? [jd, jd + FINE_DAYS, jd + BLEND_END_DAYS]
        : [jd - BLEND_END_DAYS, jd - FINE_DAYS, jd + FINE_DAYS, jd + BLEND_END_DAYS],
    )
    .concat(last)
    .filter((bound) => start < bound && bound <= last)
    .toSorted((a, b) => a - b);

  const times = [start];
  let t = start;
  let i = 0;
  while (t < last) {
    while (i < bounds.length && bounds[i] <= t) i += 1;

    const bound = bounds[i];
    const stepped = t + stepAfter(t, encounters);
    const next = bound - stepped < SNAP ? bound : stepped;
    times.push(next);
    t = next;
  }

  return times;
}
