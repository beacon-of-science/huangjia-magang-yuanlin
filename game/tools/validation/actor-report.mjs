import {readFileSync,writeFileSync,statSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const release='../local/archive/2026-12-18/html/Shunde-Explorer-Optimized.html',original='../local/archive/2026-12-18/html/Shunde-Explorer.original-20261218.html',dir='../local/renders/actors/'
const game=readFileSync(release,'utf8'),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const json=p=>JSON.parse(readFileSync(dir+p+'.json','utf8'))
const hash=sha(release),backup=sha('../local/archive/2026-12-18/html/Shunde-Explorer.original-20261218.html')
assert.equal(sha(original),backup);assert.equal(backup,'1fa385cc132d28240180bed6e099ff83e8b9f5e08e5c61a212f8d1ba87c5f28f')
assert(statSync(release).size<100_000_000)
const glbs=['students','felines','herd'].map(n=>`${n==='students'?'../local/archive/2026-12-18/models':'src/actors/assets'}/${n}.glb`)
const decoded=[...game.matchAll(/data:application\/gzip;base64,([a-zA-Z0-9+/=]+)/g)].map(m=>gunzipSync(Buffer.from(m[1],'base64')))
for(const path of glbs)assert(decoded.some(b=>b.equals(readFileSync(path))))
const gait=json('gait'),cats=json('cats/verification'),herd=json('herd/checks'),audit=json('audit'),crowd=json('crowd/crowd-metrics'),save=json('offline')
assert(save.shared&&save.saved.fieldCat0&&save.errors.length===0)
const stats=['original-1280','optimized-1280','original-390','optimized-390'].map(n=>json('performance/'+n))
for(const [i,s] of stats.entries()){assert.equal(s.sha256,i%2?hash:backup);assert.equal(s.errors.length,0)}
const L=(path,name)=>{assert(existsSync(path),path);return `<a href="../../${path}">${name}</a>`}
const img=(path,name)=>`<figure>${L(path,`<img loading="lazy" src="../../${path}" alt="${name}">`)}<figcaption>${name}</figcaption></figure>`
const pic=(p,n)=>img(dir+p+'.png',n)
const vid=(p,n,still)=>`<figure><video controls playsinline preload="none" poster="../../${dir}${still}.png" src="../../${dir}${p}.mp4"></video><figcaption>${L(dir+p+'.mp4',n)}</figcaption></figure>`
const grid=(...items)=>`<div class="grid">${items.join('')}</div>`
const table=(head,rows)=>`<div class="scroll"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
const perf=[['平均 FPS','fps'],['1% Low FPS','low1'],['平均幀時間 ms','meanMs'],['P95 幀時間 ms','p95'],['繪製批次／幀','calls'],['三角面／幀','triangles'],['JS 堆 MiB','heapMiB'],['載入 ms','load'],['輸入到位移 ms','meanInputMs']]
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>順德校區漫遊｜人物與動物驗收</title>
<style>*{box-sizing:border-box}body{margin:auto;padding:24px;max-width:1180px;color:#203233;background:#fbfcfc;font:16px/1.7 system-ui,"Microsoft JhengHei",sans-serif}h1,h2,h3{line-height:1.3}h1{font-size:32px}h2{margin:44px 0 14px;padding-top:16px;border-top:2px solid #14726c;color:#124f4d}h3{margin:24px 0 8px}nav{display:flex;gap:18px;flex-wrap:wrap;margin-bottom:24px}a{color:#006960;text-underline-offset:4px}figure{margin:0 0 14px;min-width:0}figcaption{font-size:14px;color:#445856}img,video{display:block;width:100%;margin-bottom:6px;border-radius:5px}table{border-collapse:collapse;min-width:100%;white-space:nowrap;font-variant-numeric:tabular-nums}td,th{padding:8px 14px;border-bottom:1px solid #c0ccca;text-align:right}td:first-child,th:first-child{text-align:left}th{background:#e4efec}tr:nth-child(even){background:#f1f5f4}code{overflow-wrap:anywhere}summary{cursor:pointer;font-weight:bold}p,details{margin:12px 0}strong{color:#943710}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.scroll{overflow-x:auto}@media(max-width:720px){.grid{grid-template-columns:1fr}body{padding:14px}h1{font-size:26px}}</style>
<main><small>南方醫科大學 · 順德校區　2026 年 12 月 18 日</small><h1>人物、動物與動態表現驗收</h1>
<nav>${L(release,'開啟離線遊戲')}<a href="#perf">效能對照</a><a href="#people">人物與動作</a><a href="#animals">動物與互動</a><a href="#flow">校園人流</a><a href="#files">模型與重建</a></nav>
<p>發行檔共 ${statSync(release).size.toLocaleString('en-US')} bytes。三份內嵌模型經 gzip 解壓後，逐位元比對均與獨立 GLB 相同。使用支援 WebGL 2 與 DecompressionStream 的現代瀏覽器即可離線遊玩。</p>
<p><strong>桌面高畫質平均超過 60 FPS，最慢 1% 幀未達 60 FPS。</strong> 同一台電腦的窄視口測試無法推算實體手機的 GPU、記憶體和長時間散熱表現。模型偏半寫實，尚可見部分手指、衣物和鞋襪交疊。</p>
<section id="perf"><h2>同機效能對照</h2><p>Windows · Chrome · RTX 5060 · 高畫質 · 08:00 · 北門崗亭 (12.6, 0, 21.1)。分別使用兩份發行 HTML 的記憶體測試副本，僅加入狀態與渲染器讀取點。每個案例等待 3.6 秒後取 150 個幀間隔。</p>
${table(['指標','原版 1280×720','新版 1280×720','原版 390×844','新版 390×844'],perf.map(([n,k])=>[n,...stats.map(s=>s[k].toLocaleString('en-US',{maximumFractionDigits:2}))]))}
<p>1% Low 取最慢兩幀的平均時間換算。JS 堆是瀏覽器一次採樣，不含顯存。載入包含測試頁攔截與場景建立。輸入延遲取五次合成按鍵事件至偵測到座標改變的平均值，不含硬體與顯示器；各值為單次短測，可能隨背景負載改變。</p>
${grid(pic('performance/original-1280','原版 · 北門'),pic('performance/optimized-1280','新版 · 北門'))}
<details><summary>窄視口與量測紀錄</summary>${grid(pic('performance/original-390','原版 · 390×844'),pic('performance/optimized-390','新版 · 390×844'))}${['original-1280','optimized-1280','original-390','optimized-390'].map(n=>L(dir+'performance/'+n+'.json',n)).join(' · ')}</details></section>
<section id="people"><h2>人物外觀與步態</h2><p>以 MakeHuman HM08 基礎網格與男女青年形變資料重建頭部、耳朵、手臂和五指。Blender 共用 34 根骨骼，預設男生 51,883 面，女生 53,699 面。12 種髮型、6 種上衣與 4 種下裝可在「我的學生證」選擇。臉部有 10 組形變，低頭角度由頭骨與眼瞼共同驅動。髮束與背包由附加骨驅動。</p>
${grid(img('../media/deep/avatar-walk.png','原版 · 專案留存的步行三視圖'),pic('avatar-walk','新版 · 步行三視圖'),pic('avatar-male','男生 · 正面、側面、背面'),pic('avatar-female','女生 · 正面、側面、背面'),pic('head-male','男生 · 頭部'),pic('head-female','女生 · 頭部'))}
<details><summary>十二種髮型與服裝搭配</summary>${grid(...Array.from({length:12},(_,i)=>pic('style-'+i,`${i<6?'男生':'女生'} · ${i%6+1}`)))}</details>
<h3>左右腳合計的落腳事件</h3>${table(['狀態','速度 m/s','14 秒落腳數','步／分'],Object.entries(gait.measured).map(([speed,m],i)=>[['慢走','步行','快走','慢跑','跑步','衝刺'][i],speed,m.count,m.spm.toFixed(2)]))}
<p>30、60、120 Hz 平地轉彎測試包含 ${gait.samples} 組同腳同支點連續樣本。從腳踝反算的鎖定點最大幀間偏移 ${(gait.drift*1000).toFixed(6)} mm。這個數值描述 IK 鎖定期間的數值誤差，未涵蓋換腳、急轉釋放或所有地形的可見鞋底滑移。</p>
<p>角色使用 Blender 烘焙的原創關鍵幀與執行時 IK，未引入外部動捕。一般走跑按位移推進，腳步音效跟隨接觸事件。騎乘、坐姿、道具和跌倒會使用原遊戲關節作為控制點，轉到同一可見蒙皮角色。27 段動畫均已檢查資料有效性和循環片段端點，部分動作由控制器直接驅動。</p>
${grid(vid('avatar-walk','步行 · 三視圖','avatar-walk'),vid('avatar-run','跑步 · 三視圖','avatar-run'),vid('avatar-sprint','衝刺 · 三視圖','avatar-sprint'),vid('actions','急停、轉身、跳躍、測試階梯、騎車、駕駛、撐傘、坐下、看手機、閱讀、喝水、躺下','bike'))}
<details><summary>各段動畫檢查</summary>${table(['動畫','秒','軌道','循環端點差值'],gait.checks.map(c=>[c.name,c.duration.toFixed(2),c.tracks,c.loop?c.endpointDelta.toFixed(6):'單次動作']))}</details>
<h3>控制器與制動測試</h3>${table(['模式','常速 m/s','最高 m/s','最高速制停 m'],Object.entries(audit.spec).map(([k,a])=>[k,a[2].speed.toFixed(2),a[3].speed.toFixed(2),a[3].braking.toFixed(2)]))}
<p>在乾燥路面或水面以 60 Hz 測量控制器，包含主動煞車。遊戲一般移動採 1/120 秒固定步長，最多追趕 10 步，插值顯示位置。極長幀會捨棄多餘累積時間。鏡頭晃動與動態視野可在快捷設定關閉。</p></section>
<section id="animals"><h2>校貓、牛羊與環境動物</h2>${pic('cats/portraits','蛋撻、墨墨、糯米、桂花、松子、雪團、栗子、小滿')}
<p>每隻校貓 ${cats.triangles} 個三角面，${cats.bones} 根骨骼，尾部 10 節，共 ${cats.clips.length} 段動畫。沿用八個活動區、暱稱與照護紀錄。先陪校貓玩，回訪後開啟「觀察冊」，選擇性格。答錯可重試，答對記錄進度並提示下一個位置。校園日記會列出已記錄的校貓。</p>
${grid(pic('cats/comparison','貓咪 · 版本對照'),pic('cats/movement','貓咪 · 骨骼動作'),vid('campus-pet','離線遊戲實錄 · 角色撫摸及餵食','stroke'),vid('cats/motion','行走、小跑、奔跑、坐下、舔毛、蜷睡、伸展和哈欠','cats/pose-Walk'),vid('cats/bench','松子 · 跳上和跳下長椅','cats/bench'),vid('cats/interactions','獨立互動測試 · 舊版手部道具相容路徑','cats/feed-960'))}
${table(['步態','速度 m/s','樣本','平均滑移 mm','最大滑移 mm'],Object.entries(cats.stance).map(([k,v])=>[k,v.metresPerSecond,v.samples,v.meanSlipMm,v.maxSlipMm]))}
<p>表中為直線支撐期足部誤差。跳躍動畫局部取樣仍出現約 3.32 mm 穿地，急轉與所有台階尚未逐點核實。避雨和陰涼行為使用各活動區的目標偏移，未對每處日照作物理求解。</p>
${grid(pic('herd/before-calf','原版 · 小牛'),pic('herd/calf','新版 · 小牛'),pic('herd/before-lamb','原版 · 小羊'),pic('herd/lamb','新版 · 小羊'),vid('herd/herd','覓食、吃草、轉向、休息和起身','herd/graze'),pic('herd/rest','休息姿勢'))}
<p>小牛 27,708 面、小羊 32,508 面，28 根骨骼，6 段動畫。直行 ${herd.motion.straightWalk.samples} 個樣本最大蹄骨漂移 1.41 mm。鳥類、魚類、蝴蝶和蜻蜓採分段程式化網格與實例化渲染。已測鳥類驚飛與落地、魚群水域和蜻蜓懸停，未逐一驗證所有樹枝、欄杆停棲點。</p></section>
<section id="flow"><h2>翰林路固定機位人流</h2><p>春華堂北側，玩家在 (60, 0, -239)，鏡頭在 (9, 5.7, -235)。1280×720 高畫質、自然人流，切換時段後模擬 6 秒。半徑統計包含原有路人、騎士與巡邏角色。畫面可見數用角色 ID 和深度遮擋檢測，至少 12 個可見像素，範圍不限 60 米。</p>
${table(['時間與截圖','5 m','10 m','60 m','畫面可見','撐傘'],crowd.captures.map(o=>[L(dir+'crowd/'+o.file,String(o.hour).padStart(2,'0')+':00'+(o.weather?' 暴雨':'')),o.within5,o.within10,o.totalWithin60m,o.onScreen,o.umbrellas]))}
${grid(pic('crowd/crowd-08','08:00'),pic('crowd/crowd-10','10:00'),pic('crowd/crowd-12','12:00'),pic('crowd/crowd-17','17:00'),pic('crowd/crowd-21','21:00'),pic('crowd/crowd-02','02:00'))}
<p>四檔附近常規人流上限 14／24／38／48，倍率 0.65／0.85／1／1。近、中距離共用蒙皮和材質，遠距離使用分部件實例，透過遲滯減少反覆切換。遠景仍有輪廓跳變，動作比例採隨機權重，未保證每個區域都固定符合目標百分比。</p></section>
<section id="files"><h2>地圖、存檔與檔案</h2><p>改動前用專案原始碼建置，產物 SHA-256 與原始 HTML 相同。地理測試涵蓋 52 個輪廓、3 個水域、18 座橋、45 條路線及 44 處入口台階。抽查 ${Object.values(audit.placement.counts).reduce((a,b)=>a+b,0)} 個配置項目或取樣點，配置異常 ${audit.placement.issues.length} 項。10 組碰撞後起身測試通過。未移動建築、重鋪道路或刪減植被。測試無法保證每個視角、房間和動畫組合皆無穿插。</p>
<p>已用獨立的斷網 Chrome 環境驗證宿舍與教室、樓梯、天台、暴雨、相機、相簿、日記、銀行、便利店與結帳。另在原版測試頁寫入範例存檔，確認新版能讀取同一環境的校貓名稱、照護狀態、學院、性別與上衣顏色，重載後仍保留新增進度。其他瀏覽器可能依檔案路徑隔離本機儲存空間。</p>
${grid(pic('field','校貓觀察冊'),pic('outfit-menu','我的學生證'))}
${table(['資源','Blender','GLB','生成腳本'],[['人物','avatar','students','avatar'],['校貓','felines','felines','feline'],['牛羊','herd','herd','herd-model']].map(([label,b,g,s])=>[label,L(b==='avatar'?'../local/archive/2026-12-18/models/actor-avatar.blend':'art/animals/blender/'+b+'.blend',b+'.blend'),L(glbs.find(p=>p.endsWith('/'+g+'.glb')),g+'.glb'),L('tools/blender/'+(b==='avatar'?'characters':'animals')+'/'+s+'.py',s+'.py')]))}
<p>${L('docs/characters/Actor-build.md','建模流程與授權說明')} · ${L('tools/blender/characters/couture.py','服裝與人體')} · ${L('tools/blender/characters/textiles.py','材質生成')} · ${L(dir+'gait.json','步態')} · ${L(dir+'crowd/crowd-metrics.json','人流')} · ${L(dir+'cats/verification.json','貓咪')} · ${L(dir+'herd/checks.json','牛羊')} · ${L(dir+'herd/wild-checks.json','環境動物')} · ${L(dir+'audit.json','開發期配置與碰撞測試')} · ${L(dir+'offline.json','離線存檔')}</p>
<p>原版與備份 <code>${backup}</code><br>新版 <code>${hash}</code></p></section></main></html>`
writeFileSync('local/renders/Shunde-Validation.html',html)
console.log('Checked backup, benchmark hashes and 3 embedded GLBs. Report bytes',Buffer.byteLength(html))
