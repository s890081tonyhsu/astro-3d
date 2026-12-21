import { Hud, PerspectiveCamera } from "@react-three/drei";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useRef } from "react";
import { PerspectiveCamera as PerspectiveCameraImpl, Vector3 } from "three";
import { DRACO_GLTF_CONFIG, DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import type { Camera, DirectionalLight, Group, Scene } from "three";

import { cameraOffsetMeters, hasModel, MODELS, modelUrl } from "@/scene/closeUp";
import { AMBIENT_INTENSITY } from "@/scene/constants";
import { pointAlong } from "@/scene/orientation";
import { useStore } from "@/state/store";

import type { ModelCraft } from "@/scene/closeUp";

/**
 * Shared by every model. The glTF build of the decoder three ships, which Vite serves from
 * node_modules in dev and emits as assets in the build, instead of drei's default on Google's CDN.
 */
const draco = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG);

/** The Sun's point light has decay 0 and intensity 3, so a directional light of 3 matches it. */
const SUN_INTENSITY = 3;

/** Meters: the model is a few meters across, and beyond 100 km it is far under a pixel. */
const NEAR = 0.1;
const FAR = 1e5;

/** three.js +Y is ecliptic north (ECLIPTIC_TO_Y_UP). */
const ECLIPTIC_NORTH = new Vector3(0, 1, 0);

/** Scratch vectors reused every frame: world positions in au, then unit directions. */
const craftPosition = new Vector3();
const targetPosition = new Vector3();
const direction = new Vector3();
const localAxis = new Vector3();
const localUp = new Vector3();

function Model({ file }: { file: string }) {
  const gltf = useLoader(GLTFLoader, modelUrl(file), (loader) => {
    loader.setDRACOLoader(draco);
  });
  return <primitive object={gltf.scene} />;
}

type SceneProps = { craft: ModelCraft; mainScene: Scene; mainCamera: Camera };

/**
 * The model at the origin of its own scene, in meters, seen by a camera that mirrors the main one.
 * It follows the spacecraft's point: hidden while the point is, such as before launch.
 */
function CloseUpScene({ craft, mainScene, mainCamera }: SceneProps) {
  const spec = MODELS[craft];
  const camera = useRef<PerspectiveCameraImpl>(null);
  const light = useRef<DirectionalLight>(null);
  const model = useRef<Group>(null);

  // Priority 0.5: after CameraRig moves the main camera (0), before Hud renders both scenes (1).
  useFrame(() => {
    const point = mainScene.getObjectByName(craft);
    if (!point || !camera.current || !light.current || !model.current) return;

    model.current.visible = point.visible;
    point.getWorldPosition(craftPosition);
    cameraOffsetMeters(mainCamera.position, craftPosition, camera.current.position);
    camera.current.quaternion.copy(mainCamera.quaternion);
    if (mainCamera instanceof PerspectiveCameraImpl) {
      camera.current.fov = mainCamera.fov;
      camera.current.aspect = mainCamera.aspect;
      camera.current.updateProjectionMatrix();
    }
    // The Sun sits at the world origin, so it lies along −craftPosition.
    light.current.position.copy(craftPosition).negate().normalize();

    const earth = spec.pointsAt === "earth" ? mainScene.getObjectByName("earth") : undefined;
    if (earth) earth.getWorldPosition(targetPosition);
    else targetPosition.set(0, 0, 0);
    direction.subVectors(targetPosition, craftPosition).normalize();
    pointAlong(
      localAxis.fromArray(spec.axis),
      localUp.fromArray(spec.up),
      direction,
      ECLIPTIC_NORTH,
      model.current.quaternion,
    );
  }, 0.5);

  return (
    <>
      <PerspectiveCamera makeDefault ref={camera} near={NEAR} far={FAR} />
      <ambientLight intensity={AMBIENT_INTENSITY} />
      <directionalLight ref={light} intensity={SUN_INTENSITY} />
      <group ref={model} scale={spec.metersPerUnit}>
        <Suspense fallback={null}>
          <Model file={spec.file} />
        </Suspense>
      </group>
    </>
  );
}

/**
 * The focused spacecraft as a 3D model, drawn after the main scene with depth cleared: the main
 * scene's depth buffer cannot tell apart parts a few meters apart (see
 * docs/guide/explanation/probe-models.md). Mounted only in close-up, so the main scene renders as
 * usual otherwise, and the model loads the first time it is needed.
 */
export function CloseUpModel() {
  const focus = useStore((state) => state.focus);
  const closeUp = useStore((state) => state.closeUp);
  const mainScene = useThree((state) => state.scene);
  const mainCamera = useThree((state) => state.camera);
  if (!closeUp || !hasModel(focus)) return null;

  return (
    <Hud>
      <CloseUpScene craft={focus} mainScene={mainScene} mainCamera={mainCamera} />
    </Hud>
  );
}
