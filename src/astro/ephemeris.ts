import { cubicHermite, cubicHermiteVelocity } from "./hermite";

import type { Position } from "./kepler";

/** The fields of public/ephemeris/<body>.json the sampler uses. scripts/fetch-ephemeris.ts writes it. */
export type EphemerisHeader = {
  /** JD (UT) of sample 0. */
  start: number;
  /** Days between samples. */
  step: number;
  /** Samples over the whole range. */
  count: number;
  /** Samples per chunk file, not counting the row each file shares with the next. */
  chunkSamples: number;
  chunks: number;
};

/** Where a JD falls: the chunk file, the row in it, and the fraction `s` of the way to the next row. */
export type Location = { chunk: number; row: number; s: number };

const LAYOUT = "float32 little-endian x y z vx vy vz";
const FLOATS_PER_ROW = 6;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function positiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}

/** Checks a header loaded from disk against the format the sampler assumes. */
export function parseHeader(json: unknown, center: string): EphemerisHeader {
  if (!isRecord(json) || !isRecord(json.units)) {
    throw new Error("Ephemeris header is not an object");
  }
  if (json.center !== center) {
    throw new Error(`Ephemeris center ${String(json.center)}, expected ${center}`);
  }
  if (json.frame !== "J2000 ecliptic" || json.timeType !== "UT" || json.layout !== LAYOUT) {
    throw new Error(
      "Ephemeris header frame, time type or layout differs from what the sampler reads",
    );
  }
  if (json.units.position !== "km" || json.units.velocity !== "km/d") {
    throw new Error("Ephemeris units are not km and km/d");
  }

  const { start, step, count, chunkSamples, chunks } = json;
  if (typeof start !== "number" || !Number.isFinite(start)) {
    throw new Error("Ephemeris start is not a number");
  }
  if (typeof step !== "number" || !(step > 0)) {
    throw new Error("Ephemeris step is not positive");
  }
  if (!positiveInteger(count) || !positiveInteger(chunkSamples) || !positiveInteger(chunks)) {
    throw new Error("Ephemeris count, chunkSamples and chunks must be positive integers");
  }
  if (count < 2 || chunks !== Math.ceil((count - 1) / chunkSamples)) {
    throw new Error(`Ephemeris has ${chunks} chunks for ${count} samples of ${chunkSamples}`);
  }

  return { start, step, count, chunkSamples, chunks };
}

/** Rows in chunk file `chunk`: chunkSamples plus the shared row, fewer in the last file. */
export function chunkRows(header: EphemerisHeader, chunk: number): number {
  return Math.min(header.chunkSamples, header.count - 1 - chunk * header.chunkSamples) + 1;
}

/**
 * Finds the pair of samples around `jd`: rows `row` and `row + 1` of chunk file `chunk`.
 * At the last sample it returns the last pair with s = 1. Throws for a JD outside the samples.
 */
export function locate(header: EphemerisHeader, jd: number): Location {
  const { start, step, count, chunkSamples } = header;
  if (step <= 0 || chunkSamples <= 0 || count < 2) {
    throw new Error("Invalid epheneris header");
  }

  const maxJd = start + (count - 1) * step;
  if (jd < start || jd > maxJd) {
    throw new Error(`JD ${jd} is outside sample range [${start}, ${maxJd}]`);
  }

  const pos = (jd - start) / step;
  const isAtLastSample = jd === maxJd || pos >= count - 1;

  const leftIndex = isAtLastSample ? count - 2 : Math.floor(pos);
  const s = isAtLastSample ? 1 : pos - leftIndex;

  const chunk = Math.floor(leftIndex / chunkSamples);
  const row = leftIndex - chunk * chunkSamples;

  return { chunk, row, s };
}

/** Writes the position (km) interpolated at `location` into `out`; `data` is that chunk's file. */
export function interpolatePosition(
  data: Float32Array,
  { row, s }: Location,
  step: number,
  out: Position,
): void {
  const a = row * FLOATS_PER_ROW;
  const b = a + FLOATS_PER_ROW;
  for (let axis = 0; axis < 3; axis++) {
    out[axis] = cubicHermite(
      data[a + axis],
      data[a + 3 + axis],
      data[b + axis],
      data[b + 3 + axis],
      step,
      s,
    );
  }
}

/** Writes the velocity (km/d) at `location` into `out`: the derivative of interpolatePosition. */
export function interpolateVelocity(
  data: Float32Array,
  { row, s }: Location,
  step: number,
  out: Position,
): void {
  const a = row * FLOATS_PER_ROW;
  const b = a + FLOATS_PER_ROW;
  for (let axis = 0; axis < 3; axis++) {
    out[axis] = cubicHermiteVelocity(
      data[a + axis],
      data[a + 3 + axis],
      data[b + axis],
      data[b + 3 + axis],
      step,
      s,
    );
  }
}
