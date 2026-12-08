import { StatsGl } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useControls } from "leva";
import { planets } from "@/astro/elements";
import { CameraRig } from "@/scene/CameraRig";
import { OrbitLine } from "@/scene/OrbitLine";
import { Planet } from "@/scene/Planet";
import { SolarSystemRoot } from "@/scene/SolarSystemRoot";
import { Sun } from "@/scene/Sun";
import { TimeTicker } from "@/scene/TimeTicker";
import { Timeline } from "@/ui/Timeline";

import type { FocusTarget } from "@/scene/CameraRig";

export default function App() {
  const { focus, logDepth, planetScale, sunScale } = useControls({
    focus: {
      value: "overview" as FocusTarget,
      options: ["overview", ...planets] as FocusTarget[],
      label: "聚焦",
    },
    logDepth: { value: true, label: "log depth" },
    planetScale: { value: 1000, min: 1, max: 5000, step: 1, label: "行星放大" },
    sunScale: { value: 20, min: 1, max: 100, step: 1, label: "太陽放大" },
  });

  return (
    <>
      <Canvas
        // gl options apply only at context creation, so a new key remounts the Canvas
        key={logDepth ? "log" : "linear"}
        gl={{ logarithmicDepthBuffer: logDepth }}
        // near/far span 9 orders of magnitude: without log depth this z-fights, on purpose
        camera={{ position: [0, 2, 3], near: 1e-6, far: 1e3 }}
      >
        <color attach="background" args={["#000"]} />
        <ambientLight intensity={0.05} />
        <SolarSystemRoot>
          <Sun radiusScale={sunScale} />
          {planets.map((id) => (
            <Planet key={id} id={id} radiusScale={planetScale} />
          ))}
          {planets.map((id) => (
            <OrbitLine key={id} id={id} />
          ))}
        </SolarSystemRoot>
        <CameraRig focus={focus} />
        <TimeTicker />
        {/* drei strips stats-gl's inline style, so the panel is positioned via CSS */}
        <StatsGl className="stats-panel" />
      </Canvas>
      <Timeline className="ui-timeline" />
    </>
  );
}
