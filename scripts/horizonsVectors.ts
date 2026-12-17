// Pure helpers for scripts/fetch-ephemeris.ts. No node imports, so tests can load this file directly.

/** Ephemeris range in JD (UT): src/astro/elements.ts VALID_JD_MIN and VALID_JD_MAX, checked by a test. */
export const EPHEMERIS_START_JD = 2378496.5;
export const EPHEMERIS_STOP_JD = 2470171.5;

/** Floats per sample in the binary files: x, y, z (km), vx, vy, vz (km/d). */
export const FLOATS_PER_ROW = 6;

/** An orbit solution and the JD it takes over from; it must be a file's first sample. */
export type Solution = { fromJd: number; command: string };

/**
 * One ephemeris: `command` (or a solution per time span) relative to Horizons CENTER `center`,
 * sampled every `step` days from `start` to `stop` (JD, UT, both on the step grid). Written as
 * public/ephemeris/<name>.json and public/ephemeris/<name>/<nn>.bin.
 */
export type Track = {
  name: string;
  command: string | readonly Solution[];
  center: string;
  step: number;
  start: number;
  stop: number;
};

/**
 * The widest range inside [from, to] whose ends lie on the grid origin + k · step (k an integer).
 * Throws if fewer than two grid points fit. A bound already on the grid stays where it is.
 */
export function alignRange(
  from: number,
  to: number,
  step: number,
  origin = EPHEMERIS_START_JD,
): { start: number; stop: number } {
  if (step <= 0) {
    throw new Error(`Step must be positive, got ${step}`);
  }

  if (to < from) {
    throw new Error(`to (${to}) must be >= from (${from})`);
  }

  const eps = 1e-6;
  const kStart = Math.ceil((from - origin) / step - eps);
  const kStop = Math.floor((to - origin) / step + eps);

  if (kStop - kStart < 1) {
    throw new Error("Less than 2 grid points fit in given range");
  }

  return { start: origin + kStart * step, stop: origin + kStop * step };
}

/** One Horizons request and one binary file: `rows` samples from `startJd`, one step apart. */
export type Chunk = { startJd: number; rows: number };

/**
 * Splits [start, stop] into chunks of `chunkSamples` steps. Each chunk also carries the next chunk's
 * first row, so the two samples Hermite interpolation needs always sit in the same file.
 * `stop` must lie on the step grid from `start`.
 */
export function planChunks(
  start: number,
  stop: number,
  step: number,
  chunkSamples: number,
): Chunk[] {
  if (step <= 0) {
    throw new Error(`Step must be positive, got ${step}`);
  }

  if (!Number.isInteger(chunkSamples) || chunkSamples < 1) {
    throw new Error(`chunkSamples must be an integer >= 1, got ${chunkSamples}`);
  }

  if (stop < start) {
    throw new Error(`stop (${stop}) must be >= start (${start})`);
  }

  const rawSteps = (stop - start) / step;
  const totalSteps = Math.round(rawSteps);
  if (Math.abs(rawSteps - totalSteps) > 1e-6) {
    throw new Error(
      `stop (${stop}) does not lie on the step grid from start (${start}) with step ${step}`,
    );
  }

  return Array.from({ length: Math.ceil(totalSteps / chunkSamples) }, (_, i) => {
    const offset = i * chunkSamples;
    const steps = Math.min(chunkSamples, totalSteps - offset);
    return { startJd: start + offset * step, rows: steps + 1 };
  });
}

const LEAD_MARK = "$$SOE";
const TAIL_MARK = "$$EOE";

/**
 * Reads the rows between $$SOE and $$EOE of a Horizons VECTORS result (VEC_TABLE='2', CSV_FORMAT='YES',
 * TIME_TYPE='UT') into a Float32Array of FLOATS_PER_ROW floats per row.
 * Throws if the markers are missing, the row count isn't `rows`, a value isn't a number,
 * or row i's JDUT isn't startJd + i · step.
 */
export function parseVectors(
  result: string,
  startJd: number,
  step: number,
  rows: number,
): Float32Array {
  const trimmed = result.trim();
  const soePos = trimmed.indexOf(LEAD_MARK);
  const eoePos = trimmed.indexOf(TAIL_MARK);
  if (soePos === -1 || eoePos === -1 || soePos > eoePos) {
    throw new Error(`Missing ${LEAD_MARK} or ${TAIL_MARK} markers in Horizons response`);
  }

  const content = trimmed.slice(soePos + LEAD_MARK.length, eoePos).trim();
  const actualRows = content.split("\n");
  if (actualRows.length !== rows) {
    throw new Error(`Expected ${rows} rows between markers, got ${actualRows.length}`);
  }

  const buffer = new Float32Array(rows * FLOATS_PER_ROW);

  for (let i = 0; i < rows; i += 1) {
    const cols = actualRows[i].split(",").map((text) => text.trim());
    const jd = Number(cols[0]);
    if (cols[0] === "" || !Number.isFinite(jd)) {
      throw new Error(`Invalid number at row ${i}: "${cols[0]}"`);
    }

    const expectedJd = startJd + i * step;
    if (Math.abs(jd - expectedJd) >= 1e-6) {
      throw new Error(`Row ${i} JDUT ${jd} does not match expected ${expectedJd}`);
    }

    for (let j = 0; j < FLOATS_PER_ROW; j += 1) {
      const val = Number(cols[2 + j]);
      if (cols[2 + j] === "" || !Number.isFinite(val)) {
        throw new Error(`Invalid number at row ${i}: "${cols[2 + j]}"`);
      }

      buffer[i * FLOATS_PER_ROW + j] = val;
    }
  }

  return buffer;
}
