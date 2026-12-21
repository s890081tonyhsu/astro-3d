import type { Vector3 } from "three";

import { AU_KM } from "@/astro/constants";

import type { Direction } from "@/astro/poles";

/** Meters in one au: the close-up scene is in meters, the main scene in au. */
export const AU_M = AU_KM * 1000;

type ModelSpec = {
  /** Under public/models. */
  file: string;
  /** The GLB's units are not meters; each is calibrated from a published dimension. */
  metersPerUnit: number;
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
  jwst: { file: "jwst.glb", metersPerUnit: 1, pointsAt: "sun", axis: [0, -1, 0], up: [0, 0, 1] },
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
