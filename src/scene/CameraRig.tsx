import { CameraControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";

import type { Planet } from "@/astro/elements";

export type FocusTarget = Planet | "overview";

export function CameraRig({ focus }: { focus: FocusTarget }) {
  const controls = useRef<CameraControls>(null);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    const startFocus = async () => {
      if (!controls.current) return;

      const c = controls.current;
      if (focus === "overview") return c.reset(true);

      const target = scene.getObjectByName(focus);
      if (target) {
        // After a Canvas remount this runs before the first render, when the parent's rotation
        // is not in matrixWorld yet.
        target.updateWorldMatrix(true, false);
        return c.fitToSphere(target, true);
      }
    };

    void startFocus();
  }, [focus, scene]);

  return <CameraControls ref={controls} />;
}
