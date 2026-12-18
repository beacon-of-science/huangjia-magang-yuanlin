import {MathUtils,Quaternion,Vector3} from 'three'
import {crowdStudent} from '../avatar/avatar-runtime.js'
import {footwork} from './avatar-gait.js'
import {thigh,shin,soleOffset} from '../../vehicles/bicycle/cycling.js'

const {smoothstep,euclideanModulo}=MathUtils
const xAxis=new Vector3(1,0,0),q=new Quaternion(),offset=new Vector3(),offsetRotation=new Quaternion()

// The fall clips animate the pelvis and trunk, but their original ankle
// targets are below the pavement. Roll onto the toes as the torso drops.
function brace(pelvis,limbs,skirt){
  const prone=1-smoothstep(pelvis.position.y,.22,.905)
  const height=pelvis.position.y
  pelvis.position.y=Math.max(.271,height)+(skirt?.21:0)*(1-smoothstep(height,.38,.67))
  for(const f of limbs){
    offset.copy(f.leg.position).applyQuaternion(pelvis.quaternion)
    const tilt=1.31*prone,ankle=soleOffset*Math.cos(tilt)+.197*Math.sin(tilt)
    const height=pelvis.position.y+offset.y-ankle
    const bend=.19-.15*prone
    const angle=-Math.acos(MathUtils.clamp(height/Math.hypot(thigh+shin*Math.cos(bend),shin*Math.sin(bend)),-1,1))
      +Math.atan2(shin*Math.sin(bend),thigh+shin*Math.cos(bend))
    q.setFromAxisAngle(xAxis,angle)
    f.leg.quaternion.copy(pelvis.quaternion).invert().multiply(q).multiply(f.restHip)
    f.knee.quaternion.setFromAxisAngle(xAxis,-bend)
    q.multiply(f.restHip).multiply(f.knee.quaternion).invert()
    f.ankle.quaternion.copy(q).multiply(offsetRotation.setFromAxisAngle(xAxis,-tilt)).multiply(f.restFoot)
    f.toe.quaternion.copy(f.restToe)
  }
}

export function expression(face,name,value){
  const i=face?.morphTargetDictionary?.[name]
  if(i!==undefined)face.morphTargetInfluences[i]=value
}

// Capture the neutral feet before parenting the rig under a rotated scene node.
// The pose sampler works in model space. Foot locks use the actor's world anchor.
export function npcStudent(){
  const skin=crowdStudent()
  if(!skin)return null
  const {root}=skin,at=name=>root.getObjectByName(name)
  const frame={getObjectByName:at},feet=footwork(frame,at),head=at('Skull'),chest=at('Chest'),arm=at('LArm'),elbow=at('LForearm')
  const faces=[at('FaceM'),at('FaceF')]
  const pelvis=at('Pelvis'),forearms=[at('LForearm'),at('RForearm')]
  let last=-Infinity,owner,previousYaw=0,turn=0,seed=0
  function update(p,t,tint,detail,anchor=root,floor){
    const dt=t-last,fresh=owner!==p.id||dt<0||dt>.25
    if(fresh){
      seed=(p.appearance?.face??p.style)*.819+p.style*.163
      owner=p.id;previousYaw=anchor.rotation.y;turn=0;feet.reset()
    }else if(dt>0){
      const yaw=anchor.rotation.y-previousYaw
      turn=MathUtils.clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw))/Math.max(dt,.016),-4,4)
      previousYaw=anchor.rotation.y
    }
    last=t
    if(p.down&&p.flight&&!fresh)p.flight.capture(root)
    skin.update(p,t,tint,detail)
    if(p.down&&p.flight){
      feet.reset();p.flight.apply(root)
      expression(faces[Number(p.appearance?.female??!!(p.style%2))],'Startle',1-smoothstep(p.flight.elapsed,.1,.68))
      if(!detail)root.userData.correctClothing?.()
      return
    }
    if(p.down){
      const catchWeight=1-smoothstep(pelvis.position.y,.39,.56)
      brace(pelvis,feet.feet,p.appearance?.lower===3)
      for(const forearm of forearms)forearm.rotation.x=MathUtils.lerp(forearm.rotation.x,-1.04,catchWeight)
    }
    if(detail){feet.reset();return}
    const face=faces[Number(p.appearance?.female??!!(p.style%2))]
    const k=t+seed
    const idle=1-smoothstep(p.speed,.04,1.1),beat=Math.sin(k*1.31)
    const blink=euclideanModulo(k,3.1+seed%1.84)
    expression(face,'Blink',smoothstep(blink,0,.074)-smoothstep(blink,.094,.234))
    expression(face,'Brow',.07+.05*beat+(p.chat?.22:0))
    expression(face,'Pant',smoothstep(p.speed,2.3,4.2)*(.35+.14*beat))
    expression(face,'Startle',p.down?1-smoothstep(t-p.fell,.1,.68):0)
    head.rotateY(.055*turn+.082*idle*Math.sin(k*.81))
    chest.rotateZ(.018*turn+.012*idle*beat)
    if(!p.seat&&!p.riding&&!p.down){
      // The solver only reads position and yaw. A named resident has a separate parent.
      frame.position=anchor.position;frame.rotation=anchor.rotation
      feet.update(p.posePhase,p.speed,anchor.scale.y,smoothstep(p.speed,.04,.78),floor,false,1,0,fresh?0:dt,0)
    }else feet.reset()
    if(p.carry===2&&!p.down){
      const sip=idle*Math.max(0,Math.cos(k*1.19))**3
      arm.rotateX(.19+.39*sip);elbow.rotateX(.93+.74*sip);head.rotateX(.08*sip)
    }
    root.userData.correctClothing?.()
  }
  return {root,update}
}
