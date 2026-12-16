import { PointMaterial } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

import type { Ref } from "react";
import type { Points } from "three";

import type { Body } from "@/astro/bodies";

import { POINT_DIAMETER } from "./constants";

type Props = {
  /** The body id, which focus and labels look the object up by. */
  name: Body;
  ref: Ref<Points>;
};

/** A body too small to draw as a sphere: one fixed-size point, placed by the owner every frame. */
export function BodyPoint({ name, ref }: Props) {
  const dpr = useThree((state) => state.viewport.dpr);

  return (
    <points name={name} ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(3), 3]} />
      </bufferGeometry>
      <PointMaterial
        size={POINT_DIAMETER * dpr}
        sizeAttenuation={false}
        color="#d0d0d0"
        transparent
      />
    </points>
  );
}
