# 探測器模型

聚焦探測器或拉格朗日點的太空船後，按「近看」，鏡頭會飛到真實大小的 3D 模型前面。平常與全景照舊是光點（2026-12-21 決定）。

**第一批**

| 天體                 | 模型                                  | GLB 大小 | 模型頁的 Source            |
| -------------------- | ------------------------------------- | -------- | -------------------------- |
| Voyager 1、Voyager 2 | Voyager Probe (A)，兩艘同型，共用一個 | 279 KB   | NASA/Christopher R. Meaney |
| JWST                 | James Webb Space Telescope (B)        | 981 KB   | NASA/Christopher R. Meaney |

- 模型來自 [NASA 3D Resources](https://science.nasa.gov/3d-resources/)。兩個都選小的版本，細節多的版本是 1.64 MB、4.49 MB。
- 不在第一批，維持光點：
  - New Horizons、SOHO：NASA 只有 3D 列印用的 STL，沒有材質與顏色。
  - Roman：NASA 的兩個模型都是 2020 年改名之前的設計，比例和 NASA 公布的規格（全長超過 12.7 m、展開後寬超過 4.4 m、主鏡 2.4 m）對不上，模型頁也沒有說明尺寸（2026-12-21 確認）。
    - (B)（335 KB）：材質名稱是 `Wfirst-*` 與 `HST-*`。用主鏡校正（`Wfirst-innerMirror` 直徑 118 單位 = 2.4 m），全長只有約 8.4 m。
    - (A)（2.55 MB）：節點叫 `afta2015-maintube`，看起來是 2015 年的 WFIRST-AFTA 構想。模型裡沒有主鏡可以校正；用全長 12.7 m 校正，長寬比約 1.7；NASA 的數字是 12.7 ÷ 4.4 ≈ 2.9，但兩個都是「超過」，只能當參考。形狀明顯不同：模型的太陽能板寬約 7.6 m。
    - NASA 出了新版模型再加，用全長與主鏡交叉檢查。
  - Euclid：NASA 沒有。ESA 的 SciFleet 有附貼圖的模型，但下載頁讀不到授權。Euclid Consortium 的 STL 套件，搜尋摘要說限非商業使用；該網站的憑證錯誤，原文沒讀到。
- 授權：3D Resources 標示 "free to download and use"，GitHub repo 寫 "free and without copyright"。依 NASA 的媒體使用準則，要標示 NASA 為來源，不能暗示 NASA 背書。NASA 的標誌不屬於公有領域，所以模型若帶標誌貼圖，要先確認。Voyager (A) 與 JWST (B) 都只有純色材質，沒有貼圖，所以沒有標誌的問題。出處寫進 `<Credits>` 與 `public/models/CREDITS.md`。

**為什麼另開一個 render pass**

- three r187 的 log depth 是 `gl_FragDepth = log2(1 + w) / log2(far + 1)`，裡面沒有 near。場景的 w 以 au 為單位，far 是 1000 au，鏡頭附近的深度約等於 w / 6.9。24-bit 深度緩衝的一格約 4e-7 au，也就是約 62 km。整艘太空船只有十幾公尺，全部落在同一格，前後關係只看繪製順序。
- 原型（2026-12-21）：把 Voyager (A) 放在 Voyager 1 的位置（172.7 au），鏡頭在 25 m 外。
  - 只把 near 降到 1e-13 au：從背面看，天線碗的內面透了出來。
  - 另開一個場景，以公尺為單位，相機的 near 是 0.1 m、far 是 100 km；主場景畫完後清掉深度，再畫這個場景：前後關係正確。
- 做法：用 drei 的 `<Hud>`，它會清掉深度，再用自己的相機畫另一個場景。
  - 模型的位置是「太空船的世界座標 − 鏡頭的世界座標」，在 float64 裡先相減，再乘上每 au 的公尺數。這樣 GPU 拿到的只有公尺等級的數值。
  - Hud 的相機放在原點，旋轉與 fov 跟主相機一樣。
  - 拉格朗日點的太空船掛在地球系統底下，距離乘了 k。模型只用世界座標，所以大小不受 k 影響，一律是真實大小。
- 實作是 `scene/CloseUpModel.tsx`，聚焦有模型的太空船時才掛上 `<Hud>`，其他時候主場景照舊。同步相機的 `useFrame` priority 是 0.5：在 CameraRig 移動主相機（0）之後、Hud 畫面（1）之前，模型才不會落後一幀。
- 驗證（2026-12-21，聚焦 JWST）：鏡頭在 25 m 外，從向陽面與背陽面斜看，主鏡、副鏡支架與遮陽罩各層的前後關係都正確，主鏡背面沒有受光；鏡頭拉到 200 km 外，模型被 far 裁掉，主場景照常。
- 限制：模型永遠蓋在主場景之上，所以只在近看模式顯示，並限制鏡頭的距離（見下）。

**近看模式**

- 聚焦第一批的天體時，資訊面板顯示「近看」按鈕。按下後，鏡頭飛到模型前面。
- 為什麼不用滾輪自動切換：聚焦 Voyager 1 時，取景距離是它到太陽的距離，約 172 au。一格滾輪讓距離乘上 0.95，從那裡滾到 1 km 約要 470 格。
- 距離上限：近看時不能拉得太遠（2026-12-21 決定），數值實作時再調。上限有兩個作用：模型在畫面上保持看得清楚；模型蓋在主場景之上，上限夠小時，鏡頭與模型之間不會夾著行星。
- 距離下限：不能穿進模型。
- 時間播放時，鏡頭照聚焦時的方式跟著太空船。
- 待定：怎麼離開近看（再按一次按鈕、點空白處，或換聚焦對象），以及近看時要不要藏起標籤與路徑。

**尺寸與姿態**

- 尺寸：GLB 的單位不是公尺，要用公開的尺寸校正。Voyager (A) 的天線碗（材質 `VoyagerDish`）寬 0.1 單位，高增益天線直徑是 3.7 m（NASA 的 Voyager 太空船頁面），所以 1 單位 = 37 m，全長 0.337 單位約 12.5 m。
  - JWST (B) 的單位接近公尺。遮陽罩最外層（材質 `JWST-FoilLayer5-PURPLEY`）的包圍盒是 19.58 × 12.09，NASA 給的遮陽罩是 21.197 m × 14.162 m，比例分別是 1.08 與 1.17。推測差距來自遮陽罩是斜的、有弧度：遮陽罩各層在 Y 方向就有 3–3.8 單位厚，斜放的面投影到座標軸上會變短。取 1 單位 = 1 m，誤差約一成。
- 姿態：Horizons 沒有姿態資料，照公開的運作方式擺。
  - Voyager：NASA 的太空船頁面寫著，三軸穩定的姿態控制讓高增益天線對準地球。太陽感測器決定 pitch 與 yaw，老人星的星追蹤器決定 roll。模型的天線軸是 local +Y：天線碗在 Y 方向最薄，饋源在碗的 +Y 側，機身在 −Y 側。roll 先固定一個角度，算是示意。
  - JWST：遮陽罩面向太陽，pitch 在 −5° 到 +45° 之間，0° 是太陽正照遮陽罩的熱姿態。模型的主鏡、儀器與頂端的反射鏡在 +Y 側，機身與太陽能板在 −Y 側，所以 local −Y 朝向太陽，取熱姿態。roll 依觀測目標而定，示意。
  - 原型裡模型沒有轉動，天線指向黃道北極，和地球方向差約 125°。
- 實作：每個模型的比例、指向的目標、指向軸與上方軸記在 `scene/closeUp.ts` 的 `MODELS`。`scene/orientation.ts` 的 `pointAlong` 每幀把指向軸轉到目標方向（地球減太空船，或太陽減太空船），再繞這條線轉，讓上方軸盡量往黃道北方（three.js 的 +Y）倒。
  - 只指定指向軸的話，模型還能繞著它自由轉，所以要第二個條件把 roll 固定下來。做法和 `bodyQuaternion` 一樣，用兩組正交基底組出旋轉，每幀結果穩定。
  - 上方軸兩個模型都取 local +Z，沒有資料依據，是示意。
  - 指向方向和黃道北方平行時無解；Voyager 看地球在黃緯約 −35°，JWST 看太陽接近黃道面，都不會遇到。
- 驗證（2026-12-21）：
  - Voyager 1（172.7 au）：天線軸與地球方向的夾角 1.2e-6°；上方軸與黃道北方的內積 0.8194，等於 cos 35°，已經倒到最大限度。從地球那一側看，正對天線碗的開口；鏡頭在 30 m 外，碗寬約 140 px，與 3.7 m 相符。
  - JWST：−Y 與太陽方向的夾角 0°。從太陽那一側看是受光的紫色遮陽罩、機身與太陽能板；從背面看，主鏡在遮陽罩的陰影裡。

**載入與光照**

- 第一次近看時才載入（R3F 的 `useLoader` 加上 `Suspense`），載入前照舊是光點。
- 模型用 Draco 壓縮，解碼器用 three 附的 glTF 版：three 的 `DRACOLoader` 加上 `setDecoderPath(DRACO_GLTF_CONFIG)`。
  - `DRACO_GLTF_CONFIG` 用 `new URL(..., import.meta.url)` 指向 three 自己的 `libs/draco/gltf/`。Vite 在 build 時把指到的檔案當成資源輸出，dev 時直接從 `node_modules` 提供。不連外部網站，repo 也不放副本，升級 three 時自動跟上。
  - drei 的 `useGLTF` 用的是 three-stdlib 的 `DRACOLoader`，預設從 Google 的 CDN（gstatic，1.5.5 版）下載解碼器，所以不用 `useGLTF`，改用 `useLoader` 搭配 three 的 `GLTFLoader`。
  - 實驗（2026-12-21）：dev 時 `DRACOLoader` 被預先打包進 `.vite/deps/`，網址仍指到 `node_modules/.pnpm/three@0.187.0/.../libs/draco/gltf/`，兩個模型都解開了，network 只出現這兩個解碼器檔。以 `/astro-3d/` 為 base 的 build 輸出了 `/astro-3d/assets/draco_wasm_wrapper-*.js` 這類網址；build 的網址還沒在瀏覽器實際載入過。
  - 代價：three 列出的五個解碼器檔都會輸出，部署目錄多約 1.5 MB。瀏覽器只下載實際用到的 glTF 版兩個。
  - 沒用 npm 上的解碼器套件：`draco3d` 與 `draco3dgltf` 只有 Node.js 版的 wrapper；`@loaders.gl/draco` 是另一套載入框架，解出來的不是 three 的 geometry。
- Hud 的場景沒有主場景的燈。加一盞從太陽方向來的平行光，強度 3，和太陽的點光源（`decay={0}`）一樣亮；環境光也和主場景一樣是 0.05。
