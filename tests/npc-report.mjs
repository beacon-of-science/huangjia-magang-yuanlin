import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'

const dir='local/renders/sculpt/npc',read=name=>JSON.parse(readFileSync(`${dir}/${name}.json`,'utf8'))
const d=read('offline/regression-D'),crowds=read('density'),falls=read('falls'),audit=read('protection'),sh=read('shadows/verification')
for(const item of [crowds,falls,audit,sh])assert.equal(item.sha256,d.model)
assert.equal(d.runs.length,2)
for(const run of d.runs)assert(run.passed&&!run.errors.length)
const number=n=>Math.round(n).toLocaleString('en-US')
const residents=existsSync(`${dir}/residents.json`)?read('residents'):null
if(residents)assert.equal(residents.sha256,d.model)
const named=residents?`<h2>固定人物與室內接待</h2><p>已核對 ${residents.people.length} 位具名人物的地點與近距離互動，以及 ${residents.rooms.length} 個房間的接待角色。<a href="residents.json">查看人物與房間記錄</a></p>
<div class="scroll"><table><thead><tr><th>人物</th><th>活動地點</th><th>動作</th><th>髮型</th></tr></thead><tbody>${residents.people.map(p=>`<tr><th>${p.near.at(-1).slice(1,-2)}</th><td>${p.label}</td><td>${p.action}</td><td>${p.skins.find(s=>s.startsWith('Cut')).slice(3)}</td></tr>`).join('')}</tbody></table></div>`:''
const image=(path,text)=>{
  assert(existsSync(`${dir}/${path}`),path)
  return `<figure><a href="${path}"><img src="${path}" alt="${text}"></a><figcaption>${text}</figcaption></figure>`
}
const pairs=crowds.comparison.map(c=>{
  const hour=String(c.hour).padStart(2,'0')+':00'+(c.weather?' · 暴雨':'')
  return `<div class="pair">${['before','after'].map((k,i)=>image(`${k}/${c.file}`,`${hour}　${i?'修改後':'修改前'}　畫面內 ${c[k].onScreen} 人，60 公尺內 ${c[k].totalWithin60m} 人`)).join('')}</div>`
}).join('')
const masks=Object.entries({shopkeeper:'店員招手',stairs:'樓梯接地',fallen:'跌倒',bike:'自行車',guard:'值勤保安','named-rain':'雨天撐傘','named-night':'夜間巡邏','named-library':'閱覽室','named-clerk':'超市收銀員',crowd:'人群',wardrobe:'更換服裝與背包','wardrobe-return':'換回原配',mobile:'手機尺寸'}).map(([name,title])=>{
  const data=sh.captures.find(c=>c.name===name)
  return `<div class="pair">${image(`shadows/${name}.png`,title)}${image(`shadows/${name}-mask.png`,`${number(data.changed)} 個差異像素，${data.depth.length} 次深度繪製`)}</div>`
}).join('')
const labels={wardrobe:'外觀與穿搭存檔',resident:'王叔的交談記錄','hour-8':'早上 08:00','hour-21':'晚間 21:00','hour-2':'凌晨 02:00',shop:'櫃檯碰撞',receipt:'購物收據',bank:'銀行取款',aerial:'校園航拍',roam:'返回自由探索'}
const offline=d.runs.map((run,i)=>`<h3>${run.width} × ${run.height}　${i?'觸控視窗模擬':'桌面'}</h3><div class="${i?'touch':'pair'}">${Object.entries(labels).map(([name,text])=>image(`offline/${run.mode}-${name}.png`,text)).join('')}</div>`).join('')
const table=d.runs.map(({width,height,performance:p})=>`<tr><th>${width} × ${height}</th><td>${p.fps.toFixed(1)}</td><td>${p.meanMs.toFixed(2)}</td><td>${p.p95Ms.toFixed(1)}</td><td>${number(p.calls)}</td><td>${number(p.triangles)}</td><td>${number(p.heapMiB)}</td></tr>`).join('')
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shunde Explorer | 人物回歸驗收</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#1c302f;font:16px/1.65 system-ui,'Microsoft JhengHei',sans-serif;background:#f9fbfa}main{max-width:1152px;margin:auto;padding:22px 24px 64px}header,nav,.links{display:flex;align-items:center;flex-wrap:wrap;gap:12px 22px}header{justify-content:space-between;border-bottom:2px solid #165d51;padding-bottom:14px}a{color:#156353;text-underline-offset:4px}h1{font-size:28px;margin:24px 0 4px}h2{font-size:22px;border-top:1px solid #bbcfc7;margin:34px 0 10px;padding-top:20px}h3{font-size:17px}p{margin:6px 0 16px;max-width:82ch}.pair,.touch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 18px}.touch{grid-template-columns:repeat(5,minmax(0,1fr))}figure{margin:0 0 12px}img{display:block;width:100%;height:auto}figcaption{margin-top:6px;font-size:14px;color:#375650}code{overflow-wrap:anywhere}table{border-collapse:collapse;width:100%;white-space:nowrap;font-variant-numeric:tabular-nums}th,td{padding:9px;text-align:right;border-bottom:1px solid #cfded7}th:first-child{text-align:left}thead{background:#e3f0eb}.scroll{overflow:auto;margin-bottom:12px}strong{color:#953716}@media(max-width:760px){main{padding:15px}.pair{grid-template-columns:1fr}.touch{grid-template-columns:1fr 1fr}h1{font-size:23px}}
</style><main><header><b>Shunde Explorer　順德校區</b><nav><a href="#density">人流</a><a href="#shadow">陰影</a><a href="#offline">離線驗收</a><a href="#files">檔案核對</a></nav></header>
<h1>人物、商店與日夜人流</h1>
<p>兩種視窗均通過離線操作測試。桌面幀率低於每秒 60 幀的目標。手機尺寸採用同一部電腦模擬，仍需真機量測。</p>
<div class="pair">${image('keeper/keeper-960.png','紅阿姨 · 店員模型與招手姿勢')}${image('shadows/shopkeeper.png','遊戲內的 7-Eleven 櫃檯')}</div>
<h2 id="density">同一鏡位的人流變化</h2><p>春華堂北側翰林路，1280 × 720，垂直視角 46°。以遊戲深度緩衝剔除遮擋後，人物至少佔 12 個像素才計入畫面人數。周邊統計包括其他行人與騎車者。10 個地點、4 級畫質均未檢出行人與場景障礙重疊。</p>${pairs}
${named}<h2 id="shadow">角色投影與接地</h2><p>${sh.captures.length} 組鏡位均無 WebGL 錯誤，蒙皮網格投射與接收檢查沒有缺件。樹蔭遮擋案例的差異像素為零。以下差分圖採用同一時刻、相同鏡位，第二次繪製關閉指定角色的投影。</p>
<p>四種服裝各以每秒 ${falls.fps} 幀檢查 ${falls.framesPerOutfit} 幀平地跌倒與起身。可見蒙皮網格保持一致，鞋底最低點離地最大值為 ${Math.max(...falls.falls.map(f=>f.maximumSoleYmm)).toFixed(2)} mm。</p>${masks}
<h2 id="offline">離線遊戲驗收</h2><p>Chrome ${d.browser}，${d.host.cpu.trim()}，${d.host.ramGiB.toFixed(1)} GiB RAM。${d.runs[0].performance.gpu}。北門畫質 2，每組記錄 120 幀。繪製次數及三角面為每幀平均值。記憶體為 JavaScript 堆積用量。</p>
<div class="scroll"><table><thead><tr><th>視窗</th><th>FPS</th><th>平均 ms</th><th>P95 ms</th><th>繪製次數</th><th>三角面</th><th>堆積 MiB</th></tr></thead><tbody>${table}</tbody></table></div>
<p>穿搭儲存及重新載入使用原始離線頁。其餘檢查使用同一份 HTML 的測試副本，僅增加讀取遊戲物件及切換測試位置的入口。全程停用網路，未記錄到外部網路請求或控制台錯誤。</p>${offline}
<h2 id="files">模型與地圖保護核對</h2><p>比對 ${Object.keys(audit.protectedFiles).length} 個來源檔案與 ${Object.keys(audit.sections).length} 個共用程式區段，與開始時的版本一致。測試 HTML 為 ${number(d.bytes)} bytes。</p>
<p>GLB SHA-256　<code>${d.model}</code><br>HTML SHA-256　<code>${d.sha256}</code></p>
<div class="links"><a href="offline/regression-D.json">離線紀錄</a><a href="density.json">人流量測</a><a href="falls.json">跌倒與起身</a><a href="shadows/verification.json">陰影量測</a><a href="protection.json">保護清單</a></div></main></html>`
const file=`${dir}/index.html`
writeFileSync(file,html)
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
  const page=await browser.newPage({offline:true})
  for(const [width,height] of [[1280,720],[390,844]]){
    await page.setViewportSize({width,height});await page.goto(pathToFileURL(file).href)
    const status=await page.evaluate(()=>({count:document.images.length,loaded:[...document.images].every(img=>img.complete&&img.naturalWidth),overflow:document.documentElement.scrollWidth>innerWidth}))
    console.log(width,status);assert(status.loaded&&!status.overflow)
    await page.screenshot({path:`local/test-output/npc-qa/report-${width}.png`})
  }
}finally{await browser.close()}
