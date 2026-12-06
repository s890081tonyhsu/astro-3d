import { SUN_RADIUS_KM } from "@/astro/bodies";
import { AU_KM } from "@/astro/constants";

export function Sun({ radiusScale }: { radiusScale: number }) {
  const radius = (SUN_RADIUS_KM / AU_KM) * radiusScale;

  return (
    <>
      <mesh>
        <sphereGeometry args={[radius, 32, 16]} />
        <meshBasicMaterial color="#ffcc33" />
      </mesh>
      {/* decay=0: with distances in au, normal falloff leaves the outer planets dark */}
      <pointLight intensity={3} decay={0} />
    </>
  );
}
