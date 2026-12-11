import { useTexture } from "@react-three/drei";
import { Suspense } from "react";

import { SUN_RADIUS_KM } from "@/astro/bodies";
import { AU_KM } from "@/astro/constants";
import { bodyQuaternion } from "@/scene/orientation";

const SUN_COLOR = "#ffcc33";
const SUN_QUATERNION = bodyQuaternion("sun");

/** Unlit, like the fallback: the Sun is the light source. */
function SunMaterial() {
  const texture = useTexture("/textures/sun.jpg");
  return <meshBasicMaterial map={texture} />;
}

export function Sun({ radiusScale }: { radiusScale: number }) {
  const radius = (SUN_RADIUS_KM / AU_KM) * radiusScale;

  return (
    <>
      <mesh quaternion={SUN_QUATERNION}>
        <sphereGeometry args={[radius, 32, 16]} />
        <Suspense fallback={<meshBasicMaterial color={SUN_COLOR} />}>
          <SunMaterial />
        </Suspense>
      </mesh>
      {/* decay=0: with distances in au, normal falloff leaves the outer planets dark */}
      <pointLight intensity={3} decay={0} />
    </>
  );
}
