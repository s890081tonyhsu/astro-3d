import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

import type { Object3D } from "three";

import { smallBodies } from "@/astro/smallBodies";
import { BodyPoint } from "@/scene/BodyPoint";
import { SMALL_BODY_SAMPLERS } from "@/scene/ephemerisCache";
import { isShown } from "@/state/display";
import { useStore } from "@/state/store";

import type { Position } from "@/astro/kepler";

import { kmToWorld } from "./units";

/** Scratch heliocentric position (km), reused every frame. */
const position: Position = [0, 0, 0];

/** The small bodies as points at their heliocentric positions; each hidden until its data loads. */
export function SmallBodies() {
  const points = useRef<(Object3D | null)[]>([]);

  useFrame(() => {
    const { jd, shown, focus, closeUp } = useStore.getState();
    for (const [index, id] of smallBodies.entries()) {
      const point = points.current[index];
      if (!point) continue;

      point.visible =
        isShown(id, "point", shown, focus, closeUp) && SMALL_BODY_SAMPLERS[id](jd, position);
      point.position.set(kmToWorld(position[0]), kmToWorld(position[1]), kmToWorld(position[2]));
    }
  });

  return smallBodies.map((id, index) => (
    <BodyPoint
      key={id}
      name={id}
      ref={(point) => {
        points.current[index] = point;
      }}
    />
  ));
}
