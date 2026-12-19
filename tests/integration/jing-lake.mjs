import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {PNG} from 'pngjs'
import {lakeSteps,waterLevel,hong,deyue,mixPoint} from '../../src/world/map/layout.js'

const dir='local/test-output/semester'
mkdirSync(dir,{recursive:true})
const probe={name:'jing-lake',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('openStop(firstStop)',`window.lake={
    state,travel,changeMode,sail,swimRootDepth,
    get diving(){return !!dive},get height(){return lift},get ripples(){return scene.getObjectByName('OarRipples').count},
    get atWater(){return state.swim&&!state.air&&!state.boat&&canSwim(pos.x,pos.z)}
  };Object.assign(state,{hour:11,timeScale:0,syncClock:false,quiet:true,crowdDensity:0,weather:0});openStop(firstStop)`)
}}
const {output}=await build({configFile:false,plugins:[probe,viteSingleFile()],build:{write:false},logLevel:'error'})
const html=output.find(f=>f.fileName==='index.html').source
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  for(const [i,stair] of lakeSteps.entries()){
    const width=i?390:1280
    const page=await browser.newPage({viewport:{width,height:i?844:760},hasTouch:!!i,isMobile:!!i}),errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
    await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort())
    await page.goto('http://lake.test/#'+(i?'eastSteps':'westSteps'))
    await page.waitForFunction(()=>window.lake&&document.querySelector('#load[hidden]'),null,{timeout:90000})
    const tick=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    async function shot(name){
      const {width,height,data}=PNG.sync.read(await page.screenshot({path:`${dir}/${name}.png`}))
      const colors=new Set()
      for(let x=width>>2;x<width*.75;x+=4)for(let y=height>>2;y<height*.75;y+=4)colors.add(data.readUInt32BE((y*width+x)*4))
      assert(colors.size>160,name+' blank');assert.deepEqual(errors,[])
    }
    async function forward(){
      if(!i){await page.keyboard.down('w');return ()=>page.keyboard.up('w')}
      const touch=await page.context().newCDPSession(page),stick=await page.locator('#stick').boundingBox()
      const x=stick.x+stick.width/2,y=stick.y+stick.height/2
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-48}]})
      return async()=>{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach()}
    }
    const [x,z]=stair.at(stair.length-.7,i?1.2:2.7),start={x,z,yaw:stair.sign*Math.PI/2}
    const go=async p=>{await page.evaluate(p=>lake.travel(p),p);await tick()}
    const jump=()=>i?page.locator('#jump').tap():page.keyboard.press('Space')
    const interact=()=>i?page.locator('#interact').tap():page.keyboard.press('e')
    const stopWalking=await forward()
    try{await page.waitForFunction(()=>lake.state.pos.y< -1.7)}finally{await stopWalking()}
    await jump();await page.waitForFunction(()=>lake.atWater&&lake.ripples>0,null,{timeout:6000})
    await page.waitForFunction(()=>document.querySelector('#interact').textContent.includes('就近上岸'))
    await interact();await tick();assert(await page.evaluate(()=>!lake.state.swim))
    await go({...start,yaw:-start.yaw});await jump();await tick()
    assert(await page.evaluate(()=>lake.state.air&&!lake.diving&&!lake.state.swim),'landward jump')
    await go(start);await jump();await tick()
    assert(await page.evaluate(()=>lake.diving&&lake.state.air&&!lake.state.swim&&!lake.changeMode('bike')),'takeoff '+width)
    await page.waitForFunction(()=>lake.height>.63);await shot('jump-'+width)
    await page.waitForFunction(()=>lake.atWater)
    await page.waitForFunction(()=>document.querySelector('#interact').textContent.includes('就近上岸'))
    assert.equal(await page.locator('#clubGame,dialog[open]').count(),0)
    const landed=await page.evaluate(()=>({x:lake.state.pos.x,y:lake.state.pos.y+lake.swimRootDepth,z:lake.state.pos.z}))
    assert(Math.abs(landed.y-waterLevel)<.02&&Math.hypot(landed.x-x,landed.z-z)<4)
    await interact();await tick()
    assert(await page.evaluate(x=>!lake.state.swim&&Math.abs(lake.state.pos.x-x)<2,x),'local shore')
    await go(start);await jump();await page.waitForFunction(()=>lake.atWater)
    const stop=await forward()
    try{await page.waitForFunction(x=>Math.abs(lake.state.pos.x-x)>6,landed.x,{timeout:30000})}
    finally{await stop()}
    assert(await page.evaluate(()=>lake.atWater&&lake.ripples>0&&!lake.state.activity&&!lake.state.memory.has('clubSwimPlays')))
    await shot('swim-'+width);await interact();await tick()
    assert(await page.evaluate(({x,z})=>!lake.state.swim&&Math.hypot(lake.state.pos.x-x,lake.state.pos.z-z)<2,start),'return point')
    const [bx,bz]=mixPoint(...(i?deyue:hong).points,.5)
    await go(start);await jump();await go({x:bx,z:bz,yaw:0})
    assert(await page.evaluate(()=>!lake.diving&&!lake.state.swim&&!lake.state.air))
    await jump();await tick();assert(await page.evaluate(()=>!lake.diving&&!lake.state.swim),'bridge')
    console.log(width,'takeoff, free swim, exit, return, interrupt and bridge passed')
    await page.evaluate(()=>lake.sail());await tick()
    assert(await page.evaluate(()=>lake.state.boat&&!lake.state.swim&&!lake.diving));assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
