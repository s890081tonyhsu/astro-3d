import { Line } from "@react-three/drei";
import { useMemo } from "react";

import { getOrbitPoints } from "@/astro/kepler";

import type { Planet } from "@/astro/elements";
import type { JulianDate } from "@/astro/time";

export function OrbitLine({ id, jd }: { id: Planet; jd: JulianDate }) {
  const points = useMemo(() => getOrbitPoints(id, jd), [id, jd]);

  // Vertices relative to the planet: keeps them small, so float32 stays precise near it.
  const { base, offset } = useMemo(() => {
    const base = points[0];
    const offset = points.map<[number, number, number]>((point) => [
      point[0] - base[0],
      point[1] - base[1],
      point[2] - base[2],
    ]);

    return { base, offset };
  }, [points]);

  return <Line position={base} points={offset} color="#555" lineWidth={1} />;
}
