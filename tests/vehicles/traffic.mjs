import assert from 'node:assert/strict'
import * as T from 'three'
import {traffic} from '../../src/vehicles/traffic/traffic.js'
import {pathTo,nearPath,ground,walkable} from '../../src/world/map/layout.js'

function setup(world){
  const scene=new T.Scene(),{people,update}=traffic(scene,world)
  const roots=people.map(p=>p.root),pos=roots[0].position.clone()
  const state={pos,trafficDensity:1,quality:2,hour:8,weather:0}
  let t=0
  function tick(count=1,dt=.05){for(let i=0;i<count;i++)update(t+=dt,dt,state)}
  return {scene,roots,state,pos,tick}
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
console.log('Traffic OK: eight routes, turns, yielding, resuming, culling, weather, hour and density')
