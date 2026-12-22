import assert from 'node:assert/strict'
import {pressHud} from '../presentation/hud-helper.mjs'
import {Vector3} from 'three'
import {controller,speeds,stepSurface} from '../../src/physics/movement/motion.js'
assert(!stepSurface(()=>4.1,0,0,0))
assert(!stepSurface((x,z)=>.25*z,0,0,0))
assert(stepSurface((x,z)=>Math.floor(z/.35)*.16,0,0,0))
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../../tools/build/offline-game.mjs'
import {mkdirSync} from 'node:fs'

const drive=(mode,params={},seconds=5,hz=60)=>{
  const velocity=new Vector3(),model=controller(velocity)
  let heading=0
  const move=(args,n)=>{
    for(let i=0;i<n;i++)heading+=model.advance({mode,x:0,z:-1,yaw:0,heading,...args},1/hz).rotation
    return velocity.length()
  }
  const speed=move(params,seconds*hz)
  return {speed,move,heading,velocity}
}
for(const hz of [20,60,144]){
  for(const [mode,p] of Object.entries(speeds)){
    if(mode==='run')continue
    assert.equal(drive(mode,{},5,hz).speed,p.cruise)
    if(mode!=='walk')assert.equal(drive(mode,{boost:true},5,hz).speed,p.max)
  }
  assert.equal(drive('walk',{boost:true,z:0},2,hz).speed,0)
  assert.equal(drive('walk',{boost:true,z:1},1,hz).speed,1.7)
  assert.equal(drive('walk',{brisk:true},1,hz).speed,2)
  assert(Math.abs(drive('walk',{boost:true,x:1},1,hz).speed-4.5)<1e-6)
  const sprint=drive('walk',{boost:true},5,hz)
  assert.equal(sprint.speed,6.2);assert.equal(sprint.move({},hz),1.7)
  assert.equal(sprint.move({z:0},hz),0)
  for(const mode of ['car','board','bike','scooter']){
    const dry=drive(mode,{},5,hz),rain=drive(mode,{},5,hz)
    assert(rain.move({brake:true,wet:true},hz/2)>dry.move({brake:true},hz/2))
    assert(dry.speed>drive(mode,{surface:'grass'}).speed)
  }
  const car=drive('car',{},5,hz);car.move({z:1},hz*2);assert(car.velocity.z>3)
  assert(drive('car',{x:1},1,hz).heading>0)
}
console.log('Speed limits, reverse, braking, traction and transitions verified at 20/60/144 Hz')
mkdirSync('local/test-output',{recursive:true})
const probe={name:'mobility',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return `import {screenWall} from '../world/map/layout.js'\n`+code.replace('openStop(firstStop)',`window.g={state,openStop,enter,sites,hero,garage,keys,walk,travel,lens,camera,sail,changeMode,clear,proximity,ui,world,ride,car,renderer,screenWall};openStop(firstStop)`)
}}
const {output}=await build({configFile:false,plugins:[probe,viteSingleFile()],build:{write:false},logLevel:'error'})
const html=compressModels(output.find(o=>o.fileName==='index.html').source)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  for(const width of [1180,390]){
    const mobile=width<500,errors=[]
    const p=await browser.newPage({viewport:{width,height:mobile?844:720},isMobile:mobile,hasTouch:mobile})
    p.setDefaultTimeout(30000)
    p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await p.route('**/*',r=>r.fulfill({body:html,contentType:'text/html'}));await p.goto('http://campus.test')
    await p.waitForFunction(()=>window.g&&document.querySelector('#load').hidden)
    const tick=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const click=pressHud(p,mobile)
    const shot=async id=>{
      await tick();await p.screenshot({path:`local/test-output/mobility-${width}-${id}.png`})
      const data=await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>{
        const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(document.querySelector('#scene'),0,0,96,64)
        r([...new Uint32Array(ctx.getImageData(0,0,96,64).data.buffer)])
      })))
      assert(new Set(data).size>120,id+' blank');return data
    }
    const result=await p.evaluate(()=>{
      const {state,keys,walk,changeMode,travel,clear,garage,sail,openStop}=g
      state.quiet=true
      const steps=(n,dt=.05)=>{let speed;while(n-->0)speed=walk(dt);return speed}
      const distance=()=>Math.hypot(state.pos.x-start.x,state.pos.z-start.z)
      let start=state.pos.clone();keys.add('ShiftLeft');steps(20);const still=distance()
      keys.add('KeyW');const sprint=steps(21);keys.delete('ShiftLeft');const normal=steps(10)
      keys.add('KeyD');const diagonal=steps(10);clear()
      const distances=[]
      for(const id of ['board','bike','scooter','car']){
        travel();if(!changeMode(id))throw Error('cannot mount '+id)
        start=state.pos.clone();keys.add('KeyW');keys.add('ShiftLeft');steps(36)
        const moved=distance();keys.add('Space');const stopped=steps(40)
        distances.push({id,moved,stopped})
        keys.delete('Space');steps(180,.085)
        if(state.pos.z<g.screenWall.z+g.screenWall.depth||state.pos.z>g.screenWall.z+13)throw Error(id+' gate collision '+state.pos.z)
        clear();changeMode('walk')
      }
      const parked=garage.parked.size
      sail();start=state.pos.clone();keys.add('KeyW');steps(26);const water=distance();clear()
      openStop('lecture');keys.add('KeyW');keys.add('ShiftLeft');steps(120,.085);const wall=state.pos.z;clear()
      return {still,sprint,normal,diagonal,distances,parked,water,wall}
    })
    console.log(width,result)
    assert.equal(result.still,0);assert(Math.abs(result.sprint-4.5)<.01);assert(Math.abs(result.normal-1.7)<.01)
    assert(Math.abs(result.diagonal-1.7)<.01);assert.equal(result.parked,4);assert(result.water>.6)
    for(const {moved,stopped} of result.distances){assert(moved>2);assert.equal(stopped,0)}
    assert(result.wall>=-12.5&&result.wall< -5)
    await p.evaluate(()=>g.openStop('room303'));await tick();await click('#roomTools')
    await p.locator('#room-bed1').evaluate(el=>{el.value='#aa4567';el.dispatchEvent(new Event('input'))})
    await click('#indoor0');await p.waitForFunction(()=>g.state.rest?.point.kind==='bed')
    await p.waitForTimeout(950);await shot('rest');await click('#interact');await tick()
    await p.reload();await p.waitForFunction(()=>window.g&&document.querySelector('#load').hidden)
    assert.equal(await p.evaluate(()=>g.garage.parked.size),4)
    await p.evaluate(()=>g.openStop('room303'));await tick();await click('#roomTools')
    assert.equal(await p.inputValue('#room-bed1'),'#aa4567');await click('#close');await tick()
    await p.evaluate(()=>g.enter(g.sites[14],g.sites[14].rooms[0]));await tick();await click('#roomTools');await click('#indoor0');await click('#pay');await click('#eatHere');await click('#seat0');await tick();await shot('dining')
    await click('#interact');await tick();await click('#interact');await tick()
    await p.evaluate(()=>g.enter(g.sites[7],'羽毛球室'));await tick();await click('#roomTools');await click('#indoor0');await p.waitForSelector('#badmintonGame');await shot('badminton');await p.keyboard.press('Escape');await tick()
    await p.evaluate(()=>g.openStop(''));await tick();await click('#pose');await click('[data-pose="sit"]');await tick()
    await click('#snap');await click('#ph-flight');const a=await shot('flight')
    await p.keyboard.down('e');await p.waitForTimeout(800);await p.keyboard.up('e');const b=await shot('air')
    assert(a.filter((v,i)=>v!==b[i]).length>800);await click('#close')
    assert.deepEqual(errors,[]);await p.close()
  }
}finally{await browser.close()}
