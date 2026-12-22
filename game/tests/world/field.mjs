import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {build} from 'vite'
import {PNG} from 'pngjs'
import {existsSync,readdirSync} from 'node:fs'
import {navigationPage,navigationOutput,fromSource} from './navigation-page.mjs'
import {pressHud} from '../presentation/hud-helper.mjs'
import {stadium,trackPoint,standApron,towerLanding,culture,entrance,gateway,flagBase,screenWall} from '../../src/world/map/layout.js'
import {accessible,routeBetween} from '../../src/world/map/routes.js'

const serve=await navigationPage({offline:process.env.OFFLINE_HTML||'dist/index.html'})
for(const p of [flagBase,screenWall])assert(!accessible(p.x,p.z))
for(const s of [-1,1]){
  assert(accessible(...trackPoint(stadium.radius*s,0)))
  assert.equal(accessible(...trackPoint(stadium.radius*s,16)),s>0)
  assert(!accessible(...trackPoint(46,s*standApron.end)))
  assert(accessible(...trackPoint(54,s*standApron.end)))
}
const clinic=entrance(25)
const path=routeBetween(towerLanding,[clinic.x,clinic.z])
assert(path.some(([x,z])=>Math.hypot(x-culture[0],z-culture[1])<3))
assert(routeBetween([gateway.x,37],[clinic.x,clinic.z]).length>10)
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  const click=pressHud(p,false),entry=await serve(p)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error'||e.text().includes('Stale Blender bake'))errors.push(e.text())})
  p.setDefaultTimeout(22000)
  await p.goto(entry+'#lingyun')
  await p.waitForSelector('#load[hidden]',{state:'attached',timeout:90000})
  assert.equal(await p.locator('#place').innerText(),'文化广场')
  for(const key of ['lingyun','across']){
    await click('#directory');await click('#field-'+key)
    await p.waitForTimeout(300);await p.screenshot({path:`${navigationOutput}/field-${key}.png`})
  }
  // Across faces the clinic. Park after leaving the tower's arrival radius so the
  // nearby bike cannot take priority over the entrance prompt on the landing.
  assert.equal(await p.locator('#place').innerText(),'凌云塔下')
  await p.keyboard.press('b');await p.waitForSelector('#transport[data-mode="bike"]')
  await p.keyboard.down('Shift');await p.keyboard.down('w')
  try{
    await p.waitForFunction(()=>document.querySelector('#place').textContent==='校园步道')
    assert.equal(await p.getAttribute('#transport','data-mode'),'bike')
    await p.keyboard.press('b');await p.waitForSelector('#transport[data-mode="walk"]')
    await p.waitForFunction(()=>document.querySelector('#interact:not([hidden])')?.textContent==='进入倚水居门诊部',null,{timeout:45000})
  }finally{await p.keyboard.up('w');await p.keyboard.up('Shift')}
  await p.keyboard.press('e')
  await p.waitForSelector('#leave');assert.match(await p.locator('#place').innerText(),/门诊部.*大堂/)
  await click('#directory');await click('#room0')
  await p.waitForFunction(()=>document.querySelector('#place').textContent.includes('候诊区'))
  await p.screenshot({path:`${navigationOutput}/field-consulting.png`})
  console.log('Tower to clinic, across the plaza and into the waiting room verified')
  await p.goto(entry+'#north')
  await p.locator('#load').waitFor({state:'hidden'})
  for(const [width,height] of [[1440,900],[390,844]]){
    await p.setViewportSize({width,height})
    for(const key of ['north','screen','inscription','flag','track','lingyun','across','clinic','avenue','library','zijing','courtyard','rehab','bme','seven','chunlin','wish','basketball','tennis','badminton','arena','stands','stairs','chunhua','qiushi','gallery','eastGallery','chunlinGate','taoran','wetland','wetlandEast','guixin','yiyuanWall','dormLane','parking','mudan','hongqiao','deyue','deyueLake','ruyi','adminEast','adminWest','westSteps','eastSteps','dragon','daokang','eastClass']){
      await click('#directory');await click('#field-'+key);await p.waitForTimeout(210)
      const count=await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
        const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(document.querySelector('#scene'),0,0,120,70)
        const data=ctx.getImageData(0,0,120,70).data
        resolve(new Set(new Uint32Array(data.buffer)).size)
      })))
      assert(count>130,`Blank canvas ${key} ${count}`)
      const frame=await p.screenshot({path:`${navigationOutput}/scene-${key}-${width}.png`})
      if(key==='courtyard'){
        const {data}=PNG.sync.read(frame),colors=new Map()
        let samples=0
        for(let y=Math.floor(height*.2);y<height*.8;y+=3)for(let x=Math.floor(width*.2);x<width*.8;x+=3){
          const pixel=data.readUInt32BE((y*width+x)*4)
          colors.set(pixel,(colors.get(pixel)||0)+1);samples++
        }
        const fraction=Math.max(...colors.values())/samples
        console.log('Courtyard largest flat colour',width,(100*fraction).toFixed(1)+'%')
        assert(fraction<.25,`Hedge obscures the courtyard at ${width}`)
      }
    }
  }
  await p.goto('about:blank')
  const result=await build({configFile:false,cacheDir:`${navigationOutput}/vite`,build:{write:false,outDir:navigationOutput,emptyOutDir:false,lib:{entry:'tests/world/field-geometry.js',formats:['iife'],name:'Field'},minify:false}})
  const chunk=(Array.isArray(result)?result[0]:result).output.find(o=>o.type==='chunk')
  await p.addScriptTag({content:chunk.code})
  const blocked=await p.evaluate(()=>Field.check())
  assert.deepEqual(blocked,[])
  console.log('Gate openings, screen, flag plinth, stadium rails, gaps and sightlines verified')
  const withGallery=existsSync('../local/renders/campus/Shunde-plan.png')&&existsSync('art/campus/references/field/plan-01.jpg')
  if(withGallery){
    if(fromSource)await p.unrouteAll()
    await p.goto(pathToFileURL('../media/campus.html').href)
    assert.equal(await p.getAttribute('#image','data-camera'),'29')
    const images=readdirSync('../local/renders/campus').filter(f=>/^(Shunde|Chunfeng)-.+\.png$/.test(f)&&f!=='Chunfeng-match.png').sort()
    const files=await p.locator('#frames button').evaluateAll(btn=>btn.map(el=>el.dataset.file.split('/').at(-1)).sort())
    assert.deepEqual(files,images)
    assert.equal(files.length,76)
  }
  for(const [width,height] of withGallery?[[1440,900],[390,844],[320,640],[844,390]]:[]){
    await p.setViewportSize({width,height})
    await p.locator('#tabs [data-group="all"]').click()
    assert.equal(await p.locator('#frames button:visible').count(),76)
    const shots=await p.locator('#frames button').all()
    for(const b of width===320||width===844?shots.filter((_,i)=>[0,24,28,56,57,64,66].includes(i)):shots){
      const stats=await b.evaluate(async button=>{
        button.click()
        const scene=document.querySelector('#image'),ref=document.querySelector('#refImage')
        await Promise.all([scene.decode(),ref.decode()])
        const game=document.querySelector('#go')
        return [scene.naturalWidth,scene.naturalHeight,ref.naturalWidth>0,document.documentElement.scrollWidth<=innerWidth,
          [scene,ref].every(img=>getComputedStyle(img).objectFit==='contain'&&img.clientHeight>0),
          scene.getAttribute('src')===button.dataset.file,game.hash==='#'+button.dataset.destination&&game.pathname.endsWith('/MGCollege.html')]
      })
      const id=await b.getAttribute('data-camera')
      assert.deepEqual(stats,[1920,id==='25'?1480:1080,true,true,true,true,true],`Camera ${id} at ${width}`)
    }
    await p.locator('#tabs [data-group="chunhua"]').click();await p.evaluate(()=>window.scrollTo(0,0))
    assert.equal(await p.getAttribute('#image','data-camera'),'57')
    await p.click('#next');assert.equal(await p.getAttribute('#image','data-camera'),'59')
    await p.click('#prev');await p.locator('#image').evaluate(img=>img.decode())
    await p.screenshot({path:`${navigationOutput}/renders-${width}.png`})
  }
  assert.deepEqual(errors,[])
  console.log('47 outdoor stops verified across desktop and mobile.',withGallery?'Checked Blender/reference pairs.':'Local gallery not generated, skipping gallery checks.')
}finally{await browser.close()}
