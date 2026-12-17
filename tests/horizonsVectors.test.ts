import { describe, expect, it } from "vitest";

import { VALID_JD_MAX, VALID_JD_MIN } from "@/astro/elements";

import {
  alignRange,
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

  it("accepts a 10-minute range at JD scale that isn't a whole number of days", () => {
    // voyager2-earth-fine: 143 steps, but (stop − start) / step is off by ~7e-9 from rounding
    const start = 2443376.152777778;
    const stop = 2443377.1458333335;
    expect(planChunks(start, stop, 1 / 144, 1)).toHaveLength(143);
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

type AlignRangeCase = {
  name: string;
  step: number;
  origin: number;
  input: {
    from: number;
    to: number;
  };
  output: {
    start: number;
    stop: number;
  };
};

describe("alignRange", () => {
  const inBoundCases: AlignRangeCase[] = [
    {
      name: "normal steps with zero origin",
      step: 10,
      origin: 0,
      input: { from: 12, to: 48 },
      output: { start: 20, stop: 40 },
    },
    {
      name: "small steps with non-zero origin",
      step: 0.5,
      origin: 100,
      input: { from: 100.1, to: 103.9 },
      output: { start: 100.5, stop: 103.5 },
    },
    {
      name: "negative range",
      step: 5,
      origin: 0,
      input: { from: -18, to: -3 },
      output: { start: -15, stop: -5 },
    },
    {
      name: "only 1 side touched on grid",
      step: 10,
      origin: 0,
      input: { from: 10, to: 37 },
      output: { start: 10, stop: 30 },
    },
  ];
  it.each(inBoundCases)(
    "moves bound inward to the nearest grid point: ($name)",
    ({ step, origin, input, output }) => {
      const { from, to } = input;
      expect(alignRange(from, to, step, origin)).toEqual(output);
    },
  );

  const onGridCases: AlignRangeCase[] = [
    {
      name: "more than 2 points",
      step: 10,
      origin: 0,
      input: { from: 123 * 10, to: 456 * 10 },
      output: { start: 123 * 10, stop: 456 * 10 },
    },
    {
      name: "only 2 points",
      step: 2.5,
      origin: 10,
      input: { from: 12.5, to: 15 },
      output: { start: 12.5, stop: 15 },
    },
  ];
  it.each(onGridCases)(
    "keeps bounds that already lie on the grid: ($name)",
    ({ step, origin, input, output }) => {
      const { from, to } = input;
      expect(alignRange(from, to, step, origin)).toEqual(output);
    },
  );

  const errorCases: Omit<AlignRangeCase, "output">[] = [
    {
      name: "0 point in bound",
      step: 10,
      origin: 0,
      input: { from: 11, to: 19 },
    },
    {
      name: "1 point in bound",
      step: 10,
      origin: 0,
      input: { from: 12, to: 28 },
    },
    {
      name: "1 point on grid",
      step: 10,
      origin: 0,
      input: { from: 20, to: 20 },
    },
    {
      name: "one end on the grid, the other just short of the next point",
      step: 10,
      origin: 0,
      input: { from: 20, to: 29.99 },
    },
  ];
  it.each(errorCases)(
    "throws when fewer than two grid points fit: ($name)",
    ({ step, origin, input }) => {
      const { from, to } = input;
      expect(() => alignRange(from, to, step, origin)).toThrow();
    },
  );

  it("lands on the 10-minute grid decades from the origin, where planChunks accepts it", () => {
    const step = 1 / 144;
    const k0 = Math.round((2447763.5 - EPHEMERIS_START_JD) / step); // near Voyager 2 at Neptune

    for (let i = 0; i < 200; i++) {
      const k = k0 + i * 7;
      const grid = EPHEMERIS_START_JD + k * step;
      const from = EPHEMERIS_START_JD + (k - 4320) * step + 30; // same grid point, reached via +30 d
      const { start, stop } = alignRange(from, from + 1, step);
      expect(start).toBeCloseTo(grid, 8);
      expect(stop).toBeCloseTo(grid + 1, 8);
      expect(() => planChunks(start, stop, step, 1)).not.toThrow();
    }
  });
});
