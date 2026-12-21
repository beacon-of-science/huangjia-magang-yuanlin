import {Body,World,Vec3} from 'cannon-es'
import {Vector3,MathUtils} from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {canStep,ground} from '../../world/map/layout.js'
import {activeRagdoll,clearContacts,sampleImpact} from '../ragdoll/impact-rig.js'

const {clamp,lerp,smoothstep}=MathUtils
export const launchSpeed=6.5
export const impulseScale=Object.freeze({walk:1,board:.55,bike:.80,scooter:1,car:1.35})
const curves=[
  // Normal speed, horizontal and vertical delta-v, duration, phase.
  [0,0,0,.36,'nudge'],[1.5,.65,0,.65,'stumble'],[3.5,1.62,0,1.68,'fall'],
  [launchSpeed,2.12,2.18,2.42,'light'],[9,2.72,3.35,3.06,'roll'],
  [13,3.78,5.12,4.08,'strong'],[18,4.85,6.4,5,'strong']
]
export function responseFor(speed,mode='scooter'){
  const v=clamp(speed,0,mode==='walk'?launchSpeed-.001:18)
  let i=curves.length-1
  while(i>0&&v<curves[i][0])i--
  const row=curves[i],next=curves[i+1]||row,mix=(v-row[0])/(next[0]-row[0]||1)
  const scale=impulseScale[mode]??1,value=j=>lerp(row[j],next[j],mix)
  return {stage:row[4],fallen:v>=3.5,duration:value(3),scale,
    horizontal:Math.min(4.95,value(1)*scale),vertical:v<launchSpeed?0:Math.min(6.48,value(2)*scale),
    spin:Math.min(7.4,(1.8+.25*v+(v>=9?1.1:0))*scale)}
}

