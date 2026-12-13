import type { Vector3Like } from "three";

/**
 * Closest distance from Saturn's center (the local origin) to the ray from `point` toward `sun`,
 * or null when Saturn is not between them. Both points are in a frame centered on Saturn, in world
 * units. The ring material's fragment shader runs the same test; this copy is what the tests pin
 * down.
 */
export function sunRayClosestApproach(point: Vector3Like, sun: Vector3Like): number | null {
  // The point on the ray closest to the origin is at t = −(point · d) / (d · d). t ≤ 0 puts Saturn
  // behind the point, away from the Sun.
  const dx = sun.x - point.x;
  const dy = sun.y - point.y;
  const dz = sun.z - point.z;

  const dDotD = dx * dx + dy * dy + dz * dz;
  if (dDotD === 0) return null;

  const pointDotD = point.x * dx + point.y * dy + point.z * dz;
  const t = -pointDotD / dDotD;
  if (t <= 0) return null;

  const cx = point.x + t * dx;
  const cy = point.y + t * dy;
  const cz = point.z + t * dz;
  return Math.hypot(cx, cy, cz);
}
