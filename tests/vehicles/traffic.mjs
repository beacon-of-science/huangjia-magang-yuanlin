import assert from 'node:assert/strict'
import * as T from 'three'
import {traffic} from '../../src/vehicles/traffic/traffic.js'
import {pathTo,nearPath,ground,walkable} from '../../src/world/map/layout.js'
import {prepareAvatar} from '../../src/actors/avatar/avatar-runtime.js'
import {campusRiders} from '../../src/actors/npc/social-riders.js'
import {contactImpact} from '../../src/physics/collision/life.js'

function setup(world,owned){
  const scene=new T.Scene(),{people,update}=traffic(scene,world,owned)
  const roots=people.map(p=>p.root),pos=roots[0].position.clone()
  const state={pos,trafficDensity:1,quality:2,hour:8,weather:0}
  let t=0
  function tick(count=1,dt=.05){for(let i=0;i<count;i++)update(t+=dt,dt,state)}
  return {scene,roots,people,state,pos,tick,get time(){return t}}
}

const ids=[441600829,441600942,1234356426,1234356430,441600783,441600904,1234356430,1234356426]
for(const [index,id] of ids.entries()){
  const {roots,pos,tick}=setup(),root=roots[index],road=pathTo(id)
  assert.equal(roots.length,ids.length)
  assert(root.children[0].children[0].geometry===roots[(index+2)%ids.length].children[0].children[0].geometry)
  let distance=0,turns=0,sign=0
  const last=root.position.clone(),axis=new T.Vector3(),initial=new T.Vector3()
  // Run the same 130 seconds at 25 Hz so a cruising scooter stays within
  // the 30 cm sample spacing used to check bends and lane boundaries.
  const dt=1/25
  for(let step=0;step<130/dt;step++){
    pos.copy(root.position);pos.y+=5;tick(1,dt)
    const {x,y,z}=root.position
    assert(root.visible&&nearPath(road,x,z,-.45)&&walkable(x,z),`${root.name} left road at ${x},${z}`)
    assert.equal(y,ground(x,z))
    const move=root.position.distanceTo(last);assert(move<.301);distance+=move
    assert(move/dt<=7.1+1e-5,`${root.name} exceeded cruise speed`)
    axis.set(0,0,-1).applyQuaternion(root.quaternion)
    if(!step)initial.copy(axis)
    const alignment=axis.dot(initial)
    if(Math.abs(alignment)>.8){
      if(sign&&Math.sign(alignment)!==sign)turns++
      sign=Math.sign(alignment)
    }
    assert(axis.dot(last.sub(root.position))<=0)
    last.copy(root.position)
  }
  assert(distance>430&&turns>=2,`${root.name} stalled after ${distance} m`)
}

for(const type of ['player','student','parked','wall']){
  let blocked=true
  const block=new T.Vector3(),world={capsuleIntersect:c=>type==='wall'&&blocked&&c.start.distanceToSquared(block)<.55**2}
  const {scene,roots,pos,tick}=setup(world),root=roots[0]
  pos.y+=4;tick()
  block.set(0,0,-12).applyQuaternion(root.quaternion).add(root.position)
  const actor=new T.Group()
  if(type==='player')pos.copy(block)
  if(type==='wall')block.y=.49
  if(type==='student'||type==='parked'){
    if(type==='student'){const frame=new T.Group();frame.name='RiderFrame';actor.add(frame)}
    else actor.name='Parked_car'
    actor.position.copy(block);scene.add(actor)
  }
  tick(110)
  const stopped=root.position.clone(),gap=stopped.distanceTo(block)
  assert(gap>1&&gap<5&&stopped.z<block.z,`${type} gap ${gap}`)
  tick(40);assert.equal(root.position.distanceTo(stopped),0,`creeping at ${type}`)
  actor.visible=false;blocked=false;pos.y=4;tick(50)
  assert(root.position.z>block.z,`failed to restart after ${type}`)
}

