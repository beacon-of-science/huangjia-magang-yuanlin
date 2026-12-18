import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PNG} from 'pngjs'
import {legacySurvey,navigationOutput,navigationPage,checkOverview,surveyDistances} from './navigation-page.mjs'
import {pressHud} from '../presentation/hud-helper.mjs'

const offline=process.env.OFFLINE_HTML||'dist/index.html'
const serve=await navigationPage({offline})
surveyDistances()
if(process.argv.includes('--published'))assert(readFileSync('Shunde-Explorer.html').equals(readFileSync('dist/index.html')),'Offline build is out of date')
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const issues=[]
async function sample(page){
  // The static orthographic scene redraws only on change. Read the presented frame after compositing.
  const {data,width,height}=PNG.sync.read(await page.screenshot())
  const values=[]
  for(let j=0;j<100;j++)for(let i=0;i<156;i++){
    const k=(Math.floor(height*(.25+.55*j/100))*width+Math.floor(width*(.1+.8*i/156)))*4
    values.push(data[k]+data[k+1]+data[k+2])
  }
  return values
}
async function measure(p,width,height){
  const mobile=width<500,x=width/2,y=height/2
  const pick=(x,y)=>mobile?p.touchscreen.tap(x,y):p.mouse.click(x,y)
  const read=()=>p.locator('#distance').innerText()
  const trace=p.locator('#rulerTrace')
  await p.selectOption('#planFocus','tower')
  await p.click('#measure')
  await p.waitForSelector('#rulerBar')
  assert(await p.locator('#clearPoints').isDisabled())
  const unit=await p.locator('#scale').evaluate(el=>parseFloat(el.innerText)/parseFloat(el.style.width))
  await pick(x-40,y-30);assert.equal(await read(),'已选起点')
  await pick(x+40,y+30)
  const measured=await read()
  assert.equal(measured,(100*unit).toFixed(1)+' 米')
  const segment=async()=>trace.evaluate(el=>parseFloat(el.style.width))
  assert(Math.abs(await segment()-100)<.05)
  const frame=PNG.sync.read(await p.screenshot({path:`${navigationOutput}/ruler-${width}.png`}))
  for(const [px,py] of [[x-40,y-30],[x+40,y+30]]){
    const idx=(py*frame.width+px)*4
    assert(frame.data[idx]>240&&frame.data[idx+2]<115,'Missing ruler endpoint')
  }
  await p.click('#zoomIn')
  await p.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('#rulerTrace').style.width)-140)<.1)
  const startX=()=>trace.evaluate(el=>parseFloat(el.style.left)),before=await startX()
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+45,y+27,{steps:5});await p.mouse.up()
  await p.waitForFunction(v=>Math.abs(parseFloat(document.querySelector('#rulerTrace').style.left)-v-45)<.2,before)
  assert.equal(await read(),measured)
  if(mobile){
    const session=await p.context().newCDPSession(p)
    const gesture=(type,offset)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:offset?[-1,1].map(s=>({x:x+s*offset,y,id:s+2})):[]})
    await gesture('touchStart',32);await gesture('touchMove',52);await gesture('touchEnd',0)
    await session.detach()
  }else await p.mouse.wheel(0,-120)
  await p.waitForFunction(()=>parseFloat(document.querySelector('#rulerTrace').style.width)>142)
  assert.equal(await read(),measured)
  await p.click('#undoPoint');assert.equal(await read(),'已选起点')
  await pick(x+15,y);assert.match(await read(),/^\d+\.\d 米$/)
  await pick(x,y);assert.equal(await read(),'已选起点')
  await p.click('#clearPoints');assert(await trace.isHidden())
  await pick(x,y);await p.selectOption('#planFocus','rooms');assert(await trace.isHidden())
  await pick(x,y);await p.click('#resetOrbit');assert(await trace.isHidden())
  await p.click('#alignment');assert(await p.locator('#measure').isHidden())
  assert(await p.locator('#labels').isVisible())
  await p.click('#alignment');assert.equal(await p.locator('#measure').getAttribute('aria-pressed'),'false')
  await p.click('#measure')
  for(const [id,area,metres] of [['screen','gate',58.4],['square','tower',45.5],['clinic','tower',77.8],['across','tower',122.2]]){
    await p.selectOption('#rulerPair',id)
    assert.equal(await p.inputValue('#planFocus'),area)
    assert.equal(await read(),metres+' 米')
    await p.waitForFunction(m=>{
      const bar=document.querySelector('#scale'),line=document.querySelector('#rulerTrace')
      return Math.abs(parseFloat(line.style.width)*parseFloat(bar.textContent)/parseFloat(bar.style.width)-m)<.06
    },metres)
  }
  await p.screenshot({path:`${navigationOutput}/tower-clinic-${width}.png`})
  await p.click('#undoPoint');assert.equal(await p.inputValue('#rulerPair'),'')
  await p.selectOption('#rulerPair','across')
  console.log('100px at map scale, zoom, drag, undo and clearing verified',width,measured)
}
try{
  for(const [width,height] of [[1440,900],[390,844]]){
    const p=await browser.newPage({viewport:{width,height},hasTouch:width<500,isMobile:width<500,offline:true})
    const entry=await serve(p)
    p.on('request',r=>{if(/^https?:/.test(r.url())&&r.url()!==entry)issues.push(r.url())})
    p.on('pageerror',e=>issues.push(String(e)))
    p.on('console',e=>{if(e.type()==='error'||e.text().includes('Stale Blender bake'))issues.push(e.text())})
    if(!legacySurvey){
      const click=pressHud(p,width<500)
      await p.goto(entry+'#map')
      await p.waitForSelector('#bigmap canvas',{timeout:90000})
      assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN')
      assert.equal(await p.locator('.guideRow').count(),46)
      assert.equal(await p.locator('.buildingRow').count(),45)
      assert(new Set(await sample(p)).size>80,'Empty campus map')
      await checkOverview(p,width<500)
      await click('#overview');await p.waitForSelector('.ov-pin:visible')
      await click('#ov-tags');await p.waitForSelector('.ov-pin:visible',{state:'hidden'})
      await click('#ov-tags');await p.waitForSelector('.ov-pin:visible')
      await click('#ov-close')
      await click('#directory');await click('#site9');await click('#floor3');await click('#room2')
      await p.waitForFunction(()=>document.querySelector('#place').textContent.includes('303'))
      await p.close();console.log(width,'Survey distances, map, 3D search and room 303 passed')
      continue
    }
    await p.goto(entry+'#plan')
    await p.waitForSelector('#alignment[data-ready="true"]')
    assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN')
    const opacity=async v=>p.locator('#opacity').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},v)
    await p.click('#linework');await opacity(100);const original=await sample(p)
    assert(new Set(original).size>80)
    await p.screenshot({path:`${navigationOutput}/plan-source-${width}.png`})
    await opacity(0);const bare=await sample(p)
    assert(original.filter((v,i)=>Math.abs(v-bare[i])>48).length>1600)
    await p.click('#linework');await opacity(62)
    assert.equal(await p.locator('#amount').innerText(),'62%')
    for(const region of ['all','gate','axis','classes','chunhua','qiushi','plaza','lake','tower','rooms','athletics','stands','library','seven','wish','bme','rehab','tennis','basketball','badminton','arena']){
      await p.selectOption('#planFocus',region)
      const colors=new Set(await sample(p));assert(colors.size>60,region+' is blank')
      if(['all','classes','chunhua','qiushi','rooms','tower','athletics','stands'].includes(region))await p.screenshot({path:`${navigationOutput}/map-${region}-${width}.png`})
    }
    await measure(p,width,height)
    for(const [w,h] of [[width,height],[320,640],[375,667],[844,390],[667,375],[600,320],[1024,768]]){
      await p.setViewportSize({width:w,height:h})
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
      const errors=await p.evaluate(()=>{
        const controls=['#projection','#planControls','#magnify','#walk','#scale','#north','#directory','#identity','nav','#osm'].map(id=>[id,document.querySelector(id).getBoundingClientRect()])
        const bad=[]
        const panel=document.querySelector('#planControls').getBoundingClientRect()
        for(const id of ['#rulerStart','#rulerEnd']){
          const {x,y,width,height}=document.querySelector(id).getBoundingClientRect()
          if(x<0||y<0||x+width>innerWidth||y+height>innerHeight)bad.push(id+' off screen')
          if(x<panel.right&&x+width>panel.left&&y<panel.bottom&&y+height>panel.top)bad.push(id+' behind panel')
        }
        for(const [i,[id,b]]of controls.entries()){
          if(b.left<0||b.top<0||b.bottom>innerHeight||b.right>innerWidth)bad.push(id+' clipped')
          for(const [key,q]of controls.slice(i+1))if(Math.min(q.right,b.right)>Math.max(q.left,b.left)+1&&Math.min(q.bottom,b.bottom)>Math.max(q.top,b.top)+1)bad.push(id+' overlaps '+key)
        }
        return bad
      })
      assert.deepEqual(errors,[],w+'px: '+errors.join(', '))
    }
    await p.setViewportSize({width,height});await p.selectOption('#planFocus','tower');await p.click('#arrive')
    await p.waitForFunction(()=>document.querySelector('#place').innerText==='文化广场')
    assert(!await p.locator('#scene').evaluate(el=>el.classList.contains('measuring')))
    await p.click('#aerial');await p.click('#alignment');await p.selectOption('#planFocus','rooms');await p.click('#arrive')
    await p.waitForFunction(()=>document.querySelector('#place').innerText==='春风园')
    await p.click('#directory');await p.click('#site9');await p.click('#floor3');await p.click('#room2')
    await p.waitForFunction(()=>document.querySelector('#place').textContent.includes('303'))
    await p.close();console.log('Overlay, opacity, focus, travel and layout verified',width,height)
  }
  assert.deepEqual(issues,[])
}finally{await browser.close()}
