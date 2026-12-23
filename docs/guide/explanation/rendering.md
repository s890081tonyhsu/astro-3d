# 座標、時間與尺度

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

JPL 公式要求 TDB，與 UTC 相差約 69 秒，對視覺化可忽略，直接以 UTC 代入。

**尺度與精度**

- 單位：1 world unit = 1 AU。km 換到 world 單位統一用 `scene/units.ts` 的 `kmToWorld`；示意比例的放大倍率由呼叫端另外乘上。
- 精度：GPU 只有 float32，地球距離處解析度約十幾公里、海王星處約數百公里。原本規劃 floating origin（每幀把天體位置減去焦點位置），實測不需要：three.js 在 CPU 以 float64 算 modelView，真實比例聚焦行星也不抖。會抖的只有頂點是 au 級座標的軌道線，改成以行星為原點的相對座標後解決（見[風險與對策](../../project/risks.md)）。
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
- 標籤只在天體位於鏡頭後方時藏起來，判斷用相機座標的 z，不用投影後的 z > 1。投影後的 z 在超過 far（1000 au）時也會大於 1：聚焦航海家1號時鏡頭在 1502.7 au 外，光點與路徑照樣畫出來，標籤卻藏起來了（2026-12-22 修正）。推測 GPU 照樣畫的原因是投影矩陣在 GPU 上是 float32：near 1e-6、far 1000 時，`-(f+n)/(f-n)` 捨入成 -1，等於沒有 far 平面。這個推測沒有另外驗證。
- 驗證（715 px 高的視窗）：全景時水星 ×2.89、火星 ×2.24、金星 ×1.22、地球 ×1.17，類木行星維持 1。從全景聚焦水星，最終距離與由真實半徑算出的 `focusDistance` 相同（比值 1.0000），scale 回到 1。

**鏡頭視角**

- 固定對角線視角（預設 65°，Leva 可調），垂直 fov 由視窗長寬比推得。角落的最大拉長倍數固定為 1/cos(32.5°) ≈ 1.19，不隨視窗形狀改變；R3F 預設的垂直 75° 在 16:9 視窗角落約 1.86 倍。
- 聚焦距離由 fov 推得，讓行星佔畫面短邊的一半（`FOCUS_FILL = 0.5`）。
- 全景框住木星遠日點 a(1 + e) ≈ 5.45 au，讓它佔畫面短邊（`OVERVIEW_FILL = 1`），從黃道面上方約 34° 看向太陽。鏡頭距離同樣由 `focusDistance` 推得。開頁時直接定位不做過場，回到全景時以 `setLookAt` 平滑過去。框到海王星（30 au）時內行星會擠在中央約 5% 的區域，所以只框到木星，外行星靠縮放查看。
- 距離只在進入全景時計算，改變視窗大小不會重新取景，以免蓋掉使用者自己的縮放。
- 防止滾輪穿過地表：聚焦時 `minDistance = 1.2R`（`MIN_DISTANCE_RADII`）。1.2R 小於驗收的 3R，near 平面（1e-6 au，約真實地球的 0.023R）也切不到地表。camera-controls 只對使用者的 dolly 與 `dollyTo` 套用 `minDistance`，`setLookAt` 不受限，所以聚焦飛行（包括從真實比例切回示意比例、鏡頭起點在行星內部）不受影響。
- 靠近地表時減速：一格滾輪讓距離 d 乘上 0.95^(−delta · dollySpeed)。每幀設 `dollySpeed = (d − R) / d`，改成讓高度 d − R 按比例縮小，越接近地表移動越少。R 每幀由 `worldRadius(target)` 衍生，不另外快取：`geometry.boundingSphere` 只在為 null 時才計算，切換比例會換一個新的 geometry，值不會過期。回到全景時還原 `minDistance = Number.EPSILON`、`dollySpeed = 1`：全景的目標可以平移離開太陽，距離下限沒有意義。
- 太空船的聚焦距離（2026-12-22 決定）：探測器與拉格朗日點的太空船都框住固定半徑 100 km（`SPACECRAFT_FRAME_KM`），鏡頭停在約 500–850 km 外，依視窗比例而定。在這個距離，連 JWST 都遠小於一個像素，照舊畫成光點。
  - 原因：太空船本來就很小，看不看得到太陽不是重點。原本框住「到太陽的距離」時，鏡頭停在航海家1號約 1500 au 外，超過 far。
  - 不能更近：比 near 平面（約 150 km）近，光點會被裁掉。
  - 要找回太陽系靠的是路徑或軌跡線，所以飛進去時，探測器的鏡頭方向轉到和身後路徑夾 90°（`PATH_VIEW_ANGLE`），並盡量留在原本那一側。從全景聚焦時，鏡頭幾乎在探測器和太陽的連線上，航海家的路徑也接近徑向，不轉的話會正對著線看，線縮成一個點。
  - 身後的方向是現在指向 1 天前位置的單位向量（`scene/probePosition.ts` 的 `directionBehind`），終點方向由 `scene/orientation.ts` 的 `directionAtAngle` 算出，和近看的受光面斜看共用。
  - 從快捷區聚焦時，探測器的資料可能還沒載入，所以飛行中每幀試一次，資料到了才開始轉（`Flight.awaitsPathTurn`）。轉向從起點方向算起，中途才開始也不會跳。
  - 拉格朗日點的太空船不轉：暈輪軌跡本來就和視線接近垂直。
  - 小天體不照這個做法，仍框住太陽，理由見[小天體](small-bodies.md)的「顯示與聚焦」。
  - 滾輪下限 200 km（`SPACECRAFT_MIN_KM`）。原本下限是 `Number.EPSILON`，拉到 150 km 內光點被裁掉；拉到不到 1 m 時標籤會亂跳。航海家1號離原點約 172 au，double 在這裡的間隔約 4 mm，鏡頭位置只能以這個間隔移動，距離越近，投影方向的誤差越大。