// A pedestrian crosses the north gate lane just as the moped reaches the crossing.
{
  const {roots,scene,pos,tick}=setup(),actor=new T.Group(),frame=new T.Group()
  frame.name='RiderFrame';actor.add(frame);scene.add(actor);pos.y=4
  const bike=roots[0],crossing=bike.position.z+12
  for(let i=0;i<140;i++){
    actor.position.set((i-72)*.064,0,crossing);tick()
    assert(actor.position.distanceTo(bike.position)>1.2)
    if(i===72)assert(bike.position.z<crossing-1.2)
  }
  assert(bike.position.z>crossing)
}

let probes=0
const {pos,roots,state,tick}=setup({capsuleIntersect(){probes++;return false}})
pos.y=4;tick(40);assert(probes>0&&probes<250)
state.quiet=true;tick();assert(roots.every(r=>!r.visible))
state.quiet=false;state.trafficDensity=0;tick();assert(roots.every(r=>!r.visible))
state.trafficDensity=1;pos.set(1000,0,1000);probes=0;tick(20);assert.equal(probes,0)
assert(roots.every(r=>!r.visible))
function active(options){
  const {pos,roots,state,tick}=setup();Object.assign(state,options)
  return roots.filter(root=>{pos.copy(root.position);pos.y=4;tick(1,0);return root.visible}).length
}
assert.equal(active({}),8);assert.equal(active({trafficDensity:.5}),4)
assert(active({weather:5})<active({weather:2}));assert(active({hour:1})<active({hour:10}))

// Removing earlier routes must not reassign rides, appearances or density slots.
{
  const saved=new Set(['traffic-0','traffic-2','traffic-6']),initial=setup(),restored=setup(null,id=>saved.has(id))
  assert.equal(restored.scene.children.length,5)
  assert.deepEqual(restored.people.map(p=>p.rideId),[1,3,4,5,7].map(i=>'traffic-'+i))
  for(const [i,p] of initial.people.entries()){
    assert.equal(p.rideId,'traffic-'+i);assert.equal(p.mode,i%2?'bike':'scooter')
    assert.equal(p.color,i%2?0xe5833c:0x26a597)
    assert.equal(p.canTake(0),false);assert.equal(p.yieldRide(0,1),false)
    const same=restored.people.find(q=>q.rideId===p.rideId)
    if(saved.has(p.rideId)){assert(!same);continue}
    assert.equal(same.root.name,p.root.name);assert(same.root.position.equals(p.root.position))
    restored.state.trafficDensity=.5;restored.pos.copy(same.root.position);restored.tick(1,0)
    assert.equal(same.root.visible,i<4)
  }
  const empty=new T.Scene(),fleet=traffic(empty,null,()=>true)
  fleet.update(0,.05,initial.state);assert.equal(empty.children.length,0);assert.equal(fleet.people.length,0)
}
{
  const game=setup(),[first,second]=game.people
  game.tick();assert(first.canTake(game.time));assert(!first.yieldRide(game.time,0))
  assert(first.knockDown(game.time));assert(!first.canTake(game.time));assert(!first.yieldRide(game.time,-1))
  game.tick(53);assert(!first.down&&!first.canTake(game.time),'Recovery grace was lost')
  game.tick(12);assert(first.canTake(game.time));assert(first.yieldRide(game.time,1))
  const start=game.time
  game.pos.copy(second.root.position);game.tick()
  assert(second.root.visible&&!second.canTake(start+5.9)&&!second.yieldRide(start+5.9,1))
  assert(second.canTake(start+6));assert(!first.canTake(start+100))
}

for(const side of [-1,1]){
  const game=setup(),[p]=game.people,{root}=p
  const lean=root.getObjectByName('Lean')
  for(let i=0;i<1200&&Math.abs(lean.rotation.z)<.1;i++){
    game.pos.copy(root.position);game.pos.y+=4;game.tick()
  }
  assert(Math.abs(lean.rotation.z)>=.1,'Did not reach the bend')
  const start=root.position.clone(),axis=new T.Vector3(side,0,0).applyQuaternion(root.quaternion)
  assert(p.yieldRide(game.time,side));assert(root.position.distanceTo(start.addScaledVector(axis,1.1))<1e-6)
  for(let n=0;n<175;n++){
    game.tick();assert(root.position.distanceTo(p.previous)<=1.65*.05+1e-6,'Speed jump exiting bend')
    assert(walkable(root.position.x,root.position.z)&&root.visible&&!lean.visible)
  }
  assert(root.position.distanceTo(start)>2,'Stuck on turn')
}

