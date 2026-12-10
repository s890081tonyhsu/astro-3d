import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";

import { labelElements } from "@/ui/Labels/elements";

/** Scratch vector, reused every frame. */
const projected = new Vector3();

/**
 * Moves each DOM label from `<Labels>` onto its planet's spot on screen, every frame, without a
 * React render. Mount it after `<CameraRig>` so it sees this frame's camera.
 */
export function LabelTracker() {
  const scene = useThree((state) => state.scene);

  useFrame(({ camera, size }) => {
    // CameraRig moved the camera this frame; the renderer only refreshes its matrices at render.
    camera.updateMatrixWorld();

    for (const [id, element] of labelElements) {
      const planet = scene.getObjectByName(id);
      if (!planet) continue;

      planet.getWorldPosition(projected).project(camera);
      if (projected.z > 1) {
        element.style.visibility = "hidden";
        continue;
      }

      element.style.visibility = "visible";

      const x = (projected.x * 0.5 + 0.5) * size.width;
      const y = (-projected.y * 0.5 + 0.5) * size.height;

      element.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
    }
  });

  return null;
}
