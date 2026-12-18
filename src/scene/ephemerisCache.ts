import {
  chunkRows,
  interpolatePosition,
  interpolateVelocity,
  locate,
  parseHeader,
} from "@/astro/ephemeris";
import { LAGRANGE_CENTER, LAGRANGE_RECORDS, lagrangeCraft } from "@/astro/lagrange";
import { moons, MOON_CENTER } from "@/astro/moons";
import { ENCOUNTER_CENTER, PROBE_CENTER, PROBE_RECORDS, probes } from "@/astro/probes";
import { SMALL_BODY_CENTER, smallBodies } from "@/astro/smallBodies";

import type { EphemerisHeader } from "@/astro/ephemeris";
import type { Position } from "@/astro/kepler";
import type { LagrangeCraft } from "@/astro/lagrange";
import type { Moon } from "@/astro/moons";
import type { Probe } from "@/astro/probes";
import type { SmallBody } from "@/astro/smallBodies";

import type { ProbeSamplers } from "./probePosition";

/**
 * Writes the position (km, from the ephemeris center) at `jd` into `out`, and the velocity (km/d)
 * into `velocity` when given; false until loaded, and outside the file's samples.
 */
export type Sampler = (jd: number, out: Position, velocity?: Position) => boolean;

const loadListeners = new Set<() => void>();
let loads = 0;

/** Number of ephemeris files loaded so far; changes whenever one arrives. */
export function loadCount(): number {
  return loads;
}

/** Calls `listener` after each ephemeris file loads; for UI outside the render loop. */
export function subscribeLoads(listener: () => void): () => void {
  loadListeners.add(listener);
  return () => loadListeners.delete(listener);
}

function notifyLoad() {
  loads++;
  for (const listener of loadListeners) listener();
}

/**
 * Loads `public/ephemeris/<name>.json` on the first call, then each chunk file as time reaches it,
 * plus its neighbors. A request that fails is logged and not retried, so the body stays hidden.
 */
export function createSampler(name: string, center: string): Sampler {
  const base = `${import.meta.env.BASE_URL}ephemeris/`;
  let header: EphemerisHeader | null = null;
  let headerRequested = false;
  const chunks = new Map<number, Float32Array>();
  const requested = new Set<number>();

  const report = (what: string) => (error: unknown) => {
    console.error(`ephemeris ${name}: ${what} failed`, error);
  };

  async function fetchOk(url: string): Promise<Response> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    return response;
  }

  function requestHeader() {
    if (headerRequested) return;
    headerRequested = true;
    fetchOk(`${base}${name}.json`)
      .then((response) => response.json())
      .then((json: unknown) => {
        header = parseHeader(json, center);
        notifyLoad();
      })
      .catch(report("header"));
  }

  function requestChunk(loaded: EphemerisHeader, chunk: number) {
    if (chunk < 0 || chunk >= loaded.chunks || requested.has(chunk)) return;
    requested.add(chunk);
    fetchOk(`${base}${name}/${String(chunk).padStart(2, "0")}.bin`)
      .then((response) => response.arrayBuffer())
      .then((buffer) => {
        const data = new Float32Array(buffer);
        const expected = chunkRows(loaded, chunk) * 6;
        if (data.length !== expected) {
          throw new Error(`${data.length} floats, expected ${expected}`);
        }
        chunks.set(chunk, data);
        notifyLoad();
      })
      .catch(report(`chunk ${chunk}`));
  }

  return (jd, out, velocity) => {
    if (!header) {
      requestHeader();
      return false;
    }

    // A probe's encounter files cover only their window; outside it there is nothing to load.
    if (jd < header.start || jd > header.start + (header.count - 1) * header.step) return false;

    const location = locate(header, jd);
    requestChunk(header, location.chunk);
    const data = chunks.get(location.chunk);
    if (!data) return false;

    // Neighbors, so playback and small scrubs cross a file boundary without a gap.
    requestChunk(header, location.chunk - 1);
    requestChunk(header, location.chunk + 1);
    interpolatePosition(data, location, header.step, out);
    if (velocity) interpolateVelocity(data, location, header.step, velocity);
    return true;
  };
}

/** One sampler per moon, shared by the scene and the info panel; each loads nothing until used. */
export const MOON_SAMPLERS = Object.fromEntries(
  moons.map((moon) => [moon, createSampler(moon, MOON_CENTER[moon])]),
) as Record<Moon, Sampler>;

/** One heliocentric sampler per small body, shared by the scene and the info panel. */
export const SMALL_BODY_SAMPLERS = Object.fromEntries(
  smallBodies.map((body) => [body, createSampler(body, SMALL_BODY_CENTER)]),
) as Record<SmallBody, Sampler>;

/**
 * Each probe's samplers, under the track names scripts/probeTracks.ts fetches; shared by the scene
 * and the info panel.
 */
export const PROBE_SAMPLERS = Object.fromEntries(
  probes.map((probe): [Probe, ProbeSamplers] => {
    const encounters = PROBE_RECORDS[probe].encounters.map((encounter) => {
      const name = `${probe}-${encounter.planet}`;
      const center = ENCOUNTER_CENTER[encounter.planet];
      return {
        encounter,
        coarse: createSampler(name, center),
        fine: createSampler(`${name}-fine`, center),
      };
    });
    return [probe, { cruise: createSampler(probe, PROBE_CENTER), encounters }];
  }),
) as Record<Probe, ProbeSamplers>;

/**
 * One sampler per Lagrange-point spacecraft, relative to the Earth–Moon barycenter: the launch's
 * fine layer where it has a sample, else its coarse layer, else the main track. All three share
 * that center, so the switch needs no blend. Shared by the scene and the info panel.
 */
export const LAGRANGE_SAMPLERS = Object.fromEntries(
  lagrangeCraft.map((craft): [LagrangeCraft, Sampler] => {
    const layers = LAGRANGE_RECORDS[craft].encounters.flatMap(({ planet }) => [
      createSampler(`${craft}-${planet}-fine`, ENCOUNTER_CENTER[planet]),
      createSampler(`${craft}-${planet}`, ENCOUNTER_CENTER[planet]),
    ]);
    layers.push(createSampler(craft, LAGRANGE_CENTER));
    return [craft, (jd, out, velocity) => layers.some((layer) => layer(jd, out, velocity))];
  }),
) as Record<LagrangeCraft, Sampler>;
