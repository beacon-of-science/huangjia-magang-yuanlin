import assert from 'node:assert/strict'
import * as T from 'three'
import {student} from '../../src/actors/player/people.js'
import {campusLife} from '../../src/physics/collision/life.js'
import {rowingBoat} from '../../src/vehicles/boat/boat.js'
import {crankAngle,gearRatio,wheelRadius,soleOffset,pedalHalf,shoeCenter,thigh,shin} from '../../src/vehicles/bicycle/cycling.js'

const scene=new T.Scene(),hero=student(scene,0xfffbef,0x22475b,true)
const {people}=campusLife(scene),npc=people.find(p=>p.riding)
const sides=[['Left',-1],['Right',1]],tau=Math.PI*2
const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`)
const point=(obj,y=0,z=0)=>obj.localToWorld(new T.Vector3(0,y,z))
const get=(person,name)=>person.root.getObjectByName(name)
const at=name=>get(hero,name)
function floor(foot){
  foot.updateWorldMatrix(true,false)
  return new T.Box3().setFromObject(foot,true).min.y
}
const gaps={foot:0,hand:0,oar:0}
hero.root.updateMatrixWorld(true)
const standing=new T.Box3()
hero.root.traverseVisible(m=>{if(m.isMesh)standing.expandByObject(m,true)})
near(standing.max.y-standing.min.y,1.75,.012)

const face=at('Portrait'),headSize=new T.Box3().setFromObject(face,true).getSize(new T.Vector3())
assert.ok(headSize.y>.25&&headSize.y<.29&&headSize.x/headSize.y<.86,'Head proportions')
const torso=at('Torso').children.find(child=>child.isMesh)
torso.geometry.computeBoundingBox()
assert.ok(torso.geometry.boundingBox.max.z<.29,'Pack projects too far behind the torso')
assert.equal(new Set(people.slice(0,6).map(p=>get(p,'Portrait').geometry)).size,6)

// Variants 1 and 13 share a portrait but must be able to blink independently.
const [first,other]=[people[0],people[12]],a=get(first,'Portrait'),b=get(other,'Portrait')
assert.equal(a.geometry,b.geometry)
first.animate(.9,0,0,false,0);other.animate(.9,0,0,false,0)
near(a.morphTargetInfluences[0],1);near(b.morphTargetInfluences[0],0)
first.animate(1.2,0,0,false,0);near(a.morphTargetInfluences[0],0)

for(const rider of [hero,npc]){
  const node=name=>get(rider,name)
  for(let i=0;i<=720;i++){
    const distance=tau*gearRatio*wheelRadius*i/360,angle=crankAngle(distance)
    // Cross the yaw wrap, then steer the other way. The first lap stays straight.
    const yaw=i<=360?0:(i-360)*.028
    rider.root.rotation.y=Math.atan2(Math.sin(yaw),Math.cos(yaw))
    rider.animate(i/60,angle,8,true,0)
    near(node('FrontWheel').rotation.x,-distance/wheelRadius)
    near(node('RearWheel').rotation.x,-distance/wheelRadius)
    near(node('Crank').rotation.x,-angle)
    if(i>390)assert.ok(node('Steering').rotation.y>.1&&node('RiderFrame').rotation.z>.05)
    for(const [side,s] of sides){
      const pedal=node(side+'Pedal'),foot=node(side+'Foot'),hand=node(side+'Hand'),grip=node(side+'Grip')
      const top=point(pedal,pedalHalf)
      near(node('RiderFrame').worldToLocal(top.clone()).z,-s*.17*Math.sin(angle))
      gaps.foot=Math.max(gaps.foot,point(foot,-soleOffset,-shoeCenter).distanceTo(top))
      gaps.hand=Math.max(gaps.hand,point(hand).distanceTo(point(grip)))
      const axis=obj=>new T.Vector3(1,0,0).applyQuaternion(obj.getWorldQuaternion(new T.Quaternion()))
      near(axis(hand).dot(axis(grip)),1)
    }
  }
  for(let i=1;i<=90;i++){
    rider.root.rotation.y-=.03
    rider.animate(12+i/60,i*.12,8,true,0)
  }
  assert.ok(node('Steering').rotation.y<-.1&&node('RiderFrame').rotation.z<-.05)
  rider.animate(14,0,0,true,0)
  near(node('Steering').rotation.y,0);near(node('RiderFrame').rotation.z,0)
  rider.root.rotation.y=0
}

const lifts=[]
for(const speed of [0,1.05,3.25,6.55]){
  let maxLift=0
  for(let i=0;i<=120;i++){
    const phase=tau*i/120
    hero.animate(i/60,phase,speed,false,0)
    const heights=[]
    for(const [side,s] of sides){
      const hip=at(side+'Hip'),knee=at(side+'Knee'),foot=at(side+'Foot')
      near(point(hip).distanceTo(point(knee)),thigh);near(point(knee).distanceTo(point(foot)),shin)
      const bottom=floor(foot)
      assert.ok(bottom>-.00001);heights.push(bottom);maxLift=Math.max(maxLift,bottom)
      if(speed>=3.25&&i===30){
        assert.ok(point(foot).z*s<-.3&&point(at(side+'Hand')).z*s>.18)
      }
    }
    if(speed<=3.25)near(Math.min(...heights),0,1e-5)
  }
  lifts.push(maxLift)
}
assert.ok(lifts[0]<1e-5&&lifts[1]>.04&&lifts[2]>.1&&lifts[3]>.28)
assert.ok(lifts[3]>lifts[2]*2)

// Compare directly against the moving boat without creating any campus geometry.
const water=new T.Scene(),noop=()=>{},updateBoat=rowingBoat(water,{box:noop,cyl:noop,sign:noop})
const boat=water.children[0],oars=boat.children.filter(o=>o.isGroup)
assert.equal(oars.length,2)
for(let i=0;i<=120;i++){
  const phase=tau*i/120,time=i/29,heading=.78*Math.cos(time)
  hero.root.rotation.y=-heading
  updateBoat({boat:true,pos:hero.root.position},heading,time,phase)
  hero.animate(time,phase,3,false,0,true)
  for(const [side,s] of sides){
    const oar=oars.find(o=>o.position.x*s>0)
    const handle=oar.localToWorld(new T.Vector3(-s*.30,0,0))
    gaps.oar=Math.max(gaps.oar,point(at(side+'Hand')).distanceTo(handle))
    near(boat.worldToLocal(point(at(side+'Hip'))).y,.435+.1)
    near(boat.worldToLocal(point(at(side+'Foot'),-soleOffset,-shoeCenter)).y,.259)
  }
}
for(const gap of Object.values(gaps))near(gap,0)
hero.root.rotation.y=0
hero.animate(0,0,0,false,0,false,false,true)
near(floor(at('LeftFoot')),0,1e-5);near(point(at('RightHand')).y,.827)
hero.animate(0,1.7,3,false,.34,false,true)
assert.ok(at('Umbrella').visible&&!at('Bicycle').visible)
near(point(at('RightHand')).distanceTo(point(at('Umbrella'),-.802)),0)
hero.animate(0,0,0,false,0)
assert.ok(!at('Umbrella').visible&&!at('Bicycle').visible)
near(floor(at('RightFoot')),0,1e-5)

const unique=new Set(),crowd=[hero,...people]
assert.ok(crowd.length>=35)
let meshes=0,triangles=0
for(const person of crowd){
  person.root.visible=true
  person.animate(0,.75,person.speed??3,!!person.riding,0)
  person.root.traverse(o=>{if(o.isMesh)unique.add(o.geometry)})
  person.root.traverseVisible(o=>{if(o.isMesh){meshes++;triangles+=o.geometry.index.count/3}})
}
let bytes=0
for(const g of unique){
  for(const attribute of [g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){
    bytes+=attribute.array.byteLength
    assert.ok(attribute.array.every(Number.isFinite))
  }
}
assert.ok(bytes<12*1024**2&&meshes<=15*crowd.length&&triangles<11000*crowd.length)
console.log('Max contact gaps (m)',gaps,'peak sole heights (m)',lifts)
console.log('Avatars',crowd.length,'visible meshes',meshes,'triangles',triangles,'geometry MiB',(bytes/1024**2).toFixed(2))
