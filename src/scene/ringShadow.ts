import type { Vector3Like } from "three";

/**
 * Distance from Saturn's center at which the ray from `point` toward `sun` crosses the ring plane
 * (local y = 0), or null when it does not cross on the way to the Sun. Both points are in Saturn's
 * local frame, in world units. SaturnMaterial's fragment shader runs the same test; this copy is
 * what the tests pin down.
 */
export function ringPlaneCrossing(point: Vector3Like, sun: Vector3Like): number | null {
  // Walk from point along d = sun − point; t in (0, 1] keeps the crossing between the two.
  const dy = sun.y - point.y;
  if (dy === 0) return null;

  const t = -point.y / dy;
  if (t <= 0 || t > 1) return null;

  const dx = sun.x - point.x;
  const dz = sun.z - point.z;
  const x = point.x + t * dx;
  const z = point.z + t * dz;
  return Math.hypot(x, z);
}
