# 順德校區漫遊 · 角色版重建

> 以下為舊版工作記錄。部分生成工具和資料僅在原開發機保留。目前請使用[角色工程](Character-build.md)和[離線發布流程](../architecture/release.md)，勿以歷史命令覆蓋正式資產。

遊戲入口為 `../local/archive/2026-12-18/html/Shunde-Explorer-Optimized.html`，這一份檔案即可斷網開啟。`../local/archive/2026-12-18/html/Shunde-Validation.html` 的音影片、截圖和量測資料位於 `local/renders/actors`，原版人物對照圖位於 `local/renders/deep`。開啟報告時請保留解壓後的目錄結構。

## 模型來源

- `tools/blender/characters/hm08.obj` 為 MakeHuman Community MPFB2 的 HM08，原檔頭保留 CC0 聲明與原作者。`tools/blender/characters/base` 包含同庫的青年男女和表情形變資料。來源樹版本為 `232321450cb8f1090efb30dd70465c6749dc94d6`，詳見 `tools/blender/characters/mpfb-files.json`，上游目錄為 `src/mpfb/data/3dobjs` 與 `src/mpfb/data/targets`。
- `tools/blender/characters/anatomy.py` 讀取頭部、手和手臂拓撲，`tools/blender/characters/couture.py` 依關節定位重新配適骨架、分配權重、建立髮束和裁片。保留既有校園標記、背包與鞋子的一部分設計。材質的 WebP 圖像由 `tools/blender/characters/textiles.py` 生成，人物 Blender 檔有內嵌副本。遊戲載入共用貼圖，獨立 GLB 保留 UV、頂點色、材質和動作。所有動作使用本專案關鍵幀和執行時控制器，未使用外部動捕。
- `tools/blender/animals/feline.py`、`tools/blender/animals/feline_coat.py`、`tools/blender/animals/feline_motion.py` 建立八色共用校貓骨架。外部 GLB 檢視器預設顯示第一個顏色通道。遊戲會依校貓編號選擇顏色通道。`tools/blender/animals/herd-model.py` 建立牛羊模型與動作。
- 同一人物 GLB 包含男女、各髮型、衣物及 NPC 精度，單獨匯入軟體會有多件衣物重疊。編輯優先使用 `../local/archive/2026-12-18/models/actor-avatar.blend`，在大綱視圖切換 M、F、Hair00 至 Hair11、Layer1 至 Layer5 等物件的可見性。`StudentM` 和 `StudentF` 是預設 Polo 上衣。`CampusLOD` 是 NPC 網格。

## 重建與驗收

環境使用 Node 26、Blender 5.3.1、Python、NumPy、SciPy、Pillow，截圖與錄影使用 Chrome、Playwright 和 FFmpeg。開發相依套件由 `package-lock.json` 鎖定。若在新目錄重建，可以先用 `npm ci` 安裝。直接遊玩不需要開發環境。

```powershell
python tools/blender/characters/textiles.py
& 'E:\tools\blender\blender.exe' -b --factory-startup --python-exit-code 1 -P tools/blender/characters/avatar.py
& 'E:\tools\blender\blender.exe' -b --factory-startup --python-exit-code 1 -P tools/blender/animals/feline.py
& 'E:\tools\blender\blender.exe' -b --factory-startup --python-exit-code 1 -P tools/blender/animals/herd-model.py
npm.cmd run build
node tests/world/geography.mjs
node tests/actors/avatar-motion.mjs
node tests/actors/feline-rig.mjs
node tests/actors/crowds.mjs
node tests/vehicles/traffic.mjs
node tests/actors/crowds-capture.mjs
node tests/integration/deep-audit.mjs
node tests/actors/actor-offline.mjs --movie
node tests/gameplay/commerce-offline.mjs
node tests/integration/offline-explorer.mjs
node tests/integration/campus-life.mjs
node tools/export/avatar-video.mjs --video
node tests/actors/feline-showcase.mjs --video
node tests/actors/herd-showcase.mjs --video
node tests/actors/wild-behavior.mjs
node tests/actors/actor-benchmark.mjs
node tools/validation/actor-report.mjs
```

`vite.config.js` 將三份 GLB 壓縮後嵌入 HTML，僅寫入 `../local/archive/2026-12-18/builds/dist-optimized/index.html` 和 `../local/archive/2026-12-18/html/Shunde-Explorer-Optimized.html`。報告腳本會核對備份、效能數據 SHA-256 和解壓後的模型。原版及備份保持不變。效能測試請和其他顯卡測試分開執行。

## 程式定位

舊版壓縮符號 `E7`、`D7`、`F7`、`I7` 對應 `src/actors/animation/avatar-gait.js` 的步長、相位、腳部狀態與足部求解。`K7`、`oS`、`xS` 分別對應 `avatar-motion.js`、`avatar-runtime.js`、`people.js`。`LF`、`WF`、`GF` 在 `motion.js`。原 `MO`、`NO`、`PO`、`LO`、`IO`、`dk` 在 `crowds-routes.js` 和 `crowds.js`。貓的 `$6`、`ob`、`cb`、`hb`、`gb`、`vb` 經 `campus-cats.js` 連到 `feline-runtime.js` 和 `feline-behavior.js`。原 `h8`、`v8`、`b8` 的牛羊職責由 `wetland-herd.js` 和 GLB 接管。發行版壓縮符號會依建置重新命名。
