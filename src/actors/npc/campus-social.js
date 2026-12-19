import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {ground,pavilion,roads} from '../../world/map/layout.js'
import {npcStudent,expression} from '../animation/npc-motion.js'
import {gaitPhase} from '../animation/avatar-gait.js'
import {joint} from '../avatar/avatar-mesh.js'
import {campusRiders} from './social-riders.js'
import {roadsideFarmer} from './social-farmer.js'

const {cos,sin,atan2,hypot,PI}=Math,{smoothstep,lerp,clamp}=T.MathUtils
const distance=(p,q)=>hypot(p.x-q.x,p.z-q.z)

function partner(parent,id){
  const skin=npcStudent(),female=!!(id%2),root=skin.root
  root.name=`Partner_${id}`;parent.add(root)
  const p={id,style:id,carry:-1,posePhase:0,look:0,speed:0,range:0,
    appearance:{female,hair:id%6,layer:female?1:0,lower:1,bag:null,skin:female?0xeeb596:0xdb9e75,
      face:id%19,age:20,build:1,accessories:id%3?[]:['watch']}}
  const at=n=>root.getObjectByName(n),side=female?'L':'R'
  const arm=at(side+'Arm'),fore=at(side+'Forearm'),palm=at(side+'Palm')
  const head=at('Skull'),face=at(female?'FaceF':'FaceM'),pelvis=at('Pelvis')
  const bones=[]
  root.traverse(b=>{if(b.isBone)bones.push([b,new T.Quaternion()])})
  const seatedHip=new T.Vector3()
  function pose(t,range,speed,step,sit=0,look=0){
    p.range=range;p.speed=speed;p.seat=sit===1;p.look=look
    p.posePhase+=gaitPhase(step,speed)
    skin.update(p,t,[0x528077,0xe5a68d,0x607998,0xdca450][id%4],range>13?1:0,root,ground)
    if(sit===1){
      for(const [b,q] of bones)q.copy(b.quaternion)
      seatedHip.copy(pelvis.position)
    }else if(sit>0){
      for(const [b,q] of bones)b.quaternion.slerp(q,sit)
      pelvis.position.lerp(seatedHip,sit)
    }
  }
  return {root,pose,arm,fore,palm,head,face}
}

const a=new T.Vector3(),wrist=new T.Vector3(),axis=new T.Vector3(),elbow=new T.Vector3()
const pole=new T.Vector3(),q=new T.Quaternion(),inv=new T.Quaternion(),vertical=new T.Vector3(0,-1,0)
const orient=new T.Quaternion(),down=new T.Quaternion(1,0,0,0)
function aimBone(bone,direction){
  bone.parent.getWorldQuaternion(inv).invert()
  bone.quaternion.copy(inv).multiply(q.setFromUnitVectors(vertical,direction.normalize()).multiply(orient))
}

// Meet at the palm pads. The wrist stays above the joined fingers, and each
// elbow bends independently as the walking clip rotates the shoulder girdle.
function joinHands({arm,fore,palm},center,yaw,sign){
  const dx=cos(yaw)*sign,dz=-sin(yaw)*sign
  arm.getWorldPosition(a)
  wrist.copy(center);wrist.x+=dx*.047;wrist.z+=dz*.047;wrist.y+=.073
  axis.subVectors(wrist,a)
  const l=fore.position.length(),r=palm.position.length(),len=clamp(axis.length(),.05,l+r-.0001)
  const along=(l*l+len*len-r*r)/(2*len)
  axis.normalize();pole.set(sin(yaw)+dx*.32,0,cos(yaw)+dz*.32)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  elbow.copy(a).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)))
  orient.setFromAxisAngle(vertical,-yaw).multiply(down)
  aimBone(arm,axis.subVectors(elbow,a));aimBone(fore,axis.subVectors(wrist,elbow))
  fore.getWorldQuaternion(inv).invert()
  palm.quaternion.copy(inv).multiply(orient);palm.rotateZ(.4*sign)
}

