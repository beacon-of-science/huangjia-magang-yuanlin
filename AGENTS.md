# 皇家馬崗園林 / Shunde Explorer

原創第三人稱自由探索遊戲，取材自南方醫科大學順德校區。Three.js 負責畫面，cannon-es 負責物理，Vite 建置離線頁，Blender 與 Python 管理美術來源，Playwright 做瀏覽器回歸。

## 代理分工

- **Codex** 本階段固定一名主代理與兩名子代理並行。主代理分配檔案、整合變更並負責驗收。A 維護工程分區、導航及引用驗收，B 處理人物資產、骨架、動作和服裝驗收。A、B 不得再派生代理。
- **Antigravity** 可獨立完成任務，也可按任務需要自行決定子代理數量。Codex 的固定分工與兩名子代理的限制不適用於 Antigravity。

兩個工具都可獨立承接使用者的任務。共同作業時，先確認由哪一方負責整合，統一管理共用檔、正式模型、發布和 Git。雙方可並行修改已分配且互不重疊的檔案。

## 導航

Git 根目錄保留 `MGCollege.html`、`MGCollege.zip`、`media/` 及倉庫文件。開發工程位於 `game/`。先從倉庫根目錄執行 `cd game`，下文的 npm、Node.js、Python、Blender 命令和工程內路徑均以此為起點。Git 操作仍以原倉庫為準。

修改前先讀[功能索引](game/docs/architecture/module-index.md)、[工程概覽](game/docs/architecture/overview.md)、對應局部規範和所涉模組的測試。跨模組時逐一閱讀適用規範，並從[依賴表](game/docs/architecture/dependencies.md)核對呼叫端。

- 校園座標、建築與室內見 [world](game/src/world/AGENTS.md)。主角、NPC、動畫、換裝見 [actors](game/src/actors/AGENTS.md)。碰撞、倒地和步行控制見 [physics](game/src/physics/AGENTS.md)。
- 事件和人物背景見 [narrative](game/src/narrative/AGENTS.md)。玩法、載具、視聽和主循環分別在 `src/gameplay/`、`src/vehicles/`、`src/presentation/`、`src/core/`。僅跨功能共用的內容放 `src/shared/`。
- 製作來源先讀 [art](game/art/AGENTS.md)，腳本、建置或檢查先讀 [tools](game/tools/AGENTS.md)。動畫交接見[動畫流程](game/docs/architecture/animation-pipeline.md)，發布見[發布步驟](game/docs/architecture/release.md)。

## 單一工作區

- 本機唯一正式工程是 `E:\产品介绍ai视频生成\南方医科大学`。Codex 與 Antigravity 共用同一 Git 根目錄及當前功能分支。所有編輯、建置與驗收都從這裡執行。程式及腳本仍用相對路徑，保持跨平台相容。
- 禁止另建工作區、Git worktree、完整工程副本或大型備份。`local/` 只容納分用途的本機輸入和輸出。舊工作區及工程外快照只供唯讀核對，獨有成果逐檔整合並驗證雜湊。禁止把舊工程整批覆回正式目錄。
- 完成全部任務、驗收、推送和核對遠端版本後，再確認本輪舊目錄沒有獨有成果。只清理確認冗餘的本輪副本、備份與過程檔，記錄路徑和釋放容量。保留原始資產、必要基準、驗收證據及使用者既有資料。

## 開工與範圍

- 開工先用 `git rev-parse --show-toplevel` 確認根目錄，用 `git status --short --branch`、`git diff` 和 `git diff --cached` 核對分支、工作樹與暫存區。保留既有修改，包括未追蹤及被忽略的模型與參考檔。批量搬移前記錄來源與 SHA-256，使用既有基準核對。
- 每次只改使用者要求的系統。調整人物時保護地圖和建築，調整 UI 時保護物理與遊戲數值。跨系統改動要交代原因並測試受影響的功能。
- 保留自由探索、真實校園空間和建築還原、統一的半寫實卡通人物及主角與 NPC 的相容骨架。維持正常步行、Shift 跑步、載具操作、桌面與觸控操作、原有存檔和單檔離線遊玩。

## 協作與交接

