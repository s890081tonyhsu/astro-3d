import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { InterleavedBufferAttribute } from "three";

import type { ComponentRef } from "react";

import { getOrbitPoints } from "@/astro/kepler";
import { useStore } from "@/state/store";

import type { Planet } from "@/astro/elements";

const SEGMENTS = 256;
const INITIAL_POINTS = Array.from({ length: SEGMENTS + 2 }, () => [0, 0, 0] as const);

type Props = {
  id: Planet;
};

export function OrbitLine({ id }: Props) {
  const ref = useRef<ComponentRef<typeof Line>>(null);

  const place = () => {
    if (!ref.current) return;

    const attr = ref.current.geometry.attributes.instanceStart;
    if (!(attr instanceof InterleavedBufferAttribute)) return;

    const { jd } = useStore.getState();
    const points = getOrbitPoints(id, jd, SEGMENTS);

    const base = points[0];
    const offset = points.map<[number, number, number]>((point) => [
      point[0] - base[0],
      point[1] - base[1],
      point[2] - base[2],
    ]);
    const segments = offset.slice(0, -1).flatMap((p, i) => [...p, ...offset[i + 1]]);

    ref.current.position.set(base[0], base[1], base[2]);
    attr.data.array.set(segments);
    attr.data.needsUpdate = true;
  };

  useFrame(() => place());

  return (
    <Line ref={ref} points={INITIAL_POINTS} frustumCulled={false} color="#555" lineWidth={1} />
  );
}
