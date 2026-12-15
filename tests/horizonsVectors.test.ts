import { describe, expect, it } from "vitest";

import { VALID_JD_MAX, VALID_JD_MIN } from "@/astro/elements";

import {
  EPHEMERIS_START_JD,
  EPHEMERIS_STOP_JD,
  parseVectors,
  planChunks,
} from "../scripts/horizonsVectors.ts";
import horizonsMoonVectors from "./fixtures/horizons-moon-vectors.txt?raw";

// The script can't import elements.ts under plain node (extensionless imports), so the range is copied.
it("covers the same range as the timeline", () => {
  expect(EPHEMERIS_START_JD).toBe(VALID_JD_MIN);
  expect(EPHEMERIS_STOP_JD).toBe(VALID_JD_MAX);
});

describe("planChunks", () => {
  const start = 100;
  const stop = 120;
  const step = 2;

  it("starts the first chunk at start and ends the last chunk at stop", () => {
    const chunkSamples = 4;

    const chunks = planChunks(start, stop, step, chunkSamples);
    const firstChunk = chunks[0];
    expect(firstChunk.startJd, `start for first chunk`).toBe(start);
    const lastChunk = chunks[chunks.length - 1];
    expect(lastChunk.startJd + (lastChunk.rows - 1) * step, `end for last chunk`).toBe(stop);
  });

  it("gives every chunk but the last chunkSamples + 1 rows", () => {
    const chunkSamples = 4;

    const chunks = planChunks(start, stop, step, chunkSamples);
    chunks.slice(0, -1).forEach((chunk, idx) => {
      expect(chunk.rows, `chunk[${idx}] rows`).toBe(chunkSamples + 1);
    });

    const lastChunk = chunks[chunks.length - 1];
    expect(lastChunk.rows, `last chunk rows`).toBeLessThan(chunkSamples + 1);
  });

  it("starts each chunk on the previous chunk's last row", () => {
    const chunkSamples = 4;

    const chunks = planChunks(start, stop, step, chunkSamples);
    chunks.slice(0, -1).forEach((chunk, idx) => {
      const currEndJd = chunk.startJd + (chunk.rows - 1) * step;
      const nextStartJd = chunks[idx + 1].startJd;
      expect(currEndJd, `end of ${idx}, start of ${idx + 1}`).toBeCloseTo(nextStartJd);
    });
  });

  it("returns one chunk when the range is shorter than chunkSamples", () => {
    const start = 100;
    const stop = 106;
    const step = 2;
    const chunkSamples = 10;

    const chunks = planChunks(start, stop, step, chunkSamples);
    expect(chunks.length).toBe(1);
    expect(chunks[0].startJd).toBeCloseTo(start);
    expect(chunks[0].rows).toBe(4);
  });

  it("throws when stop is not on the step grid", () => {
    const start = 100;
    const stop = 105;
    const step = 2;
    const chunkSamples = 4;

    expect(() => planChunks(start, stop, step, chunkSamples)).toThrow("grid");
  });
});

const firstRow = [
  3.826708908712424e5, -5.880139475359305e4, -2.464166702354924e4, 1.819912538834992e4,
  8.302567123517304e4, 4.95891826802207e3,
];

describe("parseVectors", () => {
  const startJd = 2378496.5;
  const step = 1;
  const rows = 3;
  it("returns x, y, z, vx, vy, vz for each row, in order", () => {
    const result = parseVectors(horizonsMoonVectors, startJd, step, rows);

    expect(result).toBeInstanceOf(Float32Array);

    firstRow.forEach((val, idx) => {
      expect(result[idx]).toBe(Math.fround(val));
    });
  });

  it("throws when $$SOE or $$EOE is missing", () => {
    const case1 = horizonsMoonVectors.replace("$$SOE", "");
    const case2 = horizonsMoonVectors.replace("$$EOE", "");

    expect(() => parseVectors(case1, startJd, step, rows), "without $$SOE").toThrow("$$SOE");
    expect(() => parseVectors(case2, startJd, step, rows), "without $$EOE").toThrow("$$EOE");
  });

  it("throws when the row count differs from rows", () => {
    const rows = 4;
    expect(() => parseVectors(horizonsMoonVectors, startJd, step, rows)).toThrow("rows");
  });

  it("throws when a row's JDUT is off the start + i · step grid", () => {
    const driftJd = startJd + 0.5;
    expect(() => parseVectors(horizonsMoonVectors, driftJd, step, rows)).toThrow("match");
  });

  it("throws when a value is not a number", () => {
    const case1 = horizonsMoonVectors.replace("3.826708908712424E+05", "");
    expect(() => parseVectors(case1, startJd, step, rows)).toThrow("number");
  });
});
