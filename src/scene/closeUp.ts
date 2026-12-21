import type { Vector3 } from "three";

import { AU_KM } from "@/astro/constants";

/** Meters in one au: the close-up scene is in meters, the main scene in au. */
export const AU_M = AU_KM * 1000;

/** Each spacecraft drawn as a model up close, and its file under public/models. */
export const MODEL_FILE = {
  voyager1: "voyager.glb",
  voyager2: "voyager.glb",
  jwst: "jwst.glb",
} as const;

export type ModelCraft = keyof typeof MODEL_FILE;

/** Whether a focus target has a close-up model. */
export function hasModel(target: string): target is ModelCraft {
  return target in MODEL_FILE;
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