await prepareAvatar()
for(const [index,side] of [[0,1],[0,-1],[1,1],[1,-1]]){
  const saved=new Set(),owned=id=>saved.has(id)
  let obstructed=false
  const game=setup({capsuleIntersect:()=>obstructed},owned),person=game.people[index],{root,rideId}=person
  const align=campusRiders(null,game),step=(n=1)=>{
    for(let i=0;i<n;i++){game.tick(1,1/60);align();root.updateMatrixWorld(true)}
  }
  game.pos.copy(root.position);game.pos.y+=4;step(30)
  assert(person.speed>0&&person.canTake(game.time))
  const lean=root.getObjectByName('Lean'),body=root.getObjectByName('ShundeStudent').parent
  assert.equal(body.parent,lean);assert(lean.visible&&body.visible)
  if(index)assert(root.getObjectByName('Bicycle').visible)
  const origin=root.position.clone(),right=new T.Vector3(1,0,0).applyQuaternion(root.quaternion)
  game.pos.copy(origin);saved.add(rideId)
  assert(!person.canTake(game.time),'Already owned vehicle offered again')
  assert(person.yieldRide(game.time,side),'Garage commits before yield')
  assert(!person.riding&&!lean.visible&&root.visible&&body.visible&&body.parent===root)
  assert(!person.yieldRide(game.time,-side)&&!person.canTake(game.time+60))
  assert(!person.knockDown(game.time,side),'Boarding contact registered as an impact')
  assert(person.previous.equals(root.position))
  assert(Math.abs(root.position.clone().sub(origin).dot(right)-side*1.1)<1e-6)
  const localX=()=>body.getWorldPosition(new T.Vector3()).sub(origin).dot(right)*side
  assert(Math.abs(localX())<.01,'Rider teleported off the seat')
  step(14);assert(localX()>.35&&localX()<.75,'Missing intermediate dismount')
  step(20);assert(Math.abs(localX()-1.1)<.01)
  const arm=body.getObjectByName('RArm'),neutral=arm.quaternion.clone()
  let gesture=0
  for(let i=0;i<85;i++){
    step();gesture=Math.max(gesture,neutral.angleTo(arm.quaternion))
    assert(root.visible&&body.visible&&!lean.visible&&!person.riding)
  }
  assert(gesture>.45,'Missing protest gesture')
  assert(new T.Vector3(0,0,-1).applyQuaternion(root.quaternion).dot(right)*side<-.9,'Did not look back')
  for(const name of ['HandsM','HandsF','ArmsM','ArmsF']){
    const hand=body.getObjectByName(name),grip=hand.morphTargetDictionary?.Handle
    if(grip!==undefined)assert.equal(hand.morphTargetInfluences[grip],0,'Still gripping '+name)
  }
  const stand=root.position.clone()
  obstructed=true;step(82);assert(root.position.equals(stand),'Walked through a wall')
  obstructed=false;step(100)
  assert(root.position.distanceTo(stand)>1.8&&person.speed>0,'Did not walk away')
  assert.equal(root.position.y,ground(root.position.x,root.position.z))
  assert(nearPath(pathTo(ids[index]),root.position.x,root.position.z))
  assert.equal(root.getObjectByName('ShundeStudent').parent,body)
  assert(!lean.visible&&!root.getObjectByName('Bicycle')?.visible)

  // A later collision is a pedestrian hit. Recovery must not recreate a mount.
  const target=root.position.clone(),from=target.clone(),to=target.clone()
  from.x-=1.55;to.x-=1.35
  let launches=0
  const strike=contactImpact(person,from,to,1/60,'car',()=>launches++)
  assert(strike?.other&&person.knockDown(game.time,1,strike))
  let peak=0
  for(let i=0;i<600&&person.down;i++){
    step();peak=Math.max(peak,root.position.y-target.y)
    assert(!lean.visible&&!person.riding&&body.parent===root)
  }
  assert(peak>.1&&!person.down&&launches===1,'Pedestrian impact failed')
  step(40);assert(person.speed>0&&!lean.visible&&!person.canTake(game.time))
  game.pos.copy(root.position);game.pos.x+=28;step();assert(root.visible&&!lean.visible)
  game.pos.set(1000,0,1000);step();assert(!root.visible)
  game.pos.copy(origin);step(10);assert(!root.visible&&!person.canTake(game.time))
  assert(!setup(null,owned).people.some(p=>p.rideId===rideId),'Owned vehicle respawned after reload')
}
console.log('Traffic OK: eight routes, turns, yielding, density, both handoff sides, protest, walk-away, pedestrian impact and reload')

