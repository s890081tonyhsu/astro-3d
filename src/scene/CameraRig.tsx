import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { MathUtils, Mesh, PerspectiveCamera, Quaternion, Vector3 } from "three";

import type { Object3D } from "three";

import { elements } from "@/astro/elements";
import { isLagrangeCraft } from "@/astro/lagrange";
import { isMoon, MOON_PARENT, MOON_SEMI_MAJOR_KM, MOONS_OF } from "@/astro/moons";
import { encounterWeight, isProbe, PROBE_RECORDS } from "@/astro/probes";
import { isSmallBody } from "@/astro/smallBodies";
import { AU_M, hasModel, LIT_VIEW_ANGLE, litViewDirection, MODELS } from "@/scene/closeUp";
import { focusDistance } from "@/scene/lens";
import { TRAIL_REACH_KM } from "@/scene/trailReach";
import { kmToWorld } from "@/scene/units";
import { useStore } from "@/state/store";

import type { Body } from "@/astro/bodies";
import type { ScaleMode } from "@/state/store";

const { ACTION } = CameraControlsImpl;

/** Share of the view's shorter side the focused planet spans once the fly-in ends. */
const FOCUS_FILL = 0.5;

/**
 * Closest the wheel may bring the camera to the focused planet, in planet radii: under acceptance
 * item 4's 3R, and far enough out that the near plane (~0.023 R for Earth at true size) never cuts
 * the surface. Only user dolly is clamped; setLookAt, and so the fly-in, is not.
 */
const MIN_DISTANCE_RADII = 1.2;

/**
 * Farthest the wheel may take the camera from a close-up model, in model radii. The model draws
 * over the main scene, so it must stay near enough that nothing can come between it and the
 * camera, and big enough on screen to be worth the view.
 */
const MAX_DISTANCE_RADII = 10;

/** Radius the overview frames around the Sun, in au: Jupiter's whole orbit. */
const OVERVIEW_RADIUS = elements.jupiter.a * (1 + elements.jupiter.e);

/** Share of the view's shorter side that OVERVIEW_RADIUS spans. */
const OVERVIEW_FILL = 1;

/** Unit vector from the Sun to the overview camera, about 34° above the ecliptic. */
const OVERVIEW_DIRECTION = new Vector3(0, 2, 3).normalize();

/**
 * Fly-in state, kept relative to the focused planet so the planet's own motion never shows up as
 * lag. Distance is stored as its log, so each frame closes the same fraction of it.
 */
type Flight = {
  /** Unit vector from the planet to the camera, world space; turns from directionStart. */
  direction: Vector3;
  directionStart: Vector3;
  /** Rotation from directionStart to where the flight ends up looking from. */
  turnRotation: Quaternion;
  /** Share of turnRotation applied so far, eased to 1; 1 from the start when nothing turns. */
  turn: number;
  /** ln of the camera–planet distance, distance in au. */
  logDistance: number;
  /** ln of the final distance, at which the planet spans FOCUS_FILL of the view, in au. */
  logDistanceEnd: number;
  /**
   * Look-at point minus the planet position, divided by the camera–planet distance; eases to
   * zero. Scaled by distance so the view swings onto the planet at a rate the log zoom keeps.
   */
  lookOffset: Vector3;
};

/**
 * Radius of the planet's sphere in world units (au), before Planet's on-screen minimum scales the
 * mesh up. Read from the geometry alone: no ancestor of a planet carries a scale.
 */
function worldRadius(mesh: Mesh): number {
  const { geometry } = mesh;
  if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
  return geometry.boundingSphere?.radius ?? 0;
}

/** What a fly-in frames, and how close the wheel may then come. */
type Framing = {
  /** World radius that ends up spanning FOCUS_FILL of the view. */
  radius: number;
  /** Radius of the body's own sphere; 0 for a moon's point. Floors and slows the wheel. */
  surface: number;
};

const scratch = new Vector3();
const anchorPosition = new Vector3();

