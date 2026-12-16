import type { Object3D } from "three";

/**
 * Whether the renderer draws `object`: it and every ancestor are visible. three.js skips a hidden
 * object's whole subtree, but `object.visible` alone only says whether the object itself is.
 */
export function isRendered(object: Object3D): boolean {
  let current: Object3D | null = object;
  while (current) {
    if (!current.visible) return false;
    current = current.parent;
  }
  return true;
}
