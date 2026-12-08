import { useFrame } from "@react-three/fiber";

import { useStore } from "@/state/store";

/** Advances simulated time once per frame. Renders nothing and never re-renders. */
export function TimeTicker() {
  useFrame((_, delta) => useStore.getState().tick(delta));
  return null;
}
