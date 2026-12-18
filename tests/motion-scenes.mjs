import * as T from 'three'
import {student,gaitPhase} from '../src/people.js'
import {gaitSpeeds,controller,stepSurface} from '../src/motion.js'
import {knockdown} from '../src/knockdown.js'
import {crankAngle} from '../src/cycling.js'
import {boarding,bicycleFeedback} from '../src/vehicle-transit.js'
import {bicycle} from '../src/avatar-gear.js'
import {ground} from '../src/layout.js'

export const takes=[['flat',1.6],['slope',1.6],['up',2],['down',2],['pivot',2.6],['stop',2],['cycle',6.8],['impact',3.8]]
const {PI,sin,cos}=Math,{smoothstep:s}=T.MathUtils
const level=()=>0,ramp=(x,z)=>-.155*z+.035*x,steps=(x,z)=>.144*Math.floor((-z+.19)/.38)
const clearWorld={capsuleIntersect(){return false}}

export function performer(id){
  const scene=new T.Scene(),npc=id==='NPC'
  const actor=student(scene,npc?0x66ae94:0xfffbef,0x244357,!npc,npc?5:0,true)
  const {root}=actor,pos=root.position,at=name=>root.getObjectByName(name)
  if(npc){root.scale.setScalar(.96);actor.detail(0,3)}
  else at('Portrait').userData.setGender(id==='B')
  const model=at('CampusAvatar'),feedback=bicycleFeedback(root)
  const stand=new T.Group(),parked=bicycle(stand);scene.add(stand);parked.bike.visible=true
  const velocity=new T.Vector3(),controls=controller(velocity)
  let phase=0,distance=0,fall,transfer,baseTime=0,heading=0
  const bike={width:.57,length:1.8}
  const result={id,scene,actor,root,model,at,pos,stand,step,begin}
  function begin(name){
    result.name=name;phase=distance=heading=0;fall=transfer=null;root.userData.transit=null
    feedback.reset();controls.reset();actor.avatar?.reset();stand.visible=false
    pos.set(0,0,0);root.rotation.set(0,0,0);baseTime+=20
    if(name==='down'){pos.z=-2.85;root.rotation.y=PI}
    if(name==='cycle')pos.set(-.73,0,.08)
    if(name==='impact')pos.set(27,ground(27,-50),-50)
    result.floor=name==='slope'?ramp:name==='up'||name==='down'?steps:name==='impact'?ground:level
    pos.y=result.floor(pos.x,pos.z)
    actor.animate(baseTime,0,0,false,0,false,false,false,result.floor,{forward:1})
    actor.detail(baseTime,3);root.updateMatrixWorld(true)
  }
  function step(i,fps){
    const {name,floor}=result,dt=1/fps,u=(i+1)*dt,t=baseTime+u
    let v=gaitSpeeds.walk,riding=false,forward=1,lateral=0,braking=false,throttle=0
    if(name==='cycle'){
      const entering=u<5.05
      if(!transfer||transfer.entering!==entering){
        const delta=new T.Vector3(entering?-.73:.73,0,entering?.08:-.08)
        transfer=boarding(root,entering?'walk':'bike',entering?'bike':'walk',delta,0,t,bike)
        pos.sub(delta);stand.position.set(0,0,-distance)
        stand.visible=!entering
        if(!entering){
          parked.crank.rotation.x=-phase
          for(const pedal of parked.pedals)pedal.rotation.x=phase
        }
      }
      root.userData.transit=transfer.advance(t)?transfer:null
      riding=entering
      throttle=Number(u>1.52&&u<3.39);braking=u>=3.94&&entering
      v=controls.advance({mode:'bike',heading:0,yaw:0,x:0,z:-throttle,brake:braking},dt).speed
      distance+=v*dt
      if(throttle)phase+=crankAngle(v*dt)
      if(riding){
        root.rotation.y=.4*s(u,2,2.96)-.4*s(u,2.96,3.92)
        pos.z-=v*dt*cos(root.rotation.y);pos.x-=v*dt*sin(root.rotation.y)
      }else{stand.position.set(pos.x+.73,0,pos.z-.08);phase=0}
    }else if(name==='impact'&&u>=.42){
      fall??=knockdown(actor,clearWorld,{x:.03,z:-1},5.75,1)
      if(u<.42+fall.duration){
        fall.update(t,dt);root.updateMatrixWorld(true)
        Object.assign(result,{u,t,v:0,fall,riding:false,transfer:null,phase})
        return result
      }
      v=0;phase=0
    }else{
      if(name==='impact')v=2.8
      if(name==='up'||name==='down')v=1.42
      if(name==='pivot'){
        v=0;root.rotation.y=PI*(.25*s(u,.05,.43)-.5*s(u,.64,1.18)+s(u,1.41,2.24))
      }
      if(name==='stop'){
        const output=controls.advance({mode:'walk',x:0,z:u<1.14?-1:0,yaw:1.57*s(u,.48,.93),heading,boost:true},dt)
        heading+=output.rotation;root.rotation.y=-heading;v=output.speed;pos.addScaledVector(velocity,dt)
        forward=(velocity.x*sin(heading)-velocity.z*cos(heading))/(v||1)
        lateral=(velocity.x*cos(heading)+velocity.z*sin(heading))/(v||1)
      }else{
        if(name==='backward')forward=-1
        if(name==='strafe'){forward=0;lateral=1}
        if(name in gaitSpeeds)v=gaitSpeeds[name]
        pos.x+=v*dt*lateral;pos.z-=v*dt*cos(root.rotation.y)*forward
      }
      pos.y=floor(pos.x,pos.z)
      phase+=gaitPhase(v*dt,v,stepSurface(floor,pos.x,pos.z,-root.rotation.y))
    }
    actor.animate(t,phase,v,riding,0,false,false,false,floor,riding?null:{forward,lateral})
    actor.detail(t,3,false,riding,riding?phase:undefined)
    if(riding)feedback.update(t,{speed:v,distance,braking,throttle})
    root.updateMatrixWorld(true)
    Object.assign(result,{u,t,v,fall,riding,transfer:root.userData.transit,phase,braking,throttle})
    return result
  }
  return result
}
