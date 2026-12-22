import {Quaternion,Vector3} from 'three'
import {bicycle} from '../wardrobe/avatar-gear.js'
import {part} from '../avatar/avatar-mesh.js'
import {contactSolver} from '../rig/avatar-contacts.js'
import {gearRatio} from '../../vehicles/bicycle/cycling.js'

// The traffic scooter's chassis and skeleton share the same banked Lean frame.
export function scooterHands(model,bar){
  const limbs=[{side:-1},{side:1}],steer={position:new Vector3(),quaternion:new Quaternion()}
  const grips=limbs.map(({side})=>({position:new Vector3(side*bar.x,0,0)}))
  const solver=contactSolver(model,{limbs},{steer,grips})
  const fingers=['L','R'].map(k=>Array.from({length:4},(_,i)=>model.getObjectByName(k+'Digit'+i)))
  function hold(detail){
    // CampusLOD1 lacks the Handle morph. Raise the wrist so its curled fingers
    // and its thicker palm meet opposite sides of the same rubber cylinder.
    steer.position.set(0,bar.y+(detail?.029:0),bar.z-(detail?.01:0))
    solver.curl(true)
    // The transverse bar pass leaves the scooter seat and foot poses intact.
    solver.solve(null,null,'bike')
    if(detail){
      for(const [i,hand] of fingers.entries())for(const digit of hand)digit.rotation.z=limbs[i].side
    }else model.userData.correctClothing?.()
  }
  return {hold,release:()=>solver.curl(false)}
}

function fittings(bike){
  const rack=part(bike,'campus-cycle-rack',({line,block})=>{
    for(const s of [-1,1]){
      line(0x495962,[s*.065,.356,.56],[s*.085,.776,.71],.009)
      line(0x495962,[s*.085,.776,.71],[s*.085,.776,.289],.009)
      line(0x495962,[s*.085,.776,.289],[0,.8,.16],.008)
    }
    for(let i=0;i<5;i++)line(0x606e70,[-.085,.776,.31+i*.1],[.085,.776,.31+i*.1],.007)
    block(0xd54136,0,.741,.716,.102,.045,.021,.008)
    block(0xffead6,0,.742,.728,.066,.014,.004)
  })
  rack.name='CampusBikeRack'
  const lamp=part(bike.getObjectByName('Steering'),'campus-cycle-light',({line,block})=>{
    line(0x425361,[0,.24,.03],[0,.24,-.077],.034,.046)
    line(0xfff1bf,[0,.24,-.077],[0,.24,-.092],.038)
    block(0x364b4f,.153,.332,.041,.047,.04,.044,.011)
    line(0xc5d0cc,[.153,.347,.041],[.153,.37,.041],.029)
  })
  lamp.name='CampusBikeLamp'
}

// The traffic builder owns simulation, wheel clocks and impact recovery. Its
// lightweight frame has two wheel meshes, a rider, chassis and crank, in order.
function upgrade(person){
  const frame=person.root.getObjectByName('Lean')
  const [front,rear,,chassis,crank]=frame.children.filter(o=>o.isMesh)
  const cycle=bicycle(frame),coarse=[front,rear,chassis,crank]
  fittings(cycle.bike)
  const body={quaternion:new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-.46)}
  const limbs=[{side:-1},{side:1}]
  let solver,skin
  return ()=>{
    if(!skin)skin=frame.getObjectByName('ShundeStudent')?.parent
    const near=!!skin?.visible&&skin.parent===frame&&!person.down
    cycle.bike.visible=near
    for(const m of coarse)m.visible=!near
    if(!near)return
    solver??=contactSolver(skin,{body,limbs},cycle)
    cycle.crank.rotation.x=crank.rotation.x
    for(const pedal of cycle.pedals)pedal.rotation.x=-crank.rotation.x
    cycle.front.rotation.x=cycle.rear.rotation.x=crank.rotation.x*gearRatio
    cycle.steer.rotation.y=-.23*frame.rotation.z
    solver.npcRide()
    skin.userData.correctClothing?.()
  }
}

export function campusRiders(crowd,riders){
  // Campus walkers already have the geared bicycle and its hand/foot IK.
  for(const person of crowd?.people??[]){
    const bike=person.riding&&person.root.getObjectByName('Bicycle')
    if(bike&&!bike.getObjectByName('CampusBikeRack'))fittings(bike)
  }
  const bikes=(riders?.people??[]).filter(p=>p.mode==='bike').map(person=>({person}))
  return ()=>{
    for(const bike of bikes)if(bike.person.root.visible){
      bike.apply??=upgrade(bike.person)
      bike.apply()
    }
  }
}
