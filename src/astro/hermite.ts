/**
 * Cubic Hermite interpolation of one coordinate between two samples `h` apart in time.
 *
 * `p0`, `p1` are the positions and `v0`, `v1` the velocities (position per unit time) at the two
 * samples; `s` in [0, 1] is the fraction of the way from the first sample to the second. Scalar,
 * so the caller loops over x, y, z straight out of the sample buffer, with no allocation per frame.
 */
export function cubicHermite(
  p0: number,
  v0: number,
  p1: number,
  v1: number,
  h: number,
  s: number,
): number {
  const s2 = s * s;
  const s3 = s * s * s;

  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;

  const part1 = p0 * h00;
  const part2 = v0 * h * h10;
  const part3 = p1 * h01;
  const part4 = v1 * h * h11;

  return part1 + part2 + part3 + part4;
}

/**
 * Time derivative of `cubicHermite` with the same arguments: the interpolated velocity, in position
 * per unit time. It matches the interpolated position exactly, which a separately interpolated
 * velocity would not.
 */
export function cubicHermiteVelocity(
  p0: number,
  v0: number,
  p1: number,
  v1: number,
  h: number,
  s: number,
): number {
  const s2 = s * s;

  const d00 = 6 * s2 - 6 * s;
  const d10 = 3 * s2 - 4 * s + 1;
  const d01 = -6 * s2 + 6 * s;
  const d11 = 3 * s2 - 2 * s;

  return (p0 * d00 + p1 * d01) / h + v0 * d10 + v1 * d11;
}
