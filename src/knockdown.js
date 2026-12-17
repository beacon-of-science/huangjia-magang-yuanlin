import {Body,Box,Sphere,Plane,World,ConeTwistConstraint,HingeConstraint,Vec3} from 'cannon-es'
import {Vector3,Quaternion,MathUtils} from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {ground,canStep} from './layout.js'

const {smoothstep,clamp}=MathUtils
const v=(x=0,y=0,z=0)=>new Vec3(x,y,z)
const toLocal=(body,point)=>body.pointToLocalFrame(point)

// The solver is allocated only on impact. The campus octree limits the moving
// island, and an adjustable support plane follows the local terrain under it.
export function knockdown(person,world,direction,force,side=1){
  const {root}=person,at=name=>root.getObjectByName(name),frame=at('RiderFrame')
  const pos=root.position,base=pos.clone(),yaw=root.quaternion.clone(),inverse=yaw.clone().invert()
  const axis=new Vector3(direction.x,0,direction.z).normalize()
  if(axis.lengthSq()<.1)axis.set(side,0,0)
  const strength=clamp(force,0,17),major=strength>=4.2
  const slide=major?Math.min(6.7,.38*strength):.28*strength
  const duration=major?2.65+strength*.033:strength<2?.45:.88
  const probe=new Capsule(new Vector3(),new Vector3(),.335)
  let age=0,peak=0,faceUp=false
  function move(x,z){
    const y=ground(x,z)
    if(!canStep(pos.x,pos.z,x,z)||Math.abs(y-pos.y)>.24)return false
    probe.start.set(x,y+.35,z);probe.end.set(x,y+1.34,z)
    if(world.capsuleIntersect(probe))return false
    pos.set(x,y,z);return true
  }
  if(!major)return {duration,update(t,dt){
    age+=dt
    const phase=Math.min(1,age/duration),sway=Math.sin(phase*Math.PI)
    const amount=slide*(1-phase)**2
    move(pos.x+axis.x*dt*amount,pos.z+axis.z*dt*amount)
    person.animate(t,phase*Math.PI*3,amount,false,0)
    frame.rotation.z=side*.19*sway;frame.rotation.x=.22*sway
    at('Torso').rotation.y=side*.28*sway
    return age>=duration
  }}
  const sim=new World({gravity:v(0,-10.8,0)})
  sim.solver.iterations=14;sim.defaultContactMaterial.friction=.61;sim.defaultContactMaterial.restitution=.06
  const floor=new Body({mass:0,shape:new Plane(),collisionFilterGroup:1,collisionFilterMask:2})
  floor.quaternion.setFromEuler(-Math.PI/2,0,0);floor.position.y=pos.y;sim.addBody(floor)
  const parts=[],joints=[],local=new Quaternion(),parentQ=new Quaternion(),p=new Vector3()
  function part(name,mass,x,y,z,w,h,d){
    const shape=d?new Box(v(w,h,d)):new Sphere(w)
    p.set(x,y,z).applyQuaternion(yaw).add(base)
    const b=new Body({mass,shape,position:v(p.x,p.y,p.z),linearDamping:.27,angularDamping:.62,collisionFilterGroup:2,collisionFilterMask:1})
    b.quaternion.copy(yaw)
    const vertical=Math.max(0,strength-5)*.36
    b.velocity.set(axis.x*slide,vertical,axis.z*slide)
    b.angularVelocity.set(axis.z*1.5,side*.57,-axis.x*1.5)
    sim.addBody(b);parts.push(b);return b
  }
  function connect(a,b,mesh,x,y,z,angle,twist,hinge=0){
    p.set(x,y,z).applyQuaternion(yaw).add(base)
    const pin=v(p.x,p.y,p.z),axis=hinge?v(1):v(0,1)
    const options={pivotA:toLocal(a,pin),pivotB:toLocal(b,pin),axisA:axis,axisB:axis,angle,twistAngle:twist,collideConnected:false}
    sim.addConstraint(hinge?new HingeConstraint(a,b,options):new ConeTwistConstraint(a,b,options))
    joints.push({a,b,mesh:at(mesh),hinge,angle})
  }
  const hips=part('hips',12,0,.91,0,.166,.107,.124),chest=part('chest',21,0,1.21,0,.205,.252,.144)
  const head=part('head',5,0,1.613,-.02,.153)
  connect(hips,chest,'Torso',0,.96,0,.43,.36)
  connect(chest,head,'Head',0,1.45,0,.47,.56)
  for(const s of [-1,1]){
    const n=s>0?'Right':'Left'
    const arm=part(n,2.4,s*.247,1.25,0,.072,.153,.068),fore=part(n,1.6,s*.247,.944,0,.052,.154,.06)
    const leg=part(n,6.3,s*.103,.705,0,.092,.202,.091),calf=part(n,3.8,s*.103,.293,0,.068,.205,.074)
    connect(chest,arm,n+'Shoulder',s*.247,1.407,0,1.29,.7)
    connect(arm,fore,n+'Elbow',s*.247,1.097,0,2.31,0,1)
    connect(hips,leg,n+'Hip',s*.103,.91,0,1.06,.39)
    connect(leg,calf,n+'Knee',s*.103,.5,0,2.16,0,-1)
  }
  const impulse=Math.min(66,strength*5)
  chest.applyImpulse(v(axis.x*impulse,impulse*.17,axis.z*impulse),v(side*.105,.15,0))
  const startX=hips.position.x,startZ=hips.position.z
  function advance(dt){
    floor.position.y=pos.y;floor.aabbNeedsUpdate=true
    sim.step(1/120,dt,16)
    const dx=hips.position.x-pos.x,dz=hips.position.z-pos.z
    const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.11))
    for(let i=0;i<count;i++)if(!move(pos.x+dx/count,pos.z+dz/count)){
      const x=pos.x-hips.position.x,z=pos.z-hips.position.z
      for(const b of parts){b.position.x+=x;b.position.z+=z;b.velocity.x*=.08;b.velocity.z*=.08}
      break
    }
    for(const b of parts){
      b.angularVelocity.scale(Math.min(1,9/(b.angularVelocity.length()||1)),b.angularVelocity)
      const r=b===chest?.19:b===head?.15:.084
      probe.radius=r;probe.start.copy(b.position);probe.end.copy(b.position);probe.end.y+=.04
      const hit=world.capsuleIntersect(probe)
      if(hit){
        b.position.x+=hit.normal.x*hit.depth;b.position.z+=hit.normal.z*hit.depth
        const dot=b.velocity.dot(hit.normal)
        if(dot<0){b.velocity.x-=hit.normal.x*dot;b.velocity.z-=hit.normal.z*dot}
      }
    }
    probe.radius=.335
    for(const {a,b,hinge,angle} of joints)if(hinge){
      local.copy(a.quaternion).invert().multiply(parentQ.copy(b.quaternion))
      const phi=2*Math.atan2(local.x,local.w)*hinge
      if(phi<0||phi>angle){
        local.setFromAxisAngle(xAxis,hinge*clamp(phi,0,angle)).premultiply(parentQ.copy(a.quaternion))
        b.quaternion.copy(local);b.angularVelocity.lerp(a.angularVelocity,.45,b.angularVelocity)
      }
    }
    peak=Math.max(peak,hips.position.y-base.y-.91)
  }
  const xAxis=new Vector3(1,0,0)
  function update(t,dt){
    age+=dt
    const recovery=smoothstep(age,duration-1.22,duration-.27)
    if(!recovery||age<duration-.98){
      advance(dt)
      faceUp=p.set(0,0,-1).applyQuaternion(chest.quaternion).y>0
    }
    person.fall(t,1.03+1.09*smoothstep(age,duration-1.13,duration),side,false)
    if(faceUp){frame.rotation.x*=-1;frame.position.z*=-1;at('Torso').rotation.x*=-1}
    const blend=smoothstep(age,0,.075)*(1-recovery)
    // Three's multiply reads private quaternion components. Copy Cannon rotations first.
    local.copy(inverse).multiply(parentQ.copy(hips.quaternion))
    frame.quaternion.slerp(local,blend)
    const offset=p.set(0,-.91,0).applyQuaternion(local)
    offset.y+=Math.max(.16,hips.position.y-pos.y)
    frame.position.lerp(offset,blend)
    for(const {a,b,mesh} of joints){
      local.copy(a.quaternion).invert().multiply(parentQ.copy(b.quaternion))
      mesh.quaternion.slerp(local,blend)
    }
    return age>=duration
  }
  return {duration,update,parts,get peak(){return peak},get travel(){return Math.hypot(pos.x-startX,pos.z-startZ)},get faceUp(){return faceUp}}
}
