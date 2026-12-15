// Pure helpers for scripts/fetch-ephemeris.ts. No node imports, so tests can load this file directly.

/** Ephemeris range in JD (UT): src/astro/elements.ts VALID_JD_MIN and VALID_JD_MAX, checked by a test. */
export const EPHEMERIS_START_JD = 2378496.5;
export const EPHEMERIS_STOP_JD = 2470171.5;

/** Floats per sample in the binary files: x, y, z (km), vx, vy, vz (km/d). */
export const FLOATS_PER_ROW = 6;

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
  if (Math.abs(rawSteps - totalSteps) > 1e-9) {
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
