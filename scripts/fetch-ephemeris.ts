// Fetches moon and small-body state vectors from JPL Horizons and writes public/ephemeris/<body>.json plus
// public/ephemeris/<body>/<nn>.bin (little-endian float32, x y z vx vy vz per sample).
// Rerun: pnpm ephemeris [body ...]

import { mkdir, writeFile } from "node:fs/promises";

import {
  EPHEMERIS_START_JD,
  EPHEMERIS_STOP_JD,
  parseVectors,
  planChunks,
} from "./horizonsVectors.ts";

const API = "https://ssd.jpl.nasa.gov/api/horizons.api";
const OUT = new URL("../public/ephemeris/", import.meta.url);

/** About a decade of samples per file, whatever the step. */
const CHUNK_DAYS = 3652;

/** An orbit solution and the JD it takes over from; it must be a file's first sample. */
type Solution = { fromJd: number; command: string };

// Moon centers are system barycenters, matching what the approximate planet elements describe;
// small bodies are heliocentric. Steps come from the step experiments in plan.md.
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

type BodyName = keyof typeof BODIES;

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

async function fetchBody(name: BodyName) {
  const { command, center, step } = BODIES[name];
  const chunkSamples = Math.round(CHUNK_DAYS / step);
  const chunks = planChunks(EPHEMERIS_START_JD, EPHEMERIS_STOP_JD, step, chunkSamples);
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
    start: EPHEMERIS_START_JD,
    step,
    count: Math.round((EPHEMERIS_STOP_JD - EPHEMERIS_START_JD) / step) + 1,
    chunkSamples,
    chunks: chunks.length,
  };
  await writeFile(new URL(`${name}.json`, OUT), JSON.stringify(header, null, 2) + "\n");
}

const requested = process.argv.slice(2);
for (const name of requested) {
  if (!(name in BODIES))
    throw new Error(`Unknown body ${name}; known: ${Object.keys(BODIES).join(", ")}`);
}
const names =
  requested.length > 0 ? (requested as BodyName[]) : (Object.keys(BODIES) as BodyName[]);
for (const name of names) await fetchBody(name);
