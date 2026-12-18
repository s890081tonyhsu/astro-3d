# 部署到 GitHub Pages

推上 `main` 後，GitHub Actions 會檢查、建置並發布網站。本頁列出第一次設定、發布，以及在本機用子路徑試建的步驟。

## 第一次設定

1. 在 GitHub 打開 repo 的 Settings → Pages。
2. 把 Source 設成「GitHub Actions」。

## 發布

1. 推上 `main`。
2. 等 `.github/workflows/deploy.yml` 跑完。它依序執行 lint、格式檢查、測試、建置，全部通過才發布。
3. 要重新發布而不推新的 commit 時，在 Actions 頁面手動執行這個 workflow。

## 在本機用子路徑試建

Pages 的網址在 `/<repo>/` 底下。workflow 把 `BASE_PATH` 設成 `/<repo>/`，`vite.config.ts` 拿來當 `base`。本機要用同樣的子路徑試建時：

```bash
MSYS_NO_PATHCONV=1 BASE_PATH=/astro-3d/ pnpm build
MSYS_NO_PATHCONV=1 BASE_PATH=/astro-3d/ pnpm preview
```

然後打開 `http://localhost:4173/astro-3d/`。

- 在 Windows 的 Git Bash 要加 `MSYS_NO_PATHCONV=1`。不加的話，`/astro-3d/` 會被轉成 `C:/Program Files/Git/astro-3d/`。CI 在 Linux 上沒有這個問題。
- `index.html` 與打包的資源由 Vite 自動加前綴。程式裡的貼圖路徑要走 `textureUrl`（`import.meta.env.BASE_URL`），寫死 `/textures/...` 會在子路徑下 404。
