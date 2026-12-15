import { chunkRows, interpolatePosition, locate, parseHeader } from "@/astro/ephemeris";

import type { EphemerisHeader } from "@/astro/ephemeris";
import type { Position } from "@/astro/kepler";

/** Writes the position (km, from the system barycenter) at `jd` into `out`; false until loaded. */
export type Sampler = (jd: number, out: Position) => boolean;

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
      })
      .catch(report(`chunk ${chunk}`));
  }

  return (jd, out) => {
    if (!header) {
      requestHeader();
      return false;
    }

    const location = locate(header, jd);
    requestChunk(header, location.chunk);
    const data = chunks.get(location.chunk);
    if (!data) return false;

    // Neighbors, so playback and small scrubs cross a file boundary without a gap.
    requestChunk(header, location.chunk - 1);
    requestChunk(header, location.chunk + 1);
    interpolatePosition(data, location, header.step, out);
    return true;
  };
}
