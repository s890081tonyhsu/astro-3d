import { useTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo } from "react";
import { RingGeometry, DoubleSide } from "three";

import { SATURN_RING_KM } from "@/astro/bodies";
import { AU_KM } from "@/astro/constants";
import { applyRadialUvs } from "@/scene/ringUv";

/** Around the ring; the inner and outer edges are circles, so this sets how round they look. */
const RING_SEGMENTS = 128;

/**
 * RingGeometry lies in its XY plane. As a child of Saturn's mesh, whose local Y is the pole, the
 * ring belongs in the local XZ plane.
 */
const RING_FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];

/** Unlit, so both faces show the same; a shader with the planet's shadow comes later. */
function RingMaterial() {
  const texture = useTexture("/textures/saturn_ring.png");
  return <meshBasicMaterial map={texture} side={DoubleSide} transparent />;
}

/** Mounted inside Saturn's mesh, so it follows the planet and a click on it focuses Saturn. */
export function SaturnRing({ radiusScale }: { radiusScale: number }) {
  const inner = (SATURN_RING_KM.inner / AU_KM) * radiusScale;
  const outer = (SATURN_RING_KM.outer / AU_KM) * radiusScale;

  const geometry = useMemo(() => {
    const ring = new RingGeometry(inner, outer, RING_SEGMENTS);
    applyRadialUvs(ring, inner, outer);
    return ring;
  }, [inner, outer]);
  // R3F disposes what it creates from JSX, not geometry passed in as a prop.
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    // The ring is not needed for focus, so it can stay out until its texture loads.
    <Suspense fallback={null}>
      <mesh geometry={geometry} rotation={RING_FLAT}>
        <RingMaterial />
      </mesh>
    </Suspense>
  );
}
