import {MathUtils,Vector3,Quaternion,Euler} from 'three'
import {solveLeg,thigh,shin,soleOffset} from './cycling.js'

const {clamp,lerp,smoothstep,euclideanModulo}=MathUtils
const {sin,cos,PI}=Math
const tau=2*PI

// Distance per contact (not per full stride). Longer flight, rather than faster
// cycling, supplies most of the extra distance at the top of the speed range.
export function stepLength(speed,stairs=false){
  if(stairs)return .3+.08*smoothstep(speed,0,1.5)+.29*smoothstep(speed,1.7,4.5)
  if(speed<1.5)return .24+.34*speed
  if(speed<2)return .75+.3*(speed-1.5)
  if(speed<3)return .9+.27*(speed-2)
  if(speed<4.5)return 1.17+.25*(speed-3)
  return 1.545+.22*(speed-4.5)
}

export const gaitPhase=(distance,speed,stairs=false)=>PI*distance/stepLength(speed,stairs)

const axisX=new Vector3(1,0,0),euler=new Euler(),q=new Quaternion()
const rest=new Quaternion(),hip=new Vector3(),offset=new Vector3()
const wrap=a=>Math.atan2(sin(a),cos(a))

function foot(side,at){
  const prefix=side>0?'R':'L',leg=at(prefix+'Thigh'),knee=at(prefix+'Shin'),ankle=at(prefix+'Ankle')
  return {side,leg,knee,ankle,toe:at(prefix+'Toe'),angles:{},lock:new Vector3(),goal:new Vector3(),
    last:new Vector3(),bearing:0,cycle:null,planted:false,restHip:leg.quaternion.clone(),
    takeoff:[leg,knee,ankle].map(b=>[b,new Quaternion()]),
    restFoot:ankle.getWorldQuaternion(new Quaternion()),restToe:at(prefix+'Toe').quaternion.clone()}
}

// Lock the flat sole in the world, then roll the ankle around the actual
// heel/toe. The body may yaw, bank or change speed while the sole stays put.
export function footwork(root,at){
  const feet=[foot(-1,at),foot(1,at)],pelvis=at('Pelvis')
  const previous=new Vector3()
  let lastPhase,previousYaw,legSpeed
  function reset(){
    lastPhase=undefined
    for(const f of feet){f.cycle=null;f.planted=false}
  }
  function update(phase,speed,scale,weight,floor,stairs,forward,lateral,dt,air){
    const yaw=root.rotation.y,p=root.position,c=cos(yaw),s=sin(yaw)
    legSpeed=lastPhase===undefined?speed:MathUtils.damp(legSpeed,speed,12,dt)
    const run=smoothstep(legSpeed,2,4.3),length=stepLength(legSpeed,stairs)/scale
    const stance=Math.min(.53,(.42-.035*run)/length)
    const facing=Math.hypot(forward,lateral)||1,dx=lateral/facing,dz=-forward/facing
    const backwards=dz>.35,direction=backwards?-1:1
    const lead=length*stance*(.87-.12*run),reach=thigh+shin-.001
    const stride=phase/tau,sideways=Math.abs(dx)
    const discontinuity=lastPhase===undefined||phase<lastPhase||phase-lastPhase>PI||
      previous.distanceToSquared(p)>1.5||Math.abs(wrap(yaw-previousYaw))>.9
    for(const f of feet){
      const a=stride+(f.side<0?.5:0),n=Math.floor(a),u=euclideanModulo(a,1)
      const support=u<stance,sw=clamp((u-stance)/(1-stance),0,1)
      const recovery=sin(PI*sw)**2,amount=weight
      const width=f.side*(.099+amount*(-.023+.051*sideways))
      const travel=lead-2*length*u
      const ideal=amount*(support?travel:lerp(lead-2*length*stance,lead,smoothstep(sw,0,1)))
      const x=width+dx*ideal,z=dz*ideal
      const goal=f.goal
      goal.set(p.x+scale*(c*x+s*z),p.y,p.z+scale*(c*z-s*x))
      if(discontinuity||f.cycle!==n||!weight){
        f.lock.copy(goal);f.bearing=yaw;f.cycle=n;f.last.setScalar(0)
      }
      // A change of direction can make a previous foothold unreachable. Lift
      // and collect the foot rather than pulling the pelvis through the floor.
      const error=goal.distanceTo(f.lock)
      const release=discontinuity||air?1:Math.max(1-amount,smoothstep(error,.19,.43))
      if(!support||release){
        const fade=support?release:smoothstep(sw,0,.3)
        if(support)f.lock.lerp(goal,fade)
        else if(f.planted)f.last.subVectors(f.lock,goal)
        if(!support&&!discontinuity)goal.addScaledVector(f.last,1-fade)
        f.bearing+=wrap(yaw-f.bearing)*fade
      }
      if(support)goal.copy(f.lock)
      f.planted=support&&amount>.98&&release===0
      const b=f.bearing,bs=sin(b),bc=cos(b)
      const toe=floor?floor(goal.x-.198*scale*bs,goal.z-.198*scale*bc):p.y
      const heel=floor?floor(goal.x+.088*scale*bs,goal.z+.088*scale*bc):p.y
      const rise=toe-heel,slope=Math.abs(rise)<.09?Math.atan2(rise,.286*scale):0
      const level=clamp(((slope?lerp(heel,toe,.308):Math.max(heel,toe))-p.y)/scale,-.24,.24)
      const roll=(1-sideways)*amount*(stairs?0:direction)
      const landing=(.17-.13*run)*(1-smoothstep(u,0,stance*.22))
      const push=(.52+.17*run)*smoothstep(u,stance*.62,stance)*(1-smoothstep(sw,.19,.79))
      f.pitch=slope+roll*(landing-push+.14*smoothstep(sw,.81,1)*(1-run))
      f.yaw=wrap(b-yaw)
      const pivot=f.pitch>0?.088:-.198,ca=cos(f.pitch),sa=sin(f.pitch)
      const rollZ=pivot*(1-ca)+soleOffset*sa
      const worldX=(goal.x-p.x)/scale+bs*rollZ,worldZ=(goal.z-p.z)/scale+bc*rollZ
      goal.set(c*worldX-s*worldZ,level+soleOffset*ca+pivot*sa,s*worldX+c*worldZ)
      goal.y+=weight*recovery*(stairs?.195:.103+.19*run)*(1+.3*run*cos(PI*sw))
      if(support)goal.y+=.036*release*(1-release)*4
      offset.copy(f.leg.position).applyQuaternion(pelvis.quaternion)
      const xz=(goal.x-offset.x-pelvis.position.x)**2+(goal.z-offset.z-pelvis.position.z)**2
      pelvis.position.y=Math.min(pelvis.position.y,goal.y-offset.y+Math.sqrt(Math.max(.24,reach*reach-xz)))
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
      rest.setFromEuler(euler.set(f.pitch,f.yaw,0,'YXZ'))
      f.ankle.quaternion.copy(q).multiply(rest).multiply(f.restFoot)
      f.toe.quaternion.copy(f.restToe)
      if(air)for(const [bone,rotation] of f.takeoff)bone.quaternion.slerp(rotation,air)
    }
    previous.copy(p);previousYaw=yaw;lastPhase=phase
  }
  return {reset,update,feet}
}