// Optional isolated rendering. No application build, external requests or screenshot files.
if(process.argv.includes('--views')){
  const {chromium}=await import('playwright'),{fileURLToPath}=await import('node:url')
  const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({offline:true}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',route=>{
      const {origin,pathname}=new URL(route.request().url())
      if(origin!=='http://traffic.test')return route.abort()
      if(pathname==='/')return route.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><script type="importmap">{"imports":{
        "three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/",
        "cannon-es":"/node_modules/cannon-es/dist/cannon-es.js"}}</script><body>`})
      if(!/^\/(src|node_modules\/(three|cannon-es))\//.test(pathname))return route.abort()
      const contentType=pathname.endsWith('.js')?'text/javascript':pathname.endsWith('.json')?'application/json':undefined
      return route.fulfill({path:fileURLToPath(new URL('../..'+pathname,import.meta.url)),contentType})
    })
    await page.goto('http://traffic.test/')
    await page.evaluate(async()=>{
      const T=await import('three'),{traffic}=await import('/src/vehicles/traffic/traffic.js')
      const {prepareAvatar}=await import('/src/actors/avatar/avatar-runtime.js')
      const {campusRiders}=await import('/src/actors/npc/social-riders.js')
      await prepareAvatar()
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      document.body.append(renderer.domElement)
      window.preview=index=>{
        const scene=new T.Scene(),fleet=traffic(scene,null,id=>id!=='traffic-'+index),align=campusRiders(null,fleet)
        const p=fleet.people[0],origin=p.root.position.clone(),state={pos:origin,hour:8}
        scene.background=new T.Color(0x809aaa);scene.add(new T.HemisphereLight(0xffffff,0xffede0,2.8))
        const camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.04,30)
        renderer.setSize(innerWidth,innerHeight)
        fleet.update(0,0,state);align()
        const eye=new T.Vector3(2,1.55,innerWidth<500?-5.6:-3.3).applyQuaternion(p.root.quaternion)
        camera.position.copy(origin).add(eye);camera.lookAt(origin.x,origin.y+.9,origin.z)
        let frame=0
        window.draw=until=>{
          if(!frame&&until)p.yieldRide(0,index?-1:1)
          while(frame<until){fleet.update(++frame/60,1/60,state);align()}
          renderer.render(scene,camera)
          const ctx=document.createElement('canvas').getContext('2d')
          ctx.drawImage(renderer.domElement,0,0,144,112)
          const pixels=new Uint32Array(ctx.getImageData(0,0,144,112).data.buffer)
          if(new Set(pixels).size<60)throw Error('Empty traffic frame '+frame)
          return pixels.reduce((v,p)=>Math.imul(v^p,16777619),0)
        }
      }
    })
    for(const [width,height] of [[960,540],[390,844]]){
      await page.setViewportSize({width,height})
      for(const index of [0,1]){
        await page.evaluate(i=>window.preview(i),index)
        const frames=new Set()
        for(const frame of [0,15,66,180]){
          frames.add(await page.evaluate(f=>window.draw(f),frame))
          assert((await page.screenshot()).length>5000)
        }
        assert.equal(frames.size,4)
      }
      console.log('Traffic handoff views passed',width,height)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
