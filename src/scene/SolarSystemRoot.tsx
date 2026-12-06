import type { ReactNode } from "react";

// Children use J2000 ecliptic coordinates (Z = north ecliptic pole).
// −90° about X maps them to three.js Y-up: (x, y, z) → (x, z, −y).
export function SolarSystemRoot({ children }: { children: ReactNode }) {
  return <group rotation={[-Math.PI / 2, 0, 0]}>{children}</group>;
}
