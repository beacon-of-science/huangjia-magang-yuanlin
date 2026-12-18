# 開發環境

使用 Node.js 26 和 npm。於專案根目錄執行 `npm ci`，再用 `npm run dev` 啟動本機 Vite 開發伺服器。瀏覽器測試使用 Playwright 和本機 Chrome，需支援 WebGL 2。錄影另需 FFmpeg 與 FFprobe。請勿為了建置遊戲而重新生成地圖或模型。

`npm run build` 產生候選頁。正式更新請依照[發布步驟](../architecture/release.md)。下載遊玩可直接使用根目錄的 HTML，無需安裝開發工具。
