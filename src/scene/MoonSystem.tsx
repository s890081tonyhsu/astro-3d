import { PointMaterial } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";

import type { RefObject } from "react";
import type { Mesh, Object3D } from "three";

import { moons, MOON_CENTER, MOONS_OF, PLANET_MOON_MASS_RATIO } from "@/astro/moons";
import { createSampler } from "@/scene/ephemerisCache";
import { useStore } from "@/state/store";

import type { Planet } from "@/astro/elements";
import type { Position } from "@/astro/kepler";
import type { Moon } from "@/astro/moons";
import type { Sampler } from "@/scene/ephemerisCache";

import { MOON_POINT_DIAMETER } from "./constants";
import { kmToWorld } from "./units";

/** Created up front, but each loads nothing until first sampled. */
const SAMPLERS = Object.fromEntries(
  moons.map((moon) => [moon, createSampler(moon, MOON_CENTER[moon])]),
) as Record<Moon, Sampler>;

/** Scratch position (km), reused every frame. */
const offset: Position = [0, 0, 0];

type Props = {
  planet: Planet;
  /** Multiplier k on the moons' distances from the barycenter; 1 = true scale. */
  scale: number;
  visible: boolean;
  /** The planet's mesh, moved off the barycenter by heavy moons. */
  body: RefObject<Mesh | null>;
};

/**
 * A planet's moons as fixed-size points, placed relative to the system barycenter, which is the
 * parent group's origin. Sampling runs while hidden too, because it also places the planet itself.
 */
export function MoonSystem({ planet, scale, visible, body }: Props) {
  const ids = MOONS_OF[planet];
  const points = useRef<(Object3D | null)[]>([]);
  const dpr = useThree((state) => state.viewport.dpr);

  useFrame(() => {
    const { jd } = useStore.getState();
    for (const [index, id] of ids.entries()) {
      const loaded = SAMPLERS[id](jd, offset);
      const x = kmToWorld(offset[0]);
      const y = kmToWorld(offset[1]);
      const z = kmToWorld(offset[2]);

      const point = points.current[index];
      if (point) {
        point.visible = loaded;
        point.position.set(x, y, z);
      }

      const ratio = PLANET_MOON_MASS_RATIO[id];
      if (ratio !== undefined && body.current) {
        // The mesh is outside this group's scale, so the planet's offset takes k here.
        const pull = loaded ? -scale / ratio : 0;
        body.current.position.set(x * pull, y * pull, z * pull);
      }
    }
  });

  return (
    <group scale={scale} visible={visible}>
      {ids.map((id, index) => (
        <points
          key={id}
          name={id}
          ref={(point) => {
            points.current[index] = point;
          }}
        >
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[new Float32Array(3), 3]} />
          </bufferGeometry>
          <PointMaterial
            size={MOON_POINT_DIAMETER * dpr}
            sizeAttenuation={false}
            color="#d0d0d0"
            transparent
          />
        </points>
      ))}
    </group>
  );
}
