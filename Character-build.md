# Shunde Explorer 03 / TOON

`Shunde-Explorer-Character-Remastered.html` 可直接離線開啟。新版驗收圖與影片放在 `renders/sculpt/`。`Shunde-Character-Validation.html` 為歷史記錄。舊頁與新模型的對照以解碼後 GLB 的 SHA-256 為準。

## 人物來源

`renders/character/reference/TOON.png` 是委託人提供的 1536 × 1024 設計圖。`tools/portrait-atlas.py` 保留膚色及鼻部細節，移除眉眼和唇線，再轉成兩張 512 × 712 的面部貼圖。`tools/portrait.py` 依額頭、眼窩、顴骨、鼻樑、唇峰、下頜及後腦的剖面建模。`tools/auricle.py` 製作耳廓、耳甲腔與耳垂。`tools/toon.py` 生成髮底、髮束、髮尾權重和手部抓握形態。

`tools/features.py` 建立虹膜、眼白、瞳孔、高光、眼瞼、眉與唇部。眼球用球面片，`EyeL` 與 `EyeR` 轉動虹膜。`JawControl` 帶動下唇與下巴，`Jaw` 調整臉寬。`src/hair-styles.js` 是 M01 至 M06、F01 至 F06 共用對照，生成器經 `tools/avatar-parts.mjs` 讀取。`UnderCap` 和 `ClearPack` 分別處理帽內收束和背包避讓。舊收藏未記錄性別時按首次載入時的模板遷移，並保留原收藏欄位。原稿未提供相機參數或深度，三維輪廓為多視角推算。

手臂與手掌以 MakeHuman HM08 的 CC0 幾何及形態資料為基礎，見 `tools/hm08.obj` 檔頭與 `tools/base`。`tools/couture.py` 和 `tools/tailor.py` 負責肢體、衣物及配件。`tools/avatar.py` 建立骨架與動畫關鍵幀。動作使用自製曲線、姿態混合、接觸約束及即時 IK，未引入外部動捕。遊戲使用 `src/character-look.js` 的光照及 `src/avatar-runtime.js` 的配件控制。通用 GLB 檢視器可能同時顯示多套衣服、兩個角色與 LOD，請用 Blender 專案或遊戲衣櫃檢視預設穿搭。Blender 兩個檔案共享同一套資源，分別預先顯示 A、B。切換材質預覽可查看面部貼圖。

## 重新建置

實測環境為 Windows、Node 26、Blender 5.3.1、Python、NumPy、Pillow、SciPy、Chrome、FFmpeg 與 FFprobe。遊戲執行不需安裝開發工具。已有 GLB、WebP 與 PNG 時只需安裝鎖定的 npm 套件並執行建置。若要重造角色，依下列順序執行。

```powershell
npm.cmd ci
python tools/portrait-atlas.py
& 'E:\tools\blender\blender.exe' -b --factory-startup --python-exit-code 1 -P tools/avatar.py -- --toon
npm.cmd run build
```

`vite.config.js` 內嵌程式、圖片與授權聲明，將三個 GLB 以 gzip 壓縮，再用 Base64 封裝。宿舍夜景以原始 GLB 嵌入。正式單檔必須小於 100,000,000 位元組。建置後執行 `node tests/character-delivery.mjs` 比對兩份輸出和四個模型，並驗證權重、骨序、舊存檔遷移與帽子切換。不要省略 `--toon`。`tools/textiles.py` 只在需要重新生成布料等圖集時執行。

## 驗證與錄影

歷史對照需將原始 `Shunde-Explorer.html` 放在測試副本，與本次新頁分開。`tests/sculpt-stage.mjs` 另從 `BEFORE_GLB` 或 `test-output/sculpt-original/src/hero-toon.glb` 讀取修改前人模。`tests/garment-fit.mjs` 使用 `BLENDER` 或本機建模路徑執行 BVH 檢查。相交三角形數包含正常接觸與隱藏重疊，需配合各姿勢的近景圖判讀。測量效能期間應讓其他錄影程序先結束。

```powershell
node tests/geography.mjs
node tests/toon-rig.mjs
node tests/toon-ear-check.mjs
node tests/character-delivery.mjs
node tests/sculpt-stage.mjs
node tests/garment-fit.mjs
node tests/motion-regression.mjs
node tests/motion-vehicles.mjs
node tests/npc-offline.mjs
node tests/avatar-motion.mjs
node tests/vehicle-motion.mjs
node tests/vehicle-showcase.mjs
node tools/avatar-video.mjs --portraits
node tests/toon-stage.mjs
node tests/toon-expression.mjs
node tests/toon-actions.mjs --final
node tests/toon-wardrobe.mjs
node tests/character-shadows.mjs
node tests/crowds-capture.mjs
node tests/named-people.mjs
node tests/actor-offline.mjs --movie
node tests/commerce-offline.mjs
node tests/offline-explorer.mjs
node tests/actor-benchmark.mjs
node tools/toon-report.mjs
node tests/toon-report.mjs
```

主角動作片在固定步長的展示場拍攝，逐幀輸出至 60 FPS。面部影片用同一個模型分別渲染 A、B，鏡頭在左右 90° 之間移動。校園近照使用測試鏡頭進入原遊戲世界。攝影機探針只在測試時注入。片源幀率與遊戲實測幀率分開記錄。
