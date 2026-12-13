import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef } from "react";

import type { ThreeEvent } from "@react-three/fiber";
import type { Mesh, Quaternion } from "three";

import { PLANET_RADIUS_KM } from "@/astro/bodies";
import { planets } from "@/astro/elements";
import { getPlanetPosition } from "@/astro/kepler";
import { rotationAngle } from "@/astro/poles";
import { applySpin, bodyQuaternion } from "@/scene/orientation";
import { SaturnMaterial } from "@/scene/SaturnMaterial";
import { SaturnRing } from "@/scene/SaturnRing";
import { textureUrl } from "@/scene/textures";
import { useStore } from "@/state/store";

import type { Planet as PlanetId } from "@/astro/elements";

import { SPHERE_SEGMENTS } from "./constants";
import { kmToWorld } from "./units";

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

/** Fixed at J2000, so computed once; `place` reads it by id and stays free of render values. */
const TILT = Object.fromEntries(planets.map((p) => [p, bodyQuaternion(p)])) as Record<
  PlanetId,
  Quaternion
>;

/** Equirectangular color map; loading suspends, so the solid-color fallback shows until then. */
function PlanetMaterial({ id }: { id: PlanetId }) {
  const texture = useTexture(textureUrl(`${id}.jpg`));
  return <meshStandardMaterial map={texture} />;
}

type Props = {
  id: PlanetId;
  /** Radius multiplier for the illustrative scale; 1 = true size */
  radiusScale: number;
};

export function Planet({ id, radiusScale }: Props) {
  const ref = useRef<Mesh>(null);
  const radius = kmToWorld(PLANET_RADIUS_KM[id]) * radiusScale;
  const place = (planetId: PlanetId) => {
    if (!ref.current) return;

    const { jd } = useStore.getState();
    const [x, y, z] = getPlanetPosition(planetId, jd);
    ref.current.position.set(x, y, z);
    applySpin(ref.current.quaternion, TILT[planetId], rotationAngle(planetId, jd));
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 2) return;

    useStore.getState().setFocus(id);
  };

  useLayoutEffect(() => place(id), [id]);
  useFrame(() => place(id));

  return (
    <mesh ref={ref} name={id} onClick={handleClick}>
      <sphereGeometry args={[radius, ...SPHERE_SEGMENTS]} />
      {/* Only the material suspends: the mesh, its ref and name stay, so focus and labels keep
          working while the texture loads. */}
      <Suspense fallback={<meshStandardMaterial color={COLOR[id]} />}>
        {id === "saturn" ? (
          <SaturnMaterial radiusScale={radiusScale} />
        ) : (
          <PlanetMaterial id={id} />
        )}
      </Suspense>
      {id === "saturn" && <SaturnRing radiusScale={radiusScale} />}
    </mesh>
  );
}
