// Fetches moon, small-body and probe state vectors from JPL Horizons and writes
// public/ephemeris/<track>.json plus public/ephemeris/<track>/<nn>.bin (little-endian float32,
// x y z vx vy vz per sample).
// Rerun: pnpm ephemeris [name ...]; a name picks that track and those starting with "<name>-",
// so a probe's name fetches its cruise, launch and flybys.

import { mkdir, writeFile } from "node:fs/promises";

import {
  LAGRANGE_CENTER,
  LAGRANGE_RECORDS,
  LAGRANGE_STEP,
  lagrangeCraft,
} from "../src/astro/lagrange.ts";
import { CRUISE_STEP, PROBE_CENTER, PROBE_RECORDS, probes } from "../src/astro/probes.ts";
import {
  EPHEMERIS_START_JD,
  EPHEMERIS_STOP_JD,
  parseVectors,
  planChunks,
} from "./horizonsVectors.ts";
import { probeTracks } from "./probeTracks.ts";

import type { Solution, Track } from "./horizonsVectors.ts";

const API = "https://ssd.jpl.nasa.gov/api/horizons.api";
const OUT = new URL("../public/ephemeris/", import.meta.url);

/** About a decade of samples per file, whatever the step. */
const CHUNK_DAYS = 3652;

// Moon centers are system barycenters, matching what the approximate planet elements describe;
// small bodies are heliocentric. Steps come from the step experiments in docs/guide/explanation/.
const BODIES = {
  moon: { command: "301", center: "500@3", step: 1 },
  io: { command: "501", center: "500@5", step: 0.125 },
  europa: { command: "502", center: "500@5", step: 0.25 },
  ganymede: { command: "503", center: "500@5", step: 0.5 },
  callisto: { command: "504", center: "500@5", step: 1 },
  // The Pluto system barycenter: Pluto's own ephemeris (999) starts two days after 1800-01-01.
  pluto: { command: "9", center: "500@10", step: 25 },
  ceres: { command: "1;", center: "500@10", step: 25 },
  // One orbit solution per return (1835, 1910, 1986), switched at file starts near aphelion.
  halley: {
    command: [
      { fromJd: EPHEMERIS_START_JD, command: "90000028;" },
      { fromJd: 2404064.0, command: "90000029;" },
      { fromJd: 2433284.0, command: "90000030;" },
    ],
    center: "500@10",
    step: 2.5,
  },
} as const satisfies Record<
  string,
  { command: string | readonly Solution[]; center: string; step: number }
>;

const TRACKS: Track[] = [
  ...Object.entries(BODIES).map(([name, body]) => ({
    name,
    ...body,
    start: EPHEMERIS_START_JD,
    stop: EPHEMERIS_STOP_JD,
  })),
  ...probes.flatMap((probe) =>
    probeTracks(probe, PROBE_RECORDS[probe], { center: PROBE_CENTER, step: CRUISE_STEP }),
  ),
  ...lagrangeCraft.flatMap((craft) =>
    probeTracks(craft, LAGRANGE_RECORDS[craft], { center: LAGRANGE_CENTER, step: LAGRANGE_STEP }),
  ),
];

/** The command for the file starting at `startJd`; throws if a solution starts mid-file. */
function commandFor(command: string | readonly Solution[], chunkStarts: number[], startJd: number) {
  if (typeof command === "string") return command;

  for (const { fromJd } of command) {
    if (!chunkStarts.includes(fromJd)) throw new Error(`Solution from JD${fromJd} starts mid-file`);
  }
  const solution = command.findLast(({ fromJd }) => fromJd <= startJd);
  if (!solution) throw new Error(`No solution covers JD${startJd}`);
  return solution.command;
}

async function fetchChunk(
  command: string,
  center: string,
  step: number,
  startJd: number,
  rows: number,
) {
  const stopJd = startJd + (rows - 1) * step;
  const params = new URLSearchParams({
    format: "json",
    COMMAND: `'${command}'`,
    CENTER: `'${center}'`,
    EPHEM_TYPE: "'VECTORS'",
    START_TIME: `'JD${startJd}'`,
    STOP_TIME: `'JD${stopJd}'`,
    STEP_SIZE: `'${Math.round(step * 1440)} m'`,
    VEC_TABLE: "'2'",
    OUT_UNITS: "'KM-D'",
    REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'",
    CSV_FORMAT: "'YES'",
    TIME_TYPE: "'UT'",
    OBJ_DATA: "'NO'",
  });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${API}?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as {
        signature: { version: string };
        result: string;
        error?: string;
      };
      if (body.error) throw new Error(body.error);
      return {
        version: body.signature.version,
        data: parseVectors(body.result, startJd, step, rows),
      };
    } catch (error) {
      if (attempt === 3) throw error;
      console.warn(`retrying JD${startJd} after: ${String(error)}`);
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

async function fetchTrack({ name, command, center, step, start, stop }: Track) {
  const chunkSamples = Math.round(CHUNK_DAYS / step);
  const chunks = planChunks(start, stop, step, chunkSamples);
  const dir = new URL(`${name}/`, OUT);
  await mkdir(dir, { recursive: true });

  let version = "";
  const chunkStarts = chunks.map(({ startJd }) => startJd);
  for (const [index, { startJd, rows }] of chunks.entries()) {
    const chunkCommand = commandFor(command, chunkStarts, startJd);
    const chunk = await fetchChunk(chunkCommand, center, step, startJd, rows);
    version = chunk.version;
    const file = `${String(index).padStart(2, "0")}.bin`;
    await writeFile(new URL(file, dir), new Uint8Array(chunk.data.buffer));
    console.log(`${name} ${file}: ${rows} rows from JD${startJd} (${chunkCommand})`);
  }

  const header = {
    source: `JPL Horizons API v${version}`,
    command,
    center,
    frame: "J2000 ecliptic",
    timeType: "UT",
    units: { position: "km", velocity: "km/d" },
    layout: "float32 little-endian x y z vx vy vz",
    start,
    step,
    count: Math.round((stop - start) / step) + 1,
    chunkSamples,
    chunks: chunks.length,
  };
  await writeFile(new URL(`${name}.json`, OUT), JSON.stringify(header, null, 2) + "\n");
}

const picks = (name: string) => (track: Track) =>
  track.name === name || track.name.startsWith(`${name}-`);
const requested = process.argv.slice(2);
for (const name of requested) {
  if (!TRACKS.some(picks(name)))
    throw new Error(`Unknown track ${name}; known: ${TRACKS.map((t) => t.name).join(", ")}`);
}
const selected =
  requested.length > 0 ? TRACKS.filter((t) => requested.some((name) => picks(name)(t))) : TRACKS;
for (const track of selected) await fetchTrack(track);
