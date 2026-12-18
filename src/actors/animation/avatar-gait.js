import {MathUtils,Vector3,Quaternion,Euler} from 'three'
import {solveLeg,thigh,shin,soleOffset} from '../../vehicles/bicycle/cycling.js'
import {gaitSpeeds} from '../../physics/movement/motion.js'
import {poseRotation} from './avatar-poses.js'

const {clamp,lerp,smoothstep,euclideanModulo}=MathUtils
const {sin,cos,PI}=Math
const tau=2*PI

// Distance per contact (not per full stride). Longer flight, rather than faster
// cycling, supplies most of the extra distance at the top of the speed range.
export function stepLength(speed,stairs=false){
  const {walk,brisk,jog,run,sprint}=gaitSpeeds
  const cadence=92+28*smoothstep(speed,1,walk)+13*smoothstep(speed,walk,brisk)
    +24*smoothstep(speed,brisk,jog)+16*smoothstep(speed,jog,run)+16*smoothstep(speed,run,sprint)
  return Math.max(.29,60*speed/(cadence+(stairs?9:0)))
}

export const gaitPhase=(distance,speed,stairs=false)=>PI*distance/stepLength(speed,stairs)

const axisX=new Vector3(1,0,0),euler=new Euler(),q=new Quaternion()
const hip=new Vector3(),offset=new Vector3(),pad=new Vector3()
// The bottom tread is inset 3 mm from the bevel on SolesM and SolesF.
export const heelPad=.085,toePad=-.195
const wrap=a=>Math.atan2(sin(a),cos(a))

function foot(side,at){
  const prefix=side>0?'R':'L',leg=at(prefix+'Thigh'),knee=at(prefix+'Shin'),ankle=at(prefix+'Ankle')
  return {side,leg,knee,ankle,toe:at(prefix+'Toe'),angles:{},lock:new Vector3(),goal:new Vector3(),
    last:new Vector3(),bearing:0,cycle:null,planted:false,restHip:leg.quaternion.clone(),
    ground:new Quaternion(),align:new Quaternion(),
    takeoff:[leg,knee,ankle].map(b=>[b,new Quaternion()]),
    restFoot:ankle.getWorldQuaternion(new Quaternion()),restToe:at(prefix+'Toe').quaternion.clone()}
}

