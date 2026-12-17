import { AU_KM } from "@/astro/constants";
import { getPlanetPosition } from "@/astro/kepler";
import { encounterWeight } from "@/astro/probes";

import type { Position } from "@/astro/kepler";
import type { Encounter } from "@/astro/probes";
import type { JulianDate } from "@/astro/time";

import type { Sampler } from "./ephemerisCache";

/** A probe's samplers: the heliocentric cruise, plus each encounter's two planet-relative layers. */
export type ProbeSamplers = {
  cruise: Sampler;
  encounters: readonly { encounter: Encounter; coarse: Sampler; fine: Sampler }[];
};

/**
 * Writes the probe's shown heliocentric position (km) at `jd` into `out`. With w the weight of the
 * encounter under way (encounterWeight; encounters never overlap), the position is
 * (1 − w) · cruise + w · (planet + relative): planet is the approximate planet (getPlanetPosition,
 * in au), relative comes from the fine layer where it covers `jd`, else from the coarse one.
 * A sampler whose share is 0 is not called, so the first days after launch, before the cruise data
 * starts, still have a position. Returns false when a sample with a nonzero share is missing:
 * before launch, after the data ends, or while a file loads.
 */
export function sampleProbe(samplers: ProbeSamplers, jd: JulianDate, out: Position): boolean {
  const { cruise: cruiseSampler, encounters } = samplers;
  let w: number = 0;
  const found = encounters.find(({ encounter }) => (w = encounterWeight(encounter, jd)) > 0);

  if (!found) return cruiseSampler(jd, out);

  const cruiseOut: Position = [0, 0, 0];
  if (w < 1 && !cruiseSampler(jd, cruiseOut)) return false;

  const relOut: Position = [0, 0, 0];
  const { coarse: coarseSampler, fine: fineSampler } = found;
  if (!fineSampler(jd, relOut) && !coarseSampler(jd, relOut)) return false;

  const { planet } = found.encounter;
  const planetAu = getPlanetPosition(planet, jd);

  out[0] = (1 - w) * cruiseOut[0] + w * (planetAu[0] * AU_KM + relOut[0]);
  out[1] = (1 - w) * cruiseOut[1] + w * (planetAu[1] * AU_KM + relOut[1]);
  out[2] = (1 - w) * cruiseOut[2] + w * (planetAu[2] * AU_KM + relOut[2]);

  return true;
}
