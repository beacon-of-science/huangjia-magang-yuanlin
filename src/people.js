import * as T from 'three'
import {joint} from './avatar-mesh.js'
import {makeStudent,upper,fore} from './avatar-student.js'
import {accessories,bicycle} from './avatar-gear.js'
import {gearRatio,hipY,hipZ,legPose,solveLeg,soleOffset} from './cycling.js'
import {playerMotion} from './avatar-motion.js'
import {animatedStudent,avatarReady} from './avatar-runtime.js'
import {gaitPhase} from './avatar-gait.js'
export {gaitPhase}
export {prepareAvatar,swimRootDepth} from './avatar-runtime.js'

const {clamp,smoothstep}=T.MathUtils
const aim=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),pole=new T.Vector3()
const basis=new T.Matrix4(),inverse=new T.Quaternion(),orientation=new T.Quaternion(),euler=new T.Euler()
const acos=v=>Math.acos(clamp(v,-1,1))
export const fallDuration=2.12

// Resolve both the grip and its axis in the torso's frame. The outward pole
// keeps the elbows behind the wrists without forcing both arms into one plane.
function reach(body,{arm,elbow,hand,side},pitch,flare=.49){
  inverse.copy(body.quaternion).invert()
  y.copy(aim).sub(body.position).applyQuaternion(inverse).sub(arm.position).negate()
  const d=Math.max(1e-6,y.length())
  y.multiplyScalar(1/d)
  pole.set(flare*side,0,1)
  x.crossVectors(y,pole).normalize();pole.crossVectors(x,y)
  arm.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,pole))
  arm.rotateX(-acos((d*d+upper*upper-fore*fore)/(2*upper*d)))
  elbow.rotation.x=acos((d*d-upper*upper-fore*fore)/(2*upper*fore))
  hand.quaternion.copy(body.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert().multiply(orientation)
  hand.rotateX(pitch)
}

function step(angles,height,stride,swing,forward,run,jump,side){
  const pitch=stride*Math.abs(stride)*(stride>0?.153:.276+run*.14)-swing*.24-jump*.18
  // Roll about the heel on landing and the toe on push-off. Only the
  // recovering foot clears the ground during a walking stride.
  const ankleY=soleOffset*Math.cos(pitch)+(pitch>0?.088:-.198)*Math.sin(pitch)
  const lift=(.126+.168*run)*swing*swing*(1-.44*stride)+jump*(side>0?.26:.145)
  solveLeg(height-ankleY-lift,forward+side*jump*.147,pitch,angles)
}

