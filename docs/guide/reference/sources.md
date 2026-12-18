# 參考資料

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
