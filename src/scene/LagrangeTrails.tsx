import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { InterleavedBufferAttribute } from "three";

import type { ComponentRef } from "react";
import type { Group } from "three";

import { toRotatingFrame } from "@/astro/frames";
import { getPlanetPosition } from "@/astro/kepler";
import { LAGRANGE_STEP, lagrangeCraft } from "@/astro/lagrange";
import { assertJulianDate } from "@/astro/time";
import { LAGRANGE_SAMPLERS, loadCount } from "@/scene/ephemerisCache";
import { isShown } from "@/state/display";
import { useStore } from "@/state/store";

import type { Position } from "@/astro/kepler";
import type { LagrangeCraft } from "@/astro/lagrange";
import type { JulianDate } from "@/astro/time";

import { FOCUS_TRACK_COLOR, PROBE_PATH_COLOR } from "./constants";
import { TRAIL_REACH_KM } from "./trailReach";
import { kmToWorld } from "./units";

/** Days of trail behind each spacecraft: about one halo orbit. */
const TRAIL_DAYS = 180;

/** Points per trail, the head included: one every LAGRANGE_STEP back from now. */
const TRAIL_POINTS = TRAIL_DAYS / LAGRANGE_STEP + 1;

/** Floats per segment in Line2's interleaved buffer: start xyz, then end xyz. */
const SEGMENT_FLOATS = 6;

/** Placeholder points that size each Line's buffer; drei copies them. */
const INITIAL_POINTS = Array.from({ length: TRAIL_POINTS }, () => [0, 0, 0] as const);

/** Scratch positions (km), reused. */
const offset: Position = [0, 0, 0];
const head: Position = [0, 0, 0];

/**
 * Writes `craft`'s trail at `jd` into `attr` and its reach into TRAIL_REACH_KM; returns how many
 * points it has.
 */
function draw(craft: LagrangeCraft, jd: JulianDate, attr: InterleavedBufferAttribute): number {
  const array = attr.data.array;
  let count = 0;
  let reach = 0;
  for (; count < TRAIL_POINTS; count++) {
    const t = jd - count * LAGRANGE_STEP;
    assertJulianDate(t);
    if (!LAGRANGE_SAMPLERS[craft](t, offset)) break;

    toRotatingFrame(offset, getPlanetPosition("earth", t), offset);
    if (count === 0) [head[0], head[1], head[2]] = offset;
    reach = Math.max(
      reach,
      Math.hypot(offset[0] - head[0], offset[1] - head[1], offset[2] - head[2]),
    );

    // Point `count` starts segment `count` and ends the one before it.
    for (let axis = 0; axis < 3; axis++) {
      const value = kmToWorld(offset[axis]);
      if (count + 1 < TRAIL_POINTS) array[count * SEGMENT_FLOATS + axis] = value;
      if (count > 0) array[(count - 1) * SEGMENT_FLOATS + 3 + axis] = value;
    }
  }

  TRAIL_REACH_KM[craft] = reach;
  attr.data.needsUpdate = true;
  return count;
}

/**
 * One spacecraft's trail in the Sun–Earth rotating frame: from now back TRAIL_DAYS, each point
 * turned into the rotating frame of its own moment. It stops at the first point without a sample
 * (before launch, or while a file loads), so it never cuts across a gap. Redrawn only when the time
 * or the loaded files change.
 */
function LagrangeTrail({ craft, visible }: { craft: LagrangeCraft; visible: boolean }) {
  const ref = useRef<ComponentRef<typeof Line>>(null);
  const drawn = useRef({ jd: Number.NaN, loads: -1, points: 0 });
  const focused = useStore((state) => state.focus === craft);

  useFrame(() => {
    const line = ref.current;
    const attr = line?.geometry.attributes.instanceStart;
    if (!visible || !line || !(attr instanceof InterleavedBufferAttribute)) return;

    const { jd, shown, focus, closeUp } = useStore.getState();
    const loads = loadCount();
    if (drawn.current.jd !== jd || drawn.current.loads !== loads) {
      const points = draw(craft, jd, attr);
      drawn.current = { jd, loads, points };
      line.geometry.instanceCount = Math.max(points - 1, 0);
    }
    // Drawn even while toggled off, so the reach is ready for the camera once the craft is focused.
    line.visible = drawn.current.points > 1 && isShown(craft, "track", shown, focus, closeUp);
  });

  return (
    <Line
      ref={ref}
      points={INITIAL_POINTS}
      frustumCulled={false}
      color={focused ? FOCUS_TRACK_COLOR : PROBE_PATH_COLOR}
      lineWidth={1}
      depthTest={false}
      renderOrder={1}
    />
  );
}

/**
 * The Lagrange-point spacecraft's trails, in a group turned from the rotating frame back to the
 * scene's: about the ecliptic pole by the Earth–Moon barycenter's longitude now. A trail's head is
 * in now's rotating frame, so it lands back on its spacecraft. Not the path the spacecraft took in
 * the scene's frame; see docs/guide/explanation/lagrange.md.
 */
export function LagrangeTrails({ visible }: { visible: boolean }) {
  const group = useRef<Group>(null);

  useFrame(() => {
    if (!visible || !group.current) return;

    const [x, y] = getPlanetPosition("earth", useStore.getState().jd);
    group.current.rotation.z = Math.atan2(y, x);
  });

  return (
    <group ref={group}>
      {lagrangeCraft.map((craft) => (
        <LagrangeTrail key={craft} craft={craft} visible={visible} />
      ))}
    </group>
  );
}
