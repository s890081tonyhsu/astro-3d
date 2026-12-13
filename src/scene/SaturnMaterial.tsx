import { useTexture } from "@react-three/drei";
import { useMemo } from "react";
import { Vector3 } from "three";

import type { WebGLProgramParametersWithUniforms } from "three";

import { SATURN_RING_KM } from "@/astro/bodies";
import { kmToWorld } from "@/scene/units";

const VERTEX_DECLARATIONS = /* glsl */ `
uniform vec3 uSunWorld;
varying vec3 vLocalPosition;
varying vec3 vSunLocal;
`;

// The Sun in Saturn's local frame. modelMatrix has no scale here, so the transpose of its rotation
// is the inverse.
const VERTEX_MAIN = /* glsl */ `
vLocalPosition = transformed;
vSunLocal = transpose(mat3(modelMatrix)) * (uSunWorld - modelMatrix[3].xyz);
`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
uniform float uRingInner;
uniform float uRingOuter;
uniform sampler2D uRingMap;
varying vec3 vLocalPosition;
varying vec3 vSunLocal;
`;

// ringPlaneCrossing in GLSL. The ring's alpha where the ray crosses is how much sunlight it blocks.
// Only direct light is dimmed; ambient stays, so the shadow matches the night side.
const FRAGMENT_MAIN = /* glsl */ `
vec3 ringRay = vSunLocal - vLocalPosition;

if (ringRay.y != 0.0) {
  float t = -vLocalPosition.y / ringRay.y;

  if (t > 0.0 && t <= 1.0) {
    vec2 crossingXZ = vLocalPosition.xz + t * ringRay.xz;
    float r = length(crossingXZ);

    if (r > uRingInner && r <= uRingOuter) {
      float u = (r - uRingInner) / (uRingOuter - uRingInner);
      float ringAlpha = texture2D(uRingMap, vec2(u, 0.5)).a;
      float transmittance = 1.0 - ringAlpha;
      reflectedLight.directDiffuse *= transmittance;
      reflectedLight.directSpecular *= transmittance;
    }
  }
}
`;

/**
 * Saturn's surface with the ring's shadow on it. The ring lies in Saturn's local XZ plane, so the
 * test runs in Saturn's local frame; the vertex shader moves the Sun there, so no per-frame JS.
 */
export function SaturnMaterial({ radiusScale }: { radiusScale: number }) {
  const map = useTexture("/textures/saturn.jpg");
  const ringMap = useTexture("/textures/saturn_ring.png");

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
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${VERTEX_DECLARATIONS}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX_MAIN}`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${FRAGMENT_DECLARATIONS}`)
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>\n${FRAGMENT_MAIN}`,
        );
    },
    [uniforms],
  );

  // onBeforeCompile only runs when the program is built, so new uniforms need a new material: the
  // key remounts it when the scale switches.
  return <meshStandardMaterial key={radiusScale} map={map} onBeforeCompile={onBeforeCompile} />;
}
