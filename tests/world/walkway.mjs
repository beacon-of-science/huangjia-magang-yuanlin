import assert from 'node:assert/strict'
import {navigationOutput,navigationPage} from './navigation-page.mjs'
import {pressHud,revealHud} from '../presentation/hud-helper.mjs'
import {chromium} from 'playwright'
import {galleries,labSideDoors,onDeck} from '../../src/world/interiors/teaching-access.js'
import {entrance,segmentDistance} from '../../src/world/map/layout.js'

const serve=await navigationPage({offline:process.env.OFFLINE_HTML||'dist/index.html'})
assert.equal(galleries.length,7)
assert.equal(galleries.flatMap(g=>g.exits).length,17)
assert.equal(labSideDoors.length,5)
for(const gallery of galleries)for(const door of gallery.exits){
  const {ring}=entrance(door.site).block
  assert(ring.some((a,i)=>segmentDistance(...door.point,a,ring[(i+1)%ring.length])<.21),`Detached door ${door.site}`)
  assert(onDeck(gallery,door.x,door.z))
}

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  for(const [width,height] of [[1440,900],[390,844]]){
    const mobile=width<500
    const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,offline:true})
    const entry=await serve(p)
    p.on('request',r=>{if(/^https?:/.test(r.url())&&r.url()!==entry)errors.push(r.url())})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const click=pressHud(p,mobile)
    const place=label=>p.waitForFunction(label=>document.querySelector('#place').textContent===label,label)
    const frame=async name=>{
      const pixels=await p.locator('#scene').evaluate(canvas=>new Promise(resolve=>requestAnimationFrame(()=>{
        const ctx=document.createElement('canvas').getContext('2d')
        ctx.drawImage(canvas,0,0,112,64)
        resolve(Array.from(new Uint32Array(ctx.getImageData(0,0,112,64).data.buffer)))
      })))
      assert(new Set(pixels).size>155,'Empty walkway '+name)
      await p.screenshot({path:`${navigationOutput}/bridge-${name}-${width}.png`})
      return pixels
    }
    async function cross(to){
      await p.keyboard.down('w')
      try{await p.waitForFunction(to=>document.querySelector('#interact:not([hidden])')?.textContent==='进入'+to+'二楼',to)}
      finally{await p.keyboard.up('w')}
    }
    await p.goto(entry+'#walkway')
    await p.waitForSelector('#load[hidden]',{state:'attached',timeout:90000})
    await place('秋实堂二层连廊')
    assert(await p.isHidden('#bike'))
    assert(await p.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect(),b=box('leave')
      return ['map','overview','directory','view','weather','hudMenu'].map(box).every(a=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top)
    }))
    const initial=await frame('qiushi-tower')
    await click('#run');await cross('秋实堂五栋')
    const arrival=await frame('qiushi-5')
    assert(arrival.filter((v,i)=>v!==initial[i]).length>initial.length*.2)
    await click('#interact');await place('秋实堂五栋 · 2 楼大堂')
    await click('#directory');await click('#teachingFloor2');await click('#room1')
    await place('秋实堂五栋 · 2F 形态学实验室')
    await click('#leave');await place('秋实堂五栋 · 2 楼大堂')
    await click('#directory');await click('#link1580039814');await place('秋实堂二层连廊')
    await cross('秋实堂塔楼');await click('#interact');await place('秋实堂塔楼 · 2 楼大堂')
    await click('#leave');await revealHud(p,'#bike')
    await click('#directory');await click('#site5');await click('#link1347352452');await place('春华堂二层连廊')
    await frame('chunhua');await cross('春华堂塔楼');await click('#interact');await place('春华堂塔楼 · 2 楼大堂')
    await click('#directory');await click('#link1347352447');await place('春华堂二层连廊')
    await click('#leave');await place('春华堂塔楼 · 2 楼大堂')
    await p.close();console.log('Walkway traversal and second-floor transitions passed',width)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
