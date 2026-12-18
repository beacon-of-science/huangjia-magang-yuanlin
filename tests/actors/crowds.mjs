import assert from 'node:assert/strict'
import * as T from 'three'
import {crowds} from '../../src/actors/npc/crowds.js'
import {district,demand,population,limits} from '../../src/actors/npc/crowds-routes.js'
import {occupancy,indoorLife} from '../../src/actors/npc/indoor-life.js'
import {traffic} from '../../src/vehicles/traffic/traffic.js'
import {walkable,ground} from '../../src/world/map/layout.js'
import {prepareAvatar} from '../../src/actors/avatar/avatar-runtime.js'
import {crowdModel} from '../../src/actors/npc/crowds-model.js'
import {npcStudent} from '../../src/actors/animation/npc-motion.js'

const scene=new T.Scene(),state={pos:new T.Vector3(60,0,-239),quality:2,hour:8,weather:0,crowdDensity:1}
const world={capsuleIntersect:({start})=>Math.abs(start.x-60)<2&&start.z< -244}
const api=crowds(scene,world),{people,stats,group}=api
let t=0
function step(n=1){for(let i=0;i<n;i++)api.update(t+=.05,.05,state)}
const visible=()=>people.filter(p=>p.root.visible)
function verify(){
  const live=visible()
  assert.equal(live.length,stats.visible)
  assert.equal(new Set(live.map(p=>p.id)).size,live.length)
  for(const {root,previous} of live){
    const {x,y,z}=root.position
    assert.equal(ground(x,z),y);assert(walkable(x,z));assert(!world.capsuleIntersect({start:root.position}))
    assert(previous.distanceTo(root.position)<.3)
  }
  for(const mesh of group.children){
    assert(mesh.isInstancedMesh&&mesh.count<=mesh.instanceMatrix.count)
    assert(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite))
  }
}

for(let quality=0;quality<4;quality++){
  state.quality=quality;state.quiet=true;step();assert(!group.visible&&!visible().length)
  state.quiet=false;step();verify()
  assert.equal(stats.simulated,population[quality]);assert(stats.visible<=limits[quality])
  assert(stats.nearby>=[10,15,18,18][quality]);assert(stats.groups<=stats.visible/2+2)
  assert(visible().every(p=>p.previous.equals(p.root.position)))
  assert(new Set(visible().map(p=>p.style)).size>=stats.visible*.9)
}
state.quality=2;step(90);verify()
const hit=visible()[0]
assert(hit.knockDown(t,-1));step(11);assert(hit.down&&hit.lean< -1)
assert(!hit.knockDown(t));step(50);assert(!hit.down);verify()

const schedule=[[0,0,3],[330,2,6],[390,6,14],[450,18,30],[495,6,12],[590,12,22],[620,6,12],[700,20,35],
  [780,4,10],[840,8,15],[990,18,30],[1110,12,22],[1200,7,15],[1290,5,10],[1350,1,5]]
for(const [minutes,min,max] of schedule){
  const goal=demand('gate',minutes/60,2,0,1)
  assert(goal>=min&&goal<=max)
}
for(const [area,x,z] of [['gate',2,20],['lab',-90,-252],['library',2,-499],['meal',355,-417],['shop',444,-420],
  ['sport',562,-214],['lake',140,-372],['dorm',380,-505],['wetland',111,-682]])assert.equal(district(x,z),area)
assert(demand('meal',12,2,0,1)>demand('meal',9,2,0,1))
assert(demand('sport',17,2,0,1)>demand('sport',12,2,0,1))
assert(occupancy('dining',12)>occupancy('dining',10))
assert(occupancy('study',21)>occupancy('study',2))
assert(occupancy('class',9)>occupancy('class',12))
const indoors=indoorLife(),room=new T.Scene()
const seats=Array.from({length:9},(_,id)=>({kind:'seat',id,x:id,z:0}))
indoors.enter({scene:room,site:{type:'food'},room:'一楼食堂',locations:seats})
indoors.update(0,{hour:12,quality:3})
const diners=()=>indoors.people.filter(p=>p.root.visible)
assert.equal(diners().length,8)
const taken=diners()[0].point
indoors.update(1,{hour:12,quality:3,rest:{point:taken}})
assert.equal(diners().length,7);assert(!diners().some(p=>p.point===taken))
indoors.update(2,{hour:12,quality:0});assert.equal(diners().length,3)
indoors.leave();assert.equal(room.children.length,0)
const day=stats.visible
state.weather=2;step(90);assert(stats.umbrellas>0&&stats.umbrellas<stats.visible)
state.weather=4;step(90);verify();assert(stats.visible<day/2&&stats.umbrellas>0)
state.weather=0;step();assert(stats.visible<day);step(95);assert(stats.visible>=day-1)
const beforeNight=visible().map(p=>p.id)
state.hour=2;step();assert.deepEqual(visible().map(p=>p.id),beforeNight)
step(25);assert(visible().some(p=>p.alpha<1&&p.alpha>0));step(60);assert(stats.visible<=5)
state.crowdDensity=0;step();assert(!group.visible&&visible().length===0)
Object.assign(state,{hour:12,crowdDensity:.5,crowdFocus:new T.Vector3(355,5,-419)})
step(70);verify();assert(stats.nearby>=12&&stats.nearby<=17)
state.inside={};step();assert(!group.visible)

