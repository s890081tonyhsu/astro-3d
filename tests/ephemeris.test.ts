import { describe, expect, it } from "vitest";

import { chunkRows, locate, parseHeader } from "@/astro/ephemeris";
import { assertJulianDate } from "@/astro/time";

import type { EphemerisHeader, Location } from "@/astro/ephemeris";

import moonHeader from "../public/ephemeris/moon.json?raw";

const header = parseHeader(JSON.parse(moonHeader), "500@3");

describe("parseHeader", () => {
  it("reads the Moon header the fetch script wrote", () => {
    expect(header).toEqual({
      start: 2378496.5,
      step: 1,
      count: 91676,
      chunkSamples: 3652,
      chunks: 26,
    });
  });

  it("rejects a header for another center", () => {
    expect(() => parseHeader(JSON.parse(moonHeader), "500@5")).toThrow("center");
  });

  it("rejects a chunk count that does not match count and chunkSamples", () => {
    const json = { ...JSON.parse(moonHeader), chunks: 25 };
    expect(() => parseHeader(json, "500@3")).toThrow("chunks");
  });
});

describe("chunkRows", () => {
  it("counts the shared row, and the remainder in the last file", () => {
    expect(chunkRows(header, 0)).toBe(3653);
    expect(chunkRows(header, 25)).toBe(376);
  });
});

describe("locate", () => {
  const baseHeader: EphemerisHeader = {
    start: 100,
    step: 2,
    count: 11,
    chunkSamples: 4,
    chunks: 3,
  };

  it("returns chunk 0, row 0, s 0 at start", () => {
    const jd = 100;

    assertJulianDate(jd);
    const location = locate(baseHeader, jd);
    expect(location).toEqual({ chunk: 0, row: 0, s: 0 });
  });

  it("gives s as the fraction of the step from the row's sample to the next", () => {
    const cases: { jd: number; loc: Location }[] = [
      { jd: 101, loc: { chunk: 0, row: 0, s: 0.5 } },
      { jd: 100.5, loc: { chunk: 0, row: 0, s: 0.25 } },
      { jd: 103.5, loc: { chunk: 0, row: 1, s: 0.75 } },
    ];

    cases.forEach(({ jd, loc }) => {
      assertJulianDate(jd);
      const location = locate(baseHeader, jd);
      expect(location).toEqual(loc);
    });
  });

  it("moves to the next chunk's row 0 at sample chunkSamples", () => {
    const cases: { jd: number; loc: Location }[] = [
      { jd: 107, loc: { chunk: 0, row: 3, s: 0.5 } },
      { jd: 108, loc: { chunk: 1, row: 0, s: 0 } },
      { jd: 116, loc: { chunk: 2, row: 0, s: 0 } },
    ];

    cases.forEach(({ jd, loc }) => {
      assertJulianDate(jd);
      const location = locate(baseHeader, jd);
      expect(location).toEqual(loc);
    });
  });

  it("returns the last pair of rows with s = 1 at the last sample", () => {
    const jd = 120;

    assertJulianDate(jd);
    const location = locate(baseHeader, jd);
    expect(location).toEqual({ chunk: 2, row: 1, s: 1 });
  });

  it("throws before start and after the last sample", () => {
    const jdBelow = 99.9;

    assertJulianDate(jdBelow);
    expect(() => locate(baseHeader, jdBelow)).toThrow("range");

    const jdOver = 120.1;

    assertJulianDate(jdOver);
    expect(() => locate(baseHeader, jdOver)).toThrow("range");
  });
});
