import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { PerspectiveCamera } from "three";

import { verticalFovFromDiagonal } from "@/scene/lens";

type Props = {
  /** Field of view across the canvas diagonal, in degrees. */
  degrees: number;
};

/** Keeps the camera's diagonal fov at `degrees` as the canvas resizes. R3F sets aspect itself. */
export function DiagonalFov({ degrees }: Props) {
  // The camera is read through get() inside the effect: it is mutated, not rendered from.
  const get = useThree((state) => state.get);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  useLayoutEffect(() => {
    const { camera } = get();
    if (!(camera instanceof PerspectiveCamera)) return;

    camera.fov = verticalFovFromDiagonal(degrees, width / height);
    camera.updateProjectionMatrix();
  }, [get, degrees, width, height]);

  return null;
}