// The root impulse and the articulated rig run at the same fixed frequency.
// Only visible, close-range falls require the articulated solver.
export function npcFlight(root,world,hit){
  const speed=hit?.impactSpeed??hit?.closingSpeed??hit?.force
  if(!Number.isFinite(speed)||speed<=0)return null
  const launch=responseFor(speed,hit.mode),{stage,duration,fallen}=launch
  const dx=hit.normal?.x??hit.dx,dz=hit.normal?.z??hit.dz,length=Math.hypot(dx,dz)
  if(!(length>.001&&Number.isFinite(length)))return null
  const pos=root.position,start=pos.clone(),probe=new Capsule(new Vector3(),new Vector3(),.32)
  const sample=hit.floor??ground
  const sim=new World({gravity:new Vec3(0,-9.81,0)}),h=1/120
  const body=new Body({mass:65,linearDamping:.14,fixedRotation:true,position:new Vec3(pos.x,pos.y,pos.z)})
  sim.addBody(body)
  launch.nx=dx/length;launch.nz=dz/length
  const side=hit.side??1,tilt=stage==='nudge'?.09:.32
  const right=Math.cos(root.rotation.y)*launch.nx-Math.sin(root.rotation.y)*launch.nz
  const forward=Math.sin(root.rotation.y)*launch.nx+Math.cos(root.rotation.y)*launch.nz
  const rig=fallen&&(hit.range??0)<18?activeRagdoll(root,world,launch,hit):null
  const impactClip=!fallen?null:Math.abs(right)>.7?'Impact Side':forward<0?'Impact Front':launch.vertical?'Impact Air':'Fall'
  const riseAt=duration-Math.min(1.31,duration*.41)
  const faceUp=()=>rig?.faceUp??(fallen&&forward>=0)
  const recoveryClip=()=>!fallen?null:faceUp()?'Get Up':'Rise Prone'
  body.applyImpulse(new Vec3(launch.nx*launch.horizontal,launch.vertical,launch.nz*launch.horizontal).scale(body.mass))
  let elapsed=0,remaining=0,grounded=!launch.vertical,air=0,landed=grounded?0:null,peak=0,incoming,previous
  const obstacles=hit.obstacles??world?.impactObstacles
  function blocked(x,z,y){
    if(!obstacles)return false
    for(const o of obstacles){
      if(o.root===root||!o.root.visible||o.root===hit.source||o.down)continue
      const p=o.root.position,r=o.radius??.73
      if(Math.abs(p.y-y)>1.75||Math.hypot(start.x-p.x,start.z-p.z)<r)continue
      if((x-p.x)**2+(z-p.z)**2<r*r)return true
    }
    return false
  }
  function advance(){
    sim.step(h);elapsed+=h
    const next=body.position,v=body.velocity
    let y=sample(next.x,next.z)
    const base=sample(pos.x,pos.z),low=Math.max(next.y,y)
    probe.start.set(next.x,low+.34,next.z);probe.end.set(next.x,low+1.34,next.z)
    // Top speed is bounded, so successive 120 Hz capsule sweeps overlap even
    // at thin rails. Reject a blocked step before committing the root.
    if((!hit.floor&&!canStep(pos.x,pos.z,next.x,next.z))||Math.abs(y-base)>.25||blocked(next.x,next.z,low)||world?.capsuleIntersect(probe)){
      next.x=pos.x;next.z=pos.z;y=base;v.x=v.z=0
    }
    if(next.y<=y||grounded){
      next.y=y;v.y=0;grounded=true;landed??=elapsed
      const friction=Math.max(0,1-(launch.vertical?7.2:2.65)*h/Math.max(.001,Math.hypot(v.x,v.z)))
      v.x*=friction;v.z*=friction
    }
    pos.set(next.x,next.y,next.z);air=Math.max(0,pos.y-y)
    const lifted=launch.vertical>0&&air>0&&peak===0
    peak=Math.max(peak,air)
    if(lifted)hit.onLaunch?.(root,stage)
    if(rig&&elapsed<riseAt)rig.step(h,y)
  }
  return {
    stage,fallen,duration,impactSpeed:speed,parts:rig?.parts??[body],
    impactClip,riseAt,get recoveryClip(){return recoveryClip()},
    get faceUp(){return faceUp()},get peak(){return peak},get landed(){return landed},
    get travel(){return Math.hypot(pos.x-start.x,pos.z-start.z)},
    get air(){return air},get grounded(){return grounded},get elapsed(){return elapsed},
    update(dt){
      remaining+=clamp(dt,0,.25)
      while(elapsed<duration&&remaining+1e-10>=h){advance();remaining-=h}
      return elapsed>=duration
    },
    capture(model){
      if(!model||incoming||elapsed>.2)return
      const bones=model.getObjectByName('FaceM').skeleton.bones
      incoming={hip:model.getObjectByName('Pelvis').position.clone(),rotations:bones.map(b=>b.quaternion.clone())}
    },
    apply(model){
      if(!model)return
      if(fallen){
        // The solver freezes its landing orientation before choosing a recovery take.
        const rise=grounded?clamp((elapsed-riseAt)/(duration-riseAt),0,1):0
        const settle=grounded?smoothstep(elapsed,Math.max(landed,.38),Math.min(riseAt,Math.max(landed+.56,.92))):0
        const blend=smoothstep(rise,0,.26)
        const recorded=settle<1&&sampleImpact(model,impactClip,elapsed/Math.min(riseAt,1.55),smoothstep(elapsed,0,.14))
        if(rig&&settle<1)rig.pose(model,elapsed,duration,recorded)
        // Let the legs drop after the bounce, before the arms start pushing up.
        if(settle&&blend<1)sampleImpact(model,faceUp()?'Fall':'Rise Prone',faceUp()?1:0,settle)
        if(blend)sampleImpact(model,recoveryClip(),rise,blend*(1-smoothstep(rise,.81,1)))
      }else{
        const u=clamp(elapsed/duration,0,1),amount=tilt*Math.sin(Math.PI*u)
        const chest=model.getObjectByName('Chest')
        chest.rotateZ(-right*amount);chest.rotateX(forward*amount);chest.rotateY(side*.35*amount)
        if(stage==='stumble'){
          const step=.43*Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u)
          for(const k of ['L','R']){
            const bend=k==='L'?step:-step
            model.getObjectByName(k+'Thigh').rotateX(bend)
            model.getObjectByName(k+'Shin').rotateX(-Math.abs(bend))
          }
        }
      }
      if(incoming&&elapsed<.21){
        const blend=1-smoothstep(elapsed,.04,.21)
        model.getObjectByName('Pelvis').position.lerp(incoming.hip,blend)
        const bones=model.getObjectByName('FaceM').skeleton.bones
        for(let i=0;i<bones.length;i++)bones[i].quaternion.slerp(incoming.rotations[i],blend)
      }
      if(fallen){
        // A side roll can cross the quaternion shortest-arc boundary. Limit the
        // joint speed against the last displayed frame, including across LOD swaps.
        const bones=model.getObjectByName('FaceM').skeleton.bones
        if(!previous)previous={time:elapsed,rotations:bones.map(b=>b.quaternion.clone())}
        const limit=(elapsed-previous.time)*12
        for(let i=0;i<bones.length;i++){
          const q=bones[i].quaternion,last=previous.rotations[i]
          q.copy(last.rotateTowards(q,limit))
        }
        previous.time=elapsed
      }
      if(fallen)model.userData.correctClothing?.()
      const contact=!fallen?0:launch.vertical?smoothstep(elapsed,launch.vertical/9.81,1.86*launch.vertical/9.81):smoothstep(elapsed,.04,.21)
      clearContacts(model,air,contact*(1-smoothstep(elapsed,riseAt,duration)))
    },
    // Retrace the unobstructed horizontal impulse path without teleporting.
    returnToStart(dt,pace=1.65){
      const distance=Math.hypot(pos.x-start.x,pos.z-start.z)
      const amount=Math.min(1,pace*dt/Math.max(distance,1e-6))
      pos.lerp(start,amount);pos.y=sample(pos.x,pos.z)
      return amount===1
    }
  }
}
