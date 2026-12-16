import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {build} from 'vite'
import {mkdirSync,existsSync} from 'node:fs'
import {trackPoint,towerLanding,culture,entrance,gateway,flagBase,screenWall} from '../src/layout.js'
import {accessible,routeBetween} from '../src/routes.js'

mkdirSync('test-output',{recursive:true})
for(const p of [flagBase,screenWall])assert(!accessible(p.x,p.z))
for(const s of [-1,1]){
  assert(accessible(...trackPoint(50.6*s,0)))
  assert(!accessible(...trackPoint(50.6*s,16)))
}
const clinic=entrance(25)
const path=routeBetween(towerLanding,[clinic.x,clinic.z])
assert(path.some(([x,z])=>Math.hypot(x-culture[0],z-culture[1])<3))
assert(routeBetween([gateway.x,37],[clinic.x,clinic.z]).length>10)
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error'||e.text().includes('Stale Blender bake'))errors.push(e.text())})
  p.setDefaultTimeout(22000)
  await p.goto(pathToFileURL('dist/Lingyun.html').href)
  await p.locator('#load').waitFor({state:'hidden'})
  assert.equal(await p.locator('#place').innerText(),'文化广场')
  for(const key of ['lingyun','across']){
    await p.click('#directory');await p.click('#field-'+key)
    await p.waitForTimeout(300);await p.screenshot({path:'test-output/field-'+key+'.png'})
  }
  await p.keyboard.press('b');await p.keyboard.down('Shift');await p.keyboard.down('w')
  await p.waitForFunction(()=>document.querySelector('#interact:not([hidden])')?.textContent==='进入倚水居门诊部',null,{timeout:45000})
  await p.keyboard.up('w');await p.keyboard.up('Shift');await p.keyboard.press('e')
  await p.waitForSelector('#leave');assert.match(await p.locator('#place').innerText(),/门诊部.*大堂/)
  await p.click('#directory');await p.click('#room0')
  await p.waitForFunction(()=>document.querySelector('#place').textContent.includes('候诊区'))
  await p.screenshot({path:'test-output/field-consulting.png'})
  console.log('Tower to clinic, across the plaza and into the waiting room verified')
  await p.goto(pathToFileURL('dist/NorthGate.html').href)
  await p.locator('#load').waitFor({state:'hidden'})
  for(const [width,height] of [[1440,900],[390,844]]){
    await p.setViewportSize({width,height})
    for(const key of ['north','screen','inscription','flag','track','lingyun','across','clinic','avenue']){
      await p.click('#directory');await p.click('#field-'+key);await p.waitForTimeout(210)
      const count=await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
        const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(document.querySelector('#scene'),0,0,120,70)
        const data=ctx.getImageData(0,0,120,70).data
        resolve(new Set(new Uint32Array(data.buffer)).size)
      })))
      assert(count>130,`Blank canvas ${key} ${count}`)
      await p.screenshot({path:`test-output/scene-${key}-${width}.png`})
    }
  }
  await p.goto('about:blank')
  const result=await build({configFile:false,build:{write:false,lib:{entry:'tests/field-geometry.js',formats:['iife'],name:'Field'},minify:false}})
  const chunk=(Array.isArray(result)?result[0]:result).output.find(o=>o.type==='chunk')
  await p.addScriptTag({content:chunk.code})
  const blocked=await p.evaluate(()=>Field.check())
  assert.deepEqual(blocked,[])
  console.log('Gate openings, screen, flag plinth, stadium rails, gaps and sightlines verified')
  const withGallery=existsSync('renders/Shunde-plan.png')&&existsSync('renders/references/plan-01.jpg')
  if(withGallery)await p.goto(pathToFileURL('renders/campus.html').href)
  for(const [width,height] of withGallery?[[1440,900],[390,844],[320,640],[844,390]]:[]){
    await p.setViewportSize({width,height})
    assert.equal(await p.locator('#frames button').count(),16)
    for(const b of await p.locator('#frames button').all()){
      await b.click()
      const stats=await p.evaluate(async()=>{
        const scene=document.querySelector('#image'),ref=document.querySelector('#refImage')
        await Promise.all([scene.decode(),ref.decode()])
        return [scene.naturalWidth,scene.naturalHeight,ref.naturalWidth>0,document.documentElement.scrollWidth<=innerWidth]
      })
      const isPlan=(await b.innerText())==='全校正投影'
      assert.deepEqual(stats,[1920,isPlan?1480:1080,true,true])
    }
    await p.locator('#tabs button').first().click();await p.evaluate(()=>window.scrollTo(0,0))
    await p.screenshot({path:`test-output/renders-${width}.png`})
  }
  assert.deepEqual(errors,[])
  console.log('Nine outdoor stops verified across desktop and mobile.',withGallery?'Checked 16 Blender/reference pairs.':'Local gallery not generated, skipping gallery checks.')
}finally{await browser.close()}
