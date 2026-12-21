import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

import type { Object3D } from "three";

import { probes } from "@/astro/probes";
import { BodyPoint } from "@/scene/BodyPoint";
import { PROBE_SAMPLERS } from "@/scene/ephemerisCache";
import { sampleProbe } from "@/scene/probePosition";
import { isShown } from "@/state/display";
import { useStore } from "@/state/store";

import type { Position } from "@/astro/kepler";

import { kmToWorld } from "./units";

/** Scratch heliocentric position (km), reused every frame. */
const position: Position = [0, 0, 0];

/**
 * The probes as points, hidden before launch, after their data ends, and while a file loads. Drawn
 * over the planets: in the illustrative scale a flyby stays inside the enlarged planet for months.
 */
export function Probes() {
  const points = useRef<(Object3D | null)[]>([]);

  useFrame(() => {
    const { jd, shown, focus, closeUp } = useStore.getState();
    for (const [index, id] of probes.entries()) {
      const point = points.current[index];
      if (!point) continue;

      point.visible =
        isShown(id, "point", shown, focus, closeUp) &&
        sampleProbe(PROBE_SAMPLERS[id], jd, position);
      point.position.set(kmToWorld(position[0]), kmToWorld(position[1]), kmToWorld(position[2]));
    }
  });

  return probes.map((id, index) => (
    <BodyPoint
      key={id}
      name={id}
      onTop
      ref={(point) => {
        points.current[index] = point;
      }}
    />
  ));
}
