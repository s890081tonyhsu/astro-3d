import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { InterleavedBufferAttribute } from "three";

import type { ComponentRef } from "react";

import { getElementsAt, orbitPointsOf } from "@/astro/kepler";
import { GM_SUN_KM3_PER_DAY2, stateToElement } from "@/astro/osculating";
import { isSmallBody } from "@/astro/smallBodies";
import { SMALL_BODY_SAMPLERS } from "@/scene/ephemerisCache";
import { isShown } from "@/state/display";
import { useStore } from "@/state/store";

import type { Element, Planet } from "@/astro/elements";
import type { Position } from "@/astro/kepler";
import type { SmallBody } from "@/astro/smallBodies";
import type { JulianDate } from "@/astro/time";

import { FOCUS_TRACK_COLOR, ORBIT_COLOR, SMALL_BODY_ORBIT_OPACITY } from "./constants";

const SEGMENTS = 256;
const INITIAL_POINTS = Array.from({ length: SEGMENTS + 2 }, () => [0, 0, 0] as const);

/** Scratch state (km, km/d) of a small body, reused every frame. */
const position: Position = [0, 0, 0];
const velocity: Position = [0, 0, 0];

/**
 * The ellipse to draw at `jd`: a planet's approximate elements, or a small body's osculating ones
 * from its interpolated state; null until that body's ephemeris loads.
 */
function orbitElement(id: Planet | SmallBody, jd: JulianDate): Element | null {
  if (!isSmallBody(id)) return getElementsAt(id, jd);
  if (!SMALL_BODY_SAMPLERS[id](jd, position, velocity)) return null;

  return stateToElement(position, velocity, GM_SUN_KM3_PER_DAY2);
}

type Props = {
  id: Planet | SmallBody;
};

export function OrbitLine({ id }: Props) {
  const ref = useRef<ComponentRef<typeof Line>>(null);
  const focused = useStore((state) => state.focus === id);

  const place = () => {
    if (!ref.current) return;

    const attr = ref.current.geometry.attributes.instanceStart;
    if (!(attr instanceof InterleavedBufferAttribute)) return;

    const { jd, shown, focus, closeUp } = useStore.getState();
    const element = isShown(id, "track", shown, focus, closeUp) ? orbitElement(id, jd) : null;
    ref.current.visible = element !== null;
    if (!element) return;

    const points = orbitPointsOf(element, SEGMENTS);

    const base = points[0];
    const offset = points.map<[number, number, number]>((point) => [
      point[0] - base[0],
      point[1] - base[1],
      point[2] - base[2],
    ]);
    const segments = offset.slice(0, -1).flatMap((p, i) => [...p, ...offset[i + 1]]);

    ref.current.position.set(base[0], base[1], base[2]);
    attr.data.array.set(segments);
    attr.data.needsUpdate = true;
  };

  useFrame(() => place());

  return (
    <Line
      ref={ref}
      points={INITIAL_POINTS}
      frustumCulled={false}
      color={focused ? FOCUS_TRACK_COLOR : ORBIT_COLOR}
      lineWidth={1}
      transparent={isSmallBody(id)}
      opacity={isSmallBody(id) && !focused ? SMALL_BODY_ORBIT_OPACITY : 1}
    />
  );
}