function walkingCouple(parent,world){
  const group=joint(parent,'LakesideCouple'),people=[]
  const [p0,p1]=roads.find(r=>r.id===1580045773).points
  const length=hypot(p1[0]-p0[0],p1[1]-p0[1]),dx=(p1[0]-p0[0])/length,dz=(p1[1]-p0[1])/length
  const center=new T.Vector3(),cap=new Capsule(new T.Vector3(),new T.Vector3(),.31)
  const run=length-12,r=1.16,half=run+PI*r
  let arc=run*.46,velocity=0
  function update(t,dt,eye,player){
    const side=arc<half?1:-1,u=arc%half,angle=Math.max(0,u-run)/r
    const d=(side>0?6:length-6)+side*(Math.min(u,run)+r*sin(angle)),v=side*r*cos(angle)
    const x=p0[0]+dx*d-dz*v,z=p0[1]+dz*d+dx*v
    const yaw=atan2(-side*(dx*cos(angle)+dz*sin(angle)),-side*(dz*cos(angle)-dx*sin(angle)))
    const range=hypot(eye.x-x,eye.z-z)
    group.visible=range<48
    if(!group.visible){arc=(arc+1.06*dt)%(2*half);return}
    if(!people.length)people.push(partner(group,802),partner(group,803))
    const along=-(player.x-x)*sin(yaw)-(player.z-z)*cos(yaw)
    let wait=along>0&&along<1.6&&Math.abs((player.x-x)*cos(yaw)-(player.z-z)*sin(yaw))<.94
    center.set(x-sin(yaw)*.11,ground(x,z)+.845+.018*cos(5*t),z-cos(yaw)*.11)
    for(const [i,p] of people.entries()){
      const s=i?1:-1,px=x+s*.362*cos(yaw),pz=z-s*.362*sin(yaw),y=ground(px,pz)
      cap.start.set(px-.42*sin(yaw),y+.35,pz-.42*cos(yaw));cap.end.copy(cap.start);cap.end.y+=1.07
      if(world?.capsuleIntersect(cap))wait=true
      const step=Math.min(.2,p.root.position.distanceTo(a.set(px,y,pz)))
      p.root.position.copy(a);p.root.rotation.y=yaw
      p.pose(t,range,velocity,step,0,-s*.24*Math.max(0,cos(.8*t)))
      joinHands(p,center,yaw,s)
      p.root.userData.correctClothing?.()
    }
    velocity=T.MathUtils.damp(velocity,wait?0:1.06,7,dt)
    arc=(arc+velocity*dt)%(2*half)
  }
  return {group,people,update}
}

function silence(parent){
  const n=96,rgba=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i-47.5,y=j-47.5
    if((x/47)**2+(y/26)**2>1&&!(y<0&&y>-35&&Math.abs(x+11)<.55*(y+35)))continue
    const dot=[-17,0,17].some(cx=>hypot(x-cx,y)<4)
    rgba.set(dot?[49,59,66,255]:[255,252,242,247],(j*n+i)*4)
  }
  const map=new T.DataTexture(rgba,n,n);map.magFilter=T.LinearFilter;map.needsUpdate=true
  const bubble=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
  bubble.name='Speechless';parent.add(bubble);bubble.visible=false
  return bubble
}

