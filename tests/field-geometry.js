import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {kit} from '../src/draw.js'
import {architecture} from '../src/architecture.js'
import {garden} from '../src/garden.js'
import {springWings,autumnWings,footprints,isTeachingLink,galleryWalks} from '../src/layout.js'
import {deckHeight,galleries,labSideDoors,onDeck} from '../src/teaching-access.js'
import {gateway,flagBase,screenWall,stadium,trackPoint,trackGaps,towerWalk,mixPoint,clinicDoor,tower,terraces,chunfengSites,entrance,ground,stands} from '../src/layout.js'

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
  for(const p of [screenWall,flagBase])for(const s of [-1,1]){
    // Cover the exterior face rather than putting the centre exactly on a one-sided triangle.
    expect('plinth contact',[p.x,p.z+s*(p.depth+.15)],true)
    expect('plinth clearance',[p.x,p.z+s*(p.depth+.49)],false)
  }
  for(const id of [23,40]){
    const site=entrance(id)
    for(let d=.92;d<23;d+=.14)expect('faculty entrance '+id,[site.point[0]-Math.sin(site.yaw)*d,site.point[1]+Math.cos(site.yaw)*d],false)
  }
  for(const id of [...springWings,...autumnWings,33,34]){
    const {point:[x,z],yaw}=entrance(id)
    for(let d=.93;d<8;d+=.12)for(const side of [-.55,0,.55]){
      expect('Teaching entrance '+id,[x-Math.sin(yaw)*d+Math.cos(yaw)*side,z+Math.cos(yaw)*d+Math.sin(yaw)*side],false)
    }
  }
  for(const {site,point:[x,z],yaw} of labSideDoors){
    for(let d=.93;d<4.8;d+=.1)expect('Lab side door '+site,[x-Math.sin(yaw)*d,z+Math.cos(yaw)*d],false)
  }
  // Test both levels, including the return at the elbow between Chunhua 4 and 5.
  if(new Set(galleries.map(g=>g.id)).size!==footprints.filter(isTeachingLink).length)fail.push('Unverified teaching link')
  for(const gallery of galleries){
    const {points}=galleryWalks.find(p=>p.id===gallery.id)
    const free=(x,z)=>onDeck(gallery,x,z)&&!world.capsuleIntersect(new Capsule(
      new T.Vector3(x,deckHeight+.346,z),new T.Vector3(x,deckHeight+1.56,z),.335))
    for(const door of gallery.exits){
      if(!free(door.x,door.z)||onDeck(gallery,...door.point))fail.push('Door clearance '+gallery.id+' '+door.site)
    }
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],p=mixPoint(a,b,.5)
      for(let j=0;j<=160;j++){
        const q=mixPoint(a,b,j/160)
        expect('Gallery clearance '+gallery.id,q,false)
        if(!free(...q)){fail.push('Deck obstruction '+gallery.id+' '+q);break}
      }
      const up=world.rayIntersect(new T.Ray(new T.Vector3(p[0],1.6,p[1]),new T.Vector3(0,1,0)))
      if(!up||Math.abs(up.distance-2.18)>.03)fail.push('Gallery overhead '+gallery.id)
    }
  }
  for(const s of stands){
    const clear=(u,v)=>{
      const [x,z]=s.local(u,v),y=ground(x,z)
      return !world.capsuleIntersect(new Capsule(new T.Vector3(x,y+.35,z),new T.Vector3(x,y+1.56,z),.335))
    }
    for(const aisle of s.aisles)for(let u=-s.depth/2-1.5;u<5.8;u+=.1){
      if(!clear(u,aisle)){fail.push('Stair obstruction '+[u,aisle]);break}
    }
    for(let v=s.aisles[0];v<s.aisles.at(-1);v+=.2)if(!clear(5.17,v)){fail.push('Rear passage '+v);break}
  }
  for(let i=0;i<145;i++)expect('shop approach',[471,-432.3+i*.07],false)
  for(let i=0;i<=280;i++)expect('Chunlin to store',mixPoint([entrance(11).x,-437.8],[471,-423.8],i/280),false)
  for(let i=0;i<=160;i++){
    const z=-496-i*.1,y=ground(302,z)
    if(world.capsuleIntersect(new Capsule(new T.Vector3(302,y+.35,z),new T.Vector3(302,y+1.56,z),.335))){fail.push('wish hill '+z);break}
  }
  for(const id of chunfengSites){
    const {block:{box}}=entrance(id)
    for(let z=box.top-2;z<=box.bottom+5;z+=.18)expect('Chunfeng passage '+id,[box.x,z],false)
    const up=new T.Ray(new T.Vector3(box.x,1.63,box.z),new T.Vector3(0,1,0))
    if(world.rayIntersect(up))fail.push('Closed dorm courtyard '+id)
  }
  const {x,z}=terraces[1]
  for(let d=-20;d<25;d+=.15){
    const y=ground(x,z+d)
    if(world.capsuleIntersect(new Capsule(new T.Vector3(x,y+.35,z+d),new T.Vector3(x,y+1.56,z+d),.335))){fail.push('Library arcade blocked '+d);break}
  }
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
