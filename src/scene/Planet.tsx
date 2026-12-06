import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Mesh } from "three";

import { PLANET_RADIUS_KM } from "@/astro/bodies";
import { AU_KM } from "@/astro/constants";
import { getPlanetPosition } from "@/astro/kepler";

import type { Planet as PlanetId } from "@/astro/elements";
import type { JulianDate } from "@/astro/time";

const COLOR: Record<PlanetId, string> = {
  mercury: "#9e9e9e",
  venus: "#e8cda2",
  earth: "#4f86f7",
  mars: "#c1440e",
  jupiter: "#d8ca9d",
  saturn: "#e3d9b0",
  uranus: "#a5e3e0",
  neptune: "#4b70dd",
};

type Props = {
  id: PlanetId;
  jd: JulianDate;
  /** Radius multiplier for the illustrative scale; 1 = true size */
  radiusScale: number;
};

export function Planet({ id, jd, radiusScale }: Props) {
  const ref = useRef<Mesh>(null);
  const radius = (PLANET_RADIUS_KM[id] / AU_KM) * radiusScale;
  const position = getPlanetPosition(id, jd);

  useFrame(() => {
    if (!ref.current) return;

    const [x, y, z] = getPlanetPosition(id, jd);
    ref.current.position.set(x, y, z);
  });

  return (
    <mesh ref={ref} name={id} position={position}>
      <sphereGeometry args={[radius, 32, 16]} />
      <meshStandardMaterial color={COLOR[id]} />
    </mesh>
  );
}
