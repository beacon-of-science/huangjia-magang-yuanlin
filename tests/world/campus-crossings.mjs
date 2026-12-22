import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../../tools/build/offline-game.mjs'
import {pressHud} from '../presentation/hud-helper.mjs'
import {PNG} from 'pngjs'
import {lakeSteps} from '../../src/world/map/layout.js'

// Inspect the production movement loop. No test API is added to the game file.
const probe={name:'movement-check',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('openStop(firstStop)',
    `window.walkCheck={state,openStop,travel};openStop(firstStop)`)
}}
const {output}=await build({configFile:false,plugins:[probe,viteSingleFile()],build:{write:false},logLevel:'error'})
const html=compressModels(output.find(f=>f.fileName==='index.html').source)
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
mkdirSync('local/test-output',{recursive:true})
try{
  for(const [width,height] of [[1366,820],[390,844]]){
    const mobile=width<500,errors=[]
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}))
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(45000)
    await page.goto('http://campus.test/#dormLane')
    await page.waitForSelector('#load[hidden]',{state:'attached'})
    const pos=()=>page.evaluate(()=>window.walkCheck.state.pos.toArray())
    const view=async key=>{
      await page.evaluate(key=>window.walkCheck.openStop(key),key)
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    }
    const shot=async name=>{
      const frame=PNG.sync.read(await page.screenshot({path:`local/test-output/walkcheck-${name}-${width}.png`}))
      const rgb=new Set()
      for(let i=0;i<frame.data.length;i+=496)rgb.add(frame.data.readUInt32BE(i))
      assert(rgb.size>320,`blank ${name}`)
      return frame
    }
    await shot('dormLane')
    const start=await pos()
    if(!mobile)await page.keyboard.press('b')
    await page.keyboard.down('Shift');await page.keyboard.down('w')
    try{await page.waitForFunction(()=>window.walkCheck.state.pos.z< -588.7)}finally{
      await page.keyboard.up('w');await page.keyboard.up('Shift')
    }
    const end=await pos()
    assert(Math.abs(end[0]-start[0])<.15&&start[2]-end[2]>95)
    await shot('chunfeng-junction')
    console.log(width,mobile?'walking':'cycling','straight to Chunfeng',start,end)
    await view('ruyi')
    await page.keyboard.down('Shift');await page.keyboard.down('w')
    try{await page.waitForFunction(()=>window.walkCheck.state.pos.z> -388)}finally{
      await page.keyboard.up('w');await page.keyboard.up('Shift')
    }
    assert(Math.abs((await pos())[0]-444)<.3)
    await shot('ruyi-exit')
    for(const [name,sign] of [['westSteps',1],['eastSteps',-1]]){
      await view(name);await shot(name)
      await page.keyboard.down('w')
      try{await page.waitForFunction(()=>window.walkCheck.state.pos.y< -1.7)}finally{await page.keyboard.up('w')}
      const [x,y]=await pos()
      const shore=lakeSteps.find(s=>s.sign===sign)
      assert(sign*(x-shore.x)>=shore.levels.at(-2).depth&&y>=-1.84)
      await shot(name+'-waterline')
    }
    for(const key of ['mudan','hongqiao','deyue','guixin','yiyuanWall','parking','daokang','eastClass','adminWest','adminEast']){
      await view(key);await shot(key)
    }
    await view('dragon');await pressHud(page,mobile)('#view')
    const a=await shot('dragon');await page.waitForTimeout(480);const b=await shot('flow')
    let moved=0,n=0
    for(let y=Math.floor(height*.4);y<height*.59;y+=3)for(let x=Math.floor(width*.25);x<width*.75;x+=3){
      const i=4*(width*y+x)
      if(Math.abs(a.data[i]-b.data[i])>3)moved++
      n++
    }
    assert(moved/n>.035,`static lake ${moved/n}`)
    console.log(width,'two waterlines, scene pixels and moving water',Math.round(100*moved/n)+'%')
    assert.deepEqual(errors,[]);await page.close()
  }
}finally{await browser.close()}
