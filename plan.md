# 太陽系 3D 投影專案企劃書（React Three Fiber）

Dec 5, 2026 · @Tony

## 專案概述

本專案用 React Three Fiber（R3F）做一個瀏覽器裡可互動的太陽系 3D 投影：行星位置取自 NASA/JPL 公開資料，可拖動時間軸、切換比例、點選天體聚焦。定位是個人技術摸索，重點在把「天文資料 → 座標轉換 → WebGL 呈現」整條路走通。

**目標**

- 八大行星在任意日期（1800–2050 年）的位置與 JPL 資料一致，誤差在 JPL 公告範圍內
- 60 fps 下可流暢縮放、從太陽系全景飛到單一行星
- 程式結構清楚，之後能加入月球、矮行星、彗星與探測器軌跡

**受眾**：開發者本人與對天文視覺化有興趣的訪客，桌機瀏覽器為主，手機可瀏覽但不特別最佳化。

**成功的樣子**：打開頁面看到今天的行星排列；拖動時間軸，火星逆行、行星會合都看得出來；點地球，鏡頭平滑飛過去，近看不抖動。

## 範圍

MVP 只做八大行星加太陽，全部在前端即時計算；需要高精度或非行星天體的功能放到第二階段。

| 功能                                             | MVP | 第二階段 |
| ------------------------------------------------ | --- | -------- |
| 太陽 + 八大行星位置（JPL 克卜勒近似）            | ✓   |          |
| 軌道線（依軌道根數畫一整圈）                     | ✓   |          |
| 時間軸：播放、暫停、倍速、跳到指定日期           | ✓   |          |
| 點選天體聚焦、鏡頭平滑飛行                       | ✓   |          |
| 天體名稱標籤                                     | ✓   |          |
| 縮放模式：示意比例 / 真實比例                    | ✓   |          |
| 行星貼圖（Solar System Scope）                   | ✓   |          |
| 土星環                                           | ✓   |          |
| 自轉軸傾角（IAU 極軸）                           | ✓   |          |
| 自轉                                             | ✓   |          |
| 月球、伽利略衛星（Horizons 預抓資料）            |     | ✓        |
| 冥王星、穀神星、哈雷彗星等小天體                 |     | ✓        |
| 探測器軌跡（如 Voyager、New Horizons）           |     | ✓        |
| URL 分享狀態（日期、聚焦對象、比例）             |     | ✓        |
| 聚焦後的資訊面板（名稱、日心座標、維基百科連結） |     | ✓        |

第二階段的呈現方式：

- 衛星先畫成光點，有現成貼圖的再補成球體；不是每顆衛星都有貼圖。
- 探測器一律畫成光點，聚焦後的面板附上介紹。
- 介紹寫好之前，資訊面板只顯示名稱、日心黃道座標 λ、β、r（J2000），以及連到中文維基百科（`zh.wikipedia.org/zh-tw/<名稱>`）的連結。先用太陽與八大行星開發，太陽因此也能聚焦。

**資訊面板**

- 聚焦時顯示在左上角，全景時隱藏。座標由 `getPlanetPosition` 的直角座標經 `toSpherical`（`astro/frames.ts`）換成 λ、β、r；太陽在原點，λ、β 沒有方向，顯示「—」。
- 用 `useShallow` 訂閱格式化後的字串，顯示的位數變了才重繪，和時間軸的日期同一個做法。
- 名稱集中在 `ui/bodyNames.ts` 的 `BODY_NAME`，標籤與面板共用；名稱同時是維基百科的條目名稱。
- 驗證（2026-12-14）：地球 λ = 82.12°、r = 0.9844 AU，與 12 月太陽視黃經約 260° 反推的約 80° 一致，r 也接近 1 月初近日點的 0.983 AU；播放時數值跟著更新。

**URL 分享**

- 左下角「複製分享連結」按鈕，把目前的日期、聚焦對象、比例組成網址複製到剪貼簿。網址列平常不跟著狀態變，不必在播放時節流寫入，也不留每次變動的瀏覽紀錄。
- 格式：`?t=2026-12-16T05:32:10Z&focus=jupiter&scale=real`。時間是 UTC、到秒：埃歐每分鐘約走 1,000 km，真實比例聚焦木星時約 2.6 px，只到日的話衛星位置會差幾十萬公里。播放狀態與倍速不放，連結一律暫停開啟。
- 開啟時在第一次渲染前讀進 store，然後從網址列拿掉查詢字串，免得之後改了狀態、網址列卻還是舊的。
- `state/shareUrl.ts` 的 `parseShareQuery` 是邊界：每個參數各自檢查，缺少或無效的就略過、保留預設值。`t` 必須是 `formatInstant` 寫出的格式、真實存在的日期，且在 1800–2050 內；`focus`、`scale` 必須是 `FOCUS_TARGETS`、`SCALE_MODES` 之一。
- 聚焦衛星的取景改用軌道半長軸（乘上衛星系統的 k），不用當下的距離：從連結開啟時衛星資料還沒載入，光點還在母行星上，距離是 0。

**不做**：即時呼叫 Horizons（改為建置時預抓）、恆星星表與星座、VR/AR、後端伺服器。

## 資料來源與資料管線

MVP 用 JPL 公布的克卜勒近似根數在前端即時算位置，不需網路；第二階段的衛星與小天體改由建置腳本預先向 Horizons 抓狀態向量，存成靜態 JSON。