function pavilionCouple(parent,benches){
  const group=joint(parent,'MudanCouple'),people=[],bubble=silence(group)
  group.visible=false
  const bench=benches.filter(b=>hypot(b.x-pavilion[0],b.z-pavilion[1])<3.2&&b.length>=2.2)
    .sort((a,b)=>b.z-a.z)[0]
  if(!bench)return {group,people,update(){},onSit:s=>s}
  bench.socialReserved=true
  const c=cos(bench.yaw),s=sin(bench.yaw),floor=.076
  const local=(u,v)=>new T.Vector3(bench.x+c*u+s*v,floor,bench.z+s*u-c*v)
  // Pass through the centre of the open bay before turning towards the brick path.
  const exit=d=>new T.Vector3(pavilion[0]-c*d,floor,pavilion[1]-s*d)
  const path=new T.CatmullRomCurve3([local(-.28,.61),local(-.28,1.66),exit(.6),exit(3.1),exit(4.62),
    new T.Vector3(151.2,0,-370.2),new T.Vector3(145,0,-371.6),new T.Vector3(136.39,0,-369.69)])
  const length=path.getLength(),point=new T.Vector3(),tangent=new T.Vector3()
  let start=null,phase='seated',direction=1
  function onSit(seat,t){
    if(!seat||!group.visible||phase==='leaving'||phase==='away'||distance(seat,bench)>2.85)return seat
    if(phase==='seated'){
      start=t;phase='glance'
      direction=distance(seat,bench)<1.16?1:Math.sign((seat.x-bench.x)*c+(seat.z-bench.z)*s)||1
    }
    if(distance(seat,bench)>1.16)return seat
    return {...seat,x:bench.x+.68*c,z:bench.z+.68*s,yaw:bench.yaw}
  }
  function update(t,dt,eye,player){
    const range=distance(eye,bench)
    if(phase==='away'&&t-start>45&&range>32&&distance(player,bench)>32){phase='seated';start=null}
    const elapsed=start==null?0:Math.max(0,t-start)
    const travel=Math.max(0,elapsed-2.42)*1.26
    if(start!==null)phase=travel>=length?'away':travel>0?'leaving':elapsed>=1.45?'rising':'glance'
    group.visible=range<50&&phase!=='away'
    if(!group.visible)return
    if(!people.length)people.push(partner(group,804),partner(group,805))
    const stand=smoothstep(elapsed,1.45,2.42),look=smoothstep(elapsed,.12,.56)*(1-smoothstep(elapsed,1.65,2.38))
    const u=clamp(travel/length,0,1)
    path.getPointAt(u,point);path.getTangentAt(u,tangent)
    const heading=atan2(-tangent.x,-tangent.z)
    const yaw=-bench.yaw+atan2(sin(heading+bench.yaw),cos(heading+bench.yaw))*stand
    for(const [i,p] of people.entries()){
      const side=i?1:-1,offset=side*lerp(.30,.37,stand)
      const place=a.copy(point)
      if(travel===0){
        const v=lerp(.09,.61,stand)
        place.set(bench.x-.28*c+s*v,floor,bench.z-.28*s-c*v)
      }else place.y=clamp(place.y,0,floor)
      place.x+=offset*cos(yaw);place.z-=offset*sin(yaw)
      const step=Math.min(.18,p.root.position.distanceTo(place))
      p.root.position.copy(place);p.root.rotation.y=yaw
      p.pose(t,range,travel>0?1.26:0,step,1-stand,-side*.28*(1-stand))
      p.head.rotateY(-direction*look*.81);p.head.rotateX(-look*.14+.16*sin(PI*stand))
      expression(p.face,'Brow',.13+look*.88);expression(p.face,'Down',look*.54)
    }
    bubble.visible=look>.05;bubble.scale.setScalar(.53*look)
    bubble.position.copy(people[1].root.position);bubble.position.y+=1.77+.34*stand
  }
  return {group,people,bench,bubble,onSit,update,get phase(){return phase}}
}

export function campusSocial(scene,world,benches=[],{crowd,riders}={}){
  const group=joint(scene,'CampusSocial'),bikes=campusRiders(crowd,riders)
  const walking=walkingCouple(group,world),seated=pavilionCouple(group,benches),farmer=roadsideFarmer(group)
  const cast=[walking,seated,farmer]
  function update(t,dt,state){
    if(state.paused)return
    bikes()
    group.visible=!state.inside&&!state.quiet&&state.crowdDensity!==0
    if(!group.visible)return
    const eye=state.crowdFocus??state.pos
    for(const actor of cast)actor.update(t,clamp(dt,0,.1),eye,state.pos,state)
  }
  return {group,walking,seated,farmer,update,onSit:(seat,t)=>group.visible?seated.onSit(seat,t):seat}
}
