import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";

import { MIN_PIXEL_RADIUS } from "@/scene/constants";
import { isRendered } from "@/scene/visibility";
import { isShown } from "@/state/display";
import { useStore } from "@/state/store";
import { labelElements } from "@/ui/Labels/elements";

/** Scratch vector, reused every frame. */
const projected = new Vector3();

/**
 * Pixels between a label's bottom edge and its planet's center: clears the smallest planet
 * (MIN_PIXEL_RADIUS) by 2 px, so the label never covers the dot it names.
 */
const LABEL_LIFT = MIN_PIXEL_RADIUS + 2;

/**
 * Moves each DOM label from `<Labels>` onto its planet's spot on screen, every frame, without a
 * React render. Mount it after `<CameraRig>` so it sees this frame's camera.
 */
export function LabelTracker() {
  const scene = useThree((state) => state.scene);

  useFrame(({ camera, size }) => {
    // CameraRig moved the camera this frame; the renderer only refreshes its matrices at render.
    camera.updateMatrixWorld();
    const { shown, focus, closeUp } = useStore.getState();

    for (const [id, element] of labelElements) {
      const body = scene.getObjectByName(id);
      if (!body) continue;

      body.getWorldPosition(projected).applyMatrix4(camera.matrixWorldInverse);
      // A label follows its point: hidden with a moon's system, before its data loads, or by a
      // toggle. The labels toggle hides it on its own. Behind the camera is tested here rather than
      // as NDC z > 1, which also hides points past the far plane: those still draw.
      if (!isRendered(body) || projected.z >= 0 || !isShown(id, "label", shown, focus, closeUp)) {
        element.style.visibility = "hidden";
        continue;
      }

      projected.applyMatrix4(camera.projectionMatrix);

      element.style.visibility = "visible";

      const x = (projected.x * 0.5 + 0.5) * size.width;
      const y = (-projected.y * 0.5 + 0.5) * size.height;

      element.style.transform = `translate(-50%, -100%) translate(${x}px, ${y - LABEL_LIFT}px)`;
    }
  });

  return null;
}
