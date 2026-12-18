# 技術架構

架構分成四層：DOM 介面只改 Zustand store；`astro/` 是不依賴 React 與 three 的純函式；R3F 場景在 `useFrame` 內讀 store、呼叫 `astro/`，直接改 mesh，整個播放過程不觸發 React render。

UI 改狀態，R3F 每幀拉狀態算位置；`astro/` 能脫離瀏覽器獨立測試。

`astro/` 不 import `three` 或 React，只吃 JD 回傳 `[x, y, z]`，這是精度驗證能寫成單元測試的前提。

元件樹、依賴套件與目錄結構見[程式地圖](../reference/code-map.md)。
