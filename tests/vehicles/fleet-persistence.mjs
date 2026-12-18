import assert from 'node:assert/strict'
import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {parking,prepareFleet,roadsideFleet} from '../../src/vehicles/traffic/rides.js'
import {kit} from '../../src/shared/utils/draw.js'
import {buildParking,gateParking,parkingBlocked} from '../../src/world/roads/north-parking.js'
import {student} from '../../src/actors/player/people.js'
import {playerCar} from '../../src/vehicles/car/player-car.js'
import {boardScooter} from '../../src/vehicles/scooter/board-scooter.js'

const storage=new Map([['smu:parking:1',JSON.stringify([['board',200,-62,0],['car',218,-62,0],['bike',236,-62,0],['scooter',254,-62,0],['bad',0,0,0],null])]])
Object.defineProperty(globalThis,'localStorage',{value:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}})
const scene=new T.Scene(),k=prepareFleet(kit(scene))
buildParking(k);gateParking(k)
const world=k.finish(),native=world.capsuleIntersect,total=roadsideFleet().length+4
function setup(){
  const hero=student(scene,0xfffbef,0x22475b,true),car=playerCar(hero),ride=boardScooter(hero)
  const garage=parking(scene,hero.root,world)
  return {hero,car,ride,garage,pos:hero.root.position}
}
const {hero,car,ride,garage,pos}=setup()
const at=name=>hero.root.getObjectByName(name)
const cap=new Capsule(new T.Vector3(),new T.Vector3(),.335)
function hit({x,z}){
  cap.start.set(x,.346,z);cap.end.set(x,1.42,z)
  return world.capsuleIntersect(cap)
}
assert.equal(garage.parked.size,4)
assert.equal(garage.fleet.size,total)
assert.equal(new Set(roadsideFleet().map(v=>v.id)).size,total-4)
const carId='gate-e-1',v=garage.fleet.get(carId),origin={x:v.x,z:v.z}
pos.set(v.x,0,v.z+1.44)
assert.equal(garage.nearest(pos).id,carId)
assert(!garage.change('walk','bike',pos,0,1,carId))
assert(garage.change('walk','car',pos,0,1,carId))
assert(!garage.fleet.has(carId)&&!hit(origin)&&!parkingBlocked(origin.x,origin.z))
for(let i=0;i<18;i++)car.update(2+i/30,0,0,0,0,false,{door:true,lights:true})
assert(at('DriverDoor').rotation.y< -1)
for(let i=0;i<18;i++)car.update(3+i/30,2,-1,.61,1,true,{signedSpeed:-2,lights:false})
assert(at('DriverDoor').rotation.y>-.04)
assert(at('ReverseLamps').visible&&at('BrakeLamps').visible)
assert(at('LeftFrontAxle').rotation.y>0&&at('LeftRearAxle').rotation.y===0)
assert(Math.abs(at('LeftFrontAxle').children[0].rotation.x-1/v.radius)<1e-6)
assert(!at('CarRoadEffects').children[0].visible)
car.hide()
pos.set(209,0,-68)
assert(garage.change('car','walk',pos,.4,5))
assert(!garage.active&&!hit(pos))
const relocated=garage.fleet.get(carId)
assert(hit(relocated)?.vehicle===carId&&parkingBlocked(relocated.x,relocated.z))
assert(!hit(origin)&&!parkingBlocked(origin.x,origin.z))
assert(Math.hypot(relocated.x-209,relocated.z+68)<10)
pos.set(218,0,-75)
let mode='walk'
for(const next of ['bike','board','scooter','car','walk']){
  assert(garage.change(mode,next,pos,0,6),mode+' to '+next)
  if(next==='scooter'){
    ride.setLights(true);ride.update(next,6,3,1,.45,0,true,{signedSpeed:-3,roughness:1})
    assert(at('ScooterLightPool').visible&&at('ScooterReverse').visible)
    assert(at('CampusScooter').rotation.x<0&&at('ScooterFrontWheel').rotation.x<0)
    ride.hide()
  }
  mode=next
}
assert.equal(garage.parked.size,4)
assert.equal(garage.fleet.size,total)
assert(!hit(pos))
const saved=JSON.parse(storage.get('smu:parking:2'))
assert.equal(saved.length,new Set(saved.map(row=>row[0])).size)
garage.dispose();hero.root.removeFromParent()
assert.equal(world.capsuleIntersect,native)
const second=setup().garage
assert.equal(second.fleet.size,total)
for(const [id,x,z,yaw] of saved){
  const item=second.fleet.get(id)
  assert.deepEqual([item.x,item.z,item.yaw],[x,z,yaw])
}
assert.equal(second.fleet.get(carId).color,v.color)
assert(!hit(origin)&&hit(relocated)?.vehicle===carId)
second.dispose()
console.log('Legacy saves, collision release, paint, door, lights, wheel motion, fallback exit, swaps and reload passed')
