import {readFileSync,writeFileSync,existsSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {speeds} from '../../src/physics/movement/motion.js'
import {profiles} from '../../src/narrative/characters/named-profiles.js'

const file='dist/index.html',base='../local/archive/2026-12-18/html/Shunde-Explorer.original-20261218.html'
const t='local/renders/toon/',c='local/renders/character/',old='../local/renders/actors/'
const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const json=path=>JSON.parse(readFileSync(path+'.json','utf8'))
const hash=sha(file),model=sha('src/actors/assets/hero-toon.glb'),original=sha(base),size=statSync(file).size
assert.equal(original,'1fa385cc132d28240180bed6e099ff83e8b9f5e08e5c61a212f8d1ba87c5f28f')
assert(size<100_000_000)
const embedded=[...readFileSync(file,'utf8').matchAll(/data:application\/gzip;base64,([a-zA-Z0-9+/=]+)/g)].map(m=>gunzipSync(Buffer.from(m[1],'base64')))
assert.equal(embedded.length,3)
for(const name of ['hero-toon','felines','herd']){
  const bytes=readFileSync(`src/actors/assets/${name}.glb`)
  assert(embedded.some(b=>b.equals(bytes)),name)
}
const rig=json(t+'rig'),sh=json(c+'shadows/verification'),gait=json('local/test-output/motion-qa/gait'),wardrobe=json(t+'wardrobe/checks')
const crowd=json(t+'crowd/crowd-metrics'),vehicles=json(t+'vehicles/motion'),people=json(c+'people/checks'),save=json(t+'offline')
const films=['male','female'].map(name=>json(t+'actions/'+name))
assert(wardrobe.passed&&save.shared&&save.saved.fieldCat0&&!save.errors.length)
assert.equal(people.people.length,16);assert.equal(profiles.length,16)
assert(people.people.every(p=>!p.duplicate&&!p.blocked))
for(const id of [rig.sha256,sh.sha256,...films.map(x=>x.source.sha256)])assert.equal(id,model)
assert(!sh.errors.length&&sh.captures.every(s=>s.glError===0))
for(const movie of films)assert(movie.clipped===0&&movie.frames===5268&&movie.timeline.length===22&&movie.fps===60)
const stats=['original-1280','remastered-1280','original-390','remastered-390'].map((file,i)=>{
  const p=json(t+'performance/'+file)
  assert.equal(p.sha256,i%2?hash:original);assert.equal(p.frames,450);assert.equal(p.quality,2);assert(!p.errors.length)
  return {...p,file}
})
for(const [a,b] of [[0,1],[2,3]])for(const k of ['position','resolution','gpu'])assert.deepEqual(stats[a][k],stats[b][k])
const n=(v,d=0)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
const link=(file,label)=>{assert(existsSync(file),file);return `<a href="../../${file}">${label}</a>`}
const photo=(path,label)=>`<figure>${link(path,`<img loading="lazy" src="../../${path}" alt="${label}">`)}<figcaption>${label}</figcaption></figure>`
const pic=(id,label)=>photo(t+id+'.png',label)
const grid=(...items)=>`<div class="grid">${items.join('')}</div>`
const table=(cols,rows)=>`<div class="scroll"><table><thead><tr>${cols.map(v=>`<th>${v}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
const time=h=>String(h).padStart(2,'0')+':00'
const shot=(id,label)=>photo(c+'shadows/'+id+'.png',label)+' '+link(c+'shadows/'+id+'-mask.png','投影差分圖')
const turn=(id,name)=>`<figure><div class="compare ${id}" style="--split:50%"><div></div><i></i><input type="range" aria-label="${name}原圖與模型分界" value="50" min="0" max="100"></div><figcaption>${name}　原圖在左，模型在右</figcaption></figure>`
const movie=(i,id,label)=>`<article><h3>${label} · ${link(t+'actions/'+id+'.mp4','87.8 秒')}</h3><video controls playsinline preload="metadata" poster="../../${t}actions/${id}-walk.jpg" src="../../${t}actions/${id}.mp4"></video><div class="controls"><select aria-label="${label}動作章節">${films[i].timeline.map(ch=>`<option value="${ch.start/films[i].fps}">${ch.label}</option>`).join('')}</select><select aria-label="${label}播放速度"><option value="1">1×</option><option value="0.25">0.25×</option></select></div></article>`
const metrics=[['平均 FPS','fps',2],['1% Low FPS','low1',2],['平均幀時間 ms','meanMs',2],['P95 幀時間 ms','p95',2],['最慢一幀 ms','max',1],['繪製批次／幀','calls'],['三角面／幀','triangles'],['JS 記憶體 MiB','heapMiB',1],['啟動 ms','load'],['輸入至位置更新 ms','meanInputMs',2]]
const front='../../'+t+'stage/compare-front.png'
const alignment=json(t+'stage/alignment')
const expression=json(t+'expressions/checks')
assert(expression.passed&&expression.captureComplete&&expression.sha256===model)
for(const [path,digest] of Object.entries(expression.files))assert.equal(sha(path),digest,path)
const expressions=Object.values(expression.actors)
assert.equal(expressions.length,2)
for(const face of alignment)for(const part of ['nose','leftLip','rightLip']){
  assert(face[part].score>.9&&face[part].errorInReferencePixels<1.5,face.template+' '+part)
}
const report=`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Shunde Explorer 03 / TOON　人物驗收</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#183433;background:#fcfdfb;font:16px/1.7 system-ui,"Microsoft JhengHei",sans-serif}main{margin:auto;max-width:1140px;padding:0 26px 60px}header,nav,.controls{display:flex;align-items:center;gap:12px 24px;flex-wrap:wrap}header{justify-content:space-between;border-bottom:1px solid #c8d7d3;padding:19px 0 14px}header b{font-size:18px}b,th{color:#0b524b}header span{color:#aa4725}h1,h2,h3{line-height:1.32}h1{font-size:30px;margin:24px 0 8px}h2{font-size:24px;border-top:2px solid #13645c;padding-top:24px;margin:46px 0 12px}h3{font-size:18px;margin:19px 0 12px}p{max-width:850px;margin:10px 0 17px}a{color:#07665d;text-underline-offset:4px}a:hover{color:#a4360e}img,video{display:block;width:100%;height:auto}video{background:#eff4f1}figure,article{margin:0;min-width:0}figcaption{font-size:14px;color:#466260;margin-top:6px}figure a{display:block}.cover{max-width:780px;margin:0 auto}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 20px;margin:15px 0}.controls{margin-top:10px;gap:10px}select{font:inherit;color:inherit;background:white;max-width:100%;border:1px solid #b9cbc8;border-radius:5px;padding:6px}select:first-child{flex:1}.scroll{overflow:auto}table{border-collapse:collapse;white-space:nowrap;width:100%;font-variant-numeric:tabular-nums}th,td{border-bottom:1px solid #cfdbd9;padding:9px 13px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#e6efea}code{overflow-wrap:anywhere}details{margin:18px 0}summary{cursor:pointer;color:#07665d;font-weight:650}.compare,.compare div{background-image:url('${front}');background-size:206.6667% auto;background-position:1.25% 8.767%;position:relative;aspect-ratio:600/644}.compare div{background-position-x:98.75%;clip-path:inset(0 0 0 var(--split))}.compare.f,.compare.f div{background-position-y:98.493%}.compare i{position:absolute;top:0;bottom:0;left:var(--split);width:2px;background:#fff;box-shadow:0 0 4px #183433}.compare i:after{content:'‹ ›';font:700 20px/34px system-ui;position:absolute;top:68%;left:-16px;text-align:center;width:34px;border-radius:50%;color:white;background:#185750}.compare{overflow:hidden}.compare input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}.compare:focus-within{outline:2px solid #14564a}.lead{color:#4f6764}.hash{font-size:13px}.compact{font-size:14px}.caution{border-left:3px solid #d3804a;padding-left:14px}section{scroll-margin-top:15px}
@media(max-width:700px){main{padding:0 14px 32px}.grid{grid-template-columns:1fr}nav{gap:8px 16px;font-size:14px}h1{font-size:25px}h2{font-size:21px}.controls select{min-width:0}th,td{padding:8px}header{gap:6px}body{font-size:15px}}
</style></head><body><main>
<header><b>SHUNDE EXPLORER　<span>03 / TOON</span></b><nav><a href="#face">臉部疊圖</a><a href="#motion">動作</a><a href="#people">人流</a><a href="#shadow">陰影</a><a href="#results">效能</a>${link(file,'開啟遊戲')}</nav></header>
<h1>男女主角臉部對照</h1><p class="lead">左側為提供的設計圖，右側為遊戲 GLB 在 Three.js 的渲染。正面按雙眼位置對齊，兩邊均保持原比例。</p>
<div class="cover">${pic('stage/compare-front','A 自然碎髮　／　B 高馬尾')}</div>
<section id="face"><h2>五官與輪廓</h2>
${grid(turn('m','男生 A'),turn('f','女生 B'))}
${table(['正面位置偏差','鼻尖附近','左嘴角','右嘴角'],alignment.map(p=>[p.template,...['nose','leftLip','rightLip'].map(k=>n(p[k].errorInReferencePixels,2)+' px')]))}
<p class="compact">以原圖 1536 × 1024 的像素為單位。先用雙眼局部紋理估計平移與等比縮放，再以亮度的正規化互相關量測鼻尖和嘴角附近的小區域。這些數字只描述固定正面鏡頭的局部貼圖位置，無法衡量整張臉或不同角度的相似程度。${link(t+'stage/alignment.json','局部匹配紀錄')}</p>
<p>眉眼、虹膜、高光和嘴唇取自${link('art/characters/references/TOON.png','提供的原圖')}，映射到有眼窩、鼻樑、嘴唇、下頜與後腦的三維頭部。耳廓和髮束另行建模。眼球無法獨立轉動，側面仍有投影拉伸。兩人的下巴、耳緣、髮頂和馬尾與原圖有差異。</p>
${pic('stage/compare-angles','設計圖三視角與對應模型。模型鏡頭依次位於正面、45° 和 90°。')}
<h3>兩側輪廓與髮束</h3><video controls playsinline preload="metadata" src="../../${t}faces.mp4"></video><p class="compact">${link(t+'faces.mp4','10 秒近景環繞影片')}　鏡頭從正面繞至兩側，使用遊戲的角色和材質。</p>
<h3>眼瞼、微笑與閱讀</h3>
${pic('expressions/blink','眼瞼形態鍵與眼周材質共同控制閉合。首尾兩欄是完全睜眼的狀態。')}
${table(['角色','閉眼取樣幀','眼周三角面取樣','翻面','塌陷','微笑權重最大變化／5 ms'],expressions.map((a,i)=>[i?'B':'A',a.closedEyes.frames,n(a.closedEyes.triangles),a.closedEyes.reversed,a.closedEyes.collapsed,n(a.peakStep.Smile,5)]))}
<p class="compact">每秒取樣 ${expression.sampleHz} 次，統計站立和閱讀期間完全閉眼的畫面。同一三角面會在不同畫面重複取樣。${link(t+'expressions/checks.json','表情數據')}</p>
<details><summary>微笑、低頭和轉向的連續畫面</summary>${pic('expressions/smile','微笑的進入與退出')}${pic('expressions/reading','抬頭、閱讀和眨眼')}${pic('expressions/turns','左右轉向的固定鏡位')}${pic('expressions/angles','三個角度下的自然表情與微笑')}</details>
${grid(...[0,45,90].flatMap(a=>['A','B'].map(s=>pic('stage/'+s+'-portrait-'+a,s+'　校園實景 '+a+'°'))))}
<details><summary>上一版與這一版的面部差異</summary>${grid(...['male','female'].flatMap((id,i)=>[photo(old+'head-'+id+'.png','上一版 '+(i?'B':'A')),pic('head-'+id,'本版 '+(i?'B':'A'))]))}</details></section>
<section><h2>身體、髮型與穿搭</h2>
${table(['角色','身高 cm','頭身比','預設造型三角面','骨骼'],rig.standing.map(s=>[s.sex==='F'?'B':'A',n(s.height*100,2),n(s.headRatio,2),n(s.triangles),s.bones]))}
<p>角色共用 ${rig.skinCount} 套骨架、${rig.clips.length} 段動畫。預設三角面數高於建議的 8 萬。穿搭採用遮罩及抬臂、髖部彎曲、背帶修正形態，極端動作下仍可能有穿插。${link(t+'rig.json','骨架與獨立測試數據')}</p>
${pic('avatar-male','A　正面、側面、背面和 45°')}${pic('avatar-female','B　正面、側面、背面和 45°')}
${grid(pic('wardrobe/desktop-male-editor','暫停選單的角色外觀'),pic('wardrobe/desktop-female-editor','髮色、配件和三組保存欄位'))}
<p>${link(t+'wardrobe/touch390-male-editor.png','男生觸控預覽')}　${link(t+'wardrobe/touch390-female-editor.png','女生觸控預覽')}</p>
${pic('wardrobe/desktop-hair','10 款男生髮型與 12 款女生髮型')}${pic('wardrobe/desktop-outfits','兩套模板的十組預設穿搭')}
<p>${link(t+'wardrobe/desktop-rotation.png','旋轉檢查')}　${link(t+'wardrobe/desktop-motions.png','穿搭與動作')}　${link(t+'wardrobe/touch390-hair.png','窄螢幕髮型')}　${link(t+'wardrobe/checks.json','換裝測試紀錄')}</p></section>
<section id="motion"><h2>步態、轉向與騎乘</h2>
<p>每段影片含 22 個章節，分別在獨立展示場用遊戲程式逐幀渲染。每秒 60 幀的影片可切換四分之一速度。校園裡的效能見下方測量。</p>
${grid(movie(0,'male','男生 A'),movie(1,'female','女生 B'))}
${grid(...[['bike-72','自行車'],['scooter-80','電動車'],['coat-run-43','白大褂跑步'],['coat-bike--70','白大褂騎車']].flatMap(([id,label])=>['A','B'].map(s=>pic('stage/'+s+'-'+id,s+'　'+label))))}
${table(['動作','速度 m/s','每分鐘落腳數'],Object.entries(gait.measured).map(([k,v],i)=>[['慢走','步行','快走','慢跑','跑步','衝刺'][i],k,n(v.spm,2)]))}
<p>30、60、120 Hz 下共取 ${n(gait.samples)} 筆支撐腳樣本。用踝骨重建的支撐點最大漂移為 ${n(gait.drift*1000,6)} 毫米。此值只反映鎖定點的誤差，鞋面與每級樓梯的接觸仍需另行觀察。${link('local/test-output/motion-qa/gait.json','步態數據')}</p>
<p>男女各測自行車、電動車、滑板和汽車，共 ${vehicles.transfers.length} 次上下車。兩輪車取樣 ${vehicles.contacts.reduce((v,s)=>v+s.samples,0)} 次，掌心距握把軸線最遠 ${n(Math.max(...vehicles.contacts.map(s=>s.maxPalmDistance))*1000,2)} 毫米，鞋底目標偏差最大 ${n(Math.max(...vehicles.contacts.map(s=>s.maxSoleDistance))*1000,5)} 毫米。${link(t+'vehicles/motion.json','接觸數據')}　${link(t+'vehicles/browser.json','遊戲控制器測試')}</p>
<details><summary>八種移動速度</summary><p>最後一次速度表未列數字，按原版提高約 15%，僅套用一次。NPC 各自採用獨立步速。</p>${table(['模式','一般 m/s','上限 m/s'],Object.values(speeds).map((p,i)=>[['步行','跑步','滑板','自行車','電動車','汽車','划船','游泳'][i],p.cruise,p.max]))}</details></section>
<section id="people"><h2>固定角色與日夜人流</h2><p>在春華堂北側翰林路，將觀測中心固定在 (60, 0, −239)，使用高畫質、自然人流和固定鏡位。可見人數按至少 12 個未受遮蔽的角色像素計算，排除陰影。60 米總數含普通行人和固定角色等其他人物。</p>
${table(['時間','5 米','10 米','60 米','畫面可見'],crowd.captures.filter(x=>!x.weather).map(x=>[link(t+'crowd/'+x.file,time(x.hour)),x.within5,x.within10,x.totalWithin60m,x.onScreen]))}
<p>近距離依模板變換髮型、膚色、臉型和衣物。中遠距離改用簡化網格和批次渲染。${link(t+'crowd/crowd-metrics.json','人流統計')}　${link('src/narrative/characters/named-profiles.js','固定角色設定')}</p>
${grid(...[['lin-zhixia','林知夏在圖書館'],['gate-talk','王叔的對話'],['gate-walk','同行'],['gate-shot','合照']].map(([id,name])=>photo(c+'people/'+id+'.png',name)))}
<details><summary>16 名固定角色的訪查紀錄</summary>${table(['姓名','訪查位置','步速 m/s'],people.people.map(p=>{const who=profiles.find(x=>x.id===p.id);return [link(c+'people/'+p.id+'.png',who.name),p.label,who.speed]}))}</details>
<h3>校園動物與觀察冊</h3><p>沿用前版的貓咪及牛羊模型。本版離線測試已讀取舊有貓名、互動記錄、年級和性別設定，完成觀察、撫摸、餵食與換裝後再載入。${link(t+'offline.json','存檔測試')}</p>
${grid(photo(old+'cats/portraits.png','八隻校園貓的模型展示'),pic('journal','遊戲內的觀察冊'))}<p>${link(t+'campus-pet.mp4','本版撫摸與餵食影片')}　${link(old+'cats/motion.mp4','貓咪動作展示')}　${link(old+'herd/herd.mp4','牛羊覓食展示')}</p></section>
<section id="shadow"><h2>校園內的動態投影</h2><p>共測 ${sh.captures.length} 個鏡位與條件。差分圖取自開啟及關閉角色投影的兩次繪製，完全被遮蔽的情況可能沒有差異。${link(c+'shadows/verification.json','陰影與深度資料')}</p>
${grid(...[7,10,12,17,20,2].map(h=>`<div>${shot('time-'+String(h).padStart(2,'0'),time(h))}</div>`))}
<details><summary>天氣、路面、交通工具和室內</summary>${grid(...[['rain','雨天'],['overcast','陰天'],['lamp-west','路燈西側'],['lamp-east','路燈東側'],['stairs','樓梯'],['grass','草坪'],['asphalt','柏油路'],['rider','騎手'],['crowd','普通人群'],['named-campus','固定角色'],['library-night','圖書館夜間'],['market','超市'],['bank','銀行'],['room303','宿舍'],['bike','自行車'],['scooter','電動車'],['car','汽車'],['aerial-return','上帝視角返回']].map(([id,name])=>`<div>${shot(id,name)}</div>`))}</details></section>
<section id="results"><h2>同機效能比較</h2><p>Windows、Chrome、GeForce RTX 5060，北門同一位置，08:00 晴天，高畫質。各取連續 450 幀。390 × 844 是這台電腦的觸控視窗，實體手機效能尚未驗證。</p>
${table(['指標',...stats.map((s,i)=>link(t+'performance/'+s.file+'.json',(i%2?'新版 ':'原版 ')+s.resolution.join(' × ')))],metrics.map(([label,k,d])=>[label,...stats.map(s=>n(k==='max'?Math.max(...s.slowest):s[k],d))]))}
<p class="caution">1% Low 由最慢五幀的平均時間換算。JS 記憶體為單次堆取樣，未計顯示卡記憶體。輸入延遲為五次模擬按鍵到座標更新的平均時間。載入時間包括角色材質和反射首次繪製，測試結果只代表這條路段。</p>
${grid(pic('performance/original-1280','原版北門'),pic('performance/remastered-1280','新版北門'))}
<h3>保留與交付</h3><p>原版檔案 SHA-256 與備份一致。地圖回歸檢驗覆蓋 52 個外輪廓、3 組水域邊界、18 座橋、45 條路線、44 處入口台階。離線檢查涵蓋宿舍、樓梯、教室、天氣、相簿、銀行及購物。</p>
<p>${link(file,'離線遊戲')}　${n(size)} 位元組。三份內嵌模型解壓後均與原始 GLB 逐位元組相符。</p>
<p>${link('art/characters/blender/StudentM.blend','Blender A')}　${link('art/characters/blender/StudentF.blend','Blender B')}　${link('src/actors/assets/hero-toon.glb','人物與動畫 GLB')}　${link('src/actors/assets/felines.glb','貓咪 GLB')}　${link('src/actors/assets/herd.glb','牛羊 GLB')}　${link('docs/characters/Character-build.md','資源來源與生成步驟')}</p>
<p class="hash">遊戲 SHA-256　<code>${hash}</code><br>人物 SHA-256　<code>${model}</code></p></section></main>
<script>
for(const box of document.querySelectorAll('.compare'))box.querySelector('input').oninput=e=>box.style.setProperty('--split',e.target.value+'%')
for(const item of document.querySelectorAll('article')){
  const video=item.querySelector('video'),[chapter,rate]=item.querySelectorAll('select')
  chapter.onchange=()=>{video.currentTime=Number(chapter.value);video.play().catch(()=>{})}
  rate.onchange=()=>video.playbackRate=Number(rate.value)
  video.ontimeupdate=()=>{if(document.activeElement!==chapter)chapter.selectedIndex=Array.from(chapter.options).findLastIndex(opt=>+opt.value<=video.currentTime+.002)}
}
</script></body></html>`
writeFileSync('local/renders/Shunde-Character-Validation.html',report)
console.log({size,hash,model,shadowCases:sh.captures.length,people:people.people.length,chapters:films[0].timeline.length})
