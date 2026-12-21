import assert from 'node:assert/strict'
import {Group,Scene,Vector3} from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {prepareAvatar} from '../../src/actors/avatar/avatar-runtime.js'
import {createPursuit} from '../../src/actors/npc/pursuit.js'
import {crowds} from '../../src/actors/npc/crowds.js'
import {traffic} from '../../src/vehicles/traffic/traffic.js'
import {campusLife,contactImpact} from '../../src/physics/collision/life.js'
import {npcFlight} from '../../src/physics/impact/npc-flight.js'
import {enableImpact} from '../../src/physics/impact/resident-impact.js'
import {gaitSpeeds} from '../../src/physics/movement/motion.js'
import {kit} from '../../src/shared/utils/draw.js'
import {ground} from '../../src/world/map/layout.js'

const point=(x,z=20)=>new Vector3(x,ground(x,z),z)
const dt=1/60,world={capsuleIntersect:()=>false},scene=new Scene()
const state={pos:point(0),mode:'car',quality:2,trafficDensity:1,crowdDensity:1,hour:10,night:0,weather:0}
const events=[]
state.onStudentHit=(actor,strike)=>{
  assert(actor.root.position.y>ground(actor.root.position.x,actor.root.position.z))
  events.push({actor,strike})
}

// Mimic main's contact pass. The player's fall can receive the same strike.
function strike(actor,speed,incoming=0,mode='car',callback=state.onStudentHit){
  const radius=mode==='car'?1.46:mode==='walk'&&!actor.riding?.527:.79
  actor.root.visible=true
  actor.previous.copy(point(radius+(speed+incoming)*dt/2))
  actor.root.position.copy(actor.previous);actor.root.position.x-=incoming*dt
  const from=point(0),to=point(speed*dt)
  const hit=contactImpact(actor,from,to,dt,mode,callback)
  assert(hit?.other)
  assert.equal(contactImpact(actor,from,to,dt,mode,callback),null)
  return hit
}
function resident(id){
  const p={id,root:new Group()}
  scene.add(p.root);enableImpact(p,world)
  return p
}
const cases=[
  ['car',.6,0,false],['car',2,0,false],['car',6.499,0,false],['walk',9,0,false],
  ['car',6.5,0,true],['bike',8,0,true],['board',10,0,true],['scooter',14,0,true],
  ['car',0,8,false],['car',1,7,false],['car',8,2,true],['car',8,-3,false]
]
for(const [mode,speed,incoming,report] of cases){
  const p=resident('lin-zhixia'),before=events.length
  if(incoming){p.riding=true;p.mode='scooter'}
  const hit=strike(p,speed,incoming,mode)
  assert(p.knockDown(1,-hit.side,hit))
  npcFlight(new Group(),world,{...hit,mode:'scooter'}).update(dt)
  p.flight.update(1/240)
  assert.equal(events.length,before,'Reported before actual lift-off')
  while(!p.flight.update(dt));
  assert.equal(events.length,before+Number(report),[mode,speed,incoming].join('/'))
  if(report){
    const event=events.at(-1)
    assert.equal(event.actor,p);assert.equal(event.strike.mode,mode)
    assert.equal(event.strike.stage,p.flight.stage);assert.equal(event.strike.impactSpeed,speed+incoming)
  }
}
for(const id of ['prof-chen','wang','lin-clerk','NightPatrol0','dragon','race','student']){
  const p=resident(id),before=events.length,hit=strike(p,11)
  assert(p.knockDown(1,-hit.side,hit));p.flight.update(dt)
  assert.equal(events.length-before,Number(['dragon','race','student'].includes(id)),id)
}
const blocked=resident('lu-jingming'),before=events.length
blocked.protectedUntil=2
assert(!blocked.knockDown(1,1,strike(blocked,14)))
assert.equal(events.length,before)
assert(!strike(resident('lin-zhixia'),14,0,'car',null).onLaunch)

