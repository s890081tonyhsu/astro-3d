# 抓取星曆資料

衛星、小天體與探測器的位置來自預先抓好的 Horizons 資料，存在 `public/ephemeris/`，提交進 repo。新增天體、改步長或改時間範圍後，照這頁重抓。檔案格式與管線見[資料來源與資料管線](../reference/data.md)。

## 重抓

抓全部的資料段：

```bash
pnpm ephemeris
```

只抓部分資料段時，把名稱接在後面：

```bash
pnpm ephemeris io voyager1
```

- 一個名稱會選中同名的資料段，以及以 `<名稱>-` 開頭的資料段。所以 `voyager1` 會抓巡航段，以及每次發射與飛掠的兩層。
- 名稱不存在時，腳本列出所有資料段的名稱後結束，不抓任何東西。
- 每個檔案的請求最多試 3 次，仍失敗就結束。

## 新增天體或改步長

- 衛星與小天體：編輯 `scripts/fetch-ephemeris.ts` 的 `BODIES`，每筆是 Horizons 指令、中心與步長。
- 探測器：編輯 `src/astro/probes.ts` 的 `PROBE_RECORDS`。`scripts/probeTracks.ts` 會把每個探測器展開成資料段，步長是同一個檔案裡的 `CRUISE_STEP`、`COARSE_STEP`、`FINE_STEP`。
- 拉格朗日點的太空船：編輯 `src/astro/lagrange.ts` 的 `LAGRANGE_RECORDS`。資料段同樣由 `probeTracks` 展開，主段相對地月質心、每 `LAGRANGE_STEP` 天。
- 步長怎麼選，見各天體的說明：[衛星](../explanation/moons.md)、[小天體](../explanation/small-bodies.md)、[探測器](../explanation/probes.md)、[拉格朗日點的太空船](../explanation/lagrange.md)。

## 確認結果

1. 執行 `git status`，確認 `public/ephemeris/` 只有預期的檔案變動。
2. 執行 `pnpm test --run`。
3. 執行 `pnpm dev`，聚焦重抓的天體，拖動時間軸看它的位置。

## 測試基準資料

行星位置的測試基準是另一份資料。執行 `pnpm fixtures:horizons` 會重抓 `tests/fixtures/horizons-planets.json`，它是 `tests/positions.test.ts` 的基準。
