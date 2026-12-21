import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Expose the live game's controls to the test without changing the app bundle.
const probe={name:'fleet-game',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('openStop(firstStop)',
    'window.fleetTest={garage,world,hero,proximity,walk:dt=>{t+=dt;return walk(dt)},busy:()=>garage.busy(t),state,renderer,travel,follow,ui,scene,camera,changeMode,keys,clear};openStop(firstStop)')
}}
const server=await createServer({configFile:false,plugins:[probe],cacheDir:'node_modules/.vite-fleet-game',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,open:false}})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  const p=await browser.newPage({viewport:{width:1040,height:650},hasTouch:true}),errors=[]
  p.setDefaultTimeout(90000)
  p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,380))}})
  await p.goto(server.resolvedUrls.local[0]+'#parking')
  const ready=()=>p.waitForFunction(()=>window.fleetTest&&document.querySelector('#load').hidden)
  await ready()
  const count=await p.evaluate(async()=>{
    const g=window.fleetTest,{garage,world,state,renderer,proximity,walk}=g
    const {Capsule}=await import('/node_modules/three/examples/jsm/math/Capsule.js')
    const {ground,walkable}=await import('/src/world/map/layout.js')
    const {pos}=state,cap=new Capsule(pos.clone(),pos.clone(),.335)
    const blocked=()=>{
      cap.start.copy(pos);cap.end.copy(pos);cap.start.y+=.346;cap.end.y+=1.42
      return world.capsuleIntersect(cap)
    }
    // Step the actual game synchronously so NPCs cannot randomly cross the test lane.
    renderer.setAnimationLoop(null)
    window.pressE=()=>{
      proximity()
      for(const type of ['keydown','keyup'])document.body.dispatchEvent(new KeyboardEvent(type,{code:'KeyE',key:'e',bubbles:true}))
      walk(1/60);proximity()
    }
    window.approach=id=>{
      const v=garage.fleet.get(id),s=Math.sin(v.yaw),c=Math.cos(v.yaw)
      for(const gap of [.414,.61,.98])for(const side of [-1,1])for(const [u,w] of [[side*(v.width/2+gap),0],[0,side*(v.length/2+gap)]]){
        const x=v.x+c*u-s*w,z=v.z+s*u+c*w
        pos.set(x,ground(x,z),z)
        if(walkable(x,z)&&!blocked()&&garage.nearest(pos)?.id===v.id){proximity();return}
      }
      throw Error('No approach '+id)
    }
    const entries=[...garage.fleet.values()]
    for(const v of entries){
      window.approach(v.id)
      if(state.near?.label!==v.label)throw Error('Wrong prompt '+v.id+' '+state.near?.label)
      window.pressE()
      if(garage.active?.id!==v.id||state.mode!==v.mode||garage.fleet.has(v.id))throw Error('Mount '+v.id)
      window.pressE()
      if(state.mode!=='walk'||!garage.fleet.has(v.id)||garage.active||blocked())throw Error('Exit '+v.id)
    }
    const id='gate-e-1'
    window.approach(id);window.pressE()
    // The render loop is suspended. Finish the live door and seat transition
    // before measuring the original 52 frames of throttle input.
    for(let i=0;i<420&&g.busy();i++)walk(1/60)
    if(g.busy())throw Error('Car boarding never finished')
    g.keys.add('KeyW');for(let i=0;i<52;i++)walk(1/60);g.clear()
    const v=garage.active
    if(Math.hypot(v.x-pos.x,v.z-pos.z)<.5)throw Error('Car stuck')
    const result={count:entries.length,id,x:pos.x,z:pos.z,color:v.color}
    window.pressE()
    window.approach(id);window.pressE()
    if(garage.active?.id!==id)throw Error('Remount')
    g.travel({x:200,z:-54,yaw:0})
    if(garage.active||state.mode!=='walk'||garage.fleet.size!==entries.length)throw Error('Travel')
    window.approach('shop-touring');window.pressE()
    pos.set(209,0,-68)
    if(!garage.drop(pos,0)||blocked()||garage.active||!garage.fleet.has('shop-touring'))throw Error('Emergency drop')
    return result
  })
  console.log('Full game E, remount, driving, travel and emergency exit passed',count)
  await p.reload();await ready()
  const restored=await p.evaluate(({id,x,z,color,count})=>{
    const {garage}=window.fleetTest,v=garage.fleet.get(id)
    return garage.fleet.size===count&&Math.hypot(v.x-x,v.z-z)<.01&&v.color===color
  },count)
  assert(restored,'Reload did not preserve driven vehicle')
  await p.evaluate(()=>{
    const {garage,travel,proximity}=window.fleetTest,v=garage.fleet.get('gate-e-7')
    travel({x:v.x,z:v.z+1.59,yaw:0});proximity()
  })
  await p.waitForFunction(()=>fleetTest.state.near?.label==='进入汽车')
  await p.keyboard.press('e')
  await p.waitForFunction(()=>fleetTest.garage.active?.id==='gate-e-7'&&fleetTest.state.near?.label==='下车')
  await p.keyboard.press('l');await p.keyboard.press('o')
  await p.waitForFunction(()=>fleetTest.hero.root.getObjectByName('DriverDoor').rotation.y<-.88)
  await p.screenshot({path:'local/renders/deep/fleet-game-driver.png'})
  await p.keyboard.press('e')
  await p.waitForFunction(()=>fleetTest.state.mode==='walk'&&!fleetTest.garage.active)
  assert.deepEqual(errors,[])
  console.log('Restored original ID, colour and position after browser reload')
}finally{await browser?.close();await server.close()}
