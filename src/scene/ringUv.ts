import { MathUtils } from "three";

import type { BufferGeometry } from "three";

/**
 * Rewrites a ring's UVs so u runs from 0 at `inner` to 1 at `outer`, to match a radial strip
 * texture whose left edge is the ring's inner edge. RingGeometry's own UVs project the disc onto
 * a square, which smears a strip texture.
 */
export function applyRadialUvs(geometry: BufferGeometry, inner: number, outer: number): void {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const span = outer - inner;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const radius = Math.hypot(x, y);

    const u = MathUtils.clamp((radius - inner) / span, 0, 1);
    uv.setXY(i, u, 0.5);
  }
}
