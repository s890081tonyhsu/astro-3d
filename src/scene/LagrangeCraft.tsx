import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

import type { Object3D } from "three";

import { lagrangeCraft } from "@/astro/lagrange";
import { BodyPoint } from "@/scene/BodyPoint";
import { LAGRANGE_SAMPLERS } from "@/scene/ephemerisCache";
import { LagrangeTrails } from "@/scene/LagrangeTrails";
import { isShown } from "@/state/display";
import { useStore } from "@/state/store";

import type { Position } from "@/astro/kepler";

import { kmToWorld } from "./units";

/** Scratch position (km), reused every frame. */
const offset: Position = [0, 0, 0];

type Props = {
  /** Earth's moon-system multiplier k on the distances from the barycenter; 1 = true scale. */
  scale: number;
  visible: boolean;
};

/**
 * The Lagrange-point spacecraft as points, placed relative to the Earth–Moon barycenter, which is
 * the parent group's origin. Shown with Earth's moon system, and sampled only then, so their files
 * load once Earth's system is focused. Drawn over the planets: for days after launch a craft stays
 * inside the enlarged Earth. Hidden before launch, after the data ends, and while a file loads.
 */
export function LagrangeCraft({ scale, visible }: Props) {
  const points = useRef<(Object3D | null)[]>([]);

  useFrame(() => {
    if (!visible) return;

    const { jd, shown, focus, closeUp } = useStore.getState();
    for (const [index, id] of lagrangeCraft.entries()) {
      const point = points.current[index];
      if (!point) continue;

      point.visible =
        isShown(id, "point", shown, focus, closeUp) && LAGRANGE_SAMPLERS[id](jd, offset);
      point.position.set(kmToWorld(offset[0]), kmToWorld(offset[1]), kmToWorld(offset[2]));
    }
  });

  return (
    <group scale={scale} visible={visible}>
      <LagrangeTrails visible={visible} />
      {lagrangeCraft.map((id, index) => (
        <BodyPoint
          key={id}
          name={id}
          onTop
          ref={(point) => {
            points.current[index] = point;
          }}
        />
      ))}
    </group>
  );
}
