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
