import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef } from "react";

import type { ThreeEvent } from "@react-three/fiber";
import type { Mesh } from "three";

import { SUN_RADIUS_KM } from "@/astro/bodies";
import { rotationAngle } from "@/astro/poles";
import { applySpin, bodyQuaternion } from "@/scene/orientation";
import { textureUrl } from "@/scene/textures";
import { useStore } from "@/state/store";

import { SPHERE_SEGMENTS } from "./constants";
import { kmToWorld } from "./units";

const SUN_COLOR = "#ffcc33";
const SUN_TILT = bodyQuaternion("sun");

/** Unlit, like the fallback: the Sun is the light source. */
function SunMaterial() {
  const texture = useTexture(textureUrl("sun.jpg"));
  return <meshBasicMaterial map={texture} />;
}

export function Sun({ radiusScale }: { radiusScale: number }) {
  const ref = useRef<Mesh>(null);
  const radius = kmToWorld(SUN_RADIUS_KM) * radiusScale;

  const spin = () => {
    if (!ref.current) return;

    const { jd } = useStore.getState();
    applySpin(ref.current.quaternion, SUN_TILT, rotationAngle("sun", jd));
  };

  useLayoutEffect(spin, []);
  useFrame(spin);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 2) return;

    useStore.getState().setFocus("sun");
  };

  return (
    <>
      <mesh ref={ref} name="sun" onClick={handleClick}>
        <sphereGeometry args={[radius, ...SPHERE_SEGMENTS]} />
        <Suspense fallback={<meshBasicMaterial color={SUN_COLOR} />}>
          <SunMaterial />
        </Suspense>
      </mesh>
      {/* decay=0: with distances in au, normal falloff leaves the outer planets dark */}
      <pointLight intensity={3} decay={0} />
    </>
  );
}
