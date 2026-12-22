# Student 動作取得與重定向

這套工具只讀取人物工程及執行模型。正式外部動作和自有測試使用不同目錄。`--fixture` 只處理專案自有的 `StudentM.blend` 動作，產物均標明 `NON-MIXAMO`。轉換器不會下載素材、修改 `.blend`、合併遊戲 GLB 或打包發布。

## 取得和授權

[Adobe Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)（2021-09-14）列出適用 Adobe ID、免訂閱及免版稅的遊戲用途，並列明 Enterprise ID、Federated ID 及帳號國家代碼為中國的限制。以官方服務對帳號實際提供的功能為準。若需登入，由帳號持有人在 [Mixamo 官網](https://www.mixamo.com/) 完成。不要交付密碼、驗證碼、工作階段資料或繞過服務限制。

[Adobe General Terms of Use](https://www.adobe.com/legal/terms.html)（2025-10-03 生效）第 3.6 節允許在嵌入最終作品之前修改內容檔案，散布須與最終作品結合，禁止在作品之外獨立散布。另有個別授權時應先查核其適用條件。將下載檔、獨立片段、暫存和證據留在已忽略的 `local/`，不要將 FBX、可重用動畫庫、獨立動作 GLB 或帶有原始資源的工程上傳至公開倉庫。發布前檢查最終遊戲、公開倉庫和交接包各自包含的檔案。

### 已整合的三批動作

本輪登記 33 個動畫來源，選用 24 個。Remy、Megan 為候選角色，遊戲使用原有 Student 男女網格。X Bot 的校準檔為 `characters/TPose.fbx`，另兩段 Megan 動作以 `characters/Megan.fbx` 校準。所有路徑相對於本機的 `../local/mixamo/`。

| 批次 | FBX 與用途 | 封裝位置 |
| --- | --- | --- |
| 基礎 | `Idle`、`Walk`、`Run` | `converted/` |
| `--campus` | `Treading Water` 用於原地踩水，前進仍用 `Swim`。`Waving Gesture` 用於揮手 | `converted/campus/` |
| `--semester` | [19 個檔名、幀區間與基準](../../tools/animation/semester-takes.json)，包括跌倒、兩種起身、移動、跳躍、落地和交談 | `converted/semester/` |

後兩批分別使用以下命令，將 `$batch` 設為對應參數。每批均以當時已安裝的 Student 工程和 GLB 作為輸入，依次產生 34、35、43 段。重建歷史批次前先比對 `packing.json` 的 `base`，在已有 43 段的工程中只需執行驗收。缺少來源時依上表補齊已授權的 FBX，並以來源登記工具確認，勿以另一骨架或相似檔名替代。

```powershell
python tools/animation/source_register.py --check
& $blender @bg -P tools/animation/retarget.py -- $batch
node tools/animation/pack-clips.mjs $batch
& $blender @bg -P tools/animation/student-library.py -- $batch
```

在本機候選通過核對後才安裝兩份 Student 與 GLB。正式工程以 `node tests/actors/semester-motion.mjs` 驗證，另用 `& $blender @bg -P tests/actors/waist-source.py -- --semester` 比對上肢。來源名中的 Death 僅標識所選幀區間，遊戲中碰撞會恢復站立。

### 首批手動清單

1. 在官網選定同一個 `X Bot`，全程不換角色。四個檔案均用 `FBX Binary (.fbx)`。選項可用時設 `30` fps、`Keyframe Reduction = none`、`Mirror` 關閉、`Overdrive = 50`、`Character Arm-Space = 50`。網站若無某項，記錄實際設定。
2. 依下表選擇預覽。步行與跑步挑自然直行、雙手空置的一個完整步態週期，包含左右各一步，開啟 `In Place`。第一幀和末幀應是同一腳同一動作階段。避免起步、停步、轉向、持械、舞蹈及多週期片段。待機不選大幅擺動或交叉腳姿勢。
3. 分別按 `Download`，確認選項後下載，保留原始資料和 SHA-256。將工作副本按表命名。記錄下載日期、官網網址、預覽完整名稱與描述、角色、總幀數、裁剪區間、參數、原檔名及授權查核日期。同名搜尋命中可能有多份，不以檔名推斷來源。正式輸入未齊時可先用 `--clip Walk` 單獨處理。

| 搜尋或角色頁 | 預覽和下載選項 | 相對於專案根目錄的輸入 |
| --- | --- | --- |
| X Bot 的 T-pose 或 T-Pose | 正面直立、水平展臂、雙腳朝前，選 `With Skin`，只用作骨架校準 | `../local/mixamo/characters/TPose.fbx` |
| Breathing Idle | 原地呼吸循環，`Without Skin` | `../local/mixamo/animations/Idle.fbx` |
| Walking | 自然步行，`In Place`、`Without Skin` | `../local/mixamo/animations/Walk.fbx` |
| Running | 自然跑步且有騰空期，`In Place`、`Without Skin` | `../local/mixamo/animations/Run.fbx` |

## 男女候選與來源清單

角色評估另取男女兩個穿著完整的角色，同樣用 `FBX Binary`、`With Skin`，保留原材質和 T 姿。若有外部圖片，保留與 FBX 的相對路徑。預設輸入為 `../local/mixamo/characters/Male.fbx` 和 `Female.fbx`。可以保留下載原名，用 `--male` 和 `--female` 指定相對於 `characters/` 的檔名或子路徑。一次只看其中一位時使用 `--sex M` 或 `--sex F`。動作校準的 `TPose.fbx` 仍應與三個動作使用同一角色。

```powershell
$blender = if ($env:BLENDER) { $env:BLENDER } else { 'blender' }
$bg = @('-b','--factory-startup','--disable-autoexec','--python-exit-code','1')
python tools/animation/source_register.py --update
& $blender @bg -P tools/animation/candidates.py -- --male Male.fbx --female Female.fbx --render
```

`source_register.py --update` 遞迴掃描 `characters/` 和 `animations/`，以 SHA-256 維護 `../local/mixamo/source-register.json`。相同內容保留多個路徑，改名保留既有紀錄，同名檔內容變更後建立新紀錄。已移走資料保留在清單，`paths` 為空陣列。無參數只預覽。`--check` 在無素材、清單過時、非二進位 FBX 或有待補欄位時以非零狀態結束。`review` 是人工紀錄，可用 `pending`、`confirmed`、`rejected`。工具不會代替授權審查。以下示例用實際名稱和日期替換變數，網址只填公開頁面。

```powershell
python tools/animation/source_register.py --record characters/Male.fbx --name $assetName --url 'https://www.mixamo.com/' --acquired $dateISO --character $characterName --settings 'FBX Binary, With Skin, T-pose' --review pending
python tools/animation/source_register.py --check
```

`candidates.py` 在 Blender 分別載入當前 Student 工程和候選 FBX，渲染靜止綁定姿勢。每個候選按性別及雜湊前 12 位建立獨立報告。`local/test-output/animation/candidates/fbx/` 的 JSON 有頂點、三角面、UV、形態鍵、材質、貼圖解碼與來源、權重、父子骨架、主要骨骼映射和尺寸。`rgba8Bytes` 為未壓縮 RGBA8 的估算，不含 mipmap。`staticGlb.bytes` 是暫時導出單個候選所測得的位元組數，包含蒙皮及可導出的貼圖，不含動作，不能當成最後離線頁的大小。驗收後不保留此暫存 GLB。

`local/renders/animation/candidates/fbx/` 下每個候選的 `student/` 與 `candidate/` 各有正面、45 度、左面、背面、右面五張。環境有 FFmpeg 時同時產生 `comparison.png`，上排是 Student、下排是候選。鏡頭依身形取景，量測尺寸以報告為準。若材質未使用頂點色，可加 `--vertex-colors` 另產生 `-colors` 預覽，只在未接線的 Base Color 上插入頂點色。主骨映射成功仍需檢查骨序、綁定變換、臉部形態鍵、手指及背包，勿直接替換遊戲蒙皮。

自有帶皮 FBX 測試只讀原工程，將可見網格、改名骨架及封裝貼圖輸出至 `../local/mixamo/non-mixamo/characters/`，對照結果在 `candidates/non-mixamo/`。此模式為自有 FBX 還原頂點色材質連線。

```powershell
& $blender @bg -P tools/animation/candidate_fixture.py
& $blender @bg -P tools/animation/candidates.py -- --fixture --render
```

## 轉換與驗收

在專案根目錄執行，先依鎖檔安裝依賴。下列範例使用 Blender 5.3.1。工具優先讀 `art/characters/blender/StudentM.blend`、`StudentF.blend` 及 `src/actors/assets/hero-toon.glb`，並相容舊版 `art/blender/characters/` 和 `src/hero-toon.glb`。重新執行會更新同名本機輸出。需保留舊的驗收圖或輸出時先另行備份。

```powershell
$blender = if ($env:BLENDER) { $env:BLENDER } else { 'blender' }
$bg = @('-b','--factory-startup','--disable-autoexec','--python-exit-code','1')
foreach ($sex in 'M','F') {
  & $blender @bg -P tools/animation/inspect_student.py -- --sex $sex --render
}
& $blender @bg -P tools/animation/retarget.py -- --clip Idle Walk Run
node tools/animation/check-clips.mjs
foreach ($sex in 'M','F') {
  & $blender @bg -P tools/animation/review_motion.py -- --sex $sex --render
}
```

自有資料驗證如下。手工改過手臂動作時先重跑 `fixture.py`，避免使用舊動作驗收新版工程。

```powershell
& $blender @bg -P tools/animation/fixture.py
& $blender @bg -P tools/animation/retarget.py -- --fixture
node tools/animation/check-clips.mjs --fixture
foreach ($sex in 'M','F') {
  & $blender @bg -P tools/animation/review_motion.py -- --sex $sex --fixture --render
  & $blender @bg -P tools/animation/review_motion.py -- --sex $sex --fixture --clip Walk Run --sequence
}
```

`fixture.py` 用自有動作產生獨立 FBX，改成 T 姿、不同骨軸、旋轉 180 度及 1.17 倍尺寸。`../local/mixamo/non-mixamo/source.json` 保存來源雜湊。轉換時在閉環、移相和貼地之前逐幀比對原本的 21 個主要關節與骨盆，角度容差 0.0001 弧度、位置容差 0.00001 公尺。這只能驗證自有 FBX 往返，外部 FBX 必須另做獨立驗收。

### 骨架對照

| 來源（省略 mixamorig 前綴） | 目標 |
| --- | --- |
| Hips、Spine、Spine2、Neck、Head | Pelvis、Spine、Chest、Neck、Skull |
| Left / Right 肩臂 Shoulder、Arm、ForeArm、Hand | L / R 加 Clavicle、Arm、Forearm、Palm |
| Left / Right 腿足 UpLeg、Leg、Foot、ToeBase | L / R 加 Thigh、Shin、Ankle、Toe |

轉換時先用雙髖方向校正朝向，按兩側大腿及小腿總長比例換算位移。以 T 姿作世界空間旋轉基準，根據骨段方向補償展臂與垂臂的差異，最後依目標父骨求局部旋轉。`Chest` 使用 `Spine2` 的累積旋轉，無此骨時使用 `Spine1`。背包、衣襬和髮尾沿用原工程，眼睛與下頜由角色系統控制。

X Bot 的 `Thumb`、`Index`、`Middle`、`Ring` 和 `Pinky` 各取 1、2、3 三節，末端標記不作額外旋轉。30 個指節換算成 10 條獨立控制軌，輸出對應 `Digit0` 至 `Digit4`，拇指在最後。遊戲的 [手部修形](../../src/actors/rig/fingers.js) 按網格連通性分指，疊加指節彎曲及拇指對掌，保留 37 骨和原車把形態鍵。若輸入缺少指節，生產工具回退至自有手指，正式三段驗收會要求每段 32 條來源軌道。`--fixture` 仍只比對 22 條主骨軌道。

已驗收的本機角色原檔為 `Remy.fbx` 與 `Megan.fbx`，後者下載原名為 `Ch22_nonPBR.fbx`。在 `characters/` 內依此放置後可執行 `candidates.py -- --male Remy.fbx --female Megan.fbx --render`。`fit_candidates.py -- --name Remy` 或 `--name Megan` 產生本機校園造型候選，保留原生骨架並使用 Student 驅動。檢查原生髮型、服裝與現有換裝系統的相容性後再決定如何採用。原始 FBX 及這兩個候選工程不隨遊戲發布。

### 輸出接口

- 完成首批三個循環的回讀與驗收後，執行 `node tools/animation/pack-clips.mjs`。`../local/mixamo/converted/packing.json` 的 `inventory` 逐段保存官網名稱、角色、公開來源、下載日期、設定、來源及校準檔雜湊、Blender 幀區間與幀率、秒數、循環、原地播放方式和候選 GLB 雜湊。`originalTravelMeters` 為換算至遊戲比例後、去除首尾漂移前的骨盆位移。封裝不代表已發布。`--fixture` 的清單只寫入 `converted/non-mixamo/`，不填寫官網來源及日期。可用 `node --test tests/actors/clip-inventory.mjs` 獨立驗證來源與時間檢查。
- 每段另產生一個僅含 Action 的 `.blend`，可在 Blender 以 File → Append → Action 將 `Student.Idle`、`Student.Walk` 或 `Student.Run` 加入 Student 工程。`retarget.py` 把動作烘焙到目標骨架的局部空間，重新載入男女兩份工程逐幀驗證骨盆及旋轉，再將誤差和雜湊寫到同名 JSON。保留在 `../local/mixamo/converted/`，不隨遊戲分發。
- 正式候選檔為 `../local/mixamo/converted/Idle.glb`、`Walk.glb`、`Run.glb`。自有測試只寫 `../local/mixamo/converted/non-mixamo/`。同目錄 JSON 記錄來源、T 姿、目標和輸出 SHA-256、實際映射、時間及校正數值。外部來源標為 `User-supplied FBX`，來源授權需另核對。
- 每個 GLB 只有一個同名動畫，無模型、皮膚、材質、圖片或外部依賴。37 個節點依目標 `skin.joints` 排序，保留其父子關係與局部綁定變換。合成須按**骨名**重映射節點，兩份文件的數字索引不同。用新的骨架雜湊重新驗收後才能整合。
- 動畫按 30 fps 採樣，時間單位秒，包含閉環末鍵。使用 Float32、`LINEAR`、Y 軸向上、前進方向負 Z。35 條軌道包括 `Pelvis.translation`（Three.js 的 `Pelvis.position`，局部公尺值）和 34 條 `rotation`（Three.js 的 `quaternion`，局部 XYZW 絕對旋轉）。沒有縮放軌或外層位移。水平去除線性漂移並置中，保留週期內的左右重心，右腳前伸對齊零相位。以實際鞋底頂點修正支撐高度，保留跑步騰空。
- `inspect_student.py` 寫入 `local/test-output/animation/Student{M,F}.json`，另可輸出正、左、背、右、45 度及臉部近景至 `local/renders/animation/Student{M,F}/`。`review_motion.py` 從 GLB 重新匯入動作並驅動原工程，驗收數據和渲染分別寫在上述兩個父目錄的 `fbx/` 或 `non-mixamo/` 下。`--render` 每段四張，`--sequence` 逐幀渲染並略去重複末幀。
- 核對肩線、手掌與背包間距、腰側衣物交疊、膝蓋方向、腳掌接觸、跑步騰空及循環接點。鞋底檢查只量測取樣幀的垂直高度。世界座標足鎖、斜坡、轉向、載具和碰撞仍需在整合後跑遊戲回歸。若來源的手臂、步幅或循環不合，調整下載參數或修剪來源後重新驗收。
