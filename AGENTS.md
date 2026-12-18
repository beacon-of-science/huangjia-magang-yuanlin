# 皇家馬崗園林 / Shunde Explorer

原創第三人稱自由探索遊戲，取材自南方醫科大學順德校區。Three.js 負責畫面，cannon-es 負責物理，Vite 建置離線頁，Blender 與 Python 管理美術來源，Playwright 做瀏覽器回歸。先讀 [工程概覽](docs/architecture/overview.md) 及所涉模組的測試。

## 開工與範圍

- 先確認 Git 根目錄、`git status --short --branch`、`git diff` 和已暫存內容。留意未追蹤及被忽略的模型與參考檔。批量搬移前做工程外快照並核對 SHA-256。
- 每次只改使用者要求的系統。調整人物時保護地圖和建築，調整 UI 時保護物理與遊戲數值。跨系統改動要交代原因並測試受影響的功能。
- 保留自由探索、真實校園空間和建築還原、統一的半寫實卡通人物及主角與 NPC 的相容骨架。維持正常步行、Shift 跑步、載具操作、桌面與觸控操作、原有存檔和單檔離線遊玩。

## 檔案與模型

- `src/` 放執行程式和運行資源，`art/` 放可編輯美術與設計參考，`data/` 放地圖及考證輸入，`media/` 放正式展示素材。移動前檢查匯入、動態 URL、腳本、測試、文件及 Blender 外部引用。
- 暫存寫到 `local/temp/`，測試結果寫到 `local/test-output/`，錄影和渲染寫到 `local/renders/`。歷史版本用 `local/archive/`，交接包用 `local/handover/`，開發導出用 `local/exports/`，備份用 `local/backups/`。不要在根目錄另建 final2、new、optimized-v3、backup-copy 或 test-final 等遊戲副本。
- 優先修改可重建的來源工程。保留原始 Blender 檔、手工修正與貼圖，操作生成器前備份所有可能被覆寫的檔案。正式 GLB 需在遊戲內核對骨序、蒙皮、貼圖、動畫、檔案大小及內嵌雜湊。詳見 [資源表](docs/architecture/assets.md)。

## 開發、驗收與發布

- 用鎖檔執行 `npm ci`，`npm run dev` 啟動開發入口。`npm run build` 與 `npm run build:offline` 只產生 `dist/index.html`。
- 執行 `npm run check:repo`、`npm test` 及相關回歸。離線測試執行 `npm run test:offline`。人物與交通調整另跑 `node tests/toon-rig.mjs`、`node tests/avatar-motion.mjs`、`node tests/vehicle-motion.mjs`、`node tests/impact-physics.mjs`。禁止為求通過刪除有效斷言，禁止以新版充當歷史基準。
- 確認工作區沒有無關內容會混入發布，必要時使用乾淨副本。僅在需要發布時執行 `npm run release:offline`，驗收離線頁後同步更新 `Shunde-Explorer.html` 與 `Shunde-Campus-Life.zip`。確認 HTML 小於 100,000,000 位元組，且解壓內容與正式頁逐位元組一致。
- 收尾時以 `npm run clean:temp -- --dry-run` 或 `npm run clean:build -- --dry-run` 預覽，確認只清除本輪可重建輸出。保留正式成果、歷史和用途未明的資料。

## Git

逐檔暫存並檢查 `git diff --check`、`git diff --cached --check` 和 `git diff --cached --stat`，保護既有工作。禁止提交密鑰、私人素材、快取及臨時檔，禁止強制推送、破壞性重置及整庫清空。依使用者授權提交、推送和合併。交付時說明變更、建置版本、驗收結果、未測項目及 Git 狀態。