export function student(scene,shirt=0xfff9ea,bag=0x244357,hero=false,variant=0,rider=false){
  const root=joint(scene,''),frame=joint(root,'RiderFrame')
  const rig=makeStudent(frame,shirt,bag,hero,variant)
  const {body,head,limbs,face}=rig
  const blinkPeriod=3.65+(variant%5)*.36
  const cycle=hero||rider?bicycle(frame):null
  const {umbrella,shade}=accessories(root,hero,variant)
  const avatar=hero?animatedStudent(root,frame,rig,shirt):null
  const pedestrian=!hero&&avatarReady()
  const motion=hero||pedestrian?playerMotion(root,rig,umbrella,shade,(limb,target,pitch)=>{
    aim.copy(target);orientation.setFromEuler(euler.set(0,0,Math.PI/2))
    reach(body,limb,pitch)
  }):null
  let lastTime=-Infinity,lastYaw=0,turn=0,wasRowing=false,npcTime=-Infinity,npcPhase=variant
  const npcOptions={}

  function animate(t,phase,v,riding,jump,rowing=false,raining=false,seated=false,stairFloor=null,walking=null){
    const sin=Math.sin(phase),cos=Math.cos(phase),idle=Math.sin(t*2.7)
    const amp=smoothstep(v,0,1.45),run=smoothstep(v,3.25,6.55)
    const stride=sin*amp,swing=cos*amp,air=clamp(jump,0,1)
    const dt=t-lastTime,yaw=root.rotation.y-lastYaw
    if(!riding||dt<0||dt>.24||v<.15)turn=0
    else if(dt>0){
      const rate=Math.atan2(Math.sin(yaw),Math.cos(yaw))/dt
      turn+=(clamp(rate*.46,-1,1)-turn)*(1-Math.exp(-dt*10))
    }
    lastTime=riding?t:-Infinity;lastYaw=root.rotation.y
    frame.position.set(0,0,0)
    frame.rotation.set(0,0,turn*.164)
    if(cycle){
      cycle.bike.position.set(0,0,0);cycle.bike.rotation.set(0,0,0)
      cycle.bike.visible=!!riding
      cycle.steer.rotation.y=.29*turn
      cycle.front.rotation.x=cycle.rear.rotation.x=-phase*gearRatio
      cycle.crank.rotation.x=-phase
      for(const pedal of cycle.pedals)pedal.rotation.x=phase
    }
    // Preserve explicit shadow hiding by the GLB exporter.
    const hideShadow=!!(rowing||walking?.swim)
    if(wasRowing!==hideShadow){shade.visible=!hideShadow;wasRowing=hideShadow}
    shade.position.set(0,.032-jump,0);shade.scale.setScalar(1+jump*.27)
    umbrella.visible=raining&&!riding&&!rowing&&!seated
    const blink=(t+variant*1.71)%blinkPeriod
    face.morphTargetInfluences[0]=smoothstep(blink,2.52,2.6)*(1-smoothstep(blink,2.62,2.75))
    if(motion&&(walking||pedestrian&&v>0)&&!riding&&!rowing&&!seated){
      if(pedestrian&&!walking){
        const dt=t-npcTime
        if(dt>0&&dt<.3)npcPhase+=gaitPhase(v*dt/root.scale.x,v)
        else npcPhase=phase
        npcTime=t;phase=npcPhase
      }
      if(walking?.swim&&avatar&&!walking.forceRig){
        motion.reset();umbrella.visible=false;shade.visible=false
      }else motion.update(t,phase,v,jump,stairFloor,walking||npcOptions)
      if(avatar){
        if(!walking.forceRig&&(walking.swim||!motion.posing&&!umbrella.visible))avatar.update(t,phase,v,jump,stairFloor,walking)
        else avatar.reset()
      }
      return
    }
    avatar?.reset()
    motion?.reset()

    let height,z=0,reachZ=0,flight=0
    if(rowing){
      // Match the boat's local pitch and roll after the caller's heading.
      frame.rotation.set(.018*Math.cos(t*1.9),0,.029*Math.sin(t*1.53),'YXZ')
      height=.535;z=.038
      body.rotation.set(-.096+.21*sin,0,0)
    }else if(seated){
      height=.569;z=-.083
      body.rotation.set(-.214+.012*idle,0,0)
    }else if(riding){
      height=hipY;z=hipZ
      body.rotation.set(-.49+.012*Math.sin(phase*2),0,0)
    }else{
      reachZ=stride*(stairFloor?.19:.321+.102*run)
      flight=.084*run*smoothstep(Math.abs(stride),.68,1)
      height=Math.sqrt(.795**2-reachZ**2)+soleOffset-.054*run*swing*swing+flight
      if(stairFloor){
        const sn=Math.sin(root.rotation.y),cs=Math.cos(root.rotation.y),p=root.position
        for(const limb of limbs){
          const x=limb.leg.position.x,z=-limb.side*reachZ
          const toe=stairFloor(p.x+cs*x+sn*(z-.19),p.z-sn*x+cs*(z-.19))
          const heel=stairFloor(p.x+cs*x+sn*(z+.08),p.z-sn*x+cs*(z+.08))
          limb.level=clamp(Math.max(toe,heel)-p.y+jump,-.16,.16)
          height=Math.min(height,Math.sqrt(.798**2-reachZ**2)+soleOffset+limb.level)
        }
      }
      body.rotation.set(-.041*amp-.142*run-.11*air,-.109*stride,.027*swing)
    }
    body.position.set(0,height-.01+idle*.004,z)
    head.rotation.set(seated?-.145+.028*Math.sin(t*1.7):-body.rotation.x*.83,
      -.72*body.rotation.y+.062*Math.sin(t*.94)+turn*.15,-.66*body.rotation.z-turn*.081)
    umbrella.position.set(.29,2.08+height-.902,-.286)

    for(const limb of limbs){
      const {arm,elbow,hand,leg,knee,foot,side:s,angles}=limb
      leg.position.y=height;leg.position.z=z
      limb.grip(!!(riding||rowing||seated||umbrella.visible&&s>0))
      if(rowing){
        solveLeg(height-.259-soleOffset,.708,0,angles)
        // Oarlock and shaft in boat.js, 5 cm in from the inboard end.
        orientation.setFromEuler(euler.set(0,s*.54*sin,-s*(.32+.136*cos)))
        aim.set(-s*.30,0,0).applyQuaternion(orientation)
        aim.x+=s*.65;aim.y+=.63;aim.z-=.15
        reach(body,limb,1.32)
      }else if(seated){
        solveLeg(height-soleOffset,.443,0,angles)
        aim.set(s*.168,.827,-.52+(s>0?.016*idle:0))
        orientation.identity();reach(body,limb,1.49)
      }else if(riding){
        legPose(phase,s,angles)
        if(cycle){
          orientation.copy(cycle.steer.quaternion)
          aim.copy(cycle.grips[s>0?1:0].position).applyQuaternion(orientation).add(cycle.steer.position)
        }else{
          orientation.identity();aim.set(s*.273,1.14,-.37)
        }
        reach(body,limb,1.04,.264)
      }else{
        if(stairFloor)solveLeg(height-limb.level-soleOffset-.165*Math.max(0,swing*s)**2,reachZ*s,0,angles)
        else step(angles,height-flight,stride*s,Math.max(0,swing*s),reachZ*s,run,air,s)
        if(umbrella.visible&&s>0){
          aim.copy(umbrella.position);aim.y-=.802
          orientation.setFromEuler(euler.set(0,0,Math.PI/2));reach(body,limb,1.33)
        }else{
          arm.rotation.set(-.079-.287*run-stride*s*(.473+.354*run)+air*(.19-.48*s),0,s*(.115+.061*run+.22*air))
          elbow.rotation.x=.161+.188*amp+.758*run-.092*stride*s+.457*air
          hand.rotation.set(.064,-s*1.22,0)
        }
      }
      leg.rotation.set(angles.hip,0,0);knee.rotation.x=angles.knee;foot.rotation.x=angles.ankle
    }
  }
  function fall(t,elapsed,side,riding){
    animate(t,0,0,false,0)
    const bend=smoothstep(elapsed,0,.22),drop=smoothstep(elapsed,.065,.54)
    const brace=smoothstep(elapsed,.88,1.49),rise=smoothstep(elapsed,1.4,fallDuration)
    const low=drop*(1-rise),reach=bend*(1-rise)
    const bump=.075*Math.sin((elapsed-.54)*19)*Math.exp(-Math.max(0,elapsed-.54)*6)*(elapsed>.54?1:0)
    const pitch=low*(1.47-.87*brace)-bump
    const hip=.906-.15*reach-.483*low+.13*brace*(1-rise)
    frame.rotation.set(pitch,0,side*(.12*reach+.045*low),'YXZ')
    // Rotate about the pelvis. The shadow stays on the ground throughout.
    frame.position.set(side*.17*low,hip-.906*Math.cos(pitch)+bump,.28*low-.906*Math.sin(pitch))
    body.rotation.set(-.26*reach+.197*low-.32*brace*(1-rise),side*.16*low,0)
    head.rotation.set(-.11*reach,side*.17*low,side*.095*low)
    shade.position.z=.277*low;shade.scale.set(1+.18*low,1,1+1.37*low)
    face.morphTargetInfluences[0]=smoothstep(elapsed,.29,.47)*(1-smoothstep(elapsed,.84,1.14))
    for(const limb of limbs){
      const {arm,elbow,leg,knee,foot,side:s}=limb
      const fold=(s===side?.55:.29)*low+brace*(1-rise)*.69
      leg.rotation.set(.63*reach-.47*low+fold,0,s*.137*low)
      knee.rotation.x=-1.08*reach+.89*low-fold*1.44
      foot.rotation.x=.37*reach-.23*low
      arm.rotation.set(-.28*reach+.23*low-.28*brace*low,0,s*(.13+1.37*reach-.42*low-.62*brace*low))
      elbow.rotation.x=.18+.43*reach-.31*low
    }
    if(cycle&&riding){
      cycle.bike.visible=true
      cycle.bike.quaternion.copy(frame.quaternion).invert().multiply(orientation.setFromEuler(euler.set(0,0,side*1.42*reach)))
      cycle.bike.position.set(-side*.59*reach,.226*reach,-.47*reach).sub(frame.position).applyQuaternion(inverse.copy(frame.quaternion).invert())
    }
  }
  animate(0,0,0,false,0)
  return {root,animate,fall,avatar}
}
