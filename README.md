# Astro 3D

瀏覽器中可互動的太陽系 3D 投影（React Three Fiber）。設計與里程碑見 [plan.md](plan.md)。

## 開發

```bash
pnpm install
pnpm dev                # 開發伺服器
pnpm build              # 型別檢查 + 正式建置
pnpm lint               # oxlint（含型別感知規則）；pnpm lint:fix 自動修正
pnpm fmt                # oxfmt 格式化；pnpm fmt:check 只檢查
pnpm test               # Vitest（監看模式；CI 用 pnpm test --run）
pnpm fixtures:horizons  # 重新向 Horizons 抓測試基準資料
```

## 目錄結構

```
src/
  main.tsx          進入點
  App.tsx           根元件：<Canvas> + DOM 介面
  astro/            純天文計算：elements、kepler、time、frames、hermite
  state/            Zustand store（時間 JD、倍速、聚焦對象、比例模式）
  scene/            R3F 場景：SolarSystemRoot、OriginShift、Sun、Planet、OrbitLine、Label、CameraRig、TimeTicker
  ui/               DOM 介面：Timeline、Hud、ScaleToggle
  styles/           全域樣式
scripts/            建置期腳本（fetch-ephemeris.ts：向 Horizons 預抓星曆）
tests/              精度驗證測試（positions.test.ts）
  fixtures/         Horizons 基準向量
public/
  textures/         行星貼圖（NASA 3D Resources）
  models/           探測器 GLB 模型
  ephemeris/        scripts/ 產生的星曆 JSON
```

## 分層規則

依賴方向只能往下：`ui/`、`scene/` → `state/` → `astro/`。

- `src/astro/` 不得 import React、three、zustand，也不得 import 其他 `src/` 層（`@/…` 或 `../…`），只能 import 同層檔案。這條規則由 `.oxlintrc.json` 強制。
- `scene/` 在 `useFrame` 內以 `useStore.getState()` 讀狀態並直接改 mesh，不在每幀觸發 React render。
- 模組匯入使用 `@/` 別名（對應 `src/`），設定在 `tsconfig.app.json` 與 `vite.config.ts`。
