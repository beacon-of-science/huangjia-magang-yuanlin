import assert from 'node:assert/strict'
import {Scene} from 'three'
import {actorTiming} from '../../src/actors/animation/clip-player.js'
import {prepareAvatar,crowdStudent} from '../../src/actors/avatar/avatar-runtime.js'
import {student,gaitPhase} from '../../src/actors/player/people.js'
import {gaitSpeeds} from '../../src/physics/movement/motion.js'

await prepareAvatar()
const hero=student(new Scene(),0xfffbef,0x22475b,true),player=hero.avatar.player
for(const [pace,state] of Object.entries({walk:'Walk',brisk:'FastWalk',jog:'Jog',run:'Run',sprint:'Sprint'})){
  hero.avatar.reset()
  const speed=gaitSpeeds[pace]
  hero.animate(1,gaitPhase(speed,speed),speed,false,0,false,false,false,null,{})
  assert.equal(player.state,state)
}
hero.animate(2,0,4,true,0)
assert.equal(player.state,'Ride');assert.equal(player.clip,null)
hero.animate(3,0,0,false,0,false,false,false,null,{})
assert.equal(player.state,'Idle')
const a=crowdStudent(),b=crowdStudent(),actor={id:'one',style:7,range:1,speed:0,carry:-1,posePhase:0}
const render=(rig,who,time)=>rig.update(who,time,0xffffff,0)
const joint=(rig,name)=>rig.root.getObjectByName(name)
render(a,actor,1);render(b,{...actor,id:'two'},1)
const arm=joint(a,'LArm').quaternion.clone()
assert(arm.angleTo(joint(b,'LArm').quaternion)>.0001)
assert.equal(joint(a,'StudentM').geometry,joint(b,'StudentM').geometry)
assert.notEqual(a.player.mixer,b.player.mixer)
render(b,actor,1)
assert(arm.angleTo(joint(b,'LArm').quaternion)<.001)
const walking={...actor,speed:1.65,posePhase:1.2}
render(a,walking,2);render(b,{...walking,style:2,id:'other'},2)
assert.equal(a.player.state,'Walk')
assert(joint(a,'LArm').quaternion.angleTo(joint(b,'LArm').quaternion)<.001,'Style must not add a second swing')
const rates=Array.from({length:16},(_,i)=>actorTiming(i,7).cadence)
assert(new Set(rates).size>10&&rates.every(x=>x>=.982&&x<=1.018))
console.log('Shared clips, separate mixers, locomotion, ride, pool reset and cadence verified')
