import { AU_KM } from "@/astro/constants";

/** A length in km as world units: the scene uses 1 world unit = 1 au. */
export function kmToWorld(km: number): number {
  return km / AU_KM;
}