// Lock the flat sole in the world, then roll the ankle around the actual
// heel/toe. The body may yaw, bank or change speed while the sole stays put.
export function footwork(root,at){
  const feet=[foot(-1,at),foot(1,at)],pelvis=at('Pelvis')
  const previous=new Vector3(),model=pelvis.parent.parent,chest=at('Chest')
  let lastPhase,previousYaw,legSpeed,pivoting=false,lifted=null,turnTime=0
  function reset(){
    lastPhase=undefined;pivoting=false;lifted=null
    for(const f of feet){f.cycle=null;f.planted=false}
  }
  function update(phase,speed,scale,weight,floor,stairs,forward,lateral,dt,air,onStep,collect=0){
    const yaw=root.rotation.y,p=root.position,c=cos(yaw),s=sin(yaw)
    // Crowds scale the skin directly. Named people scale its parent. Both
    // vary build independently of stature, so X/Z and Y need separate units.
    const anchor=model.position===p?model:model.parent
    const horizontal=anchor?.position===p&&anchor.scale.x!==anchor.scale.y?scale*anchor.scale.x/anchor.scale.y:scale
    legSpeed=lastPhase===undefined?speed:MathUtils.damp(legSpeed,speed,12,dt)
    const run=smoothstep(legSpeed,gaitSpeeds.brisk,(gaitSpeeds.jog+gaitSpeeds.run)/2)
    // Predict the first foothold from the same stride that advanced the phase.
    // Lagging behind acceleration leaves the supporting foot near the idle pose.
    const length=stepLength(Math.max(Math.min(speed,gaitSpeeds.walk),legSpeed),stairs)/horizontal
    const stance=Math.min(.56,Math.max(.501-.352*run,(.419-.041*run)/length))
    const facing=Math.hypot(forward,lateral)||1,dx=lateral/facing,dz=-forward/facing
    const backwards=dz>.35,direction=backwards?-1:1
    const lead=length*stance*(.87-.12*run),reach=thigh+shin-.001
    const stride=phase/tau,sideways=Math.abs(dx)
    const discontinuity=lastPhase===undefined||phase<lastPhase||phase-lastPhase>PI||
      previous.distanceToSquared(p)>1.5||Math.abs(wrap(yaw-previousYaw))>.9
    // A stationary turn advances by angle, independently of the travel phase.
    // Hold one shoe in world space while the other clears and reorients.
    const delta=discontinuity?0:wrap(yaw-previousYaw)
    const pivot=speed<.12&&weight<.18&&!air&&!discontinuity
    if(!pivot){pivoting=false;lifted=null}
    if(pivot&&!pivoting&&Math.abs(delta)>.0001){
      pivoting=true
      for(const f of feet){
        f.lock.set(p.x+horizontal*f.side*.099*cos(previousYaw),p.y,p.z-horizontal*f.side*.099*sin(previousYaw))
        f.bearing=previousYaw
      }
    }
    if(pivoting){
      if(!lifted){
        const l=Math.abs(wrap(yaw-feet[0].bearing)),r=Math.abs(wrap(yaw-feet[1].bearing))
        if(Math.max(l,r)>.008){lifted=feet[l>r||l===r&&delta>0?0:1];turnTime=0}
      }
      if(lifted){
        turnTime=Math.min(1,turnTime+dt/.152)
        const twist=poseRotation(model,'Turn','Chest',turnTime)
        if(twist){
          if(wrap(yaw-lifted.bearing)<0)twist.invert()
          chest.quaternion.multiply(q.identity().slerp(twist,.38))
        }
      }
    }
    for(const f of feet){
      const a=stride+(f.side<0?.5:0),n=Math.floor(a),u=euclideanModulo(a,1)
      const support=u<stance,sw=clamp((u-stance)/(1-stance),0,1)
      const recovery=sin(PI*sw)**2,amount=weight
      const width=f.side*(.099+amount*(-.023+.051*sideways))
      const travel=lead-2*length*u
      const ideal=amount*(support?travel:lerp(lead-2*length*stance,lead,smoothstep(sw,0,1)))
      const x=width+dx*ideal,z=dz*ideal
      const goal=f.goal
      goal.set(p.x+horizontal*(c*x+s*z),p.y,p.z+horizontal*(c*z-s*x))
      if(support&&!discontinuity&&f.cycle!==n&&!air&&speed>.08&&weight>.2)onStep?.(f.side)
      if(!pivoting&&(discontinuity||f.cycle!==n||!weight)){
        f.lock.copy(goal);f.bearing=yaw;f.cycle=n;f.last.setScalar(0)
      }
      // A change of direction can make a previous foothold unreachable. Lift
      // and collect the foot rather than pulling the pelvis through the floor.
      const error=Math.hypot(goal.x-f.lock.x,goal.z-f.lock.z)
      // Exponential blending approaches one asymptotically. Once loaded, the
      // stance must become a hard lock, including a start from idle.
      const release=discontinuity||air?1:Math.max(amount>.98?0:1-Math.pow(amount,120*dt),smoothstep(error,.19,.43))
      if(pivoting){
        if(f===lifted){
          const w=smoothstep(turnTime,0,1)
          if(dt>0)f.bearing+=wrap(yaw-f.bearing)*w
          f.lock.set(p.x+horizontal*f.side*.099*cos(f.bearing),p.y,p.z-horizontal*f.side*.099*sin(f.bearing))
        }
      }else if(!support||release){
        const fade=support?release:smoothstep(sw,0,.3)
        if(support)f.lock.lerp(goal,fade)
        else if(f.planted)f.last.subVectors(f.lock,goal)
        if(!support&&!discontinuity)goal.addScaledVector(f.last,1-fade)
        f.bearing+=wrap(yaw-f.bearing)*fade
      }
      if(support||pivoting)goal.copy(f.lock)
      f.planted=pivoting?f!==lifted:support&&amount>.98&&release===0&&collect*f.side<=0
      const b=f.bearing,bs=sin(b),bc=cos(b)
      const toe=floor?floor(goal.x-.198*horizontal*bs,goal.z-.198*horizontal*bc):p.y
      const heel=floor?floor(goal.x+.088*horizontal*bs,goal.z+.088*horizontal*bc):p.y
      const rise=toe-heel,slope=Math.abs(rise)<.09?Math.atan2(rise,.286*scale):0
      let elevation=slope?lerp(heel,toe,.088/.286):Math.max(heel,toe),bank=0
      if(floor){
        const h=.062*horizontal,left=floor(goal.x-bc*h,goal.z+bs*h),right=floor(goal.x+bc*h,goal.z-bs*h)
        if(stairs||Math.abs(rise)>=.09||Math.abs(right-left)>.045){
          elevation=Math.max(elevation,left,right)
          for(const end of [-.198,.088])for(const side of [-h,h]){
            elevation=Math.max(elevation,floor(goal.x+bs*end*horizontal+bc*side,goal.z+bc*end*horizontal-bs*side))
          }
          // At a riser the wider bevel can overlap the next step before the
          // flat tread does. Its lowest vertices sit 4 mm above the tread.
          if(stairs&&Math.abs(rise)>=.09){
            const end=(toe>heel?toePad:heelPad)*horizontal
            const tread=floor(goal.x+bs*end,goal.z+bc*end)
            if(elevation-tread>.09)elevation-=.004*scale
          }
        }else bank=Math.atan2((right-left)*cos(slope),.124*scale)
      }
      const level=clamp((elevation-p.y)/scale,-.48,.48)
      const roll=pivoting?0:(1-sideways)*amount*(stairs?0:direction)
      const landing=(.17-.13*run)*(1-smoothstep(u,0,stance*.22))
      const push=(.52+.17*run)*smoothstep(u,stance*.62,stance)*(1-smoothstep(sw,.19,.79))
      f.pitch=slope+roll*(landing-push+.14*smoothstep(sw,.81,1)*(1-run))
      f.yaw=wrap(b-yaw)
      f.pivot=f.pitch>slope?heelPad:toePad
      f.bank=bank
      // First align to the ground plane, then rock around the tread contact.
      f.ground.setFromEuler(euler.set(slope,f.yaw,bank,'YXZ'))
      f.align.copy(f.ground).multiply(q.setFromAxisAngle(axisX,f.pitch-slope))
      pad.set(0,0,f.pivot).applyQuaternion(f.ground)
      pad.add(offset.set(0,soleOffset,-f.pivot).applyQuaternion(f.align))
      const worldX=(goal.x-p.x)/horizontal,worldZ=(goal.z-p.z)/horizontal
      goal.set(c*worldX-s*worldZ,level,s*worldX+c*worldZ).add(pad)
      if(pivoting){if(f===lifted)goal.y+=.061*sin(PI*turnTime)**2}
      else goal.y+=weight*recovery*(stairs?.16+Math.min(.115,Math.abs(rise)*.64):.084+.312*run)*(1+.27*run*cos(PI*sw))
      if(collect*f.side>0)goal.y+=.051*Math.abs(collect)
      if(support&&!pivoting)goal.y+=.036*release*(1-release)*4
      offset.copy(f.leg.position).applyQuaternion(pelvis.quaternion)
      const xz=(goal.x-offset.x-pelvis.position.x)**2+(goal.z-offset.z-pelvis.position.z)**2
      pelvis.position.y=Math.min(pelvis.position.y,goal.y-offset.y+Math.sqrt(Math.max(.04,reach*reach-xz)))
    }
    for(const f of feet){
      if(air)for(const [bone,rotation] of f.takeoff)rotation.copy(bone.quaternion)
      hip.copy(f.leg.position).applyQuaternion(pelvis.quaternion).add(pelvis.position)
      const x=f.goal.x-hip.x,down=hip.y-f.goal.y
      const angles=solveLeg(Math.hypot(x,down),hip.z-f.goal.z,0,f.angles)
      q.setFromEuler(euler.set(angles.hip,0,Math.atan2(x,down),'ZXY'))
      f.leg.quaternion.copy(pelvis.quaternion).invert().multiply(q).multiply(f.restHip)
      f.knee.quaternion.setFromAxisAngle(axisX,angles.knee)
      q.multiply(f.restHip).multiply(f.knee.quaternion).invert()
      f.ankle.quaternion.copy(q).multiply(f.align).multiply(f.restFoot)
      f.toe.quaternion.copy(f.restToe)
      if(air)for(const [bone,rotation] of f.takeoff)bone.quaternion.slerp(rotation,air)
    }
    if(lifted&&turnTime===1){onStep?.(lifted.side);lifted=null}
    previous.copy(p);previousYaw=yaw;lastPhase=phase
  }
  return {reset,update,feet}
}