const riders=traffic(new T.Scene(),null),r=riders.people[0]
const play={hour:8,pos:r.root.position.clone()};play.pos.y=5
riders.update(0,.05,play);assert(r.riding&&r.previous.equals(r.root.position))
riders.update(.05,.05,play);assert(r.previous.distanceTo(r.root.position)>0)
assert(r.knockDown(.05,1));riders.update(.6,.05,play);assert(r.down&&r.previous.equals(r.root.position))
riders.update(3,.05,play);assert(!r.down)
const schoolDay=[[8,23],[9,7],[10,15],[14,9]]
let total=0,baseline=0
for(const [hour,original] of schoolDay){
  const target=demand('class',hour,2,0,1)
  assert(target>=Math.floor(original*.75)&&target<=Math.ceil(original*.85))
  total+=target;baseline+=original
}
assert(total/baseline>=.75&&total/baseline<=.85)
for(let minute=991;minute<1350;minute++)assert(demand('gate',minute/60,2,0,1)<=demand('gate',(minute-1)/60,2,0,1))
await prepareAvatar()
// A second render pass must preserve the turn, even when the rig is pooled.
{
  const rig=npcStudent(),actor={id:1,style:2,range:3,look:0,carry:-1,speed:1,posePhase:.5}
  const bones=['Skull','Chest'].map(name=>rig.root.getObjectByName(name))
  function pose(time,yaw){
    rig.root.rotation.y=yaw
    rig.update(actor,time,0xffffff,0)
    return bones.map(b=>b.quaternion.clone())
  }
  pose(1,0)
  const turning=pose(1.05,.15),repeat=pose(1.05,.15)
  actor.id=2
  const reset=pose(1.05,.15)
  for(const [i,bone] of bones.entries()){
    assert(turning[i].angleTo(repeat[i])<1e-6,`${bone.name} lost the turn on a repeated timestamp`)
    assert(turning[i].angleTo(reset[i])>.04,`${bone.name} inherited the previous owner's turn`)
  }
}
const batch=new T.Group(),render=crowdModel(batch)
const walker={root:new T.Group(),id:98,style:17,range:4,kind:'class',poseTime:0,posePhase:0,speed:1.4,
  look:0,lean:0,alpha:1,height:1,width:1,carry:-1}
function sample(changes){
  Object.assign(walker,changes);walker.poseTime+=.05;render([walker],2);batch.updateMatrixWorld(true)
  const model=batch.children.find(o=>!o.isInstancedMesh&&o.visible),parts=[]
  model?.traverseVisible(o=>{if(o.isSkinnedMesh){assert(o.castShadow&&o.receiveShadow);parts.push(o.name)}})
  return {model,parts}
}
const close=sample({})
assert(close.parts.includes('FaceF')&&close.parts.some(n=>/^(Cut|Hair)/.test(n)))
for(const change of [{down:true,fell:0,lean:-1.31},{down:false,lean:0,alpha:.47},{alpha:1,range:8.6}]){
  const next=sample(change)
  assert.equal(next.model,close.model);assert.deepEqual(next.parts,close.parts)
  assert.equal(next.model.userData.coverage,walker.alpha)
}
const mid=sample({range:10});assert(mid.parts.includes('CampusLOD1F'))
assert.deepEqual(sample({range:8.3}).parts,mid.parts)
assert(!sample({range:24}).model);assert(batch.getObjectByName('Crowd_head5').count===1)
assert.deepEqual(sample({range:3}).parts,close.parts)
for(const [style,sex] of [[17,'F'],[16,'M']]){
  const {model}=sample({range:10,style,id:style,appearance:null,alpha:1})
  const face=model.getObjectByName('Features'+sex),stock=face.material
  assert(face.visible&&face.isMesh&&!face.isSkinnedMesh&&face.parent.name==='Skull')
  assert(face.castShadow&&face.receiveShadow)
  sample({alpha:.38})
  assert.notEqual(face.material,stock);assert.equal(face.customDepthMaterial,model.getObjectByName('CampusLOD1'+sex).customDepthMaterial)
  for(const material of [face.material,face.customDepthMaterial]){
    const shader={fragmentShader:'#include <clipping_planes_fragment>',uniforms:{}}
    material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.arrival.value,.38);assert.match(shader.fragmentShader,/discard/)
  }
  sample({alpha:1});assert.equal(face.material,stock);assert.equal(face.customDepthMaterial,undefined)
  sample({range:4});assert(!face.visible&&model.getObjectByName('Face'+sex).visible)
}
const camera=new T.PerspectiveCamera(54,16/9,.075,330)
camera.position.set(0,1.6,0);camera.updateMatrixWorld();batch.captureView(camera)
walker.root.position.set(0,0,14)
assert(!sample({range:14}).model)
assert(batch.getObjectByName('Crowd_head4').count===1)
walker.root.position.z=-14
assert(sample({range:14}).model)
walker.root.position.z=-36
assert(!sample({range:36,seat:{},speed:0}).model)
const thighs=batch.getObjectByName('Crowd_thigh'),seated=new T.Matrix4()
assert.equal(thighs.count,2);thighs.getMatrixAt(0,seated)
assert(Math.abs(seated.elements[5])<.1&&seated.elements[13]<.6)
assert(sample({range:4}).model)
console.log('Crowds OK: schedules, districts, quality, weather, quiet mode, contacts, recovery and instance data')
