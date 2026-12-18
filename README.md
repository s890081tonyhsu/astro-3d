# Astro 3D

線上展示：<https://s890081tonyhsu.github.io/astro-3d/>

![聚焦土星：環在土星上的陰影與土星在環上的陰影](docs/assets/screenshot.png)

瀏覽器中可互動的太陽系 3D 投影（React Three Fiber）。設計與里程碑見 [docs/](docs/README.md)。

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
  astro/            純天文計算：elements、kepler、time、bodies、poles
  state/            Zustand store（時間 JD、倍速、聚焦對象、比例模式）
  scene/            R3F 場景：SolarSystemRoot、Sun、Planet、SaturnMaterial、SaturnRing、OrbitLine、CameraRig、LabelTracker、TimeTicker
    shaders/        注入 three 材質的 GLSL 片段與 inject
  ui/               DOM 介面：Labels、Timeline、ScaleToggle、Credits
  styles/           全域樣式
scripts/            建置期腳本（fetch-horizons-fixtures.ts：抓測試基準資料）
tests/              單元測試與精度驗證（positions.test.ts 等）
  fixtures/         Horizons 基準向量
public/
  textures/         行星貼圖（Solar System Scope，CC BY 4.0，見 CREDITS.md）
```

完整清單見[程式地圖](docs/guide/reference/code-map.md)。

## 部署

推上 `main` 後由 GitHub Actions（`.github/workflows/deploy.yml`）檢查、建置並發布到 GitHub Pages。repo 的 Settings → Pages → Source 要選「GitHub Actions」。

## 分層規則

依賴方向只能往下：`ui/`、`scene/` → `state/` → `astro/`。

- `src/astro/` 不得 import React、three、zustand，也不得 import 其他 `src/` 層（`@/…` 或 `../…`），只能 import 同層檔案。這條規則由 `.oxlintrc.json` 強制。
- `scene/` 在 `useFrame` 內以 `useStore.getState()` 讀狀態並直接改 mesh，不在每幀觸發 React render。
- 模組匯入使用 `@/` 別名（對應 `src/`），設定在 `tsconfig.app.json` 與 `vite.config.ts`。

## 授權

程式碼以 [MIT](LICENSE) 授權。`public/textures/` 的貼圖不在此列：來自 Solar System Scope，以 CC BY 4.0 授權，出處見 [CREDITS.md](public/textures/CREDITS.md)。