/**
 * The Sun or a planet frames its own sphere, except that in the true scale a planet with moons
 * frames its outermost moon's orbit, so the moons start on screen. A moon is only a point: it
 * frames its orbit's semi-major axis plus the planet's radius, keeping the planet in view. The
 * semi-major axis, not the current separation: a focus from a shared link begins before the
 * moon's data loads, when the point still sits on the planet. A small body frames its distance to
 * the Sun plus the Sun's radius, keeping the Sun in view; that distance has no constant stand-in
 * (Halley's runs 0.59–35 au), so the fly-in re-reads it every frame. A probe does the same, except
 * that during a launch or flyby (encounterWeight > 0) it frames its distance to that planet plus
 * the planet's radius, so the planet stays in view instead of the Sun. A Lagrange-point spacecraft
 * frames its trail, so the halo orbit fills the view; until the trail has a second point (its data
 * loads, or the spacecraft has just launched), it frames Earth the way a probe in a launch does.
 * In close-up a spacecraft frames its model at true size, which is also the surface the wheel
 * stops short of.
 */
function framing(scene: Object3D, focus: Body, object: Object3D, scale: ScaleMode): Framing {
  if (useStore.getState().closeUp && hasModel(focus)) {
    const radius = MODELS[focus].radiusMeters / AU_M;
    return { radius, surface: radius };
  }

  if (isLagrangeCraft(focus) && TRAIL_REACH_KM[focus] > 0) {
    // Earth's moon-system scale k, the only scale above the spacecraft's point.
    const k = object.parent?.getWorldScale(scratch).x ?? 1;
    return { radius: kmToWorld(TRAIL_REACH_KM[focus]) * k, surface: 0 };
  }

  if (isSmallBody(focus) || isProbe(focus) || isLagrangeCraft(focus)) {
    const { jd } = useStore.getState();
    const encounter = isProbe(focus)
      ? PROBE_RECORDS[focus].encounters.find((candidate) => encounterWeight(candidate, jd) > 0)
      : undefined;
    const anchor = scene.getObjectByName(
      isLagrangeCraft(focus) ? "earth" : (encounter?.planet ?? "sun"),
    );
    if (!(anchor instanceof Mesh)) return { radius: 0, surface: 0 };

    const distance = object
      .getWorldPosition(scratch)
      .distanceTo(anchor.getWorldPosition(anchorPosition));
    return { radius: distance + worldRadius(anchor), surface: 0 };
  }

  if (isMoon(focus)) {
    const planet = scene.getObjectByName(MOON_PARENT[focus]);
    if (!(planet instanceof Mesh)) return { radius: 0, surface: 0 };

    // The moon system's scale k, the only scale above the moon's point.
    const k = object.parent?.getWorldScale(scratch).x ?? 1;
    const orbit = kmToWorld(MOON_SEMI_MAJOR_KM[focus]) * k;
    return { radius: orbit + worldRadius(planet), surface: 0 };
  }

  const surface = object instanceof Mesh ? worldRadius(object) : 0;
  const moons = focus === "sun" ? [] : MOONS_OF[focus];
  if (scale !== "real" || moons.length === 0) return { radius: surface, surface };

  const outermost = Math.max(...moons.map((moon) => MOON_SEMI_MAJOR_KM[moon]));
  return { radius: Math.max(kmToWorld(outermost), surface), surface };
}

/** Truck (pan) would fight the per-frame follow, so it is off while a planet is focused. */
function setTruck(controls: CameraControlsImpl, on: boolean) {
  controls.mouseButtons.right = on ? ACTION.TRUCK : ACTION.NONE;
  controls.touches.two = on ? ACTION.TOUCH_DOLLY_TRUCK : ACTION.TOUCH_DOLLY;
}

/** The fly-in's starting state, from the current camera pose. */
function startFlight(controls: CameraControlsImpl, planet: Vector3, endDistance: number): Flight {
  const cameraPosition = controls.getPosition(new Vector3());
  const cameraTarget = controls.getTarget(new Vector3());
  const distance = cameraPosition.distanceTo(planet);

  const direction = cameraPosition.clone().sub(planet).normalize();
  const logDistance = Math.log(distance);
  const logDistanceEnd = Math.log(endDistance);
  const lookOffset = cameraTarget.clone().sub(planet).divideScalar(distance);

  return {
    direction,
    directionStart: direction.clone(),
    turnRotation: new Quaternion(),
    turn: 1,
    logDistance,
    logDistanceEnd,
    lookOffset,
  };
}

