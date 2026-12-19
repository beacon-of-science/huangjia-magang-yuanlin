import assert from 'node:assert/strict'
import * as T from 'three'
import {prepareAvatar} from '../../src/actors/avatar/avatar-runtime.js'
import {campusLife} from '../../src/physics/collision/life.js'
import {traffic} from '../../src/vehicles/traffic/traffic.js'
import {campusRiders} from '../../src/actors/npc/social-riders.js'
import {pedalHalf,shoeCenter,soleOffset,gearRatio} from '../../src/vehicles/bicycle/cycling.js'

await prepareAvatar()
const scene=new T.Scene(),world={capsuleIntersect:()=>false}
const crowd=campusLife(scene,world),riders=traffic(scene,world),align=campusRiders(crowd,riders)
const bikes=riders.people.filter(p=>p.mode==='bike')
const seated=crowd.people.filter(p=>p.riding)
assert.equal(bikes.length,4);assert.equal(seated.length,5)
for(const {root} of seated){
  assert(root.getObjectByName('CampusBikeRack')&&root.getObjectByName('CampusBikeLamp'))
}
const state={pos:new T.Vector3(),quality:2,trafficDensity:1,hour:8,weather:0,night:0}
let t=0,maxPedal=0,maxGrip=0,samples=0
const step=()=>{riders.update(t+=1/60,1/60,state);align()}
const point=(o,x=0,y=0,z=0)=>o.localToWorld(new T.Vector3(x,y,z))
function verify(root){
  const at=n=>root.getObjectByName(n)
  assert(at('Bicycle').visible&&at('ShundeStudent').parent.visible)
  for(const [side,k] of [['Left','L'],['Right','R']]){
    const pedal=at(side+'Pedal'),grip=at(side+'Grip')
    const ankle=point(at(k+'Ankle')),palm=point(at(k+'Palm'),0,.06)
    maxPedal=Math.max(maxPedal,ankle.distanceTo(point(pedal,0,pedalHalf+soleOffset,shoeCenter)))
    maxGrip=Math.max(maxGrip,palm.distanceTo(point(grip,0,.026)))
    assert(Math.abs(pedal.rotation.x+at('Crank').rotation.x)<1e-6)
    samples++
  }
}
for(const rider of seated){
  rider.root.visible=true
  for(let i=0;i<126;i++){
    const phase=i/20,time=i/60
    rider.animate(time,phase,rider.speed,true,0,false,false)
    rider.detail(time,3,false,true,phase)
    rider.root.updateMatrixWorld(true)
    verify(rider.root)
  }
  rider.root.visible=false
}
for(const {root} of bikes){
  // A distant rider's route advances even when its render transform is culled.
  state.pos.copy(root.position);state.pos.x+=5;step()
  let start
  for(let i=0;i<360;i++){
    state.pos.copy(root.position);state.pos.x+=5
    step()
    const crank=root.getObjectByName('Crank')
    start??=crank.rotation.x
    assert(Math.abs(crank.rotation.x*gearRatio-root.getObjectByName('FrontWheel').rotation.x)<1e-5)
    verify(root)
  }
  assert(Math.abs(root.getObjectByName('Crank').rotation.x-start)>2*Math.PI,'Incomplete pedal cycle')
  state.pos.copy(root.position);state.pos.z+=31;step()
  assert(!root.getObjectByName('Bicycle').visible,'Distant LOD keeps two frames')
}
const test=bikes[0]
for(let i=0;i<2;i++){state.pos.copy(test.root.position);state.pos.x+=4;step()}
assert(test.knockDown(t));step();assert(test.down&&!test.root.getObjectByName('Bicycle').visible)
for(let i=0;i<160;i++)step()
assert(!test.down);verify(test.root)
assert(maxPedal<.001&&maxGrip<.002,JSON.stringify({maxPedal,maxGrip}))
console.log('Cyclists, wheel clock, full pedal turns, fall and remount verified',{samples,maxPedal,maxGrip})
