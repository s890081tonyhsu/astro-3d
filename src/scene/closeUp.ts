import { Vector3 } from "three";

import { AU_KM, DEG_TO_RAD } from "@/astro/constants";

import type { Direction } from "@/astro/poles";

/** Meters in one au: the close-up scene is in meters, the main scene in au. */
export const AU_M = AU_KM * 1000;

type ModelSpec = {
  /** Under public/models. */
  file: string;
  /** The GLB's units are not meters; each is calibrated from a published dimension. */
  metersPerUnit: number;
  /**
   * Distance from the model's origin to the farthest corner of its bounds, in meters: what
   * close-up frames, and what keeps the camera out of the model.
   */
  radiusMeters: number;
  /** What the spacecraft keeps `axis` pointed at. */
  pointsAt: "earth" | "sun";
  /** The model's local axis that points at the target. */
  axis: Direction;
  /** A local axis perpendicular to `axis`, leaned toward ecliptic north as a stand-in for the roll. */
  up: Direction;
};

/**
 * Both Voyagers share one model. The dish (material VoyagerDish) is 0.1 units across and the
 * high-gain antenna is 3.7 m; the antenna, local +Y, stays pointed at Earth.
 */
const VOYAGER: ModelSpec = {
  file: "voyager.glb",
  metersPerUnit: 37,
  radiusMeters: 10.6,
  pointsAt: "earth",
  axis: [0, 1, 0],
  up: [0, 0, 1],
};

/**
 * Each spacecraft drawn as a model up close (see docs/guide/explanation/probe-models.md). JWST's
 * units are about meters; its bus and solar panel side, local −Y, faces the Sun.
 */
export const MODELS = {
  voyager1: VOYAGER,
  voyager2: VOYAGER,
  jwst: {
    file: "jwst.glb",
    metersPerUnit: 1,
    radiusMeters: 14.8,
    pointsAt: "sun",
    axis: [0, -1, 0],
    up: [0, 0, 1],
  },
} as const satisfies Record<string, ModelSpec>;

export type ModelCraft = keyof typeof MODELS;

/** Whether a focus target has a close-up model. */
export function hasModel(target: string): target is ModelCraft {
  return target in MODELS;
}

/** A file under public/models. BASE_URL keeps it working when the site is served from a subpath. */
export function modelUrl(file: string): string {
  return `${import.meta.env.BASE_URL}models/${file}`;
}

/**
 * The camera's position relative to a spacecraft, in meters. The close-up scene keeps the model at
 * its origin and puts its own camera here, so the GPU sees meters-sized numbers instead of the
 * main scene's au (see docs/guide/explanation/probe-models.md).
 */
export function cameraOffsetMeters(camera: Vector3, craft: Vector3, out: Vector3): Vector3 {
  const dx = camera.x - craft.x;
  const dy = camera.y - craft.y;
  const dz = camera.z - craft.z;

  out.set(dx * AU_M, dy * AU_M, dz * AU_M);
  return out;
}

/**
 * The fixed angle between the Sun and the camera, as seen from the spacecraft, that close-up
 * flies in at: the lit side, from an angle that shows the model's shape.
 */
export const LIT_VIEW_ANGLE = 45 * DEG_TO_RAD;

const sideScratch = new Vector3();
const fallbackAxisScratch = new Vector3();

/**
 * The direction from a spacecraft to the close-up camera: `current` turned to an angle of
 * `angle` (radians) from `toSun`, staying on `current`'s side as much as possible. Both
 * directions are unit vectors.
 */
export function litViewDirection(
  current: Vector3,
  toSun: Vector3,
  angle: number,
  out: Vector3,
): Vector3 {
  const dot = Math.max(-1, Math.min(1, current.dot(toSun)));

  sideScratch.copy(current).addScaledVector(toSun, -dot);
  const perpLenSq = sideScratch.lengthSq();

  if (perpLenSq < 1e-12) {
    // Collinear with toSun (aligned or anti-parallel): plane is undefined,
    // pick an arbitrary unit side.
    if (Math.abs(toSun.y) < 0.9) {
      fallbackAxisScratch.set(0, 1, 0);
    } else {
      fallbackAxisScratch.set(1, 0, 0);
    }

    sideScratch.crossVectors(toSun, fallbackAxisScratch).normalize();
  } else {
    sideScratch.multiplyScalar(1 / Math.sqrt(perpLenSq));
  }

  const cosMax = Math.cos(angle);
  const sinMax = Math.sin(angle);

  out.copy(toSun).multiplyScalar(cosMax).addScaledVector(sideScratch, sinMax);
  return out.normalize();
}