- 驗證太空船的聚焦（2026-12-22，716 × 625 的視窗）：
  - 聚焦航海家1號 507 km、航海家2號與新視野號 533 km、JWST 533 km，標籤都在。
  - 抵達後鏡頭和身後路徑的夾角：航海家1號、航海家2號、新視野號，以及航海家2號飛掠海王星當天（1989-08-25），都是 90°，路徑斜著橫過畫面。
  - JWST 的軌跡和視線夾 89.5°。
  - 移除下限前，對著航海家1號拉近，標籤離畫面中心 0.22 m 時 14 px、0.047 m 時 65 px、0.010 m 時 267 px。加上下限後，連滾 30 格停在 200 km，光點、路徑與標籤都在中心；近看時下限仍是 12.72 m，離開近看回到 200 km。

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

**星空背景**

- 來源是 NASA/Goddard SVS 的 Deep Star Maps 2020，屬於公有領域。使用時要標示 NASA 為來源，不能暗示 NASA 背書；頁面底部的 `<Credits>` 與 `public/textures/CREDITS.md` 都有標示。這是一張背景圖，不是範圍裡不做的恆星星表與星座。
- 星圖是 J2000 赤道座標的等距圓柱投影：赤經 0h 在圖中央，赤經往左增加，北在上。`StarBackground` 用 drei 的 `<Environment background="only">` 把它設成 `scene.background`，畫在無限遠處，不受燈光影響。`STAR_MAP_ROTATION` 寫進 `backgroundRotation`，把赤道座標轉到場景的黃道座標。three r187 讀 `backgroundRotation` 的方式和物件的旋轉相同。
- EXR 的值在 [0, 1]，亮星在 1 被截斷，不是 HDR。所以轉 JPG 時只套 sRGB 轉換，不需要選曝光；指令見[資料來源與資料管線](../reference/data.md)。
- 亮度用 `backgroundIntensity`，預設 0.15（Leva 的「星空亮度」）。它乘在線性光上，畫面上看起來比 0.15 亮得多。原圖的亮度（1.0）下，星空會搶走行星光點的注意力。0.5、0.2、0.1、0.05 這幾個值是對著銀河中心比較後選的。
- 貼圖載入前背景是黑的（`Suspense` 的 fallback 是 `null`）。
- 星圖的貼圖設 `anisotropy = 16`。在天極附近，星圖的一列像素橫跨所有經度。轉 cube map 時，只用 mipmap 的話，GPU 依經度方向的變化挑了很模糊的一層，緯度方向也跟著糊掉，星點變成放射狀的條紋。各向異性過濾讓星點維持成點。貼圖只在轉 cube map 時取樣一次，所以每幀的成本不變；three 會把值壓到 GPU 支援的上限。
- 驗證（2026-12-21，亮度調到 1）：把鏡頭轉到依 `STAR_MAP_ROTATION` 算出的方向，畢宿五、心宿二、軒轅十四、北極星都落在畫面中心。畢宿五旁的畢星團與右上方的昴宿星團方向正確，沒有左右鏡像。赤經 12h（星圖左右邊緣接合處）看不到接縫。

**星空的解析度**

- 用 4K（4096×2048）JPG，品質 q4，1.5 MB。4K 每度約 11.4 px，這台螢幕（對角 65° 視角）每度約 28 px，所以畫面上是放大約 2.5 倍。
- q2（2.7 MB）和 q4 在畫面上分不出來；在銀河區域和 EXR 比，PSNR 分別是 38.3 dB 與 34.4 dB。
- 比較過 8K：塵埃帶的邊緣比較銳利，星點比較小也比較多。每幀渲染時間和 4K 一樣（約 2.6–2.7 ms，沒有背景時 1.0 ms），因為每幀只依螢幕像素取樣。沒有改用 8K，原因有兩個：
  - 記憶體：three r187 把等距圓柱投影的背景轉成 cube map，每面邊長等於圖高（`WebGLEnvironments.js` 的 `new WebGLCubeRenderTarget(image.height)`），原圖也留在 GPU 上。含 mipmap 推算（未實測），4K 約 170 MiB，8K 約 680 MiB。
  - 相容性：WebGL2 只保證 cube map 邊長到 2048。4K 剛好在保證內，8K 需要 4096。一般貼圖超過上限時 three 會自動縮小，cube render target 沒有看到同樣的處理。
- 8K 的 EXR 平均亮度只有 4K 的 1/3.47。推測它存的是每個像素收到的光量：像素面積是 4K 的 1/4，散開的銀河光就變暗。換成 8K 時，亮度要乘約 3.47 倍才和 4K 一樣。
- 重新評估的時機：想要 8K 的細節時，不轉 cube map，改成一顆大球直接取樣原圖，記憶體約 170 MiB。代價是經度 0/360 的接縫處，mipmap 會選錯層級，要另外處理。
