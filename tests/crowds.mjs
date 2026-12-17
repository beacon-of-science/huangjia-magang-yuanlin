import assert from 'node:assert/strict'
import * as T from 'three'
import {crowds} from '../src/crowds.js'
import {district,demand,population,limits} from '../src/crowds-routes.js'
import {occupancy,indoorLife} from '../src/indoor-life.js'
import {traffic} from '../src/traffic.js'
import {walkable,ground} from '../src/layout.js'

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
  assert(stats.nearby>=[15,30,50,95][quality]);assert(stats.groups>0)
  assert(visible().every(p=>p.previous.equals(p.root.position)))
  assert(new Set(visible().map(p=>p.style)).size>=stats.visible*.9)
}
state.quality=2;step(90);verify()
const hit=visible()[0]
assert(hit.knockDown(t,-1));step(11);assert(hit.down&&hit.lean< -1)
assert(!hit.knockDown(t));step(50);assert(!hit.down);verify()

const schedule=[[0,1,5],[330,5,12],[390,15,30],[450,35,65],[495,12,25],[590,30,55],[620,15,28],[700,40,75],
  [780,8,20],[840,18,35],[990,40,75],[1110,25,45],[1200,15,30],[1290,10,22],[1350,3,10]]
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
state.hour=2;step();assert(stats.visible>20);step(85);assert(stats.visible<=5)
state.crowdDensity=0;step();assert(!group.visible&&visible().length===0)
Object.assign(state,{hour:12,crowdDensity:.5,crowdFocus:new T.Vector3(355,5,-419)})
step(70);verify();assert(stats.nearby>=27&&stats.nearby<=37)
state.inside={};step();assert(!group.visible)

const riders=traffic(new T.Scene(),null),r=riders.people[0]
const play={hour:8,pos:r.root.position.clone()};play.pos.y=5
riders.update(0,.05,play);assert(r.riding&&r.previous.equals(r.root.position))
riders.update(.05,.05,play);assert(r.previous.distanceTo(r.root.position)>0)
assert(r.knockDown(.05,1));riders.update(.6,.05,play);assert(r.down&&r.previous.equals(r.root.position))
riders.update(3,.05,play);assert(!r.down)
console.log('Crowds OK: schedules, districts, quality, weather, quiet mode, contacts, recovery and instance data')