| 來源                                                                         | 用途                                         | 格式與取得方式                                          | 精度與限制                                                   |
| ---------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| [JPL 行星近似位置](https://ssd.jpl.nasa.gov/planets/approx_pos.html)         | MVP 八大行星位置與軌道線                     | 根數表抄進 `src/data/elements.ts`，前端計算             | 1800–2050 年有效；誤差例：火星約 25,000 km、土星約 150 萬 km |
| [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html)               | 第二階段衛星、小天體、探測器；MVP 驗證用基準 | `EPHEM_TYPE=VECTORS`，腳本預先抓取，二進位檔提交進 repo | 高精度；回傳文字需解析 `$$SOE`…`$$EOE` 區段                  |
| [Horizons Lookup API](https://ssd-api.jpl.nasa.gov/doc/horizons_lookup.html) | 查天體 ID（如 Apophis、Halley）              | 建置腳本呼叫                                            | —                                                            |
| [Solar System Scope](https://www.solarsystemscope.com/textures/)             | 行星與太陽貼圖（2K）                         | 放 `public/textures`，出處見 `CREDITS.md`               | CC BY 4.0，需標示來源；色彩略加飽和                          |
| [NASA 3D Resources](https://science.nasa.gov/3d-resources/)                  | 探測器 GLB 模型（第二階段）                  | 下載後放 `public/models`                                | 遵守 NASA 媒體使用準則                                       |

**Horizons 預抓管線（第二階段）**

1. `scripts/fetch-ephemeris.ts` 的 `BODIES` 表列出天體 ID、中心與步長；時間範圍固定為時間軸的 1800–2050
2. 呼叫 Horizons：`REF_PLANE='ECLIPTIC'`、`VEC_TABLE='2'`、`CSV_FORMAT='YES'`、`TIME_TYPE='UT'`。單位一律 `OUT_UNITS='KM-D'`；衛星用母行星系統質心當中心，小天體用太陽中心 `CENTER='500@10'`
3. 解析 `$$SOE`…`$$EOE` 之間的 CSV 行，取 JDUT、X、Y、Z、VX、VY、VZ
4. 依天體約每十年（3652 天）切一檔，寫成 float32 的二進位檔，另附小的 JSON 說明（id、中心、單位、起點、步長、筆數、每檔筆數）。每檔多帶下一檔的第一筆，內插需要的前後兩筆一定在同一檔
5. 前端依當前 JD 找到前後兩筆，用位置與速度做三次 Hermite 內插

衛星以母行星為中心抓，在場景中掛在母行星底下，避免與日心座標相減造成精度損失。中心與時間的選法見「第二階段設計：衛星」。

## 座標、時間與尺度設計

所有天文計算在 JS 端以 float64 的 J2000 黃道座標（單位 AU）進行，只在最後一步轉成 three.js 座標，才交給 GPU。

**座標轉換**

J2000 黃道座標是右手系、Z 指向黃北極；three.js 是右手系、Y 朝上。兩者只差繞 X 軸 −90° 的一次旋轉，不需翻轉任何軸：

```latex
(x,\ y,\ z)_{\text{ecliptic}} \;\rightarrow\; (x,\ z,\ -y)_{\text{three.js}}
```

實作上在 R3F 場景根部放一個 `<group rotation={[-Math.PI / 2, 0, 0]}>`，其下所有天體直接使用黃道座標。燈光、glTF 模型與 helper 維持 three.js 預設的 Y-up，不受影響。

**時間**

全域時間以儒略日（JD）的數字保存。JS `Date` 的毫秒值換算如下，T 為 JPL 近似公式使用的 J2000 起算世紀數：

```latex
\mathrm{JD} = \frac{\text{ms}}{86400000} + 2440587.5 \qquad T = \frac{\mathrm{JD} - 2451545.0}{36525}
```

JPL 公式要求 TDB，與 UTC 相差約 69 秒，對視覺化可忽略，MVP 直接以 UTC 代入。

**尺度與精度**

- 單位：1 world unit = 1 AU。km 換到 world 單位統一用 `scene/units.ts` 的 `kmToWorld`；示意比例的放大倍率由呼叫端另外乘上。
- 精度：GPU 只有 float32，地球距離處解析度約十幾公里、海王星處約數百公里。原本規劃 floating origin（每幀把天體位置減去焦點位置），實測不需要：three.js 在 CPU 以 float64 算 modelView，真實比例聚焦行星也不抖。會抖的只有頂點是 au 級座標的軌道線，改成以行星為原點的相對座標後解決（見「風險與對策」）。
- 深度：`<Canvas gl={{ logarithmicDepthBuffer: true }}>` 處理 near/far 跨度；若效能吃緊，改為依縮放層級動態調整 `camera.near` / `camera.far`。

| 縮放模式         | 行星半徑                                     | 軌道距離 | 用途                   |
| ---------------- | -------------------------------------------- | -------- | ---------------------- |
| 示意比例（預設） | 真實半徑 × 約 1,000–3,000，畫面半徑至少 3 px | 真實 AU  | 看清排列與運行         |
| 真實比例         | 真實半徑                                     | 真實 AU  | 體會尺度，靠標籤找行星 |

示意比例的倍率在實作時調到「內行星不互相重疊」為止，介面上明示「非真實比例」。

比例模式存在 store（`scale`），Leva 的倍率只在示意比例生效。聚焦中切換比例時，行星大小變約 1000 倍，鏡頭以 log 飛行重新飛到新的聚焦距離；全景中切換則不動鏡頭。

**最小畫面尺寸**

- 預設 ×1000 的全景（畫面高 865 px），水星的畫面半徑約 1.2 px、火星約 1.7 px，幾乎看不到也點不到。示意比例下每顆行星的畫面半徑至少 3 px（`MIN_PIXEL_RADIUS`，CSS 像素）；真實比例不套用，靠標籤找行星。
- `Planet` 每幀在 `place()` 之後，由鏡頭距離 d、垂直 fov 與畫面高 H 算 `minPixelScale`，寫進 mesh 的 `scale`，geometry 的半徑不變。畫面半徑 = R / (d · tan(fov / 2)) · H / 2，不足時放大 minPixels / 畫面半徑 倍，不會縮小。環是土星 mesh 的子物件，跟著放大；點擊範圍也一起變大。
- `CameraRig` 的 `worldRadius` 只讀 geometry 的 bounding sphere，不乘 mesh 的 scale（行星的上層都沒有 scale），聚焦距離仍由真實半徑算，從遠處聚焦不會飛到過遠的距離。
- mesh 有了 scale 之後，`sun_local_vertex` 把太陽轉進 local frame 的反矩陣從 transpose 改成 transpose / s²：mat3(modelMatrix) 是旋轉乘上等比縮放 s。兩種土星影子共用這段，太陽方向才正確。
- 限制：`Planet` 的 `useFrame` 比 `CameraRig` 先跑，scale 用的是上一幀的鏡頭位置。從全景聚焦水星的第一幀，鏡頭由 19.7 au 跳到 6.4 au，那一幀水星約 9 px 而不是 3 px；平常旋轉看不出差別，不處理。
- 標籤原本置中蓋在行星上，6 px 寬的點會被半透明底遮住。`LabelTracker` 改把標籤的下緣放在行星中心上方 `MIN_PIXEL_RADIUS + 2` px（`LABEL_LIFT`），最小的點完整露出。固定位移而不跟著行星的畫面半徑走：聚焦時標籤落在圓盤上半部，近看時也不會被推出畫面頂端。
- 驗證（715 px 高的視窗）：全景時水星 ×2.89、火星 ×2.24、金星 ×1.22、地球 ×1.17，類木行星維持 1。從全景聚焦水星，最終距離與由真實半徑算出的 `focusDistance` 相同（比值 1.0000），scale 回到 1。

**鏡頭視角**

- 固定對角線視角（預設 65°，Leva 可調），垂直 fov 由視窗長寬比推得。角落的最大拉長倍數固定為 1/cos(32.5°) ≈ 1.19，不隨視窗形狀改變；R3F 預設的垂直 75° 在 16:9 視窗角落約 1.86 倍。
- 聚焦距離由 fov 推得，讓行星佔畫面短邊的一半（`FOCUS_FILL = 0.5`）。
- 全景框住木星遠日點 a(1 + e) ≈ 5.45 au，讓它佔畫面短邊（`OVERVIEW_FILL = 1`），從黃道面上方約 34° 看向太陽。鏡頭距離同樣由 `focusDistance` 推得。開頁時直接定位不做過場，回到全景時以 `setLookAt` 平滑過去。框到海王星（30 au）時內行星會擠在中央約 5% 的區域，所以只框到木星，外行星靠縮放查看。
- 距離只在進入全景時計算，改變視窗大小不會重新取景，以免蓋掉使用者自己的縮放。
- 防止滾輪穿過地表：聚焦時 `minDistance = 1.2R`（`MIN_DISTANCE_RADII`）。1.2R 小於驗收的 3R，near 平面（1e-6 au，約真實地球的 0.023R）也切不到地表。camera-controls 只對使用者的 dolly 與 `dollyTo` 套用 `minDistance`，`setLookAt` 不受限，所以聚焦飛行（包括從真實比例切回示意比例、鏡頭起點在行星內部）不受影響。
- 靠近地表時減速：一格滾輪讓距離 d 乘上 0.95^(−delta · dollySpeed)。每幀設 `dollySpeed = (d − R) / d`，改成讓高度 d − R 按比例縮小，越接近地表移動越少。R 每幀由 `worldRadius(target)` 衍生，不另外快取：`geometry.boundingSphere` 只在為 null 時才計算，切換比例會換一個新的 geometry，值不會過期。回到全景時還原 `minDistance = Number.EPSILON`、`dollySpeed = 1`：全景的目標可以平移離開太陽，距離下限沒有意義。

**行星貼圖**

- 來源用 Solar System Scope 的 2K 貼圖（CC BY 4.0）。NASA 3D Resources 缺太陽、水星、天王星，解析度也不一致。檔名改為天體 id，出處與原檔名記在 `public/textures/CREDITS.md`。
- 只有材質包在 `Suspense` 裡，fallback 是純色材質。mesh、ref、name 不變，貼圖載入期間聚焦與標籤照常運作；若整個 mesh 被暫停替換，`CameraRig` 可能抓住 fallback 的 mesh。太陽用 `meshBasicMaterial`，不受自己的光源照明。
- 球體的極軸是 three.js 的 local Y，不轉的話在 `SolarSystemRoot` 底下會躺在黃道面上；mesh 的方向見下方「自轉軸傾角」。
- 海王星貼圖偏藍（暫不處理）：現用貼圖是 Voyager 時期加強對比後的深藍（平均 `#364fa8`、HSV 飽和度 0.68），天王星是淡青藍（`#9bcbd2`、0.26）。Irwin 等人 2024 年（MNRAS，doi:10.1093/mnras/stad3761）重新校正後，兩顆同為淡綠藍，海王星只因霧霾層較薄而略藍。
  - 不自行調色：降飽和或配色屬於色彩校正的科學問題，沒有把握的算法不做；改找現成的真色彩貼圖。
  - 查過的來源（2026-12-13），都不能直接用：
    - Björn Jónsson 的 Voyager 近似真色彩圖：CC BY-NC-ND 3.0，禁止改作，不能裁切或重投影成貼圖；公開的是渲染成圓盤的版本。
    - Irwin 等人的真色彩圖（Oxford 新聞稿，Credit: Patrick Irwin, University of Oxford）：Voyager 2 與 Hubble WFC3 的圓盤影像，未標授權。
    - Lakdawalla 2014 的全球拼接圖（Planetary Society）：顏色取自 Jónsson 2009 年的版本，未標授權。
    - Hubble OPAL 2015 全球圖（MAST，doi:10.17909/T9G593）：CC BY 4.0、涵蓋 360° 經度，但只有各濾鏡的單色圖，彩色預覽未校正，轉成真色彩得照 Irwin 的方法自己算。
    - Celestia 附加元件「Neptune (1989-2025)」：含 Voyager 真色彩圖，未標授權；另有半虛構的地圖。
  - 重新評估的時機：出現授權可用的真色彩圓柱投影圖，或決定照 Irwin 的方法校正 OPAL 資料（改動要記在 `CREDITS.md`）。
- 球體分段 64×32（`scene/constants.ts` 的 `SPHERE_SEGMENTS`，行星與太陽共用）。地球在 3R 時畫面半徑約 485 px，輪廓的弦高 R(1 − cos(θ/2)) 在 32×16 約 2.3 px、看得出稜角，64×32 約 0.6 px。每顆 2145 個頂點，不需要 LOD。

**土星環**

- 貼圖是 Solar System Scope 的 `2k_saturn_ring_alpha.png`（2048×125，RGBA），由左到右對應內緣到外緣，縫隙靠 alpha 透明。涵蓋半徑 74,500–140,220 km（C 環內緣到 F 環），由貼圖反推：卡西尼環縫 117,580–122,170 km 落在寬度的 0.67–0.71。數值放在 `SATURN_RING_KM`。
- `RingGeometry` 內建的 UV 把圓盤投影到正方形，條狀貼圖會被拉歪。`applyRadialUvs` 改寫成 u = (r − inner) / (outer − inner)、v = 0.5，並 clamp 到 [0, 1]：position 存成 float32，內緣頂點的半徑會比 inner 小約 1e-8。
- 環掛在土星 mesh 底下，跟著土星的極軸一起傾斜，點到環也會聚焦土星；半徑同樣乘上 `radiusScale`。`RING_FLAT` 把環從 XY 平面轉到 local XZ（赤道面）。geometry 是用 prop 傳進去的，R3F 不會自動 dispose，由 effect cleanup 處理。
- 材質用 `meshBasicMaterial`（`DoubleSide`、`transparent`）。`meshStandardMaterial` 依法線打光，背面全暗；土星在春秋分前後（最近一次是 2025 年）陽光幾乎平貼環面掠過，正面也暗。改用不受光照的材質，土星投在環上的影子另用 shader 補（見下）。
- 環投在土星上的影子：`SaturnMaterial` 用 `onBeforeCompile` 改 `meshStandardMaterial`。在土星的 local frame 裡算（中心在原點、環面 y = 0），vertex shader 把太陽（世界原點）轉進 local frame，不用每幀跑 JS。fragment 從表面點往太陽走，t = −p.y / d.y 落在 (0, 1] 就在環面相交，交點半徑落在環內時，取環貼圖在 u = (r − inner) / (outer − inner) 的 alpha，`directDiffuse` 與 `directSpecular` 乘上 1 − alpha；環境光不動，影子跟夜面一致。同一套幾何的 TS 版是 `ringPlaneCrossing`，由測試固定。
  - `onBeforeCompile` 只在建 program 時執行，換比例時用 `key={radiusScale}` 重建材質，新的環半徑才會進 uniform。
  - GLSL 放在 `scene/shaders/*.glsl`，用 Vite 的 `?raw` 載入，不加套件；檔名照 three 的 chunk 慣例，`_pars_` 是宣告，另一個是 main 裡的程式。目的是編輯時有語法高亮，片段本身引用 three 的 `reflectedLight`、`transformed`，單獨丟給 GLSL 驗證器仍會報錯。
  - `inject` 取代字串 `.replace`：找不到錨點（three 升版改了 chunk 名稱）就丟錯，不會靜靜少掉影子。
  - 驗證：2026-12-13（環面太陽仰角 B′ = −8.76°）影子是北半球赤道附近的一條帶，中間有卡西尼環縫的亮線；2017-05-24（+26.7°）落在南半球、寬很多，極區附近又亮起來（R·cot 26.7° ≈ 1.99R，正好是卡西尼環縫）。兩種比例一樣。
- 土星投在環上的影子：`RingMaterial` 同樣用 `onBeforeCompile`，和 `SaturnMaterial` 共用把太陽轉進 local frame 的 vertex chunk（`sun_local_*`）：環的 local frame 原點也是土星中心，球體對旋轉不變。fragment 求環上的點往太陽的射線離土星中心最近的距離 d（t = −p·d / d·d），`outgoingLight` 乘上 `mix(夜面亮度, 1, smoothstep(R − w, R + w, d))`。同一套幾何的 TS 版是 `sunRayClosestApproach`。
  - t 夾到 0 而不用 if：`fwidth` 在相鄰像素可能不走的分支裡沒有定義。夾到 0 後，太陽那一側的點 d = |p|，大於環內緣，自然是亮的。
  - 邊緣寬度 w = max(t × 太陽真實半徑, fwidth(d))。前者是半影的半寬（小角度近似），約 0.07% R（約 40 km），實際上是硬邊；`fwidth` 保留至少一個像素的反鋸齒。
  - 影子亮度 `AMBIENT_INTENSITY / π`：three r187 的夜面是環境光 irradiance × albedo / π，環不受光照，乘上這個比例就和夜面同一個光照程度。環的 albedo 比土星低，ACES tone mapping 的趾部又把極暗的值壓到 0，畫面上環的影子（8-bit 約 0–1）比土星夜面（約 4–6）黑；照 three 的 ACES 公式換算，兩者在 tone mapping 前是同一個比例。
  - 驗證：2026-12-13 從土星背光側看，環上是一條兩邊平行的暗帶，邊緣只有一個過渡像素；兩種比例一樣。
- 環的 `Suspense` fallback 是 `null`：聚焦只看土星本體，環等貼圖載完再出現即可。
- 待辦：出現第二顆有環的行星時，再泛化成 `RINGS` 設定表與 `<PlanetRing id>`。

**自轉軸傾角**

- 資料用 IAU WGCCRE 2015 報告（Archinal et al. 2018）各天體北極的赤經 α₀、赤緯 δ₀，放在 `POLES`。只給傾角（例如地球 23.44°）決定不了傾斜的方向，季節會錯；IAU 的極軸連方向都對，自轉的 W 也是同一套定義。
- 固定在 J2000：不算世紀變化率（1800–2050 年內極軸最多移動約 0.5°），週期項代入 T = 0 的值。火星的週期項很大，忽略會差 1.3°。
- IAU 的「北極」是位在不變平面北側的那一極。金星與天王星因此是 2.6° 與 82.2° 加上逆向自轉，而不是 Fact Sheet 的 177.4° 與 97.8°。
- `astro/poles.ts` 的 `bodyAxes` 算出極軸 pole 與節點 node（天體赤道往北穿過地球赤道之處，位於 α₀ + 90°），再繞 X 轉 −ε（`OBLIQUITY_J2000_DEG`）從赤道座標換到黃道座標。`scene/orientation.ts` 的 `bodyQuaternion` 用 `makeBasis(node, pole, node × pole)` 組出 mesh 的旋轉，取代原本的 `POLE_UP`（它是 node = X、pole = Z 時的特例）。自轉只要再繞 local Y 轉 W。
- 太陽一起傾斜（7.25°）；土星環掛在土星 mesh 底下，自動跟著傾斜。
- 測試用 JPL 軌道根數的 I、Ω 算出軌道法線，與 NASA Fact Sheet 的傾角比對，容差 0.05°；另檢查單位長度、node 與 pole 垂直、node 落在地球赤道上。季節方向手動驗算過：地球北極與太陽方向的夾角在 6 月與 12 月至日分別是 66.6° 與 113.4°。

**自轉**

- 本初子午線角 W = W₀ + Ẇ·d（d 為距 J2000 的日數），同一份 IAU 報告，放在 `SPIN`；`rotationAngle` 把 W 換到 [0, 360)。只取線性項，週期項最多 0.5°（海王星）。速率為負代表逆向自轉（金星、天王星）。
- 海王星用 Karkoschka 測得的 15.97 h，不是 Fact Sheet 的 16.11 h（Voyager）。其餘行星換算成週期後與 Fact Sheet 一致。
- 場景時間是 UTC，IAU 要的是 TDB，差 69 秒只讓地球多轉 0.3°，不處理。
- `SphereGeometry` 的貼圖中線（u = 0.5）在 local +X，也就是 node 的方向，所以 `applySpin` 寫入 tilt × 繞 local Y 轉 W，本初子午線就落在 IAU 定義的位置；順序反過來會變成繞黃道的 Y 軸轉。每幀呼叫，共用一個 scratch 四元數。
- 行星在 `place()` 裡和位置一起更新，傾角改成模組層的 `TILT` 表，`place` 不讀 render 期間的值；太陽另用 `useFrame`。土星環跟著土星轉，貼圖是同心圓，看不出差別。
- 高倍速播放時每幀轉超過半圈，會看到亂跳或反轉（車輪效應）。目前照實轉，自轉角一律由 JD 決定；之後真的影響觀看再處理。
- 測試：W 在 J2000 等於 W₀、範圍在 [0, 360)、金星與天王星往回轉（取 0.1 天，讓單步轉角小於 180°）。獨立檢查：任一天 UTC 12:00 格林威治在地球赤道面上朝向太陽、00:00 背對太陽，差距在均時差以內（最大約 4.1°，加上 W₀ 模型誤差）。`applySpin` 搭配 `bodyQuaternion` 把 local +X 轉到 cos W · node + sin W · (pole × node)，鎖住自轉方向。
- 瀏覽器確認：16:11 UTC 聚焦地球時，向陽面中央是南美洲（太陽直射約西經 61°）。
- 限制：只有地球、火星、水星的貼圖經度對得上 W。氣體巨行星的 W 依磁場或電波週期而定，雲帶會相對漂移；金星貼圖是雲層。這幾顆的貼圖朝向只是示意。

## 第二階段設計：衛星

第一批是月球與伽利略衛星（埃歐、歐羅巴、甘尼米德、卡利斯多），畫成光點；小天體與探測器之後再做。依序做完並驗證一步，才進下一步：

1. 步長實驗：決定內插步長與資料範圍（見「資料量」）。
2. `astro/hermite.ts`：三次 Hermite 內插，純函式，單元測試固定。
3. `scripts/fetch-ephemeris.ts`：抓月球資料，寫成 `public/ephemeris/moon.json` 與 `public/ephemeris/moon/*.bin`。解析與切檔是 `scripts/horizonsVectors.ts` 的純函式，有單元測試。資料提交進 repo：部署不依賴 Horizons 是否正常，伽利略衛星做完約 33 MB，只增加一次。
4. 場景：行星改成 group 包 mesh 與衛星系統，月球光點掛上去，地球移回真實中心。
5. 伽利略衛星。
6. 衛星的標籤、聚焦與資訊面板（見下方「聚焦與標籤」）。

**示意比例下的衛星系統**

軌道半徑換成母行星半徑：月球 60.3 R⊕，埃歐 6.0、歐羅巴 9.6、甘尼米德 15.3、卡利斯多 26.9 R♃。示意比例把行星放大約 1000 倍，五顆衛星都會落在母行星裡面；衛星距離跟著放大 1000 倍也不行，月球會離地球 2.57 AU。這是空間上的衝突，只把行星拆成「定位」與「縮放」兩層解決不了。

做法（方案 C）：行星本體一組，衛星與衛星軌道另一組，各自縮放。

- 行星 group 只有位置；底下的 mesh 負責自轉、`radiusScale` 與最小畫面尺寸；衛星系統 group 是 mesh 的兄弟節點，自己有縮放倍率 k。
- 同一個系統的衛星距離都乘上同一個 k，衛星之間的距離比例與方向保持真實：從地球看伽利略衛星的排列、衛星相對太陽的方位都對。不真實的只有衛星離母行星的距離，與行星放大同屬示意，介面已標示「非真實比例」。
- k 讓最內側的衛星落在放大後行星半徑的 1.5 倍：k = 1.5 × radiusScale × R / a_最內側。1.5 是呈現用的參數，不是科學計算，放進 Leva 與「行星放大」一起調。真實比例下 k = 1。
- 以預設的 ×1000 估算：地球系統 k ≈ 25，月球離地球 1.5 個放大後半徑（0.064 AU）；木星系統 k ≈ 249，埃歐在 1.5 個放大後半徑，卡利斯多在 6.7 個（3.13 AU）。
- 卡利斯多會延伸到離木星 3 AU，全景時會蓋過其他行星的軌道。示意比例下只有聚焦中的行星顯示衛星系統。
- 兩種比例都只在聚焦行星或它的衛星時顯示該衛星系統。全景照舊，真實比例仍不套用最小畫面尺寸。

**中心與座標**

- 母行星的位置來自 JPL 近似根數，描述的是系統質心：地球是地月質心（EMB），木星是木星系統質心。衛星以同一個質心為中心抓（`CENTER='500@3'`、`'500@5'`），掛在行星 group 底下時才對得上。
- 地球本體不在 EMB 上，月球的質量讓兩者相距約 4,670 km（0.73 R⊕），真實比例聚焦地球時看得出來。地球相對 EMB 的位置是 −r☾ / EMRAT，r☾ 是月球相對 EMB 的向量，EMRAT 是地月質量比，取 JPL 星曆的公布值 81.30056907。這個式子只用質心定義，不另外做物理近似。
- 木星本體與系統質心的距離是衛星質量造成的。實測（Horizons，2026 全年每日一筆）最大 219 km，約木星半徑的 0.3%，直接把木星畫在質心上。
- 資訊面板的行星座標維持系統質心：地球本體與 EMB 差約 0.00003 AU，小於顯示的位數。衛星的日心座標是母行星質心加上衛星位移，所以帶著母行星近似根數的誤差：2026-12 木星質心的 r 與 Horizons 差 0.0021 AU，木衛一同樣差 0.0021 AU，木衛一相對木星的位移本身與 Horizons 一致。場景中衛星掛在母行星底下，不受這個誤差影響。

**時間**

場景的 JD 是 UTC，Horizons 預設 TDB，相差約 69 秒。行星可以忽略，衛星不行：埃歐 1.77 天繞一圈，69 秒走約 1,200 km；月球約 70 km。抓資料時用 `TIME_TYPE='UT'`，取樣時刻直接是 UT 的 JD（欄名 `JDUT`），前端不必換算。已確認向量表接受這個設定。Horizons 註明：1962 年以前是 UT1；尚未公布閏秒的未來日期標成「UT~」，換算是預估值。

**資料量**

- 每筆取樣是 x、y、z、vx、vy、vz 六個 float64，48 bytes。整段時間軸（1800–2050，約 91,700 天）的大小：

| 步長    | 每顆衛星（原始） | base64  |
| ------- | ---------------- | ------- |
| 1 天    | 4.4 MB           | 5.9 MB  |
| 0.5 天  | 8.8 MB           | 11.7 MB |
| 0.25 天 | 17.6 MB          | 23.5 MB |
| 1 小時  | 106 MB           | 141 MB  |

- 步長實驗（2026 全年，每小時一筆當基準，改用較粗的取樣做 Hermite 內插，取最大位置誤差）。門檻是真實比例聚焦母行星時的 1 px：地球約 36 km、木星約 390 km（715 px 高的視窗，`FOCUS_FILL = 0.5`）。示意比例下衛星距離乘 k、行星乘 radiusScale，誤差在畫面上更小，門檻以真實比例為準。

| 步長     | 月球     | 埃歐         | 歐羅巴     | 甘尼米德  | 卡利斯多 |
| -------- | -------- | ------------ | ---------- | --------- | -------- |
| 2 天     | 79 km    | 1,109,068 km | 229,703 km | 25,677 km | 1,652 km |
| 1 天     | 5.0 km   | 143,301 km   | 17,331 km  | 1,670 km  | 104 km   |
| 0.5 天   | 0.31 km  | 10,660 km    | 1,137 km   | 106 km    | 6.5 km   |
| 0.25 天  | 0.020 km | 696 km       | 72 km      | 6.6 km    | 0.41 km  |
| 0.125 天 | 0.001 km | 35 km        | 3.6 km     | 0.33 km   | 0.020 km |

- 每顆取門檻內最大的步長：月球 1 天、埃歐 0.125 天（3 小時）、歐羅巴 0.25 天、甘尼米德 0.5 天、卡利斯多 1 天，伽利略衛星的誤差是門檻的 1/11 到 1/4。誤差約與步長的四次方成正比（步長減半，誤差縮小約 15–20 倍），所以週期越長步長可以越大；四顆的週期約是 1 : 2 : 4 : 9.4，步長正好跟著加倍。滾輪拉到最近（1.2 R♃）時每像素約 67 km，歐羅巴、甘尼米德、卡利斯多的誤差約 1–1.6 px，光點直徑 4 px，看不出來。
- Horizons 在 1800-01-01 與 2050-12-31 都有四顆的資料。
- 依上面的步長，整段時間軸（float64）月球 4.4 MB、埃歐 35 MB，伽利略衛星合計約 66 MB。一次載入太大，打算：
  - 改存 float32 的二進位檔：位置是相對母行星系統質心的 km，埃歐約 42 萬 km，float32 的解析度約 0.03 km；最遠的卡利斯多約 190 萬 km，解析度 0.125 km，都遠小於門檻。大小減半。
  - 按十年切檔，依目前 JD 載入所在與相鄰的檔案：埃歐每十年約 0.7 MB。
  - 範圍維持 1800–2050，和時間軸一致。
- 檔案在需要顯示時才 `fetch`（路徑走 `BASE_URL`），不打包進 JS。讀進來後在邊界檢查格式（id、中心、時間類型、起點、步長、筆數），之後的程式信任型別。等距取樣，索引用 floor((jd − start) / step) 直接算，不用二分搜尋。

**聚焦與標籤**

- 衛星與行星同屬 `Body`，標籤、Leva 的聚焦選單、資訊面板都直接包含衛星。名稱用木衛一到木衛四，與中文維基百科條目相同。
- 衛星標籤跟著光點：衛星系統隱藏或資料還沒載入時，標籤也不顯示（`isRendered` 檢查光點與所有祖先）。光點太小不接受點擊，聚焦衛星靠標籤。
- 聚焦衛星：衛星只是光點，所以鏡頭跟著衛星，距離取「衛星軌道半長軸 + 母行星半徑」，母行星留在畫面中；用半長軸而不是當下的距離，資料載入前也能正確取景（見「URL 分享」）。之後衛星換成有貼圖的球體，再改成特寫。
- 真實比例聚焦有衛星的行星：框住最外側衛星的軌道（半長軸），地球框住月球軌道、木星框住卡利斯多，一聚焦就看得到衛星的真實距離；行星本體只剩幾個像素，用滾輪拉近。示意比例照舊框住行星本體。
- 已知限制：木星系統接近側視時，衛星與木星的標籤會疊在一起。

**場景結構**

- `Planet` 改成 group（只有位置）包住 mesh（自轉、放大）與衛星系統 group（倍率 k）。衛星不掛在 mesh 底下，才不會跟著自轉與放大。`CameraRig` 照舊用 mesh 的名稱找聚焦對象。
- 地球相對 EMB 的位移也乘上 k，和月球一致，質心關係在兩種比例下都成立。
- 光點用 `THREE.Points`、`sizeAttenuation: false`，固定像素大小，有深度測試，被行星擋住時不畫。
- 衛星系統隱藏時仍每幀取樣，因為地球的位移靠月球位置。檔案載入前月球不畫、地球回到 EMB；載入當前的檔案後，順便預抓前後各一檔。

## 第二階段設計：小天體

第一批是冥王星、穀神星、哈雷彗星，畫成光點，與衛星相同。依序做完並驗證一步，才進下一步：

1. Horizons 紀錄與步長實驗（見下方「資料」）。
2. `scripts/fetch-ephemeris.ts`：`BODIES` 加上三顆，中心是太陽；哈雷依時段換軌道解。
3. 場景：光點、標籤、聚焦、資訊面板。
4. 軌道線：由狀態向量算密切橢圓。

**資料**

- 冥王星用冥王星系統質心（`9`）：冥王星本體（`999`）的星曆從 1800-01-02 才開始，差兩天蓋不到時間軸起點；質心與本體相距約 2,100 km，光點看不出來。穀神星是 `1;`。
- 哈雷彗星在 Horizons 是每次回歸各一組軌道解，時間軸內用三組：`90000028`（1835 年回歸）、`90000029`（1910）、`90000030`（1986，曆元 1968）。在遠日點附近的切檔邊界換下一組：JD 2404064.0（1870-01-01 12:00 UT）與 JD 2433284.0（1950-01-02 12:00 UT）。實測相鄰兩組在這兩個時刻差約 72 萬與 70 萬 km；聚焦哈雷時 1 px 約 2,800 萬 km（見「聚焦」），跳動約 0.03 px。每個檔案只用一組軌道解，所以換解的邊界上，前一檔最後一筆與下一檔第一筆不相等，這是唯一的例外。
- 步長實驗（每小時一筆當基準，改用較粗的取樣做 Hermite 內插，取最大位置誤差）：

| 步長   | 哈雷（1986 近日點前後，0.587 AU） | 穀神星（2026） | 冥王星（2026） |
| ------ | --------------------------------- | -------------- | -------------- |
| 2.5 天 | 74 km                             | 0 km           | 0 km           |
| 5 天   | 1,176 km                          | 0 km           | 0 km           |
| 25 天  | 540,270 km                        | 126 km         | 1 km           |

- 步長必須整除時間軸的 91,675 天（= 25 × 3,667），`planChunks` 才排得進格點，所以沒有 4 天、32 天這類選項。
- 門檻 500 km：位置是日心的 km，存成 float32 時，冥王星（最遠約 49 AU）與哈雷遠日點（約 35 AU）的解析度是 512 km，內插誤差再小也看不出差別。聚焦時太陽在畫面中，1 px 至少約 47 萬 km（哈雷在近日點），門檻遠在 1 px 以下。
- 取門檻內最大的步長：哈雷 2.5 天、穀神星與冥王星 25 天。整段時間軸哈雷約 0.9 MB、另兩顆各約 0.09 MB。

**顯示與聚焦**

- 小天體與行星一樣，全景與兩種比例都顯示，標籤也一直在；光點 4 px，與衛星相同。名稱用冥王星、穀神星、哈雷彗星，與中文維基百科條目相同。
- 聚焦：光點沒有球體可框，比照衛星「母行星留在畫面中」，把太陽當母體，取景半徑是「到太陽的距離 + 太陽半徑」。一聚焦就看得出它在太陽系的哪裡，再用滾輪拉近。冥王星約 35 AU，接近全景的尺度。
- 到太陽的距離沒有固定值可代替（哈雷 0.59–35 AU），而從分享連結開啟時資料還沒載入、光點還在太陽上，所以飛行途中每幀重算取景，資料一到就改飛向正確的距離。資料比飛行（約 1 秒）還晚到時，鏡頭會停在太陽的取景，之後跟著光點移過去，距離不再調整。
- 驗證（2026-12-16）：1986-02-09 的哈雷 r = 0.5872 AU、λ 307.47°、β 16.60°，2026-12-16 的冥王星 r = 35.6631 AU、穀神星 r = 2.6188 AU，λ、β、r 都與 Horizons 到顯示的位數一致。從連結直接聚焦哈雷、冥王星（真實比例）、穀神星，光點在畫面中央、太陽在畫面內。
- 資訊面板的座標直接是資料本身（日心），不像衛星要加上母行星位置，沒有近似根數的誤差。

**軌道線**

- 用當下的位置與速度，以太陽的 GM 算二體軌道根數（密切根數），畫一整圈橢圓，與行星一致；任何時刻都畫得出來。哈雷近日點附近受行星攝動，橢圓會隨時間些微改變。
- 換算是標準的狀態向量轉軌道根數（`astro/osculating.ts` 的 `stateToElement`），輸出與 JPL 近似根數同一個形狀（a、e、I、L、ϖ、Ω），由 `kepler.ts` 的 `orbitPointsOf` 畫，和行星共用同一段程式。
- 速度取 Hermite 內插式的導數（`cubicHermiteVelocity`），與內插的位置完全一致；另外內插速度會和位置對不上，畫出的橢圓不會正好通過光點。
- 每幀重算，與行星的軌道線相同：三條線各 258 點，成本與行星同級。
- GM：Horizons 對小天體紀錄（穀神星、哈雷）只用太陽的 GM，對冥王星（主要天體）用太陽加冥王星系統的 GM，兩者差 7×10⁻⁹，畫在場景裡看不出，場景一律用太陽的 GM。測試各案例用 Horizons 實際用的 GM。
- 測試基準：`tests/fixtures/horizons-small-body-elements.json`，同一時刻（TDB）的狀態向量與 ELEMENTS 輸出：穀神星、冥王星、哈雷（2026-12-16），以及哈雷 1986-02-09 近日點（轉彎最急，I ≈ 162° 是逆行軌道）。
- 驗證（2026-12-16，暫用標準算法實作）：四個案例 L 與 Horizons 差 < 1e-6°；場景中三條軌道線都通過光點（最近的頂點 ≤ 1e-7 AU，float32 頂點的精度），哈雷近日點 0.587 AU、遠日點 35.3 AU。

## 第二階段設計：探測器

第一批是 Voyager 1、Voyager 2、New Horizons，畫成光點，加上「已走過的路徑」（從發射畫到當下，播放時跟著長、倒轉時縮回）。依序做完並驗證一步，才進下一步：

1. Horizons 紀錄、飛掠對齊與步長實驗（見下方「資料」）。
2. `scripts/fetch-ephemeris.ts`：資料段可以有自己的起訖，抓三個探測器的巡航段與發射、飛掠時段。
3. 場景：光點、標籤、聚焦、資訊面板；發射前與資料結束後不顯示；發射與飛掠時段掛在行星上。
4. 已走過的路徑。

**資料**

- Horizons 紀錄：Voyager 1 `-31`（1977-09-05 起）、Voyager 2 `-32`（1977-08-20 起）、New Horizons `-98`（2006-01-19 起）。Voyager 兩艘的預測資料涵蓋到 2050-12-31；New Horizons 到 2049-12-31 23:58 UT 為止，之後不顯示。
- 密切橢圓不適用：每次飛掠，軌道都劇烈改變。

**飛掠對齊**

- 行星位置來自 JPL 近似根數，飛掠時這個誤差比探測器到行星的距離還大（實測，最近點時刻）：

| 飛掠                      | 最近距離（到系統質心） | 近似行星的位置誤差 |
| ------------------------- | ---------------------- | ------------------ |
| Voyager 1 木星 1979-03    | 348,405 km             | 98,999 km          |
| Voyager 1 土星 1980-11    | 184,032 km             | 1,605,958 km       |
| Voyager 2 木星 1979-07    | 721,255 km             | 150,513 km         |
| Voyager 2 土星 1981-08    | 160,889 km             | 1,651,647 km       |
| Voyager 2 天王星 1986-01  | 107,136 km             | 1,093,142 km       |
| Voyager 2 海王星 1989-08  | 29,280 km              | 475,786 km         |
| New Horizons 木星 2007-02 | 2,304,686 km           | 1,016,710 km       |

- 直接畫日心位置的話，真實比例聚焦土星時 Voyager 會從約 160 萬 km 外經過。
- 做法：飛掠前後各 30 天，另抓探測器相對行星系統質心的資料，畫在「近似行星 + 相對位移」上，與衛星相同。發射也一樣：近似地月質心差 6,000–11,000 km，而探測器一開始離地月質心只有 8,000–12,000 km，所以發射後 30 天相對地月質心（`500@3`）。
- 時段內外平滑過渡：顯示位置 = (1 − w) × 日心位置 + w × (近似行星 + 相對位移)。離最近點 10 天內 w = 1，10–29 天之間線性降到 0（發射段是發射後 10–29 天）。停在第 29 天而不是 30 天：`alignRange` 會把抓取的時段往內削掉最多一個粗步長（6 小時），權重必須在資料內歸零。近似行星誤差最大約 165 萬 km，分 20 天補齊，約是探測器速度（每天 130 萬 km 以上）的 6%。離最近點 10 天時，探測器已在 900 萬–1,700 萬 km 外。
- 冥王星不需要：場景的冥王星本身是 Horizons 資料，沒有近似誤差。
- 示意比例下行星放大約 1000 倍，飛掠的路徑會穿過放大的行星。衛星的倍率 k 不適用，因為探測器的距離沒有上限：10 天後的 1,000 萬 km 乘上 k 會變成十幾 AU。做法見下方「場景」。

**場景（步驟 3）**

- 取樣：`scene/probePosition.ts` 的 `sampleProbe` 依權重混合巡航段（日心）與「近似行星 + 相對位移」，相對位移在細層涵蓋的時間取細層，其餘取粗層。權重為 0 的樣本不讀，所以發射後到巡航資料開始前（最多 5 天）仍有位置。需要的樣本缺少就隱藏：發射前、資料結束後、檔案載入中，與衛星相同。
- `createSampler` 在檔案的取樣範圍外回傳 false，不再丟錯：時段檔只涵蓋自己的時段。
- 示意比例（2026-12-17 決定）：探測器的光點不做深度測試，永遠畫在行星上面。用 ×1000 實測，探測器在放大行星內的時間：

| 飛掠               | 放大後半徑        | 在球體內                        |
| ------------------ | ----------------- | ------------------------------- |
| 木星、土星（三艘） | 5,800–7,000 萬 km | 整個 ±30 天時段，時段結束仍在內 |
| 天王星、海王星     | 約 2,500 萬 km    | 34–40 天                        |
| 地球（發射）       | 640 萬 km         | 6–7 天                          |

只在時段內把相對位移往外推也不行：時段結束回到日心位置時，探測器仍在球體內。所以改成畫在最上層；代價是該被行星擋住時也看得到。真實比例不受影響，探測器不會進到行星裡。

- 聚焦（2026-12-17 決定）：發射或飛掠時段內（權重 > 0），取景是探測器到該行星的距離加上行星半徑，行星留在畫面裡；其餘時間同小天體，框探測器到太陽的距離加上太陽半徑。
- 名稱：航海家1號、航海家2號、新視野號。維基百科以這三個名稱都會轉到正確條目（旅行者1号、旅行者2号、新视野号，以 zh-tw 顯示）。

**已走過的路徑（步驟 4）**

- 三艘的路徑一直顯示，統一一個藍色（`PROBE_PATH_COLOR`），比灰色軌道亮（2026-12-17 決定）。與光點相同，畫在最上層。藍色也留了餘地：之後聚焦目標的軌道或路徑可以改成黃色標示。
- 路徑的點：`astro/probes.ts` 的 `pathTimes` 排出時刻，巡航每 5 天，發射與飛掠時段內每 6 小時，最近點（發射後）1 天內每 10 分鐘；與抓取的步長相同（步長常數移到 `probes.ts`，腳本與場景共用）。從 `first` + 10 分鐘開始：資料往內對齊到 `first` 之後的第一個 10 分鐘格點，`first` 本身沒有樣本。
- 每個點的位置以 `sampleProbe` 算，和光點同一套混合；檔案載入一個就往後多算一段。每幀畫到現在為止的點，最後一段接到光點的位置，所以播放時變長、倒轉時縮短。
- 精度：Voyager 1 在 165 AU 外，float32 的世界座標誤差約 1,000 km，拉近時會抖。頂點改存相對錨點的位移（同 `OrbitLine` 以行星為原點），錨點設在探測器的位置；探測器離錨點超過 0.1 AU 才全部重寫，0.1 AU 內的位移精度約 1 km。平時每幀只更新頭端那一段。

**抓取**

- 抓取的單位從「天體」改成「資料段」（`Track`）：名稱、指令、中心、步長，加上自己的起訖 JD。衛星與小天體的資料段是整段時間軸，行為不變。
- 探測器的資料集中在 `astro/probes.ts`：Horizons 指令、資料起訖、每次發射與飛掠的行星與時刻（最近點以每 5 分鐘一筆找出）。這個檔案沒有 import，腳本在 node 下直接載入，之後場景也用同一份。
- `scripts/probeTracks.ts` 的 `probeTracks` 把一個探測器展開成資料段：巡航段 `<probe>`；每次發射或飛掠兩層，`<probe>-<planet>`（每 6 小時）與 `<probe>-<planet>-fine`（每 10 分鐘）。
- 每段的起訖由 `alignRange` 往內對齊到步長的格點（以時間軸起點為原點），`planChunks` 才接受。資料起點是 Horizons 公布的 TDB 時刻，比 UT 晚約 1 分鐘，往內對齊後不影響。
- `pnpm ephemeris voyager1` 抓這個探測器的所有資料段（名稱相同或以 `voyager1-` 開頭）。

**與 NASA's Eyes 的比較（推論，未證實）**

- 推論 NASA's Eyes on the Solar System 的位置來自預先算好的星曆資料，不是即時的物理模擬。2026-12-17 沒找到 Eyes 本身說明做法的文件，以下是依據：
  - JPL 的軌跡資料標準是 SPICE：SPK kernel 把行星、衛星、探測器的軌跡存成時間的函數，程式讀檔後內插（[NAIF SPICE 概覽](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/Tutorials/pdf/individual_docs/03_spice_overview.pdf)）。NAIF 自己的視覺化工具 Cosmographia 直接讀 SPICE kernel（[Cosmographia](https://naif.jpl.nasa.gov/naif/cosmographia_details.html)）。Eyes 出自 JPL，用同一套資料最合理，但沒有證實。
  - 探測器的軌跡包含修正機動，光靠重力模擬算不出真實路徑。
  - 本專案實測到的跳點（Voyager 1 在 1981-01-01 00:00 跳 65,177 km）是兩段軌道測定結果在整點交接時接不上，物理模擬不會有這種跳點。Horizons 給的是拼接的測定資料。
- 「資料」與「模擬」的界線不清楚：DE440 等行星星曆本身是 n 體數值積分，再對觀測擬合參數；資料是 JPL 事先算好、對過觀測的模擬，前端只內插。未來的位置（例如 Voyager 到 2050 年）標為預測，也是模擬。
- 與本專案的差別：衛星、小天體、探測器同樣是預抓 Horizons 資料再內插；只有行星用 JPL 克卜勒近似公式，這就是飛掠對不齊的原因。行星也改用 DE 星曆的話，所有天體天然一致（這次沒選的方案）；目前的「時段內相對行星」是在局部把探測器對齊到近似行星。

**步長**

- 門檻：巡航段沿用小天體的 500 km（float32 在 50–170 AU 的解析度是 512–2,048 km）；發射與飛掠時段 10 km（真實比例拉到 1.2 R 時，海王星每像素約 30 km）。
- 巡航（日心，每 0.5 天一筆當基準，略過發射後與飛掠前後 30 天）：

| 步長   | Voyager 1 | Voyager 2 | New Horizons |
| ------ | --------- | --------- | ------------ |
| 2.5 天 | 58,235 km | 308 km    | 4,227 km     |
| 5 天   | 33,071 km | 348 km    | 2,364 km     |
| 25 天  | 36,276 km | 16,610 km | 12,718 km    |

- 超過 500 km 的地方幾乎都是 Horizons 資料本身的跳點，換多細的步長都一樣：Voyager 1 在 1981-01-01 00:00 位置跳了 65,177 km（每分鐘一筆，相鄰兩筆與速度對不上），New Horizons 在 2021-09-30 約 2,400 km、2006-12-31 約 1,000 km，Voyager 1 在 1979-04-09 約 1,300 km。跳點在 10–51 AU 外，聚焦探測器時 1 px 是數百萬 km，看不出來。New Horizons 掠過冥王星時 5 天步長差 522 km，冥王星只畫成光點，也看不出來。
- 25 天在發射後的頭幾個月不夠（離太陽近、轉彎急），所以巡航段用 5 天：每艘約 5,350 筆、128 KB。
- 飛掠時段（相對行星質心）。最近點前後 1 小時最難：海王星 10 分鐘 5 km、30 分鐘 176 km；其他飛掠 30 分鐘都在 10 km 內。離最近點 1 天以上，6 小時的步長就在 20 km 內（跳點除外：Voyager 2 海王星後第 4 天約 6,700 km）。所以分兩層：最近點前後 1 天每 10 分鐘（289 筆），前後 30 天每 6 小時（241 筆）；兩層都涵蓋時取細的那層。
- 發射段（相對地月質心）：第一個小時 10 分鐘差 7 km、30 分鐘差 149 km；1 天後 6 小時差 19 km。同樣分兩層：發射後 1 天每 10 分鐘、30 天每 6 小時。
- 合計約 0.46 MB：巡航段 Voyager 各 128 KB、New Horizons 77 KB，十個時段（七次飛掠、三次發射）各兩層共 127 KB。時段都比十年短，各一個檔案；巡航段照十年切檔。

## 技術架構

架構分成四層：DOM 介面只改 Zustand store；`astro/` 是不依賴 React 與 three 的純函式；R3F 場景在 `useFrame` 內讀 store、呼叫 `astro/`，直接改 mesh，整個播放過程不觸發 React render。

UI 改狀態，R3F 每幀拉狀態算位置；`astro/` 能脫離瀏覽器獨立測試。

**元件樹**

```tsx
<App>
  <Canvas gl={{ logarithmicDepthBuffer: true }} camera={{ near: 1e-6, far: 1e3 }}>
    <DiagonalFov /> {/* 固定對角線視角，換算垂直 fov */}
    <SolarSystemRoot>
      {/* group rotation [-π/2, 0, 0]：黃道座標轉 Y-up */}
      <Sun /> {/* 依 IAU 極軸傾斜與自轉 */}
      <Planet id="earth" /> {/* ×8，place() 寫位置與自轉；材質包 Suspense；土星換材質、掛環 */}
      <OrbitLine id="earth" /> {/* ×8，drei <Line>，頂點以行星為原點 */}
      <SmallBodies /> {/* 穀神星、哈雷、冥王星的光點，日心位置來自星曆 */}
      <ProbePaths /> {/* 探測器已走過的路徑，畫在最上層，頂點相對探測器附近的錨點 */}
      <Probes /> {/* 探測器的光點，畫在最上層；發射與飛掠時段混合相對行星的資料 */}
    </SolarSystemRoot>
    <CameraRig /> {/* drei <CameraControls>，聚焦飛行、滾輪下限 */}
    <LabelTracker /> {/* useFrame 投影行星位置，直接寫標籤的 style.transform */}
    <TimeTicker /> {/* useFrame 依倍速推進 JD */}
    <StatsGl /> {/* 效能面板，只在開發版 */}
  </Canvas>
  <Labels /> {/* 每個天體一個 DOM 按鈕（`bodies`），在 Canvas 外 */}
  <InfoPanel /> {/* 聚焦天體的名稱、日心座標、維基百科連結 */}
  <Timeline /> <ScaleToggle /> {/* 切換比例，兼標示「非真實比例」 */}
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
            moons.ts  smallBodies.ts  ephemeris.ts  osculating.ts  probes.ts
  state/    store.ts  shareUrl.ts
  scene/    SolarSystemRoot.tsx  Sun.tsx  Planet.tsx  SaturnMaterial.tsx  SaturnRing.tsx  OrbitLine.tsx
            CameraRig.tsx  DiagonalFov.tsx  LabelTracker.tsx  TimeTicker.tsx
            constants.ts  lens.ts  orientation.ts  planetShadow.ts  ringShadow.ts  ringUv.ts  textures.ts
            units.ts  systemScale.ts  MoonSystem.tsx  SmallBodies.tsx  BodyPoint.tsx  ephemerisCache.ts
            visibility.ts  Probes.tsx  probePosition.ts  ProbePaths.tsx
            shaders/  inject.ts  sun_local_*.glsl  ring_shadow_*.glsl  planet_shadow_*.glsl
  ui/       Labels/  Timeline/  ScaleToggle/  ShareButton/  Credits/  InfoPanel/  bodyNames.ts
  styles/   global.css
scripts/    fetch-horizons-fixtures.ts  fetch-ephemeris.ts  horizonsVectors.ts  probeTracks.ts
.github/workflows/  deploy.yml
public/     textures/  ephemeris/  models/
tests/      positions.test.ts  orbit.test.ts  time.test.ts  day.test.ts  store.test.ts
            lens.test.ts  ringShadow.test.ts  ringUv.test.ts  poles.test.ts  orientation.test.ts  units.test.ts
            inject.test.ts  planetShadow.test.ts  frames.test.ts  hermite.test.ts  horizonsVectors.test.ts
            ephemeris.test.ts  systemScale.test.ts  visibility.test.ts  shareUrl.test.ts  osculating.test.ts
            probeTracks.test.ts  probes.test.ts  probePosition.test.ts  fixtures/
```

星曆資料在 `public/ephemeris/`（見「Horizons 預抓管線」）；座標系轉換放進現有的 `astro/frames.ts`。

`astro/` 不 import `three` 或 React，只吃 JD 回傳 `[x, y, z]`，這是精度驗證能寫成單元測試的前提。

**部署**

- GitHub Pages，由 `.github/workflows/deploy.yml` 在推上 `main` 時跑 lint、格式檢查、測試、建置後發布。
- Pages 網址在 `/<repo>/` 底下：workflow 把 `BASE_PATH` 設成 `/${repo}/`，`vite.config.ts` 拿來當 `base`。`index.html` 與打包的資源由 Vite 自動加前綴；程式裡的貼圖路徑走 `textureUrl`（`import.meta.env.BASE_URL`），寫死 `/textures/...` 會在子路徑下 404。
- 在 Windows 的 Git Bash 本機試建時，`/astro-3d/` 會被轉成 `C:/Program Files/Git/astro-3d/`，要加 `MSYS_NO_PATHCONV=1`；CI 在 Linux 上沒有這個問題。
- 貼圖是 CC BY 4.0，頁面底部的 `<Credits>` 標示出處與授權，逐檔對照在 `public/textures/CREDITS.md`。

## 里程碑與時程

以業餘投入估計，約 5 週完成 MVP、8 週完成第一波擴充；每個關卡未過不進下一階段。

關卡 G1 與 G2 先把精度與效能風險排除，功能開發從第 4 週才開始。

**第二階段之後的順序（2026-12-18 排定）**

第二階段在 v0.2.0 完成（2026-12-18），v0.2.1 修正了載入期間路徑拉出的直線。接下來依序：

1. 聚焦高亮：聚焦目標的軌道或路徑改成黃色（`FOCUS_TRACK_COLOR`）。只動現有的軌道與路徑元件，改動最小；路徑選藍色時就留了這個位置。衛星沒有自己的軌道線，聚焦衛星、太陽或全景時不高亮任何線，不拿母行星的軌道代替（2026-12-18 決定）。
2. 拆分 plan.md：把各階段的設計與實驗拆進 `docs/`，單獨一個 commit，不和功能混在一起。排在拉格朗日點之前，新的設計直接寫進拆好的檔案。
3. 拉格朗日點的太空船（JWST、SOHO 等）：資料相對地球、掛在地球底下，做法同探測器的飛掠時段；暈輪軌道不是克卜勒軌道，用 Horizons 取樣，不畫密切橢圓。趁探測器的資料管線還熟。
4. 星空背景：NASA SVS Deep Star Maps 2020（2026-12-14 選定）。座標系有文件（赤道座標），轉一次黃赤交角就對齊黃道。還要讀使用條款、選檔案（EXR 4K 約 34 MB）、決定 EXR 轉 JPG 的曝光，下載前先確認。這是一張背景圖，不是範圍裡不做的恆星星表與星座。
5. 日冕粒子：前置研究最多。線索（PSI MAS 模型的 3D 資料、Baumbach 亮度剖面）都還沒驗證；計算方式沒把握時先找現成素材，所以先確認授權、讀原始文獻，再決定用模型資料或徑向剖面。

## 風險與對策

最大的風險是精度與效能互相拉扯：開對數深度緩衝解決 z-fighting，但會拖慢畫面；兩者都要在第 1 階段就用最小場景驗證。

| 風險                                            | 影響                    | 對策                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| float32 精度不足，近看行星或衛星時抖動          | 聚焦體驗破功            | floating origin；衛星掛在母行星的 group 底下，用相對座標。實測（2026-12-07）：行星 mesh 在真實比例下聚焦地球、海王星均無抖動（three.js 在 CPU 以 float64 算 modelView）；軌道線頂點為 au 級座標，聚焦海王星時拖動會抖，改以行星為原點的相對座標（Line 的 position 放行星位置、頂點減去行星位置，相減在 CPU 以 float64 完成）後不再抖動。目前不需要 floating origin |
| `logarithmicDepthBuffer` 拖慢效能               | 低階裝置掉幀            | 先量 fps；不夠時改為依縮放層級動態調整 near/far。實測（2026-12-12）：開著 log depth，GPU 每幀 p99 ≤ 2.4 ms（見驗收第 3 項），目前不需要                                                                                                                                                                                                                            |
| 在 `useFrame` 內 `setState` 造成每幀 React 重繪 | 卡頓                    | 時間存在 Zustand，`useFrame` 內用 `getState()` 讀，直接改 ref，不觸發 render                                                                                                                                                                                                                                                                                       |
| 座標系混用（黃道 vs 赤道、日心 vs 質心）        | 軌道傾斜約 23.4° 或位移 | 全專案固定日心黃道座標；資料載入時斷言檢查參考平面                                                                                                                                                                                                                                                                                                                 |
| 克卜勒近似超出 1800–2050 年仍被使用             | 位置誤差變大            | 時間軸預設限制在該區間；超出時改用 3000 BC–3000 AD 的根數表並在 UI 標示精度下降                                                                                                                                                                                                                                                                                    |
| drei `<Html>` 標籤各自建立 React root           | 正式版標籤內容消失      | [drei#2867](https://github.com/pmndrs/drei/issues/2867)；修正只進 drei 11 beta。實測（2026-12-09，drei 10.7.9、R3F 9.8.2）：`preview` 初次載入水星標籤為空，Canvas 重掛丟 `NotFoundError`。改用自製標籤：Canvas 外的 DOM 按鈕 `<Labels>`，由 `<LabelTracker>` 在 `useFrame` 投影位置、直接寫 `style.transform`                                                     |
| Horizons 瀏覽器跨域（CORS）不確定               | 前端無法直接呼叫        | 一律在建置時預抓，前端只讀靜態 JSON                                                                                                                                                                                                                                                                                                                                |
| 高解析貼圖過大                                  | 首次載入慢              | 先用 2K 貼圖；用 `Suspense` 先顯示純色球體，貼圖載入後替換                                                                                                                                                                                                                                                                                                         |
| R3F 與 React 主版本不相容                       | 安裝失敗或執行錯誤      | 依 R3F 文件，選用與 React 主版本相符的 R3F 版本，並鎖定 lockfile                                                                                                                                                                                                                                                                                                   |

## 驗收標準

MVP 完成的條件是位置誤差在 JPL 公告範圍內、桌機 60 fps、聚焦地球不抖動。位置驗證寫成 Vitest 單元測試，以 Horizons 向量為基準。

- [x] 測試日期 2000-01-01、2026-12-05、2050-01-01：八大行星的日心黃經 λ、黃緯 φ、距離 ρ 誤差，皆不超過 JPL 誤差表的 3000 BC – 3000 AD 欄（例：火星 λ ≤ 100″、ρ ≤ 30,000 km；木星 λ ≤ 600″、ρ ≤ 1,000,000 km）。1800–2050 欄是典型值而非上限，正確實作在上述日期仍有 7/24 項超出
- [x] 預設開啟時的行星排列與 NASA's Eyes on the Solar System 同日畫面目視一致。實測（2026-12-12）：本場景轉成俯視後，畫面右方為春分點（λ = 0）、行星逆時針公轉；各行星在畫面上相對太陽的角度與 `getPlanetPosition` 算出的日心黃經相差 1–2°（海王星 3.1°、土星 13.3°、天王星 63.5°、地球 79.6°、金星 109.0°、火星 119.5°、木星 136.9°、水星 222.5°）。地球另以 12 月太陽視黃經約 260° 反推約 80° 核對。NASA's Eyes 同日俯視時，把海王星轉到右側對齊，先比類木行星的相對位置，再拉近比類地行星，排列一致
- [x] 桌機 Chrome 全景與聚焦狀態均維持 60 fps（以 drei `<StatsGl />` 或 DevTools 量測）。實測（2026-12-12，`vite preview` 正式版，RTX 3060，DPR 1，畫布 1642×865）：全景暫停、30 與 365 天/秒播放，聚焦地球、土星（透明環），以及真實比例地球 1.2R（地表佔滿畫面），每幀 CPU 平均 1.6–1.9 ms（p99 ≤ 3.4 ms），GPU 平均 0.1–0.9 ms（p99 ≤ 2.4 ms）；最壞約 5.5 ms，遠低於 60 Hz 的 16.7 ms 與 85 Hz 的 11.8 ms。CPU 為暫時包住 `requestAnimationFrame` 量得的 `useFrame` 與送出繪製的時間，GPU 用 `EXT_disjoint_timer_query_webgl2`（`StatsGl` 預設不追蹤 GPU）。不以 fps 判定：同一分頁開靜態文字檔也只有 54.6 fps，幀間隔在 11.8 / 23.6 ms 間交替，上限來自視窗環境（85 Hz 合成、視窗位於 60 Hz 螢幕），不是場景
- [x] 聚焦地球後拉近到地球半徑的 3 倍距離，紋理與邊緣無抖動、無 z-fighting。實測（真實比例，鏡頭距離恰為 3R）：暫停時連續畫面完全相同；30 天/秒播放 20 幀，距離維持 3R ± 1e-13 R，地球中心偏離畫面中央 < 3e-12；無 z-fighting。分段改為 64×32 後輪廓圓滑。滾輪在兩種比例下都停在 1.2R
- [x] 時間軸以 1 天/秒 播放時，React DevTools Profiler 顯示元件不每幀重繪
- [x] 示意 / 真實比例切換後聚焦對象不變，且介面標示目前模式

## 參考資料

**資料與天文**

- [Approximate Positions of the Planets（JPL SSD）](https://ssd.jpl.nasa.gov/planets/approx_pos.html)：克卜勒根數表、計算步驟、誤差表
- [Horizons API 文件](https://ssd-api.jpl.nasa.gov/doc/horizons.html)：VECTORS 參數、JSON 輸出格式（API 版本 1.3，2025 年 6 月）
- [Horizons 手冊](https://ssd.jpl.nasa.gov/horizons/manual.html)與[網頁版介面](https://ssd.jpl.nasa.gov/horizons/app.html)
- [Horizons Lookup API](https://ssd-api.jpl.nasa.gov/doc/horizons_lookup.html)
- [JPL SSD FAQ](https://ssd.jpl.nasa.gov/faq.html)：軌道根數名詞
- [NASA 3D Resources](https://science.nasa.gov/3d-resources/)：貼圖與 GLB 模型

**three.js 與渲染**

- [three.js Object3D 文件](https://threejs.org/docs/pages/Object3D.html)：`DEFAULT_UP` 為 (0,1,0)
- [three.js 論壇：Camera and floating point origin](https://discourse.threejs.org/t/camera-and-floating-point-origin/51486)
- [three.js 論壇：對數深度緩衝的效能代價](https://discourse.threejs.org/t/beware-of-logarithmic-depth-buffer-it-can-degrade-scene-performance/88495)

**R3F 生態系（實作前閱讀）**

- [React Three Fiber 文件](https://r3f.docs.pmnd.rs/)，特別是 Performance pitfalls 一節
- [drei 文件](https://drei.docs.pmnd.rs/)：`CameraControls`、`Line`、`useTexture`、`StatsGl`
- [Zustand 文件](https://zustand.docs.pmnd.rs/)：transient updates 與 `getState()`
- [NASA's Eyes on the Solar System](https://eyes.nasa.gov/apps/solar-system/)：對照結果用
