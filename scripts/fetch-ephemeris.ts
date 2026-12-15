// Fetches moon state vectors from JPL Horizons and writes public/ephemeris/<body>.json plus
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

// Centers are system barycenters, matching what the approximate planet elements describe.
// Steps come from the step experiment in plan.md.
const BODIES = {
  moon: { command: "301", center: "500@3", step: 1 },
  io: { command: "501", center: "500@5", step: 0.125 },
  europa: { command: "502", center: "500@5", step: 0.25 },
  ganymede: { command: "503", center: "500@5", step: 0.5 },
  callisto: { command: "504", center: "500@5", step: 1 },
} as const;

type BodyName = keyof typeof BODIES;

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
  for (const [index, { startJd, rows }] of chunks.entries()) {
    const chunk = await fetchChunk(command, center, step, startJd, rows);
    version = chunk.version;
    const file = `${String(index).padStart(2, "0")}.bin`;
    await writeFile(new URL(file, dir), new Uint8Array(chunk.data.buffer));
    console.log(`${name} ${file}: ${rows} rows from JD${startJd}`);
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
