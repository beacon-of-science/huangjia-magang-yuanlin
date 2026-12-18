# 皇家馬崗園林 / Shunde Explorer

原創第三人稱自由探索遊戲，取材自南方醫科大學順德校區。Three.js 負責畫面，cannon-es 負責物理，Vite 建置離線頁，Blender 與 Python 管理美術來源，Playwright 做瀏覽器回歸。

## 導航

修改前先讀[功能索引](docs/architecture/module-index.md)、[工程概覽](docs/architecture/overview.md)、對應局部規範和所涉模組的測試。跨模組時逐一閱讀適用規範，並從[依賴表](docs/architecture/dependencies.md)核對呼叫端。

- 校園座標、建築與室內見 [world](src/world/AGENTS.md)。主角、NPC、動畫、換裝見 [actors](src/actors/AGENTS.md)。碰撞、倒地和步行控制見 [physics](src/physics/AGENTS.md)。
- 事件和人物背景見 [narrative](src/narrative/AGENTS.md)。玩法、載具、視聽和主循環分別在 `src/gameplay/`、`src/vehicles/`、`src/presentation/`、`src/core/`。僅跨功能共用的內容放 `src/shared/`。
- 製作來源先讀 [art](art/AGENTS.md)，腳本、建置或檢查先讀 [tools](tools/AGENTS.md)。動畫交接見[動畫流程](docs/architecture/animation-pipeline.md)，發布見[發布步驟](docs/architecture/release.md)。

## 開工與範圍

- 先確認 Git 根目錄、`git status --short --branch`、`git diff` 和已暫存內容。留意未追蹤及被忽略的模型與參考檔。批量搬移前做工程外快照並核對 SHA-256。
- 每次只改使用者要求的系統。調整人物時保護地圖和建築，調整 UI 時保護物理與遊戲數值。跨系統改動要交代原因並測試受影響的功能。
- 保留自由探索、真實校園空間和建築還原、統一的半寫實卡通人物及主角與 NPC 的相容骨架。維持正常步行、Shift 跑步、載具操作、桌面與觸控操作、原有存檔和單檔離線遊玩。

## 檔案與模型

- `src/` 放執行程式和運行資源，`art/` 放可編輯美術與設計參考，`data/` 放地圖及考證輸入，`media/` 放正式展示素材。移動前檢查匯入、動態 URL、腳本、測試、文件及 Blender 外部引用。
- `local/mixamo/` 只作本地工作區。原始 FBX、未加工動畫、下載快取和帳號資料不得提交或放入玩家包。確認授權後才可使用加工結果。
- 以 `git mv` 搬移追蹤檔，分開處理未追蹤與忽略檔，逐批核對 SHA-256 和忽略狀態。路徑使用 `/` 並核對大小寫。匯入變動時執行 `npm run docs:dependencies`，再執行 `npm run check:modules`。
- 暫存寫到 `local/temp/`，測試結果寫到 `local/test-output/`，錄影和渲染寫到 `local/renders/`。歷史版本用 `local/archive/`，交接包用 `local/handover/`，開發導出用 `local/exports/`，備份用 `local/backups/`。不要在根目錄另建 final2、new、optimized-v3、backup-copy 或 test-final 等遊戲副本。
- 優先修改可重建的來源工程。保留原始 Blender 檔、手工修正與貼圖，操作生成器前備份所有可能被覆寫的檔案。正式 GLB 需在遊戲內核對骨序、蒙皮、貼圖、動畫、檔案大小及內嵌雜湊。詳見 [資源表](docs/architecture/asset-pipeline.md)。

## 開發、驗收與發布

- 用鎖檔執行 `npm ci`，`npm run dev` 啟動開發入口。`npm run build` 與 `npm run build:offline` 只產生 `dist/index.html`。
- 執行 `npm run check:repo`、`npm test` 及相關回歸。離線測試執行 `npm run test:offline`。人物與交通調整另跑 `node tests/actors/toon-rig.mjs`、`node tests/actors/avatar-motion.mjs`、`node tests/vehicles/vehicle-motion.mjs`、`node tests/physics/impact-physics.mjs`。禁止為求通過刪除有效斷言，禁止以新版充當歷史基準。
- 確認工作區沒有無關內容會混入發布，必要時使用乾淨副本。僅在需要發布時執行 `npm run release:offline`，驗收離線頁後同步更新 `Shunde-Explorer.html` 與 `Shunde-Campus-Life.zip`。確認 HTML 小於 100,000,000 位元組，且解壓內容與正式頁逐位元組一致。
- 收尾時以 `npm run clean:temp -- --dry-run` 或 `npm run clean:build -- --dry-run` 預覽，確認只清除本輪可重建輸出。保留正式成果、歷史和用途未明的資料。

## Git

逐檔暫存並檢查 `git diff --check`、`git diff --cached --check` 和 `git diff --cached --stat`，保護既有工作。禁止提交密鑰、私人素材、快取及臨時檔，禁止強制推送、破壞性重置及整庫清空。依使用者授權提交、推送和合併。交付時說明變更、建置版本、驗收結果、未測項目及 Git 狀態。
