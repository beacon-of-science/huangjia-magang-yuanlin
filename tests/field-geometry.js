import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {kit} from '../src/draw.js'
import {architecture} from '../src/architecture.js'
import {garden} from '../src/garden.js'
import {gateway,flagBase,screenWall,stadium,trackPoint,trackGaps,towerWalk,mixPoint,clinicDoor,tower} from '../src/layout.js'

export async function check(){
  const scene=new T.Scene(),k=kit(scene),fail=[]
  await architecture(k);garden(k)
  const world=k.finish()
  const solid=(x,z)=>!!world.capsuleIntersect(new Capsule(new T.Vector3(x,.35,z),new T.Vector3(x,1.52,z),.335))
  const expect=(name,pos,blocked)=>{if(solid(...pos)!==blocked&&!fail.includes(name))fail.push(name)}
  for(const side of [-1,1]){
    for(const d of [0,20.06])expect('gate arch',[gateway.x+d*side,gateway.z],false)
    // Approach the exposed face like the movement loop. The triangle octree is one-sided.
    let x=gateway.x+side*6
    for(let i=0;i<30;i++){
      x+=side*.155
      const contact=world.capsuleIntersect(new Capsule(new T.Vector3(x,.35,gateway.z),new T.Vector3(x,1.52,gateway.z),.335))
      if(contact)x+=contact.normal.x*contact.depth
    }
    const stop=side*(x-gateway.x)
    if(Math.abs(stop-(7.39-.335))>.03)fail.push('gate pier '+stop)
    expect('screen bypass',[screenWall.x+side*11.5,screenWall.z],false)
    for(const gap of trackGaps)expect('track gap',trackPoint(stadium.radius*side,gap),false)
    for(const v of [-40,-17,17,40])expect('rail',trackPoint(stadium.radius*side,v),true)
    expect('track end',trackPoint(0,side*(stadium.halfStraight+stadium.radius)),false)
  }
  for(const p of [screenWall,flagBase])expect('screen/flag base',[p.x,p.z+p.depth],true)
  for(let i=1;i<towerWalk.length;i++)for(let j=0;j<100;j++){
    const p=mixPoint(towerWalk[i-1],towerWalk[i],j/100)
    if(Math.hypot(p[0]-clinicDoor[0],p[1]-clinicDoor[1])>1)expect('tower walkway',p,false)
  }
  for(const [a,b] of [[tower,clinicDoor],[clinicDoor,tower]]){
    const eye=mixPoint(a,b,a===tower?.14:.06),target=mixPoint(a,b,a===tower?.94:.9)
    const start=new T.Vector3(eye[0],1.7,eye[1]),end=new T.Vector3(target[0],3.6,target[1])
    const hit=world.rayIntersect(new T.Ray(start,end.clone().sub(start).normalize()))
    if(hit&&hit.distance<start.distanceTo(end))fail.push('view boundary '+hit.distance)
  }
  return fail
}
