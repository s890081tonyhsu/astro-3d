# 程式地圖

場景的元件樹、依賴套件與目錄結構。分層與資料流的理由見[技術架構](../explanation/architecture.md)。

**元件樹**

```tsx
<App>
  <Canvas gl={{ logarithmicDepthBuffer: true }} camera={{ near: 1e-6, far: 1e3 }}>
    <DiagonalFov /> {/* 固定對角線視角，換算垂直 fov */}
    <StarBackground /> {/* NASA SVS 星圖當 scene.background，赤道座標轉到場景 */}
    <SolarSystemRoot>
      {/* group rotation [-π/2, 0, 0]：黃道座標轉 Y-up */}
      <Sun /> {/* 依 IAU 極軸傾斜與自轉 */}
      <Planet id="earth" /> {/* ×8，place() 寫位置與自轉；材質包 Suspense；土星換材質、掛環 */}
      {/* 地球的 Planet 另掛 <LagrangeCraft />：L1、L2 太空船與旋轉座標軌跡，與月球同倍率 k */}
      <OrbitLine id="earth" /> {/* ×8，drei <Line>，頂點以行星為原點 */}
      <SmallBodies /> {/* 穀神星、哈雷、冥王星的光點，日心位置來自星曆 */}
      <ProbePaths /> {/* 探測器已走過的路徑，畫在最上層，頂點相對探測器附近的錨點 */}
      <Probes /> {/* 探測器的光點，畫在最上層；發射與飛掠時段混合相對行星的資料 */}
    </SolarSystemRoot>
    <CameraRig /> {/* drei <CameraControls>，聚焦飛行、滾輪下限 */}
    <CloseUpModel /> {/* 近看 Voyager、JWST 時的 3D 模型：drei <Hud> 另一個場景，以公尺為單位 */}
    <LabelTracker /> {/* useFrame 投影行星位置，直接寫標籤的 style.transform */}
    <TimeTicker /> {/* useFrame 依倍速推進 JD */}
    <StatsGl /> {/* 效能面板，只在開發版 */}
  </Canvas>
  <Labels /> {/* 每個天體一個 DOM 按鈕（`bodies`），在 Canvas 外 */}
  <InfoPanel /> {/* 聚焦天體的名稱、日心座標、維基百科連結、近看按鈕 */}
  <Timeline />
  <OptionsCard>
    {" "}
    {/* 左下角的卡片，可收合到比例那一列；窄視窗預設收合 */}
    <DisplayOptions /> {/* 標籤長短與隱藏元素 */}
    <SpacecraftList /> {/* 太空船快捷區：分組列出、附發射年份，點一下聚焦 */}
    <ScaleToggle /> {/* 切換比例，兼標示「非真實比例」；收合後仍顯示 */}
  </OptionsCard>
  <ShareButton /> {/* 複製目前日期、聚焦、比例的連結 */}
  <Credits /> {/* 貼圖的 CC BY 4.0 出處 */}
</App>
```

**依賴套件**（版本以實作當下的穩定版為準，R3F 主版本須與 React 主版本相符）

| 套件                           | 用途                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `react`、`react-dom`           | UI 框架                                                                                                            |
| `three`                        | WebGL 渲染核心                                                                                                     |
| `@react-three/fiber`           | 以 React 元件描述 three.js 場景                                                                                    |
| `@react-three/drei`            | `CameraControls`、`Line`、`useTexture`；`StatsGl` 做效能量測（驗收 60 fps，只在開發版渲染）                        |
| `zustand`                      | 全域狀態；`useFrame` 內以 `getState()` 讀取                                                                        |
| `leva`                         | 開發期面板，調整示意比例倍率；正式版以 `<Leva hidden>` 隱藏，`useControls` 仍回傳預設值，套件因此放在 dependencies |
| `vite`、`typescript`、`vitest` | 建置、型別、單元測試                                                                                               |

**目錄結構**

```
src/
  App.tsx  main.tsx
  astro/    constants.ts  time.ts  elements.ts  kepler.ts  bodies.ts  poles.ts  frames.ts  hermite.ts
            moons.ts  smallBodies.ts  ephemeris.ts  osculating.ts  probes.ts  lagrange.ts
  state/    store.ts  shareUrl.ts  display.ts
  scene/    SolarSystemRoot.tsx  Sun.tsx  Planet.tsx  SaturnMaterial.tsx  SaturnRing.tsx  OrbitLine.tsx
            CameraRig.tsx  DiagonalFov.tsx  LabelTracker.tsx  TimeTicker.tsx
            constants.ts  lens.ts  orientation.ts  planetShadow.ts  ringShadow.ts  ringUv.ts  textures.ts
            units.ts  systemScale.ts  MoonSystem.tsx  SmallBodies.tsx  BodyPoint.tsx  ephemerisCache.ts
            visibility.ts  Probes.tsx  probePosition.ts  ProbePaths.tsx  LagrangeCraft.tsx
            LagrangeTrails.tsx  StarBackground.tsx  CloseUpModel.tsx  closeUp.ts
            shaders/  inject.ts  sun_local_*.glsl  ring_shadow_*.glsl  planet_shadow_*.glsl
  ui/       Labels/  Timeline/  OptionsCard/  ScaleToggle/  DisplayOptions/  SpacecraftList/  ShareButton/  Credits/  InfoPanel/
            bodyNames.ts
  styles/   global.css
scripts/    fetch-horizons-fixtures.ts  fetch-ephemeris.ts  horizonsVectors.ts  probeTracks.ts
.github/workflows/  deploy.yml
public/     textures/  ephemeris/  models/
tests/      positions.test.ts  orbit.test.ts  time.test.ts  day.test.ts  store.test.ts
            lens.test.ts  ringShadow.test.ts  ringUv.test.ts  poles.test.ts  orientation.test.ts  units.test.ts
            inject.test.ts  planetShadow.test.ts  frames.test.ts  hermite.test.ts  horizonsVectors.test.ts
            ephemeris.test.ts  systemScale.test.ts  visibility.test.ts  shareUrl.test.ts  osculating.test.ts
            probeTracks.test.ts  probes.test.ts  probePosition.test.ts  display.test.ts  closeUp.test.ts  fixtures/
```

星曆資料在 `public/ephemeris/`（見[Horizons 預抓管線](data.md)）；座標系轉換放進現有的 `astro/frames.ts`。
