import { useTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo } from "react";
import { RingGeometry, DoubleSide, Vector3 } from "three";

import type { WebGLProgramParametersWithUniforms } from "three";

import { PLANET_RADIUS_KM, SATURN_RING_KM, SUN_RADIUS_KM } from "@/astro/bodies";
import { AMBIENT_INTENSITY } from "@/scene/constants";
import { applyRadialUvs } from "@/scene/ringUv";
import { inject } from "@/scene/shaders/inject";
import planetShadowFragment from "@/scene/shaders/planet_shadow_fragment.glsl?raw";
import planetShadowParsFragment from "@/scene/shaders/planet_shadow_pars_fragment.glsl?raw";
import sunLocalParsVertex from "@/scene/shaders/sun_local_pars_vertex.glsl?raw";
import sunLocalVertex from "@/scene/shaders/sun_local_vertex.glsl?raw";
import { textureUrl } from "@/scene/textures";

import { kmToWorld } from "./units";

/** Around the ring; the inner and outer edges are circles, so this sets how round they look. */
const RING_SEGMENTS = 128;

/**
 * RingGeometry lies in its XY plane. As a child of Saturn's mesh, whose local Y is the pole, the
 * ring belongs in the local XZ plane.
 */
const RING_FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];

/**
 * Three's ambient term is irradiance × albedo / π, so this is how bright the night side is
 * relative to the unlit ring. Shadowed ring matches it.
 */
const NIGHT_LEVEL = AMBIENT_INTENSITY / Math.PI;

/** Unlit, so both faces show the same, with Saturn's shadow on it. */
function RingMaterial({ radiusScale }: { radiusScale: number }) {
  const texture = useTexture(textureUrl("saturn_ring.png"));
  const planetRadius = kmToWorld(PLANET_RADIUS_KM.saturn) * radiusScale;

  const uniforms = useMemo(
    () => ({
      // The Sun is at the world origin: SolarSystemRoot only rotates.
      uSunWorld: { value: new Vector3(0, 0, 0) },
      uPlanetRadius: { value: planetRadius },
      // The true radius, not the enlarged one drawn: it sets the penumbra's real width.
      uSunRadius: { value: kmToWorld(SUN_RADIUS_KM) },
      uNightLevel: { value: NIGHT_LEVEL },
    }),
    [planetRadius],
  );

  const onBeforeCompile = useMemo(
    () => (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, uniforms);
      let vertex = shader.vertexShader;
      vertex = inject(vertex, "#include <common>", sunLocalParsVertex);
      vertex = inject(vertex, "#include <begin_vertex>", sunLocalVertex);
      shader.vertexShader = vertex;

      let fragment = shader.fragmentShader;
      fragment = inject(fragment, "#include <common>", planetShadowParsFragment);
      fragment = inject(fragment, "#include <envmap_fragment>", planetShadowFragment);
      shader.fragmentShader = fragment;
    },
    [uniforms],
  );

  // Same as SaturnMaterial: the key rebuilds the program when the scale switches.
  return (
    <meshBasicMaterial
      key={radiusScale}
      map={texture}
      side={DoubleSide}
      transparent
      onBeforeCompile={onBeforeCompile}
    />
  );
}

/** Mounted inside Saturn's mesh, so it follows the planet and a click on it focuses Saturn. */
export function SaturnRing({ radiusScale }: { radiusScale: number }) {
  const inner = kmToWorld(SATURN_RING_KM.inner) * radiusScale;
  const outer = kmToWorld(SATURN_RING_KM.outer) * radiusScale;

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
        <RingMaterial radiusScale={radiusScale} />
      </mesh>
    </Suspense>
  );
}
