import { StatsGl } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Leva, useControls } from "leva";
import { useEffect } from "react";

import { planets } from "@/astro/elements";
import { smallBodies } from "@/astro/smallBodies";
import { CameraRig } from "@/scene/CameraRig";
import { CloseUpModel } from "@/scene/CloseUpModel";
import { AMBIENT_INTENSITY, MIN_PIXEL_RADIUS, MOON_MARGIN } from "@/scene/constants";
import { DiagonalFov } from "@/scene/DiagonalFov";
import { LabelTracker } from "@/scene/LabelTracker";
import { OrbitLine } from "@/scene/OrbitLine";
import { Planet } from "@/scene/Planet";
import { ProbePaths } from "@/scene/ProbePaths";
import { Probes } from "@/scene/Probes";
import { SmallBodies } from "@/scene/SmallBodies";
import { SolarSystemRoot } from "@/scene/SolarSystemRoot";
import { StarBackground } from "@/scene/StarBackground";
import { Sun } from "@/scene/Sun";
import { TimeTicker } from "@/scene/TimeTicker";
import { FOCUS_TARGETS, useStore } from "@/state/store";
import { Credits } from "@/ui/Credits";
import { DisplayOptions } from "@/ui/DisplayOptions";
import { InfoPanel } from "@/ui/InfoPanel";
import { Labels } from "@/ui/Labels";
import { ScaleToggle } from "@/ui/ScaleToggle";
import { ShareButton } from "@/ui/ShareButton";
import { SpacecraftList } from "@/ui/SpacecraftList";
import { Timeline } from "@/ui/Timeline";

import type { FocusTarget } from "@/state/store";

const resetFocus = () => useStore.getState().setFocus("overview");

export default function App() {
  const [{ fov, logDepth, planetScale, sunScale, moonMargin, starIntensity }, setControls] =
    useControls(() => ({
      focus: {
        value: useStore.getState().focus,
        options: FOCUS_TARGETS,
        label: "聚焦",
        onChange: (value: FocusTarget) => useStore.getState().setFocus(value),
      },
      fov: { value: 65, min: 30, max: 120, step: 1, label: "對角視角" },
      logDepth: { value: true, label: "log depth" },
      planetScale: { value: 1000, min: 1, max: 5000, step: 1, label: "行星放大" },
      sunScale: { value: 20, min: 1, max: 100, step: 1, label: "太陽放大" },
      moonMargin: { value: MOON_MARGIN, min: 1.1, max: 5, step: 0.1, label: "衛星間距" },
      starIntensity: { value: 0.15, min: 0, max: 2, step: 0.05, label: "星空亮度" },
    }));
  const scale = useStore((state) => state.scale);
  const planetRadiusScale = scale === "illustrative" ? planetScale : 1;
  const sunRadiusScale = scale === "illustrative" ? sunScale : 1;
  const minPixelRadius = scale === "illustrative" ? MIN_PIXEL_RADIUS : 0;

  // Focus also changes outside the panel (Esc); mirror it back without re-rendering App.
  useEffect(
    () =>
      useStore.subscribe((state, prev) => {
        if (state.focus !== prev.focus) setControls({ focus: state.focus });
      }),
    [setControls],
  );

  return (
    <>
      <Leva hidden={import.meta.env.PROD} />
      <Canvas
        // gl options apply only at context creation, so a new key remounts the Canvas
        key={logDepth ? "log" : "linear"}
        gl={{ logarithmicDepthBuffer: logDepth }}
        // near/far span 9 orders of magnitude: without log depth this z-fights, on purpose
        camera={{ position: [0, 2, 3], near: 1e-6, far: 1e3 }}
        onPointerMissed={resetFocus}
      >
        <DiagonalFov degrees={fov} />
        <StarBackground intensity={starIntensity} />
        <ambientLight intensity={AMBIENT_INTENSITY} />
        <SolarSystemRoot>
          <Sun radiusScale={sunRadiusScale} />
          {planets.map((id) => (
            <Planet
              key={id}
              id={id}
              radiusScale={planetRadiusScale}
              minPixelRadius={minPixelRadius}
              moonMargin={moonMargin}
            />
          ))}
          {planets.map((id) => (
            <OrbitLine key={id} id={id} />
          ))}
          <SmallBodies />
          {smallBodies.map((id) => (
            <OrbitLine key={id} id={id} />
          ))}
          <ProbePaths />
          <Probes />
        </SolarSystemRoot>
        <CameraRig />
        <CloseUpModel />
        {/* After CameraRig: labels follow this frame's camera */}
        <LabelTracker />
        <TimeTicker />
        {/* drei strips stats-gl's inline style, so the panel is positioned via CSS */}
        {import.meta.env.DEV && <StatsGl className="stats-panel" />}
      </Canvas>
      <Labels className="ui-labels" />
      <InfoPanel className="ui-info" />
      <Timeline className="ui-timeline" />
      <div className="ui-scale">
        <ScaleToggle />
        <DisplayOptions />
        <SpacecraftList />
      </div>
      <ShareButton className="ui-share" />
      <Credits className="ui-credits" />
    </>
  );
}