/** Makes `flight` swing round to look from `directionEnd` (a unit vector) as it closes in. */
function turnFlight(flight: Flight, directionEnd: Vector3) {
  flight.turnRotation.setFromUnitVectors(flight.directionStart, directionEnd);
  flight.turn = 0;
}

/**
 * Locks the controls for a fly-in to `object` and returns its starting state, plus the surface
 * radius the follow uses once it arrives. Close-up also swings round to the model's sunlit side.
 */
function beginFocus(
  controls: CameraControlsImpl,
  camera: PerspectiveCamera,
  scene: Object3D,
  focus: Body,
  object: Object3D,
): { flight: Flight; surface: number } {
  const { scale, closeUp } = useStore.getState();
  const { radius, surface } = framing(scene, focus, object, scale);
  controls.minDistance = Math.max(surface * MIN_DISTANCE_RADII, Number.EPSILON);
  controls.maxDistance = closeUp ? radius * MAX_DISTANCE_RADII : Infinity;
  controls.enabled = false;
  setTruck(controls, false);

  const position = object.getWorldPosition(new Vector3());
  const flight = startFlight(controls, position, endDistance(camera, radius));
  if (closeUp && hasModel(focus)) {
    // The Sun sits at the world origin.
    const toSun = position.clone().negate().normalize();
    turnFlight(flight, litViewDirection(flight.direction, toSun, LIT_VIEW_ANGLE, new Vector3()));
  }
  return { flight, surface };
}

/** Camera distance at which `radius` spans FOCUS_FILL of the view. */
function endDistance(camera: PerspectiveCamera, radius: number): number {
  return focusDistance(radius, camera.fov, camera.aspect, FOCUS_FILL);
}

/** Camera position that frames OVERVIEW_RADIUS around the Sun. */
function overviewPosition(camera: PerspectiveCamera): Vector3 {
  const { fov, aspect } = camera;
  const distance = focusDistance(OVERVIEW_RADIUS, fov, aspect, OVERVIEW_FILL);

  return OVERVIEW_DIRECTION.clone().multiplyScalar(distance);
}

const DAMP_LAMBDA = 8;
const LOG_DIST_EPSILON = 0.002;
const LOOK_OFFSET_EPSILON_SQ = 0.001 * 0.001;
const TURN_EPSILON = 0.001;

const turnScratch = new Quaternion();

/** Advances `flight` by `delta` seconds, in place; returns true once it has arrived. */
function stepFlight(flight: Flight, delta: number): boolean {
  flight.logDistance = MathUtils.damp(
    flight.logDistance,
    flight.logDistanceEnd,
    DAMP_LAMBDA,
    delta,
  );

  flight.lookOffset.x = MathUtils.damp(flight.lookOffset.x, 0, DAMP_LAMBDA, delta);
  flight.lookOffset.y = MathUtils.damp(flight.lookOffset.y, 0, DAMP_LAMBDA, delta);
  flight.lookOffset.z = MathUtils.damp(flight.lookOffset.z, 0, DAMP_LAMBDA, delta);

  flight.turn = MathUtils.damp(flight.turn, 1, DAMP_LAMBDA, delta);
  const isTurnArrived = 1 - flight.turn < TURN_EPSILON;
  if (isTurnArrived) flight.turn = 1;
  turnScratch.identity().slerp(flight.turnRotation, flight.turn);
  flight.direction.copy(flight.directionStart).applyQuaternion(turnScratch);

  const isDistanceArrived = Math.abs(flight.logDistance - flight.logDistanceEnd) < LOG_DIST_EPSILON;
  const isLookArrived = flight.lookOffset.lengthSq() < LOOK_OFFSET_EPSILON_SQ;

  if (isDistanceArrived && isLookArrived && isTurnArrived) {
    flight.logDistance = flight.logDistanceEnd;
    flight.lookOffset.set(0, 0, 0);
    return true;
  }

  return false;
}

