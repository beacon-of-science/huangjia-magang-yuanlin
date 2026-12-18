# 建置與發布

1. 在乾淨副本執行 `npm ci` 和 `npm run check:repo`，確認最近一次發布仍然一致。Windows PowerShell 可用 `npm.cmd`。
2. `npm run build` 或 `npm run build:offline` 只建立 `dist/index.html`。建置過程內嵌程式、樣式、圖片、第三方授權和模型。三份角色類 GLB 使用 gzip 與 Base64，宿舍夜景使用原始 GLB。檔案必須嚴格小於 100,000,000 位元組。
3. 執行 `npm test`、`npm run test:offline` 及對應回歸。`node tests/character-delivery.mjs` 可獨立核對候選頁模型、骨序、權重及服飾切換。
4. 使用 `npm run release:offline` 重新建置。工具依次驗證資源、離線開啟與互動、壓縮包內容及解壓後的 SHA-256，然後更新根目錄兩個正式檔。`tools/package-game.ps1` 轉交同一流程。若發生回復失敗，先檢查 `local/temp/release-offline/` 中留存的備份。
5. 執行 `npm run check:repo` 和 `node tests/character-delivery.mjs --published`。檢查 Git 差異，確認正式 HTML 和 ZIP 同版，依授權提交。

## 驗證範圍

`npm run test:residences` 驗證宿舍與校園幾何，`npm run test:labels` 驗證地標名稱、標註位置與路徑。若本機備有 `tests/residence-survey.mjs` 或 `tests/landmark-labels.mjs`，對應命令會追加本機檢查。前者需要原始標註圖 `src/residence-sketch.png`。乾淨副本會列出缺少的附加測試。

`npm test` 的前置步驟執行地理測試，再檢查場地、校園事件與自由探索。`tests/npc-offline.mjs` 預設讀取 `dist/index.html`，涵蓋商店、銀行、衣櫃存檔、碰撞與航拍。真機效能仍需在目標裝置驗證。

歷史比較請設定 `BEFORE_HTML` 指向真實舊版，或在本機保留 `local/archive/2026-12-18/html/Shunde-Explorer.original-20261218.html`。`BEFORE_GLB` 可指定歷史人物模型。乾淨副本不附帶這些歷史檔案。

`npm run clean:build -- --dry-run` 和 `npm run clean:temp -- --dry-run` 可預覽清單。確認後去掉 `-- --dry-run` 執行。清理不涵蓋正式入口、ZIP、原始資料、備份或整個 `local/`。
