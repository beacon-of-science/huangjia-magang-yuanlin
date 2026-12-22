import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../../tools/build/offline-game.mjs'
import {PNG} from 'pngjs'
import {lakeSteps,waterLevel,hong,deyue,mixPoint} from '../../src/world/map/layout.js'

const dir=process.env.JING_LAKE_OUT||'local/test-output/semester',views=[]
// Reuse the two stair approaches and the measured launch points on both shores.
// The contact positions are exact tangencies against the slanted railings.
const stairs=lakeSteps.map((s,i)=>[i?'east-steps':'west-steps',...s.at(s.length-.7,i?1.2:2.7)])
const banks=[
  ['west-bank',74.33645,-378.14536],['east-bank',-78.65804,-384.93962],
  ['west-contact',75.06852308279394,-379.97076214475067],['east-contact',-79.68750979081958,-385.0361733705892],
  ['library-west',42.09115,-485.48329],['library-east',-43.85981,-485.46786],
  ...stairs
]
mkdirSync(dir,{recursive:true})
const probe={name:'jing-lake',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('openStop(firstStop)',`window.lake={
    state,travel,changeMode,sail,swimRootDepth,gender,
    view(){
      const model=hero.avatar.model,bank=scene.getObjectByName('Lake_StoneBanks')
      const joint=name=>model.getObjectByName(name).getWorldPosition(new T.Vector3())
      const head=joint('Skull'),target=new T.Vector3(pos.x,waterLevel+.19,pos.z)
      const clear=[head,target].every(p=>{
        const v=p.clone().sub(camera.position),distance=v.length()
        return !new T.Raycaster(camera.position,v.normalize(),0,distance).intersectObject(bank,false).length
      })
      const screen=head.clone().project(camera),x=(screen.x+1)*innerWidth/2,y=(1-screen.y)*innerHeight/2
      const covered=[...document.querySelectorAll('#stick,#interact,#jump')].some(el=>{
        const r=el.getBoundingClientRect()
        return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom
      })
      return {clip:hero.avatar.player.clip,visible:hero.root.visible&&model.visible,
        sex:['M','F'].filter(s=>model.getObjectByName('Face'+s).visible).join(''),clear,
        head:head.y-waterLevel,palm:joint('RPalm').y-waterLevel,ankle:joint('LAnkle').y-waterLevel,
        covered,screen:screen.toArray(),range:camera.position.distanceTo(target)}
    },
    get diving(){return !!dive},get height(){return lift},get ripples(){return scene.getObjectByName('OarRipples').count},
    get atWater(){return state.swim&&!state.air&&!state.boat&&canSwim(pos.x,pos.z)}
  };Object.assign(state,{hour:11,timeScale:0,syncClock:false,quiet:true,crowdDensity:0,weather:0});openStop(firstStop)`)
}}
const {output}=await build({configFile:false,plugins:[probe,viteSingleFile()],cacheDir:dir+'/vite',
  build:{write:false,emptyOutDir:false,outDir:dir},logLevel:'error'})
