import { describe, expect, it } from "vitest";

import { getPlanetPosition } from "@/astro/kepler";
import { assertJulianDate } from "@/astro/time";

import type { Planet } from "@/astro/elements";

import fixture from "./fixtures/horizons-planets.json";

type Tolerance = { lonArcsec: number; latArcsec: number; distKm: number };

const TWO_PI = Math.PI * 2;
const RAD_TO_ARCSEC = (180 / Math.PI) * 3600;
const AU_TO_KM = 149597870.7;

function normalizeRad(angle: number) {
  return ((((angle + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;
}

// https://ssd.jpl.nasa.gov/planets/approx_pos.html
const TOLERANCE: Record<Planet, Tolerance> = {
  mercury: { lonArcsec: 20, latArcsec: 15, distKm: 1_000 },
  venus: { lonArcsec: 40, latArcsec: 30, distKm: 8_000 },
  earth: { lonArcsec: 40, latArcsec: 15, distKm: 15_000 },
  mars: { lonArcsec: 100, latArcsec: 40, distKm: 30_000 },
  jupiter: { lonArcsec: 600, latArcsec: 100, distKm: 1_000_000 },
  saturn: { lonArcsec: 1_000, latArcsec: 100, distKm: 4_000_000 },
  uranus: { lonArcsec: 2_000, latArcsec: 30, distKm: 8_000_000 },
  neptune: { lonArcsec: 400, latArcsec: 15, distKm: 4_000_000 },
};

for (const { jdTdb, positions } of fixture.epochs) {
  describe(`JD ${jdTdb} (TDB) vs Horizons`, () => {
    assertJulianDate(jdTdb);

    for (const planet of Object.keys(TOLERANCE) as Planet[]) {
      const tol = TOLERANCE[planet];
      it(`${planet}: |Δλ| ≤ ${tol.lonArcsec}″, |Δφ| ≤ ${tol.latArcsec}″, |Δρ| ≤ ${tol.distKm} km`, () => {
        const [ax, ay, az] = getPlanetPosition(planet, jdTdb);
        const [ex, ey, ez] = positions[planet];

        const delta_lon =
          Math.abs(normalizeRad(Math.atan2(ay, ax) - Math.atan2(ey, ex))) * RAD_TO_ARCSEC;
        const delta_lat =
          Math.abs(
            normalizeRad(Math.atan2(az, Math.hypot(ax, ay)) - Math.atan2(ez, Math.hypot(ex, ey))),
          ) * RAD_TO_ARCSEC;
        const delta_dist = Math.abs(Math.hypot(ax, ay, az) - Math.hypot(ex, ey, ez)) * AU_TO_KM;

        expect(delta_lon).toBeLessThanOrEqual(tol.lonArcsec);
        expect(delta_lat).toBeLessThanOrEqual(tol.latArcsec);
        expect(delta_dist).toBeLessThanOrEqual(tol.distKm);
      });
    }
  });
}
