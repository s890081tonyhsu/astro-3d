import { describe, expect, it } from "vitest";

import {
  COARSE_STEP,
  CRUISE_STEP,
  ENCOUNTER_CENTER,
  ENCOUNTER_DAYS,
  FINE_DAYS,
  FINE_STEP,
  PROBE_CENTER,
  PROBE_RECORDS,
  probes,
} from "@/astro/probes";

import { planChunks } from "../scripts/horizonsVectors";
import { probeTracks } from "../scripts/probeTracks";

function encounterBounds(
  kind: "launch" | "flyby",
  jd: number,
  days: number,
  first: number,
  last: number,
) {
  const rawFrom = kind === "launch" ? jd : jd - days;
  const rawTo = jd + days;
  return {
    from: Math.max(rawFrom, first),
    to: Math.min(rawTo, last),
  };
}

/**
 * Tracks for each probe in src/astro/probes.ts. Voyager 2 has the most encounters (launch and four
 * flybys); New Horizons' data ends before the timeline does.
 */
describe("probeTracks", () => {
  it("gives one heliocentric cruise track named after the probe, at CRUISE_STEP", () => {
    probes.forEach((probe) => {
      const { command: probeCommand, encounters } = PROBE_RECORDS[probe];
      const tracks = probeTracks(probe);

      const cruise = tracks.find(({ name }) => name === probe);
      expect(cruise).toBeDefined();
      expect(cruise?.command).toBe(probeCommand);
      expect(cruise?.center).toBe(PROBE_CENTER);
      expect(cruise?.step).toBe(CRUISE_STEP);

      expect(tracks.length).toBe(1 + encounters.length * 2);
    });
  });

  it("gives each encounter a coarse and a fine track relative to its planet's barycenter", () => {
    probes.forEach((probe) => {
      const { command: probeCommand, encounters } = PROBE_RECORDS[probe];
      const tracks = probeTracks(probe);

      encounters.forEach(({ planet }) => {
        const coarseTarget = tracks.find(({ name }) => name === `${probe}-${planet}`);
        expect(coarseTarget).toBeDefined();
        expect(coarseTarget?.command).toBe(probeCommand);
        expect(coarseTarget?.step).toBe(COARSE_STEP);
        expect(coarseTarget?.center).toBe(ENCOUNTER_CENTER[planet]);

        const fineTarget = tracks.find(({ name }) => name === `${probe}-${planet}-fine`);
        expect(fineTarget).toBeDefined();
        expect(fineTarget?.command).toBe(probeCommand);
        expect(fineTarget?.step).toBe(FINE_STEP);
        expect(fineTarget?.center).toBe(ENCOUNTER_CENTER[planet]);
      });
    });
  });

  it("covers ENCOUNTER_DAYS after a launch and either side of a flyby's closest approach", () => {
    probes.forEach((probe) => {
      const { encounters, first, last } = PROBE_RECORDS[probe];
      const tracks = probeTracks(probe);

      encounters.forEach(({ kind, planet, jd }) => {
        const coarseTarget = tracks.find(({ name }) => name === `${probe}-${planet}`);
        expect(coarseTarget).toBeDefined();

        const coarseBounds = encounterBounds(kind, jd, ENCOUNTER_DAYS, first, last);
        expect(coarseTarget?.start).toBeGreaterThanOrEqual(coarseBounds.from);
        expect(coarseTarget?.stop).toBeLessThanOrEqual(coarseBounds.to);
        expect(coarseTarget!.start - coarseBounds.from).toBeLessThan(coarseTarget!.step);
        expect(coarseBounds.to - coarseTarget!.stop).toBeLessThan(coarseTarget!.step);

        const fineTarget = tracks.find(({ name }) => name === `${probe}-${planet}-fine`);
        expect(fineTarget).toBeDefined();

        const fineBounds = encounterBounds(kind, jd, FINE_DAYS, first, last);
        expect(fineTarget?.start).toBeGreaterThanOrEqual(fineBounds.from);
        expect(fineTarget?.stop).toBeLessThanOrEqual(fineBounds.to);
        expect(fineTarget!.start - fineBounds.from).toBeLessThan(fineTarget!.step);
        expect(fineBounds.to - fineTarget!.stop).toBeLessThan(fineTarget!.step);
      });
    });
  });

  it("keeps every track inside the probe's data, from first to last", () => {
    probes.forEach((probe) => {
      const { first, last } = PROBE_RECORDS[probe];
      const tracks = probeTracks(probe);

      tracks.forEach(({ name, start, stop }) => {
        expect(start, `${name} -> start`).toBeGreaterThanOrEqual(first);
        expect(stop, `${name} -> stop`).toBeLessThanOrEqual(last);
      });
    });
  });

  it("puts every track on its step's grid, so planChunks accepts it", () => {
    probes.forEach((probe) => {
      const tracks = probeTracks(probe);

      tracks.forEach(({ name, start, stop, step }) => {
        expect(() => planChunks(start, stop, step, 1), name).not.toThrow();
      });
    });
  });
});
