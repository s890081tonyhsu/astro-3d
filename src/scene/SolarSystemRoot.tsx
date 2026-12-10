import type { ReactNode } from "react";

import { ECLIPTIC_TO_Y_UP } from "@/scene/orientation";

export function SolarSystemRoot({ children }: { children: ReactNode }) {
  return <group rotation={ECLIPTIC_TO_Y_UP}>{children}</group>;
}
