import { Environment, useTexture } from "@react-three/drei";
import { Suspense } from "react";
import { EquirectangularReflectionMapping, SRGBColorSpace } from "three";

import type { Texture } from "three";

import { STAR_MAP_ROTATION } from "@/scene/orientation";
import { textureUrl } from "@/scene/textures";

type Props = {
  /** Brightness relative to the map; below 1 keeps the planets' points apart from the stars. */
  intensity: number;
};

/**
 * The map is an sRGB JPEG in equirectangular projection. Near the poles a row of the map spans every
 * longitude, so plain mipmapping blurs stars there into radial streaks; anisotropic filtering keeps
 * them as points. three clamps the value to what the GPU supports.
 */
function prepare(texture: Texture) {
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 16;
}

function StarMap({ intensity }: Props) {
  const texture = useTexture(textureUrl("starmap.jpg"), prepare);

  return (
    <Environment
      map={texture}
      background="only"
      backgroundRotation={STAR_MAP_ROTATION}
      backgroundIntensity={intensity}
    />
  );
}

/**
 * The sky: NASA SVS's star map as the scene background, at infinity, so it never moves with the
 * camera's position and never meets the depth buffer. Black until the map loads.
 */
export function StarBackground({ intensity }: Props) {
  return (
    <Suspense fallback={null}>
      <StarMap intensity={intensity} />
    </Suspense>
  );
}
