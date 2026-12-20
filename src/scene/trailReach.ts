import { lagrangeCraft } from "@/astro/lagrange";

import type { LagrangeCraft } from "@/astro/lagrange";

/**
 * How far (km) each Lagrange-point spacecraft's trail reaches from the spacecraft, kept up to date
 * by LagrangeTrails while the trails show; 0 with no trail. CameraRig frames it.
 */
export const TRAIL_REACH_KM = Object.fromEntries(
  lagrangeCraft.map((craft) => [craft, 0]),
) as Record<LagrangeCraft, number>;
