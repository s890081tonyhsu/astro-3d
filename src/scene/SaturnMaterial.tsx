import { useTexture } from "@react-three/drei";
import { useMemo } from "react";
import { Vector3 } from "three";

import type { WebGLProgramParametersWithUniforms } from "three";

import { SATURN_RING_KM } from "@/astro/bodies";
import { inject } from "@/scene/shaders/inject";
import ringShadowFragment from "@/scene/shaders/ring_shadow_fragment.glsl?raw";
import ringShadowParsFragment from "@/scene/shaders/ring_shadow_pars_fragment.glsl?raw";
import sunLocalParsVertex from "@/scene/shaders/sun_local_pars_vertex.glsl?raw";
import sunLocalVertex from "@/scene/shaders/sun_local_vertex.glsl?raw";
import { textureUrl } from "@/scene/textures";
import { kmToWorld } from "@/scene/units";

/**
 * Saturn's surface with the ring's shadow on it. The ring lies in Saturn's local XZ plane, so the
 * test runs in Saturn's local frame; the vertex shader moves the Sun there, so no per-frame JS.
 */
export function SaturnMaterial({ radiusScale }: { radiusScale: number }) {
  const map = useTexture(textureUrl("saturn.jpg"));
  const ringMap = useTexture(textureUrl("saturn_ring.png"));

  // Same radii as SaturnRing's geometry.
  const inner = kmToWorld(SATURN_RING_KM.inner) * radiusScale;
  const outer = kmToWorld(SATURN_RING_KM.outer) * radiusScale;

  const uniforms = useMemo(
    () => ({
      // The Sun is at the world origin: SolarSystemRoot only rotates.
      uSunWorld: { value: new Vector3(0, 0, 0) },
      uRingInner: { value: inner },
      uRingOuter: { value: outer },
      uRingMap: { value: ringMap },
    }),
    [ringMap, inner, outer],
  );

  const onBeforeCompile = useMemo(
    () => (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, uniforms);
      let vertex = shader.vertexShader;
      vertex = inject(vertex, "#include <common>", sunLocalParsVertex);
      vertex = inject(vertex, "#include <begin_vertex>", sunLocalVertex);
      shader.vertexShader = vertex;

      let fragment = shader.fragmentShader;
      fragment = inject(fragment, "#include <common>", ringShadowParsFragment);
      fragment = inject(fragment, "#include <lights_fragment_end>", ringShadowFragment);
      shader.fragmentShader = fragment;
    },
    [uniforms],
  );

  // onBeforeCompile only runs when the program is built, so new uniforms need a new material: the
  // key remounts it when the scale switches.
  return <meshStandardMaterial key={radiusScale} map={map} onBeforeCompile={onBeforeCompile} />;
}
