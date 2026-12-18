import {Body,Box,Sphere,Plane,World,ConeTwistConstraint,HingeConstraint,Vec3} from 'cannon-es'
import {Vector3,Quaternion,MathUtils,Matrix4} from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'

const {clamp,smoothstep}=MathUtils
const v=(x=0,y=0,z=0)=>new Vec3(x,y,z)
const axisX=new Vector3(1,0,0),identity=new Quaternion()
const bindings=new WeakMap()

// Cache the local rest basis from the inverse binds, not the pose at impact.
function bind(model){
  if(bindings.has(model))return bindings.get(model)
  const skin=model.getObjectByName('FaceM').skeleton,links={}
  for(const [i,bone] of skin.bones.entries()){
    const inverse=new Quaternion().setFromRotationMatrix(skin.boneInverses[i].clone().extractRotation(skin.boneInverses[i]))
    const parent=links[bone.parent.name]?.inverse||identity
    links[bone.name]={bone,inverse,parent,bind:inverse.clone().invert(),matrix:new Matrix4(),skin:new Matrix4()}
  }
  bindings.set(model,links);return links
}

// Test the active shoes and arms in model space, including toe and wrist flexion.
// This runs only while a character is reacting to a hit.
export function clearContacts(model,air){
  const sole=model.getObjectByName('SolesM').visible?model.getObjectByName('SolesM'):model.getObjectByName('SolesF')
  const links=bind(model),sex=sole.name.at(-1),arms=model.getObjectByName('Arms'+sex)
  const {bones,boneInverses}=sole.skeleton
  for(let i=0;i<bones.length;i++){
    const b=bones[i],link=links[b.name]
    link.matrix.compose(b.position,b.quaternion,b.scale)
    if(b.parent.isBone)link.matrix.premultiply(links[b.parent.name].matrix)
    link.skin.multiplyMatrices(link.matrix,boneInverses[i])
  }
  let low=0
  const lift=air/(model.scale.y*(model.parent?.scale.y||1))
  for(const part of [sole,arms.visible?arms:model.getObjectByName('Hands'+sex)]){
    const {position,skinIndex,skinWeight}=part.geometry.attributes
    for(let i=0;i<position.count;i++){
      let y=0
      for(let j=0;j<4;j++){
        const weight=skinWeight.getComponent(i,j)
        if(!weight)continue
        const m=links[bones[skinIndex.getComponent(i,j)].name].skin.elements
        y+=weight*(m[1]*position.getX(i)+m[5]*position.getY(i)+m[9]*position.getZ(i)+m[13])
      }
      low=Math.min(low,y+lift)
    }
  }
  links.Pelvis.bone.position.y-=low
}

