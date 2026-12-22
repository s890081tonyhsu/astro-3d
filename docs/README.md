# 太陽系 3D 投影專案文件（React Three Fiber）

Dec 5, 2026 · @Tony

## 專案概述

本專案用 React Three Fiber（R3F）做一個瀏覽器裡可互動的太陽系 3D 投影：行星位置取自 NASA/JPL 公開資料，可拖動時間軸、切換比例、點選天體聚焦。定位是個人技術摸索，重點在把「天文資料 → 座標轉換 → WebGL 呈現」整條路走通。

**目標**

- 八大行星在任意日期（1800–2050 年）的位置與 JPL 資料一致，誤差在 JPL 公告範圍內
- 60 fps 下可流暢縮放、從太陽系全景飛到單一行星
- 程式結構清楚，之後能加入月球、矮行星、彗星與探測器軌跡

**受眾**：開發者本人與對天文視覺化有興趣的訪客，桌機瀏覽器為主，手機可瀏覽但不特別最佳化。

**成功的樣子**：打開頁面看到今天的行星排列；拖動時間軸，火星逆行、行星會合都看得出來；點地球，鏡頭平滑飛過去，近看不抖動。

## 文件索引

文件分兩軌。企劃軌記錄範圍、進度與驗收，隨專案階段改變。文件軌以 Diataxis 分類：說明回答「為什麼這樣設計」，參考用來查事實，操作指南列出步驟。

先讀這份索引，再只打開需要的檔案。每一項寫著檔案的內容，以及什麼時候該讀。

**企劃軌（`project/`）**

- [範圍](project/scope.md)：MVP 與第二階段的功能表、呈現方式、不做的項目。判斷一項功能做不做時讀。
- [里程碑與順序](project/roadmap.md)：時程、第二階段各批的步驟，以及之後的工作順序。決定下一步做什麼時讀。
- [風險與對策](project/risks.md)：精度、效能、相容性的風險與實測結果。碰到抖動、z-fighting、掉幀時讀。
- [驗收標準](project/acceptance.md)：MVP 的驗收項目與實測紀錄。

**說明（`guide/explanation/`）**

- [座標、時間與尺度](guide/explanation/rendering.md)：黃道座標轉 three.js、時間標準、示意與真實比例、最小畫面尺寸、鏡頭（含太空船的聚焦距離與路徑轉向）、貼圖、土星環、自轉軸與自轉、星空背景。改 `astro/`、`Planet`、`Sun`、鏡頭或星空前讀。
- [技術架構](guide/explanation/architecture.md)：四層分工與每幀的資料流。新增元件或決定程式放哪一層時讀。
- [介面](guide/explanation/ui.md)：資訊面板的內容、分享連結的格式與邊界檢查，顯示選項（標籤長短、可隱藏的元素），太空船快捷區，以及窄視窗的版面（卡片收合、出處換行）。改 `InfoPanel`、`shareUrl`、左下角的按鈕、標籤或版面時讀。
- [衛星](guide/explanation/moons.md)：月球與伽利略衛星的資料、示意比例下的衛星系統、聚焦與標籤。改 `MoonSystem` 或衛星資料時讀。
- [小天體](guide/explanation/small-bodies.md)：冥王星、穀神星、哈雷彗星的資料、聚焦與密切橢圓軌道。改 `SmallBodies` 或 `OrbitLine` 時讀。
- [拉格朗日點的太空船](guide/explanation/lagrange.md)：JWST、Euclid、Roman、SOHO 的選擇、資料、步長實驗、場景裡何時顯示，以及軌跡為什麼用太陽–地球旋轉座標。改拉格朗日點的程式或資料前讀。
- [探測器](guide/explanation/probes.md)：Voyager 與 New Horizons 的資料段、飛掠對齊、路徑、步長實驗。改 `Probes`、`ProbePaths` 或探測器資料時讀。
- [探測器模型](guide/explanation/probe-models.md)：近看時換成 3D 模型的第一批與來源、為什麼另開一個 render pass、近看模式（距離限制、受光面斜看、離開方式）、尺寸與姿態。做模型或近看功能前讀。

**參考（`guide/reference/`）**

- [資料來源與資料管線](guide/reference/data.md)：資料來源表、Horizons 預抓的參數與檔案格式、貼圖授權。
- [程式地圖](guide/reference/code-map.md)：元件樹、依賴套件、目錄結構。找某個功能在哪個檔案時讀。
- [參考資料](guide/reference/sources.md)：天文資料、three.js、R3F 生態系的外部文件連結。

**操作指南（`guide/how-to/`）**

- [部署到 GitHub Pages](guide/how-to/deploy.md)：第一次設定、發布、在本機用子路徑試建。
- [抓取星曆資料](guide/how-to/fetch-ephemeris.md)：重抓或新增 Horizons 資料，以及確認結果。

教學與架構決策紀錄（ADR）目前沒有內容，有第一份時再開 `guide/tutorials/` 與 `project/adr/`。
