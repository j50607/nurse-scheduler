# 護理排班系統

Vue 3 + Vite + TypeScript。四週（28 天）護理人員排班：統計人天數、分析支援人力、自動初排並以交換法修補、稽核、手動調整、Excel 匯出入。純前端，資料存在瀏覽器 localStorage。

## 開發

```bash
npm install
npm run dev     # 本機開發
npm test        # 單元測試（排班核心）
npm run build   # 型別檢查並建置到 dist/
```

需要 Node.js 20.19 以上（建議 22）。

## 部署到 GitHub Pages

專案已備妥：`vite.config.ts` 使用相對路徑 `base: './'`，`.github/workflows/deploy.yml` 會在推到 `main` 時跑測試、建置並發布。

首次使用只需：

1. 把專案推到 GitHub 的 `main` 分支。
2. 到 repo 的 **Settings → Pages → Build and deployment → Source**，選 **GitHub Actions**。
3. 之後每次推到 `main` 都會自動發布，網址為 `https://<帳號>.github.io/<repo>/`。

注意：本專案是單頁應用且沒有前端路由，因此不需要 `404.html` 轉址。