1. **確認分工。** 同一檔案同一時間只由一方寫入，變更範圍前先交接。跨工具協作時，若彼此看不到對話，可在 `local/handover/` 按任務和工具分檔記錄，例如 `map-codex.md` 和 `map-antigravity.md`。各自只更新自己的紀錄。
2. **核對輸出。** 執行生成器、建置或測試前先確認寫入位置。若會覆寫同一份 GLB、依賴索引、`dist/index.html` 或測試截圖，由整合負責人安排執行順序。
3. **處理衝突。** 發現未預期的並行修改時，暫停寫入受影響的檔案，重讀內容與差異，確認原負責人已停寫再接手。保留雙方有效改動，整合後重跑受影響的測試。
4. **交付結果。** 標明可接手的檔案、實際變更、驗收命令與結果、輸出位置和未解決問題。交接模型時附上來源及候選檔 SHA-256。整合負責人核對差異與交接結果後再建置或發布。

交接紀錄可採用以下格式。

```text
工具與任務 | 進行中／待接手／已完成 | 分支與起始 HEAD | 可寫檔案與輸出 | 變更與驗收 | 風險與下一步
```

## 檔案與模型

- `src/` 放執行程式和運行資源，`art/` 放可編輯美術與設計參考，`data/` 放地圖及考證輸入，`../media/` 放正式展示素材。移動前檢查匯入、動態 URL、腳本、測試、文件及 Blender 外部引用。
- `../local/mixamo/` 只存本地製作資料。原始 FBX、未加工動畫、下載快取和帳號資料不得提交或放入玩家包。確認授權後才可使用加工結果。
- 以 `git mv` 搬移追蹤檔，分開處理未追蹤與忽略檔，逐批核對 SHA-256 和忽略狀態。路徑使用 `/` 並核對大小寫。匯入變動時執行 `npm run docs:dependencies`，再執行 `npm run check:modules`。
- 暫存寫到 `local/temp/`，測試結果寫到 `local/test-output/`，錄影和渲染寫到 `local/renders/`。既有歷史基準、製作輸入、校園渲染、交接與導出資料保留在倉庫根目錄的 `../local/`。不要在根目錄另建 final2、new、optimized-v3、backup-copy 或 test-final 等遊戲副本。
- 優先修改可重建的來源工程。保留原始 Blender 檔、手工修正與貼圖。操作生成器前確認每個覆寫目標可由 Git 或已有基準恢復，獨有未提交內容另作小範圍保護。正式 GLB 需在遊戲內核對骨序、蒙皮、貼圖、動畫、檔案大小及內嵌雜湊。詳見 [資源表](game/docs/architecture/asset-pipeline.md)。

## 開發、驗收與發布

- 用鎖檔執行 `npm ci`，`npm run dev` 啟動開發入口。`npm run build` 與 `npm run build:offline` 只產生 `dist/index.html`。
- 執行 `npm run check:repo`、`npm test` 及相關回歸。離線測試執行 `npm run test:offline`。人物與交通調整另跑 `node tests/actors/toon-rig.mjs`、`node tests/actors/avatar-motion.mjs`、`node tests/vehicles/vehicle-motion.mjs`、`node tests/physics/impact-physics.mjs`。禁止為求通過刪除有效斷言，禁止以新版充當歷史基準。
- 在原工程核對 Git 差異、建置輸入和內嵌資產，避免無關內容混入發布。僅在需要發布時執行 `npm run release:offline`，驗收離線頁後同步更新 `../MGCollege.html` 與 `../MGCollege.zip`。確認 HTML 小於 100,000,000 位元組，且解壓內容與正式頁逐位元組一致。
- 收尾時以 `npm run clean:temp -- --dry-run` 或 `npm run clean:build -- --dry-run` 預覽，確認只清除本輪可重建輸出。保留正式成果、歷史和用途未明的資料。

## Git

逐檔暫存並檢查 `git diff --check`、`git diff --cached --check` 和 `git diff --cached --stat`，保護既有工作。禁止提交密鑰、私人素材、快取及臨時檔，禁止強制推送、破壞性重置及整庫清空。依使用者授權提交、推送和合併。交付時說明變更、建置版本、驗收結果、未測項目及 Git 狀態。
