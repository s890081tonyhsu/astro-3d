import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { InterleavedBufferAttribute } from "three";

import type { ComponentRef } from "react";

import { AU_KM } from "@/astro/constants";
import { pathTimes, PROBE_RECORDS, probes } from "@/astro/probes";
import { assertJulianDate } from "@/astro/time";
import { PROBE_SAMPLERS, subscribeLoads } from "@/scene/ephemerisCache";
import { sampleProbe } from "@/scene/probePosition";
import { isShown } from "@/state/display";
import { useStore } from "@/state/store";

import type { Position } from "@/astro/kepler";
import type { Probe } from "@/astro/probes";

import { FOCUS_TRACK_COLOR, PROBE_PATH_COLOR, SPACECRAFT_TRACK_OPACITY } from "./constants";
import { kmToWorld } from "./units";

/**
 * How far (km) the probe may move from the anchor before every vertex is rewritten around it.
 * Vertices are float32 offsets from the anchor: within 0.1 au of it they are good to about 1 km.
 */
const REANCHOR_KM = 0.1 * AU_KM;

/** Floats per segment in Line2's interleaved buffer: start xyz, then end xyz. */
const SEGMENT_FLOATS = 6;

/** A probe's path points: their times, and the heliocentric positions (km) of the first `ready`. */
type PathPoints = { times: readonly number[]; km: Float64Array; ready: number };

/** Shared by every mount, so a Canvas remount keeps what has been sampled. */
const POINTS = Object.fromEntries(
  probes.map((probe): [Probe, PathPoints] => {
    const times = pathTimes(PROBE_RECORDS[probe]);
    return [probe, { times, km: new Float64Array(times.length * 3), ready: 0 }];
  }),
) as Record<Probe, PathPoints>;

/** Scratch positions (km), reused. */
const sampled: Position = [0, 0, 0];
const head: Position = [0, 0, 0];

/**
 * Samples the points after the first `ready` until one is missing; sampling it requests the file
 * it needs, so each load extends the path a little further.
 */
function extend(probe: Probe) {
  const points = POINTS[probe];
  while (points.ready < points.times.length) {
    const jd = points.times[points.ready];
    assertJulianDate(jd);
    if (!sampleProbe(PROBE_SAMPLERS[probe], jd, sampled)) return;

    points.km.set(sampled, points.ready * 3);
    points.ready++;
  }
}

/** How many of the ascending `times` are at or before `jd`. */
function passedCount(times: readonly number[], jd: number): number {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (times[mid] <= jd) low = mid + 1;
    else high = mid;
  }
  return low;
}

/**
 * One probe's traveled path: its points up to now, then a last segment to where the probe is.
 * Drawn over the planets, like the probe's point.
 */
function ProbePath({ probe }: { probe: Probe }) {
  const ref = useRef<ComponentRef<typeof Line>>(null);
  /** The anchor (km) the vertices are offsets from; null until the first frame with a head. */
  const anchor = useRef<Position | null>(null);
  /** Points whose segments hold offsets from the current anchor. */
  const written = useRef(0);
  /** Segment whose end is the head instead of its next point; -1 for none. */
  const headSegment = useRef(-1);
  const focused = useStore((state) => state.focus === probe);
  const { times, km } = POINTS[probe];
  const initial = useMemo(
    () => Array.from({ length: times.length + 1 }, () => [0, 0, 0] as const),
    [times],
  );

  useEffect(() => {
    extend(probe);
    return subscribeLoads(() => extend(probe));
  }, [probe]);

  useFrame(() => {
    const line = ref.current;
    const attr = line?.geometry.attributes.instanceStart;
    if (!line || !(attr instanceof InterleavedBufferAttribute)) return;

    const { jd, shown, focus, closeUp } = useStore.getState();
    const { ready } = POINTS[probe];
    const passed = passedCount(times, jd);
    // Until the points up to now are sampled, the path stops at the last one: a segment from it
    // to the head would cut straight across the years still loading.
    const reachesHead = passed <= ready;
    const count = reachesHead ? passed : ready - 1;
    line.visible =
      count > 0 &&
      isShown(probe, "track", shown, focus, closeUp) &&
      sampleProbe(PROBE_SAMPLERS[probe], jd, head);
    if (!line.visible) return;

    const previous = anchor.current;
    const drift = previous
      ? Math.hypot(head[0] - previous[0], head[1] - previous[1], head[2] - previous[2])
      : Infinity;
    const rewrite = drift > REANCHOR_KM || written.current !== ready;
    const origin: Position = rewrite || !previous ? [head[0], head[1], head[2]] : previous;
    anchor.current = origin;

    const array = attr.data.array;
    // Offsets of point `index`, or of the head for index -1, into the buffer at `at`.
    const put = (at: number, index: number) => {
      for (let axis = 0; axis < 3; axis++) {
        const value = index < 0 ? head[axis] : km[index * 3 + axis];
        array[at + axis] = kmToWorld(value - origin[axis]);
      }
    };
    const writeSegment = (segment: number, end: number) => {
      put(segment * SEGMENT_FLOATS, segment);
      put(segment * SEGMENT_FLOATS + 3, end);
      if (!rewrite) attr.data.addUpdateRange(segment * SEGMENT_FLOATS, SEGMENT_FLOATS);
    };

    if (rewrite) {
      for (let segment = 0; segment + 1 < ready; segment++) writeSegment(segment, segment + 1);
      written.current = ready;
    } else {
      // Give the segment that held the head last frame its next point back.
      const last = headSegment.current;
      if (last !== count - 1 && last >= 0 && last + 1 < ready) writeSegment(last, last + 1);
    }
    if (reachesHead) writeSegment(count - 1, -1);
    headSegment.current = reachesHead ? count - 1 : -1;
    // With no update ranges (a rewrite), the whole buffer uploads.
    attr.data.needsUpdate = true;

    line.geometry.instanceCount = count;
    line.position.set(kmToWorld(origin[0]), kmToWorld(origin[1]), kmToWorld(origin[2]));
  });

  return (
    <Line
      ref={ref}
      points={initial}
      frustumCulled={false}
      color={focused ? FOCUS_TRACK_COLOR : PROBE_PATH_COLOR}
      lineWidth={1}
      transparent
      opacity={focused ? 1 : SPACECRAFT_TRACK_OPACITY}
      depthTest={false}
      renderOrder={1}
    />
  );
}

/** Each probe's traveled path, from launch to now; hidden while the probe itself is. */
export function ProbePaths() {
  return probes.map((probe) => <ProbePath key={probe} probe={probe} />);
}
