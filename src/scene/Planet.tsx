import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";

import type { ThreeEvent } from "@react-three/fiber";
import type { Mesh } from "three";

import { PLANET_RADIUS_KM } from "@/astro/bodies";
import { AU_KM } from "@/astro/constants";
import { getPlanetPosition } from "@/astro/kepler";
import { bodyQuaternion } from "@/scene/orientation";
import { SaturnRing } from "@/scene/SaturnRing";
import { useStore } from "@/state/store";

import type { Planet as PlanetId } from "@/astro/elements";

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

/** Equirectangular color map; loading suspends, so the solid-color fallback shows until then. */
function PlanetMaterial({ id }: { id: PlanetId }) {
  const texture = useTexture(`/textures/${id}.jpg`);
  return <meshStandardMaterial map={texture} />;
}

type Props = {
  id: PlanetId;
  /** Radius multiplier for the illustrative scale; 1 = true size */
  radiusScale: number;
};

export function Planet({ id, radiusScale }: Props) {
  const ref = useRef<Mesh>(null);
  const radius = (PLANET_RADIUS_KM[id] / AU_KM) * radiusScale;
  const quaternion = useMemo(() => bodyQuaternion(id), [id]);

  const place = (planetId: PlanetId) => {
    if (!ref.current) return;

    const { jd } = useStore.getState();
    const [x, y, z] = getPlanetPosition(planetId, jd);
    ref.current.position.set(x, y, z);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 2) return;

    useStore.getState().setFocus(id);
  };

  useLayoutEffect(() => place(id), [id]);
  useFrame(() => place(id));

  return (
    <mesh ref={ref} name={id} quaternion={quaternion} onClick={handleClick}>
      <sphereGeometry args={[radius, 32, 16]} />
      {/* Only the material suspends: the mesh, its ref and name stay, so focus and labels keep
          working while the texture loads. */}
      <Suspense fallback={<meshStandardMaterial color={COLOR[id]} />}>
        <PlanetMaterial id={id} />
      </Suspense>
      {id === "saturn" && <SaturnRing radiusScale={radiusScale} />}
    </mesh>
  );
}