export function CameraRig() {
  const controls = useRef<CameraControls>(null);
  const target = useRef<Object3D | null>(null);
  /** The focused body's sphere radius (0 for a moon), for the wheel's slowdown near it. */
  const surface = useRef(0);
  const flight = useRef<Flight | null>(null);
  // The first overview is set without a transition, so the page opens already framed.
  const hasFramed = useRef(false);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const focus = useStore((state) => state.focus);
  const scale = useStore((state) => state.scale);
  const closeUp = useStore((state) => state.closeUp);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;

    if (focus === "overview") {
      target.current = null;
      flight.current = null;
      c.enabled = true;
      setTruck(c, true);

      c.minDistance = Number.EPSILON;
      c.maxDistance = Infinity;
      c.dollySpeed = 1;
      if (!(camera instanceof PerspectiveCamera)) return;

      const position = overviewPosition(camera);
      void c.setLookAt(position.x, position.y, position.z, 0, 0, 0, hasFramed.current);
      hasFramed.current = true;
      return;
    }

    const object = scene.getObjectByName(focus);
    if (!object) return;

    // After a Canvas remount this runs before the first render, when the parent's rotation
    // is not in matrixWorld yet.
    object.updateWorldMatrix(true, false);
    target.current = object;
    if (!(camera instanceof PerspectiveCamera)) return;

    const begun = beginFocus(c, camera, scene, focus, object);
    flight.current = begun.flight;
    surface.current = begun.surface;
  }, [focus, scene, camera]);

  // A scale switch resizes the focused body by about 1000× and changes what it frames, and
  // entering or leaving close-up swaps the framing for the model's, so fly again. Separate from
  // the focus effect: in overview a switch must not reset the camera.
  useEffect(() => {
    const c = controls.current;
    const t = target.current;
    const { focus: current } = useStore.getState();
    if (!c || !t || current === "overview" || !(camera instanceof PerspectiveCamera)) return;

    const begun = beginFocus(c, camera, scene, current, t);
    flight.current = begun.flight;
    surface.current = begun.surface;
  }, [scale, closeUp, scene, camera]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") useStore.getState().setFocus("overview");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useFrame((state, delta) => {
    const c = controls.current;
    if (!c || !target.current) return;

    const planet = target.current.getWorldPosition(new Vector3());
    const camPos = new Vector3();
    const lookAtPos = new Vector3();

    if (flight.current) {
      // A small body's or probe's data can arrive mid-flight and move its point, so aim at the
      // framing as it is now; for every other body it is constant.
      const { focus: current, scale: mode } = useStore.getState();
      if (current !== "overview" && state.camera instanceof PerspectiveCamera) {
        const { radius } = framing(scene, current, target.current, mode);
        flight.current.logDistanceEnd = Math.log(endDistance(state.camera, radius));
      }

      const arrived = stepFlight(flight.current, delta);
      const { direction, logDistance, lookOffset } = flight.current;

      const dist = Math.exp(logDistance);
      camPos.copy(planet).addScaledVector(direction, dist);
      lookAtPos.copy(planet).addScaledVector(lookOffset, dist);

      void c.setLookAt(camPos.x, camPos.y, camPos.z, lookAtPos.x, lookAtPos.y, lookAtPos.z, false);

      if (arrived) {
        flight.current = null;
        c.enabled = true;
      }
    } else {
      void c.moveTo(planet.x, planet.y, planet.z, false);
      // A wheel step scales the distance d by 0.95^(−delta · dollySpeed). With
      // dollySpeed = (d − R) / d it scales the altitude d − R instead, so the camera
      // slows toward the surface.
      c.dollySpeed = (c.distance - surface.current) / c.distance;
    }

    // drei calls controls.update at priority −1, before the planets move this frame. Apply the
    // new pose now, or the camera trails the planet by one frame.
    c.update(0);
  });

  return <CameraControls ref={controls} />;
}
