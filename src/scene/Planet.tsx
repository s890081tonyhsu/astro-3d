import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";

import type { ThreeEvent } from "@react-three/fiber";
import type { Group, Mesh, Quaternion } from "three";

import { PLANET_RADIUS_KM } from "@/astro/bodies";
import { planets } from "@/astro/elements";
import { getPlanetPosition } from "@/astro/kepler";
import { isLagrangeCraft } from "@/astro/lagrange";
import { isMoon, MOON_PARENT, MOON_SEMI_MAJOR_KM, MOONS_OF } from "@/astro/moons";
import { rotationAngle } from "@/astro/poles";
import { LagrangeCraft } from "@/scene/LagrangeCraft";
import { minPixelScale } from "@/scene/lens";
import { MoonSystem } from "@/scene/MoonSystem";
import { applySpin, bodyQuaternion } from "@/scene/orientation";
import { SaturnMaterial } from "@/scene/SaturnMaterial";
import { SaturnRing } from "@/scene/SaturnRing";
import { systemScale } from "@/scene/systemScale";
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

/** Scratch vector for the planet's world position, reused every frame. */
const worldPosition = new Vector3();

/** Equirectangular color map; loading suspends, so the solid-color fallback shows until then. */
function PlanetMaterial({ id }: { id: PlanetId }) {
  const texture = useTexture(textureUrl(`${id}.jpg`));
  return <meshStandardMaterial map={texture} />;
}

type Props = {
  id: PlanetId;
  /** Radius multiplier for the illustrative scale; 1 = true size */
  radiusScale: number;
  /** Smallest on-screen radius in CSS pixels, kept by scaling the mesh; 0 turns it off. */
  minPixelRadius: number;
  /** Distance of the innermost moon from the center, in enlarged planet radii (see systemScale). */
  moonMargin: number;
};

export function Planet({ id, radiusScale, minPixelRadius, moonMargin }: Props) {
  const system = useRef<Group>(null);
  const ref = useRef<Mesh>(null);
  const radius = kmToWorld(PLANET_RADIUS_KM[id]) * radiusScale;
  const moons = MOONS_OF[id];
  const innermostKm = Math.min(...moons.map((moon) => MOON_SEMI_MAJOR_KM[moon]));
  const moonScale = systemScale(radiusScale, PLANET_RADIUS_KM[id], innermostKm, moonMargin);
  // The moon system shows while the planet or one of its moons is focused; Earth's also while a
  // Lagrange-point spacecraft is.
  const showMoons = useStore(
    ({ focus }) =>
      focus === id ||
      (isMoon(focus) && MOON_PARENT[focus] === id) ||
      (id === "earth" && isLagrangeCraft(focus)),
  );

  // The group sits on the system barycenter; the mesh carries spin, size, and any offset from it.
  const place = (planetId: PlanetId) => {
    if (!system.current || !ref.current) return;

    const { jd } = useStore.getState();
    const [x, y, z] = getPlanetPosition(planetId, jd);
    system.current.position.set(x, y, z);
    applySpin(ref.current.quaternion, TILT[planetId], rotationAngle(planetId, jd));
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 2) return;

    useStore.getState().setFocus(id);
  };

  useLayoutEffect(() => place(id), [id]);
  useFrame(({ camera, size }) => {
    place(id);

    const mesh = ref.current;
    if (!mesh || !(camera instanceof PerspectiveCamera)) return;

    const distance = mesh.getWorldPosition(worldPosition).distanceTo(camera.position);
    const scale = minPixelScale(radius, distance, camera.fov, size.height, minPixelRadius);
    mesh.scale.setScalar(scale);
  });

  return (
    <group ref={system}>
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
      {moons.length > 0 && (
        <MoonSystem planet={id} scale={moonScale} visible={showMoons} body={ref} />
      )}
      {id === "earth" && <LagrangeCraft scale={moonScale} visible={showMoons} />}
    </group>
  );
}
