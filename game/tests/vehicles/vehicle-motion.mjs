import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import * as T from 'three'
import {student,prepareAvatar} from '../../src/actors/player/people.js'
import {playerCar} from '../../src/vehicles/car/player-car.js'
import {boardScooter} from '../../src/vehicles/scooter/board-scooter.js'
import {parking} from '../../src/vehicles/traffic/rides.js'
import {rowingBoat} from '../../src/vehicles/boat/boat.js'
import {waterLevel} from '../../src/world/map/layout.js'
import {crankAngle,wheelRadius} from '../../src/vehicles/bicycle/cycling.js'
import {meshProbe} from '../actors/motion-mesh.mjs'

const out=process.env.MOTION_OUT||'local/test-output/motion-qa'
mkdirSync(out,{recursive:true})
const connected=readFileSync('src/actors/avatar/avatar-runtime.js','utf8').includes('transit?.apply(')
assert(connected,'Missing transit callback')
const stats={connected,transfers:[],driving:{},rowing:{},contacts:[]}
await prepareAvatar()
const scene=new T.Scene(),hero=student(scene,0xfffbef,0x22475b,true),{root,avatar}=hero,model=avatar.model
const car=playerCar(hero),ride=boardScooter(hero),at=n=>root.getObjectByName(n)
const portrait=at('Portrait'),pos=root.position,world=o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
const flat=()=>0
let t=0,mode='walk',distance=0,phase=0,garage,isFemale=false,transferFPS=60
const dt=1/60
const soleLocal=new T.Vector3(0,-.108,-.055).applyQuaternion(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI-Math.atan2(.108,.062)))
function sampleIK(id){
  const stat={female:isFemale,id,samples:0,maxPalmDistance:0,maxSoleDistance:0}
  const visible=meshProbe(model)
  const prefix=id==='bike'?'':'Scooter',cycle=2*Math.PI*3.5*wheelRadius
  const targets=[['Left','L',-1],['Right','R',1]].map(([side,k,s])=>({
    s,palm:at(k+'Palm'),ankle:at(k+'Ankle'),grip:at(prefix+side+'Grip'),pedal:at(side+'Pedal')}))
  for(let i=0;i<125;i++){
    t+=dt;distance+=cycle/100;phase=crankAngle(distance)
    pose(cycle*.6,.86,false,.36*Math.sin(i*.08))
    if(i<25)continue
    visible.handlebars(stat,root,id)
    for(const {palm,ankle,grip,pedal,s} of targets){
      const hand=new T.Vector3(0,.06,0).applyMatrix4(palm.matrixWorld)
      const shoe=soleLocal.clone().applyMatrix4(ankle.matrixWorld)
      const deck=id==='bike'?new T.Vector3(0,.018,0).applyMatrix4(pedal.matrixWorld):
        new T.Vector3(.109*s,.224,-.21).applyMatrix4(at('CampusScooter').matrixWorld)
      stat.maxPalmDistance=Math.max(stat.maxPalmDistance,hand.distanceTo(world(grip)))
      stat.maxSoleDistance=Math.max(stat.maxSoleDistance,shoe.distanceTo(deck));stat.samples++
    }
  }
  assert(stat.samples===200&&stat.maxSoleDistance<.005,'Sole left the pedal or floorboard')
  assert(stat.grips===200&&stat.wraps===200&&stat.palm<5&&stat.digits<5&&stat.pad<5,'Lost visible contact')
  // The IK palm centre is one grip radius above its axis, scaled to the template.
  assert(Math.abs(stat.maxPalmDistance-.023*model.scale.x)<.005,'Palm missed grip')
  stats.contacts.push(stat);console.log(stat)
}
function pose(speed=0,throttle=0,braking=false,steering=0){
  const input={speed,signedSpeed:speed,throttle,braking,steering,distance}
  if(mode==='walk')hero.animate(t,0,0,false,0,false,false,false,flat,{forward:1,lateral:0})
  else hero.animate(t,phase,Math.abs(speed),mode==='bike',0,false,false,mode==='car')
  if(mode==='car')car.update(t,Math.abs(speed),distance,steering,1,braking,input)
  if(mode==='scooter'||mode==='board')ride.update(mode,t,Math.abs(speed),distance,steering,1,braking,input)
  garage.animate(t,0,input)
  root.updateMatrixWorld(true)
  assert(model.visible)
}
function change(next,id){
  const head=at('Skull'),ankles=[at('LAnkle'),at('RAnkle')]
  const previous=world(head),prevHip=world(at('Pelvis'))
  assert(garage.change(mode,next,pos,0,t,id),mode+' -> '+next)
  car.hide();ride.hide()
  const transit=root.userData.transit
  const stat={female:isFemale,fps:transferFPS,from:mode,to:next,frames:0,duration:transit.duration,maxHeadDelta:0,maxHipDelta:0,
    minAnkle:10,maxAnkle:0,door:0,reach:0,cross:0,outerGap:[],innerGap:[]}
  assert(transit.from===mode&&transit.to===next&&transit.offset.isVector3)
  mode=next
  const start=t
  for(let i=0;i<=Math.ceil(transit.duration*transferFPS)+1;i++){
    t=start+i/transferFPS;pose()
    const h=world(head),hip=world(at('Pelvis'))
    assert(Number.isFinite(h.x+h.y+h.z+hip.y))
    stat.maxHeadDelta=Math.max(stat.maxHeadDelta,previous.distanceTo(h));previous.copy(h)
    stat.maxHipDelta=Math.max(stat.maxHipDelta,prevHip.distanceTo(hip));prevHip.copy(hip)
    stat.frames++
    for(const foot of ankles){
      const y=world(foot).y
      stat.minAnkle=Math.min(stat.minAnkle,y);stat.maxAnkle=Math.max(stat.maxAnkle,y)
    }
    if(transit.mode==='car'){
      stat.door=Math.max(stat.door,Math.abs(at('DriverDoor').rotation.y))
      if(transit.phase>.35&&transit.phase<.74)assert(at('PlayerCar').visible&&at('DriverDoor').rotation.y< -1.06)
      const u=transit.phase,outer=u>=.115&&u<=.21,inner=u>=.79&&u<=.955
      if(outer||inner){
        const handle=new T.Vector3(outer?-.833:-.62,outer?.713:.77,outer?.459:-.243).applyMatrix4(at('DoorPanel').matrixWorld)
        const hand=new T.Vector3(0,.063,0).applyMatrix4(at('LPalm').matrixWorld)
        stat[outer?'outerGap':'innerGap'].push({phase:+u.toFixed(3),mm:+(1000*hand.distanceTo(handle)).toFixed(2)})
      }
    }
    stat.reach=Math.max(stat.reach,transit.reach);stat.cross=Math.max(stat.cross,transit.stepOver)
    root.updateMatrixWorld(true);assert(world(head).distanceTo(h)<.0001,'repeated render altered pose')
  }
  assert(!garage.busy(t)&&!root.userData.transit)
  assert(stat.cross>.97)
  assert(stat.minAnkle>.09&&stat.maxHeadDelta<.11*60/transferFPS,'Foot or head discontinuity '+JSON.stringify(stat))
  if(transit.mode==='car'){
    assert(stat.door>1&&Math.abs(at('DriverDoor').rotation.y)<.02)
    for(const contact of [stat.innerGap,stat.outerGap])assert(contact.length&&contact.every(p=>p.mm<5),'Missed moving handle')
  }
  stats.transfers.push(stat);console.log(stat.female?'F':'M',stat.from,stat.to,stat.minAnkle.toFixed(4),stat.maxHeadDelta.toFixed(4))
}
for(const fps of [30,60,120])for(const female of [false,true])for(const id of ['bike','scooter','board','car']){
  transferFPS=fps
  const start=-85
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key==='smu:parking:2'?JSON.stringify([[id,27,start,0]]):null,setItem(){}}})
  garage=parking(scene,root);distance=phase=0
  isFemale=female;portrait.userData.setGender(female);portrait.userData.helmet=1
  pos.set(id==='car'?25.79:26.27,0,start+.08);t+=1;pose()
  change(id,id)
  const crank=at('Crank'),wheel=at('FrontWheel')
  let hold,firstWheel
  for(let j=0;j<180;j++){
    const speed=j<60?j*.08:j<120?4.8-(j-60)*.016:(180-j)*.064
    t+=dt;distance+=speed*dt;pos.z=start-distance
    if(j<60)phase+=crankAngle(speed*dt)
    pose(speed,j<60?1:0,j>=120,.25)
    if(id==='bike'){
      assert(Math.abs(wheel.rotation.x+distance/wheelRadius)<1e-6)
      if(j===59){hold=crank.rotation.x;firstWheel=wheel.rotation.x}
      if(j>60&&j<120){assert(root.userData.bikeFeedback.coasting);assert.equal(crank.rotation.x,hold)}
      if(j===119)stats.driving.freewheel=Math.abs(firstWheel-wheel.rotation.x)
      if(j===152)assert(at('RightBrakeLever').rotation.y>.2)
    }
    if(id==='scooter'){
      if(j===56)assert(at('ScooterRightGrip').rotation.x<-.43)
      if(j===119)assert(Math.abs(at('ScooterRightGrip').rotation.x)<.002)
      assert.equal(at('RidingHelmet').visible,portrait.userData.helmet!==0)
      assert.equal(root.userData.helmet,at('RidingHelmet').visible)
      if(j===45)portrait.userData.helmet=0
      if(j===74)portrait.userData.helmet=1
    }
    if(id==='car'&&j===148)assert(at('BrakeLamps').visible&&root.userData.carFeedback.brake>.94)
    if(id==='board'&&j===102)assert(root.userData.rideFeedback.drive<.004)
  }
  if(fps===60&&(id==='bike'||id==='scooter'))sampleIK(id)
  for(let j=0;j<25;j++){t+=dt;pose()}
  change('walk');assert(garage.fleet.has(id));assert(!at('PlayerCar').visible&&!root.userData.helmet)
  garage.dispose()
}
const boat=rowingBoat(scene),ripples=scene.getObjectByName('OarRipples')
const dinghy=scene.getObjectByName('RowingBoat')
assert(!dinghy.visible)
const s={boat:true,speed:2.5,pos:new T.Vector3(3,waterLevel+.074,-485)}
let max=0,entries=0,prev=0
for(let i=0;i<360;i++){
  const a=i*.017
  s.pos.x+=Math.sin(a)*dt*s.speed;s.pos.z-=Math.cos(a)*dt*s.speed
  boat(s,a,i*dt,.06*i)
  assert(dinghy.visible&&dinghy.position.equals(s.pos))
  max=Math.max(max,ripples.count);entries+=Math.max(0,ripples.count-prev);prev=ripples.count
  for(let j=0;j<ripples.count;j++)assert(Math.abs(ripples.instanceMatrix.array[j*16+13]-waterLevel-.012)<1e-5)
}
assert(max>1&&max<32)
s.speed=0
for(let i=360;i<470;i++)boat(s,0,i*dt,0)
assert(!ripples.visible&&!ripples.count)
stats.rowing={max,entries,residual:ripples.count}
const swimmer={boat:false,swim:true,speed:1.45,pos:new T.Vector3(65,waterLevel-1.23,-459)}
boat(swimmer,0,10,0)
assert(!dinghy.visible)
assert.equal(ripples.count,1)
for(let i=1;i<=65;i++)boat(swimmer,0,10+i/60,0)
assert(ripples.count>=3&&ripples.visible)
const centers=Array.from({length:ripples.count},(_,i)=>ripples.instanceMatrix.array[16*i+12])
assert(centers.some(x=>x<65)&&centers.some(x=>x>65))
swimmer.swim=false
for(let i=66;i<=160;i++)boat(swimmer,0,10+i/60,0)
assert(!ripples.visible&&!ripples.count)
writeFileSync(out+'/motion.json',JSON.stringify(stats,null,2))
console.log(stats.rowing)
