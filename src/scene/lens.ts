// Camera lens math. Angles are in degrees, as three's PerspectiveCamera.fov uses; aspect is
// width / height.

import { DEG_TO_RAD, RAD_TO_DEG } from "@/astro/constants";

/**
 * The vertical fov that spans `diagonalDeg` corner to corner. A fixed diagonal fixes the worst
 * stretch, at the corners, whatever the window's shape.
 */
export function verticalFovFromDiagonal(diagonalDeg: number, aspect: number): number {
  const diagonalRad = diagonalDeg * DEG_TO_RAD;

  const halfDiagonal = Math.tan(diagonalRad / 2);
  const diagonalPerHalfHeight = Math.hypot(1, aspect);
  const vfovRad = 2 * Math.atan(halfDiagonal / diagonalPerHalfHeight);

  return vfovRad * RAD_TO_DEG;
}

/**
 * Camera-to-center distance at which a sphere of `radius` spans `fill` (0–1) of the view's
 * shorter side. Same unit as `radius`.
 */
export function focusDistance(
  radius: number,
  verticalDeg: number,
  aspect: number,
  fill: number,
): number {
  const verticalRad = verticalDeg * DEG_TO_RAD;
  const horizontalRad = 2 * Math.atan(Math.tan(verticalRad / 2) * aspect);

  const halfAngle = (Math.min(verticalRad, horizontalRad) * fill) / 2;
  return radius / Math.sin(halfAngle);
}

/**
 * Uniform scale that makes a sphere of `radius` at `distance` from the camera span at least
 * `minPixels` of radius on screen, `viewportHeight` pixels tall. 1 when it already does, so it
 * never shrinks the sphere; `minPixels` 0 always gives 1. `radius` and `distance` share a unit.
 */
export function minPixelScale(
  radius: number,
  distance: number,
  verticalDeg: number,
  viewportHeight: number,
  minPixels: number,
): number {
  const verticalRad = verticalDeg * DEG_TO_RAD;
  const halfAngle = verticalRad / 2;
  const halfFrustumHeight = Math.tan(halfAngle) * distance;

  const ratio = radius / halfFrustumHeight;
  const currentPixelRadius = ratio * (viewportHeight / 2);

  return Math.max(1, minPixels / currentPixelRadius);
}
