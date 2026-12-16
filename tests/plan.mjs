import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {PNG} from 'pngjs'

mkdirSync('test-output',{recursive:true})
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
try{
  for(const [width,height] of [[1440,900],[390,844]]){
    const p=await browser.newPage({viewport:{width,height},hasTouch:width<500,isMobile:width<500})
    p.on('pageerror',e=>issues.push(String(e)))
    p.on('console',e=>{if(e.type()==='error'||e.text().includes('Stale Blender bake'))issues.push(e.text())})
    await p.goto(pathToFileURL('dist/Plan.html').href)
    await p.waitForSelector('#alignment[data-ready="true"]')
    assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN')
    const opacity=async v=>p.locator('#opacity').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},v)
    await p.click('#linework');await opacity(100);const original=await sample(p)
    assert(new Set(original).size>80)
    await p.screenshot({path:`test-output/plan-source-${width}.png`})
    await opacity(0);const bare=await sample(p)
    assert(original.filter((v,i)=>Math.abs(v-bare[i])>48).length>1600)
    await p.click('#linework');await opacity(62)
    assert.equal(await p.locator('#amount').innerText(),'62%')
    for(const region of ['all','gate','axis','classes','plaza','lake','tower','rooms','athletics','library']){
      await p.selectOption('#planFocus',region)
      const colors=new Set(await sample(p));assert(colors.size>60,region+' is blank')
      if(['all','classes','rooms','tower','athletics'].includes(region))await p.screenshot({path:`test-output/map-${region}-${width}.png`})
    }
    for(const [w,h] of [[width,height],[320,640],[844,390],[1024,768]]){
      await p.setViewportSize({width:w,height:h})
      const errors=await p.evaluate(()=>{
        const controls=['projection','planControls','magnify','walk','scale','north'].map(id=>[id,document.getElementById(id).getBoundingClientRect()])
        const bad=[]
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
    await p.click('#aerial');await p.click('#alignment');await p.selectOption('#planFocus','rooms');await p.click('#arrive')
    await p.waitForFunction(()=>document.querySelector('#place').innerText==='春风园')
    await p.close();console.log('Overlay, opacity, focus, travel and layout verified',width,height)
  }
  assert.deepEqual(issues,[])
}finally{await browser.close()}