await prepareAvatar()
const pool=crowds(scene,world),riders=traffic(scene,world)
pool.update(0,dt,state)
for(const p of [pool.people.find(p=>p.root.visible&&!p.seat),riders.people[0]]){
  const count=events.length,hit=strike(p,12)
  assert(p.knockDown(1,-hit.side,hit));p.flight.update(dt);p.flight.update(dt)
  assert.equal(events.length,count+1);assert.equal(events.at(-1).actor,p)
}
const routes=campusLife(scene,world)
for(const i of [0,1,23]){
  const p=routes.people[i],count=events.length,time=3+i
  const [x,z]=p.sections[0].a
  state.pos.copy(point(x,z));routes.update(time,state,null,dt)
  state.pos.copy(p.root.position);routes.update(time+dt,state,null,dt)
  assert(p.root.visible)
  const from=p.root.position.clone();from.x-=1.56
  state.pos.copy(from);state.pos.x+=.22
  const hit=routes.update(time+2*dt,state,from,dt)
  assert(hit&&p.down);assert.equal(events.length,count)
  routes.update(time+3*dt,state,null,dt)
  assert.equal(events.length,count+Number(p.visitor==null))
  if(p.visitor==null)assert.equal(events.at(-1).actor,p)
}

const campus=new Scene(),k=kit(campus)
k.wall(0,25,4,.12,3);k.wall(-6,12,1,1);k.wall(6,38,1,1)
const walls=k.finish(),chase=createPursuit(campus,walls),root=chase.root
const capsule=new Capsule(new Vector3(),new Vector3(),.32)
const at=name=>root.getObjectByName(name)
for(const fps of [30,60,120]){
  chase.reset();assert(!root.visible)
  state.pos.copy(point(0));state.mode='walk'
  let caught=false,arm,swung=false
  for(let i=0;i<fps*4;i++){
    const prev=root.position.clone(),r=chase.update(i/fps,1/fps,state)
    assert(root.visible&&Number.isFinite(r.distance))
    if(i)assert(prev.distanceTo(root.position)<=gaitSpeeds.sprint/fps+1e-6)
    assert(Math.abs(root.position.distanceTo(state.pos)-r.distance)<1e-6)
    if(r.distance<7&&r.distance>3){
      for(const name of ['Layer2M','CasualM','BadgeM','CapM','SecurityBandR','SecurityBandL'])assert(at(name)?.visible,name)
      assert.equal(at('Layer2M').skeleton,at('FaceM').skeleton)
      arm??=at('LArm').quaternion.clone()
      swung||=arm.angleTo(at('LArm').quaternion)>.35
    }
    if(r.caught){caught=true;assert(r.distance<=1.05);break}
  }
  assert(caught&&swung)
}
for(const [start,target] of [[30,20],[25.42,24.58]]){
  chase.reset();state.mode='car';state.pos.copy(point(0,target))
  chase.update(0,dt,state);root.position.copy(point(0,start))
  let around=false,caught=false
  for(let i=1;i<300;i++){
    const previous=root.position.clone(),r=chase.update(i*dt,dt,state)
    const p=root.position
    assert(previous.distanceTo(p)<.13)
    capsule.start.copy(p);capsule.start.y+=.355;capsule.end.copy(p);capsule.end.y+=1.42
    assert(!walls.capsuleIntersect(capsule))
    if(Math.abs(p.x)>2.3)around=true
    if(r.caught){assert(around&&r.distance<=1.8);caught=true;break}
  }
  assert(caught,'Could not reach player around wall')
}
state.pos.copy(root.position);state.pos.y+=3
assert(!chase.update(10,dt,state).caught)
assert(!chase.update(11,dt,{...state,inside:{}}).caught&&!root.visible)
assert.equal(campus.children.filter(o=>o===root).length,1)
assert.equal(root.getObjectsByProperty('name','SecurityBandL').length,1)
const longWall=createPursuit(new Scene(),{
  capsuleIntersect:({start:{x,z},radius})=>Math.abs(x)<11+radius&&Math.abs(z-25)<.08+radius
})
state.pos.copy(point(0,32));longWall.update(0,dt,state)
longWall.root.position.copy(point(0,30));state.pos.copy(point(0,20))
let sidestep=0,arrived=false
for(let i=1;i<540;i++){
  const r=longWall.update(i*dt,dt,state),p=longWall.root.position
  sidestep=Math.max(sidestep,Math.abs(p.x))
  assert(Math.abs(p.x)>=11.32||Math.abs(p.z-25)>=.4)
  if(r.caught){arrived=true;break}
}
assert(arrived&&sidestep>11.32,'No recovery when a wall spans the local search window')
console.log('Pursuit passed: active launches, student filters, rider and crowd paths, uniform, running, wall detour and reset')
