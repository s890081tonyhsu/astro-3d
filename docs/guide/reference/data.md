# 資料來源與資料管線

行星用 JPL 公布的克卜勒近似根數在前端即時算位置，不需網路；衛星、小天體與探測器由建置腳本預先向 Horizons 抓狀態向量，存成靜態檔案。

| 來源                                                                              | 用途                                     | 格式與取得方式                                                     | 精度與限制                                                   |
| --------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------ |
| [JPL 行星近似位置](https://ssd.jpl.nasa.gov/planets/approx_pos.html)              | 八大行星位置與軌道線                     | 根數表抄進 `src/data/elements.ts`，前端計算                        | 1800–2050 年有效；誤差例：火星約 25,000 km、土星約 150 萬 km |
| [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html)                    | 衛星、小天體、探測器；行星位置測試的基準 | `EPHEM_TYPE=VECTORS`，腳本預先抓取，二進位檔提交進 repo            | 高精度；回傳文字需解析 `$$SOE`…`$$EOE` 區段                  |
| [Horizons Lookup API](https://ssd-api.jpl.nasa.gov/doc/horizons_lookup.html)      | 查天體 ID（如 Apophis、Halley）          | 建置腳本呼叫                                                       | —                                                            |
| [Solar System Scope](https://www.solarsystemscope.com/textures/)                  | 行星與太陽貼圖（2K）                     | 放 `public/textures`，出處見 `CREDITS.md`                          | CC BY 4.0，需標示來源；色彩略加飽和                          |
| [NASA SVS Deep Star Maps 2020](https://science.nasa.gov/svs/deep-star-maps-2020/) | 星空背景                                 | EXR 轉 JPG，放 `public/textures/starmap.jpg`                       | 公有領域，需標示 NASA 為來源；4K 每度約 11 px                |
| [NASA 3D Resources](https://science.nasa.gov/3d-resources/)                       | Voyager 與 JWST 近看時的 GLB 模型        | 放 `public/models`，出處見 `CREDITS.md`；Draco 解碼器用 three 附的 | 遵守 NASA 媒體使用準則，需標示 NASA 為來源                   |

**Horizons 預抓管線**

1. `scripts/fetch-ephemeris.ts` 的 `BODIES` 表列出天體 ID、中心與步長；時間範圍固定為時間軸的 1800–2050
2. 呼叫 Horizons：`REF_PLANE='ECLIPTIC'`、`VEC_TABLE='2'`、`CSV_FORMAT='YES'`、`TIME_TYPE='UT'`。單位一律 `OUT_UNITS='KM-D'`；衛星用母行星系統質心當中心，小天體用太陽中心 `CENTER='500@10'`
3. 解析 `$$SOE`…`$$EOE` 之間的 CSV 行，取 JDUT、X、Y、Z、VX、VY、VZ
4. 依天體約每十年（3652 天）切一檔，寫成 float32 的二進位檔，另附小的 JSON 說明（id、中心、單位、起點、步長、筆數、每檔筆數）。每檔多帶下一檔的第一筆，內插需要的前後兩筆一定在同一檔
5. 前端依當前 JD 找到前後兩筆，用位置與速度做三次 Hermite 內插

衛星以母行星為中心抓，在場景中掛在母行星底下，避免與日心座標相減造成精度損失。中心與時間的選法見[衛星](../explanation/moons.md)。

**星空貼圖**

原檔是 SVS 頁面上的 `starmap_2020_4k.exr`（約 36 MB）。檔案位置是 `https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004800/a004851/`。用 ffmpeg 轉成 JPG，只套 sRGB 轉換，不調曝光：

```sh
ffmpeg -apply_trc iec61966_2_1 -i starmap_2020_4k.exr -pix_fmt yuvj444p -q:v 4 starmap.jpg
```

`yuvj444p` 不做色度縮減，避免星點的顏色糊開。選 4K 與 q4 的原因見[座標、時間與尺度](../explanation/rendering.md)的「星空的解析度」。

行星貼圖是 CC BY 4.0，星空是公有領域。頁面底部的 `<Credits>` 標示兩者的出處，逐檔對照在 `public/textures/CREDITS.md`。