const html=compressModels(output.find(f=>f.fileName==='index.html').source)
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  for(const [i,stair] of lakeSteps.entries()){
    const width=i?390:1280
    const page=await browser.newPage({viewport:{width,height:i?844:760},hasTouch:!!i,isMobile:!!i}),errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
    await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort())
    await page.goto('http://lake.test/#'+(i?'eastSteps':'westSteps'))
    await page.waitForFunction(()=>window.lake&&document.querySelector('#load[hidden]'),null,{timeout:90000})
    await page.evaluate(f=>lake.gender(f),!!i)
    const tick=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    async function shot(name){
      const {width,height,data}=PNG.sync.read(await page.screenshot({path:`${dir}/${name}.png`}))
      const colors=new Set()
      for(let x=width>>2;x<width*.75;x+=4)for(let y=height>>2;y<height*.75;y+=4)colors.add(data.readUInt32BE((y*width+x)*4))
      assert(colors.size>160,name+' blank');assert.deepEqual(errors,[])
    }
    async function move(back=false){
      const key=back?'s':'w'
      if(!i){await page.keyboard.down(key);return ()=>page.keyboard.up(key)}
      const touch=await page.context().newCDPSession(page),stick=await page.locator('#stick').boundingBox()
      const x=stick.x+stick.width/2,y=stick.y+stick.height/2
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+(back?48:-48)}]})
      return async()=>{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach()}
    }
    const [steps,x,z]=stairs[i],start={x,z,yaw:stair.sign*Math.PI/2}
    const go=async p=>{await page.evaluate(p=>lake.travel(p),p);await tick()}
    const jump=()=>i?page.locator('#jump').tap():page.keyboard.press('Space')
    const interact=()=>i?page.locator('#interact').tap():page.keyboard.press('e')
    async function tread(name){
      const samples=await page.evaluate(async()=>{
        const frames=[]
        for(let n=0;n<12;n++){
          await new Promise(requestAnimationFrame)
          frames.push(lake.view())
        }
        return frames
      })
      await shot('tread-'+name+'-'+width)
      for(const v of samples){
        const label=name+' '+JSON.stringify(v)
        assert(v.visible&&v.clear&&!v.covered&&v.screen.every(x=>Math.abs(x)<1),label)
        assert(v.clip==='Tread'&&v.sex===(i?'F':'M'),label)
        assert(v.head>.075&&v.head<.26&&v.ankle<-.5&&v.palm>-.35&&v.palm<.12,label)
      }
      views.push({name,width,samples})
    }
    const stopWalking=await move()
    try{await page.waitForFunction(()=>lake.atWater&&lake.ripples>0,null,{timeout:18000})}finally{await stopWalking()}
    assert(await page.evaluate(()=>lake.state.pos.y< -1.7&&!lake.state.air))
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
    await tread(steps)
    await interact();await tick()
    assert(await page.evaluate(x=>!lake.state.swim&&Math.abs(lake.state.pos.x-x)<2,x),'local shore')
    await go(start);await jump();await page.waitForFunction(()=>lake.atWater)
    const stop=await move()
    try{await page.waitForFunction(x=>Math.abs(lake.state.pos.x-x)>6,landed.x,{timeout:30000})}
    finally{await stop()}
    assert(await page.evaluate(()=>lake.atWater&&lake.ripples>0&&!lake.state.activity&&!lake.state.memory.has('clubSwimPlays')))
    assert(await page.evaluate(()=>lake.view().range>5),'camera did not recover in open water')
    await shot('swim-'+width);await interact();await tick()
    assert(await page.evaluate(({x,z})=>!lake.state.swim&&Math.hypot(lake.state.pos.x-x,lake.state.pos.z-z)<2,start),'return point')
    for(const [name,x,z] of banks){
      if(name===steps)continue
      await go({x,z,yaw:Math.sign(x)*Math.PI/2});await jump()
      await page.waitForFunction(()=>lake.diving&&lake.state.air,null,{timeout:3000})
      await page.waitForFunction(()=>lake.atWater&&lake.ripples>0,null,{timeout:6000})
      await tread(name)
      if(name===(i?'east-contact':'west-contact')){
        // Back up against the wall with the camera still facing the open lake.
        const entry=await page.evaluate(()=>lake.state.pos.x),release=await move(true)
        try{await page.waitForFunction(x=>Math.abs(lake.state.pos.x-x)>1&&lake.state.speed<.03,entry,{timeout:7000})}
        finally{await release()}
        await page.waitForFunction(()=>lake.atWater&&lake.state.speed<.01)
        await tread(name+'-reverse')
      }
      await page.waitForFunction(()=>document.querySelector('#interact').textContent.includes('就近上岸'))
      await interact();await tick()
      assert(await page.evaluate(()=>!lake.state.swim&&!lake.state.air&&lake.state.mode==='walk'),name+' exit')
    }
    const [bx,bz]=mixPoint(...(i?deyue:hong).points,.5)
    await go(start);await jump();await go({x:bx,z:bz,yaw:0})
    assert(await page.evaluate(()=>!lake.diving&&!lake.state.swim&&!lake.state.air))
    await jump();await tick();assert(await page.evaluate(()=>!lake.diving&&!lake.state.swim),'bridge')
    console.log(width,'takeoff, free swim, exit, return, interrupt, bridge and 8 treading views passed')
    await page.evaluate(()=>lake.sail());await tick()
    assert(await page.evaluate(()=>lake.state.boat&&!lake.state.swim&&!lake.diving));assert.deepEqual(errors,[])
    await page.close()
  }
  writeFileSync(dir+'/jing-lake-views.json',JSON.stringify(views,null,2)+'\n')
}finally{await browser.close()}
