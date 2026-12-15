/**
 * Multiplier k for a planet's moon system in the scene. Puts the innermost moon `margin` enlarged
 * planet radii (radiusScale × planetRadius) from the planet's center, and never shrinks the system
 * below true scale: k ≥ 1. `planetRadius` and `innermostDistance` share a unit.
 */
export function systemScale(
  radiusScale: number,
  planetRadius: number,
  innermostDistance: number,
  margin: number,
): number {
  if (innermostDistance <= 0) {
    throw new Error("Distance between moon and planet should be positive");
  }

  const targetDistance = radiusScale * planetRadius * margin;
  return Math.max(1, targetDistance / innermostDistance);
}
