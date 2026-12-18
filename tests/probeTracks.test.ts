import { describe, expect, it } from "vitest";

import { LAGRANGE_CENTER, LAGRANGE_RECORDS, LAGRANGE_STEP, lagrangeCraft } from "@/astro/lagrange";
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

import type { LagrangeCraft } from "@/astro/lagrange";
import type { Probe } from "@/astro/probes";

import { planChunks } from "../scripts/horizonsVectors";
import { probeTracks } from "../scripts/probeTracks";

const tracksOf = (probe: Probe) =>
  probeTracks(probe, PROBE_RECORDS[probe], { center: PROBE_CENTER, step: CRUISE_STEP });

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
      const tracks = tracksOf(probe);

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
      const tracks = tracksOf(probe);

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
      const tracks = tracksOf(probe);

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
      const tracks = tracksOf(probe);

      tracks.forEach(({ name, start, stop }) => {
        expect(start, `${name} -> start`).toBeGreaterThanOrEqual(first);
        expect(stop, `${name} -> stop`).toBeLessThanOrEqual(last);
      });
    });
  });

  it("puts every track on its step's grid, so planChunks accepts it", () => {
    probes.forEach((probe) => {
      const tracks = tracksOf(probe);

      tracks.forEach(({ name, start, stop, step }) => {
        expect(() => planChunks(start, stop, step, 1), name).not.toThrow();
      });
    });
  });
});

const lagrangeTracksOf = (craft: LagrangeCraft) =>
  probeTracks(craft, LAGRANGE_RECORDS[craft], {
    center: LAGRANGE_CENTER,
    step: LAGRANGE_STEP,
  });

describe("probeTracks for Lagrange-point spacecraft", () => {
  it("gives one cruise track relative to the Earth–Moon barycenter, at LAGRANGE_STEP", () => {
    lagrangeCraft.forEach((craft) => {
      const { command, encounters } = LAGRANGE_RECORDS[craft];
      const tracks = lagrangeTracksOf(craft);

      const main = tracks.find(({ name }) => name === craft);
      expect(main).toBeDefined();
      expect(main?.command).toBe(command);
      expect(main?.center).toBe(LAGRANGE_CENTER);
      expect(main?.step).toBe(LAGRANGE_STEP);
      expect(tracks.length).toBe(1 + encounters.length * 2);
    });
  });

  it("gives the launch a coarse and a fine track, also relative to the Earth–Moon barycenter", () => {
    lagrangeCraft.forEach((craft) => {
      const { command, encounters } = LAGRANGE_RECORDS[craft];
      const tracks = lagrangeTracksOf(craft);

      encounters.forEach(({ planet }) => {
        const coarse = tracks.find(({ name }) => name === `${craft}-${planet}`);
        expect(coarse).toBeDefined();
        expect(coarse?.command).toBe(command);
        expect(coarse?.step).toBe(COARSE_STEP);
        expect(coarse?.center).toBe(ENCOUNTER_CENTER[planet]);

        const fine = tracks.find(({ name }) => name === `${craft}-${planet}-fine`);
        expect(fine).toBeDefined();
        expect(fine?.command).toBe(command);
        expect(fine?.step).toBe(FINE_STEP);
        expect(fine?.center).toBe(ENCOUNTER_CENTER[planet]);
      });
    });
  });

  it("starts SOHO's tracks at its launch, after Horizons' first data", () => {
    const { encounters } = LAGRANGE_RECORDS.soho;
    const launchJd = encounters[0].jd;
    const tracks = lagrangeTracksOf("soho");

    tracks.forEach(({ name, start, step }) => {
      expect(start, `${name} -> start`).toBeGreaterThanOrEqual(launchJd);
      expect(start - launchJd, `${name} -> start`).toBeLessThan(step);
    });
  });

  it("puts every track on its step's grid inside the craft's data", () => {
    lagrangeCraft.forEach((craft) => {
      const { first, last } = LAGRANGE_RECORDS[craft];
      const tracks = lagrangeTracksOf(craft);

      tracks.forEach(({ name, start, stop, step }) => {
        expect(start, `${name} -> start`).toBeGreaterThanOrEqual(first);
        expect(stop, `${name} -> stop`).toBeLessThanOrEqual(last);
        expect(() => planChunks(start, stop, step, 1), name).not.toThrow();
      });
    });
  });
});