export function activeRagdoll(root,world,launch,hit){
  const sim=new World({gravity:v(0,-9.81,0)})
  sim.solver.iterations=16;sim.defaultContactMaterial.friction=.52;sim.defaultContactMaterial.restitution=.075
  const floor=new Body({mass:0,shape:new Plane(),collisionFilterGroup:1,collisionFilterMask:2})
  floor.quaternion.setFromEuler(-Math.PI/2,0,0);sim.addBody(floor)
  const origin=root.position.clone(),yaw=root.quaternion.clone(),inverse=yaw.clone().invert()
  const {nx,nz,horizontal,vertical,spin}=launch,offset=clamp(hit.offset||0,-1,1)
  const parts=[],joints=[],p=new Vector3(),q=new Quaternion(),other=new Quaternion(),local=new Quaternion()
  const probe=new Capsule(new Vector3(),new Vector3(),.08)
  function part(name,mass,x,y,z,r,h,d){
    p.set(x,y,z).applyQuaternion(yaw).add(origin)
    const shape=h?new Box(v(r,h,d)):new Sphere(r)
    const b=new Body({mass,shape,position:v(p.x,p.y,p.z),linearDamping:.16,angularDamping:.51,collisionFilterGroup:2,collisionFilterMask:1})
    b.quaternion.copy(yaw);b.jointName=name;b.contactRadius=r
    b.velocity.set(nx*horizontal,vertical,nz*horizontal)
    b.angularVelocity.set(nz*spin,offset*spin*.73,-nx*spin)
    sim.addBody(b);parts.push(b);return b
  }
  function connect(a,b,x,y,z,angle,twist,hinge=0){
    p.set(x,y,z).applyQuaternion(yaw).add(origin)
    const pin=v(p.x,p.y,p.z),axis=hinge?v(1):v(0,1)
    const options={pivotA:a.pointToLocalFrame(pin),pivotB:b.pointToLocalFrame(pin),axisA:axis,axisB:axis,angle,twistAngle:twist,collideConnected:false}
    sim.addConstraint(hinge?new HingeConstraint(a,b,options):new ConeTwistConstraint(a,b,options))
    joints.push({a,b,hinge,angle})
  }
  const hips=part('Pelvis',12,0,.91,0,.155,.11,.12),chest=part('Spine',21,0,1.21,0,.184,.25,.14)
  const head=part('Neck',5,0,1.61,-.02,.144)
  connect(hips,chest,0,.96,0,.46,.35);connect(chest,head,0,1.438,0,.43,.45)
  for(const s of [-1,1]){
    const k=s<0?'L':'R'
    const arm=part(k+'Arm',2.4,s*.194,1.24,0,.071,.146,.067),fore=part(k+'Forearm',1.6,s*.194,.95,0,.051,.14,.055)
    const leg=part(k+'Thigh',6.3,s*.099,.695,0,.09,.204,.09),calf=part(k+'Shin',3.8,s*.099,.28,0,.064,.213,.072)
    connect(chest,arm,s*.194,1.397,0,1.32,.65);connect(arm,fore,s*.194,1.09,0,2.21,0,1)
    connect(hips,leg,s*.099,.903,0,1.08,.36);connect(leg,calf,s*.099,.487,0,2.1,0,-1)
  }
  // r x J turns an offset impact into yaw and a lateral hit into a roll.
  const push=clamp(horizontal*5,3,33),height=clamp((hit.height??1.12)-1.21,-.24,.22)
  chest.applyImpulse(v(nx*push,0,nz*push),v(-nz*.18*offset,height,nx*.18*offset))
  hips.applyImpulse(v(-nx*push,0,-nz*push))
  let faceUp=false
  function step(dt,groundY){
    floor.position.y=groundY;floor.aabbNeedsUpdate=true
    sim.step(dt)
    for(const b of parts){
      b.angularVelocity.scale(Math.min(1,10/(b.angularVelocity.length()||1)),b.angularVelocity)
      probe.radius=b.contactRadius
      probe.start.copy(b.previousPosition);probe.end.copy(b.position);probe.end.y+=.001
      const block=world?.capsuleIntersect(probe)
      if(block?.normal&&block.depth>0){
        const n=block.normal,d=Math.min(block.depth,.11)
        b.position.x+=n.x*d;b.position.y+=n.y*d;b.position.z+=n.z*d
        const vn=b.velocity.dot(n)
        if(vn<0){b.velocity.x-=vn*n.x;b.velocity.y-=vn*n.y;b.velocity.z-=vn*n.z}
      }
    }
    for(const {a,b,hinge,angle} of joints)if(hinge){
      local.copy(a.quaternion).invert().multiply(other.copy(b.quaternion))
      const phi=2*Math.atan2(local.x*Math.sign(local.w),Math.abs(local.w))*hinge
      if(phi<0||phi>angle){
        local.setFromAxisAngle(axisX,hinge*clamp(phi,0,angle)).premultiply(other.copy(a.quaternion))
        b.quaternion.copy(local);b.angularVelocity.lerp(a.angularVelocity,.45,b.angularVelocity)
      }
    }
    faceUp=p.set(0,0,-1).applyQuaternion(other.copy(chest.quaternion)).y>0
  }
  function pose(model,age,duration){
    const links=bind(model),hip=links.Pelvis.bone
    const rise=smoothstep(age,duration-Math.min(duration*.46,1.38),duration)
    const weight=smoothstep(age,0,.14)*(1-rise)
    const kneel=Math.sin(rise*Math.PI)
    const turn=faceUp?-1:1
    // Blend rotation only. Rest translations preserve the GLB's limb lengths.
    function rotate(name,delta){
      const b=links[name]
      q.copy(b.parent).multiply(delta).multiply(b.bind)
      b.bone.quaternion.slerp(q,weight)
    }
    local.copy(inverse).multiply(other.copy(hips.quaternion))
    rotate('Pelvis',local)
    hip.position.y=MathUtils.lerp(hip.position.y,clamp(hips.position.y-root.position.y,.213,1.01),weight)
    for(const {a,b,hinge,angle} of joints){
      local.copy(a.quaternion).invert().multiply(other.copy(b.quaternion))
      if(hinge){
        const phi=2*Math.atan2(local.x*Math.sign(local.w),Math.abs(local.w))*hinge
        local.setFromAxisAngle(axisX,hinge*clamp(phi,0,angle))
      }else if(local.angleTo(identity)>angle)local.rotateTowards(identity,local.angleTo(identity)-angle)
      rotate(b.jointName,local)
    }
    links.Spine.bone.rotateX(-turn*.29*kneel)
    for(const k of ['L','R']){
      links[k+'Thigh'].bone.rotateX(.34*kneel);links[k+'Shin'].bone.rotateX(-.52*kneel)
      links[k+'Arm'].bone.rotateZ((k==='L'?-1:1)*kneel*.23*turn)
    }
    // Project distal contact volumes to the floor in the character's local
    // frame before matrix propagation. Do not change any limb translations.
    let low=0
    for(const [name,radius] of [['Skull',.14],['Chest',.17],['LPalm',.094],['RPalm',.094]]){
      const bone=links[name].bone
      p.set(0,name==='Skull'?.082:name==='Chest'?.12:0,0)
      for(let b=bone;b?.isBone;b=b.parent)p.applyQuaternion(b.quaternion).add(b.position)
      low=Math.min(low,p.y-radius)
    }
    hip.position.y-=low*smoothstep(weight,0,.1)
  }
  return {parts,step,pose,get faceUp(){return faceUp}}
}
