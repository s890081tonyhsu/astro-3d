import { Hud, PerspectiveCamera } from "@react-three/drei";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useRef } from "react";
import { PerspectiveCamera as PerspectiveCameraImpl, Vector3 } from "three";
import { DRACO_GLTF_CONFIG, DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import type { Camera, DirectionalLight, Group, Scene } from "three";

import { cameraOffsetMeters, hasModel, MODEL_FILE, modelUrl } from "@/scene/closeUp";
import { AMBIENT_INTENSITY } from "@/scene/constants";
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

/** Scratch world position of the spacecraft's point (au), reused every frame. */
const craftPosition = new Vector3();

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
  }, 0.5);

  return (
    <>
      <PerspectiveCamera makeDefault ref={camera} near={NEAR} far={FAR} />
      <ambientLight intensity={AMBIENT_INTENSITY} />
      <directionalLight ref={light} intensity={SUN_INTENSITY} />
      <group ref={model}>
        <Suspense fallback={null}>
          <Model file={MODEL_FILE[craft]} />
        </Suspense>
      </group>
    </>
  );
}

/**
 * The focused spacecraft as a 3D model, drawn after the main scene with depth cleared: the main
 * scene's depth buffer cannot tell apart parts a few meters apart (see
 * docs/guide/explanation/probe-models.md). Mounted only while such a spacecraft is focused, so the
 * main scene renders as usual otherwise.
 */
export function CloseUpModel() {
  const focus = useStore((state) => state.focus);
  const mainScene = useThree((state) => state.scene);
  const mainCamera = useThree((state) => state.camera);
  if (!hasModel(focus)) return null;

  return (
    <Hud>
      <CloseUpScene craft={focus} mainScene={mainScene} mainCamera={mainCamera} />
    </Hud>
  );
}
