import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {kit} from '../src/draw.js'
import {architecture} from '../src/architecture.js'
import {garden} from '../src/garden.js'
import {springWings,autumnWings,footprints,isTeachingLink,galleryWalks,wishPoint,shopDoor,entryCrossing,hong,spans} from '../src/layout.js'
import {zijing} from '../src/official-plan.js'
import {guide} from '../src/guide.js'
import {deckHeight,galleries,labSideDoors,onDeck} from '../src/teaching-access.js'
import {gateway,flagBase,screenWall,stadium,trackPoint,trackGaps,towerWalk,mixPoint,clinicDoor,tower,terraces,chunfengSites,entrance,ground,stands,libraryArcade} from '../src/layout.js'

export async function check(){
  const scene=new T.Scene(),k=kit(scene),fail=[]
  await architecture(k);garden(k)
  const world=k.finish()
  scene.updateMatrixWorld(true)
  const solid=(x,z)=>!!world.capsuleIntersect(new Capsule(new T.Vector3(x,.35,z),new T.Vector3(x,1.52,z),.335))
  const expect=(name,pos,blocked)=>{if(solid(...pos)!==blocked&&!fail.includes(name))fail.push(name)}
  const [a,b]=hong.points,axis=new T.Vector2(b[0]-a[0],b[1]-a[1]).normalize()
  const shafts=[],transform=new T.Matrix4()
  for(const group of scene.children.filter(o=>o.isInstancedMesh&&o.geometry.type==='CylinderGeometry')){
    for(let i=0;i<group.count;i++){
      group.getMatrixAt(i,transform)
      if(Math.abs(new T.Vector3().setFromMatrixScale(transform).x-.29)<.001)shafts.push(new T.Vector3().setFromMatrixPosition(transform))
    }
  }
  for(let i=1;i<spans;i++)for(const side of [-1,1]){
    const [x,z]=mixPoint(a,b,i/spans),off=side*(hong.width/2-.17)
    const hits=shafts.filter(p=>Math.hypot(p.x-x-off*axis.y,p.z-z+off*axis.x)<.01)
    if(hits.length!==1)fail.push(`Hongqiao pier ${i}/${side}: ${hits.length}`)
  }
  for(const id of [6,15,24,37,38]){
    const roofs=scene.children.filter(o=>o.material?.name==='SlateTile'&&(id===6?o.name==='Training_Tile_Skirt':o.userData.zone?.startsWith(`WingRoof_${id}_`)))
    if(roofs.length!==(id===6?1:3))fail.push(`Missing wing roof ${id}`)
  }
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
  for(let i=0;i<145;i++)expect('shop approach',mixPoint([shopDoor.x,-432.3],[shopDoor.x,shopDoor.z],i/144),false)
  for(let i=0;i<360;i++)expect('gate through road',mixPoint([gateway.x,32],[screenWall.x,screenWall.z+2.1],i/359),false)
  for(const side of [-1,1])for(let i=0;i<200;i++)expect('screen passage',[screenWall.x+11.7*side,entryCrossing[1]-i*.136],false)
  for(const u of [-3,0,3])for(let v=35;v>12.5;v-=.1){
    const [px,pz]=zijing.point(u,v),y=ground(px,pz)
    if(world.capsuleIntersect(new Capsule(new T.Vector3(px,y+.346,pz),new T.Vector3(px,y+1.56,pz),.335))){fail.push('Zijing steps '+[u,v]);break}
  }
  for(const p of guide){
    const y=ground(p.x,p.z)
    if(world.capsuleIntersect(new Capsule(new T.Vector3(p.x,y+.346,p.z),new T.Vector3(p.x,y+1.56,p.z),.335)))fail.push('Guide '+p.key+' arrival is blocked')
  }
  for(const id of [11,14,44]){
    const {point:[x,z],yaw}=entrance(id)
    for(let d=id===11?-12:.96;d<=20;d+=.13)expect('Gate approach '+id,[x-d*Math.sin(yaw),z+d*Math.cos(yaw)],false)
  }
  for(let i=0;i<=280;i++)expect('Chunlin to store',mixPoint(entrance(11).point,[shopDoor.x,shopDoor.z],i/280),false)
  for(let i=0;i<=160;i++){
    const x=wishPoint.x,z=wishPoint.z+15-i*.1,y=ground(x,z)
    if(world.capsuleIntersect(new Capsule(new T.Vector3(x,y+.35,z),new T.Vector3(x,y+1.56,z),.335))){fail.push('wish hill '+z);break}
  }
  for(const id of chunfengSites){
    const {block:{box}}=entrance(id)
    for(let z=box.top-2;z<=box.bottom+5;z+=.18)expect('Chunfeng passage '+id,[box.x,z],false)
    const up=new T.Ray(new T.Vector3(box.x,1.63,box.z),new T.Vector3(0,1,0))
    if(world.rayIntersect(up))fail.push('Closed dorm courtyard '+id)
  }
  for(const b of footprints.filter(b=>b.court)){
    const {box,court:{c,s,outer}}=b
    for(const u of [-.79,0,.79])for(let v=outer.top-3.8;v<=outer.bottom+3.8;v+=.14){
      expect('Residence passage '+b.site,[box.x+u*c-v*s,box.z+u*s+v*c],false)
    }
    if(world.rayIntersect(new T.Ray(new T.Vector3(box.x,1.63,box.z),new T.Vector3(0,1,0))))fail.push('Court overhead '+b.site)
    const skyRay=new T.Raycaster(new T.Vector3(box.x,1.63,box.z),new T.Vector3(0,1,0),.1,30)
    if(skyRay.intersectObjects(scene.children).length)fail.push('Roof over courtyard '+b.site)
  }
  const {x,z,c,s,landing,length}=terraces[1],{pitch,radius,front,beds}=libraryArcade
  function blocked(u,v){
    const px=x+u*c-v*s,pz=z+u*s+v*c,y=ground(px,pz)
    return !!world.capsuleIntersect(new Capsule(new T.Vector3(px,y+.346,pz),new T.Vector3(px,y+1.56,pz),.335))
  }
  for(const lane of [-1,0,1]){
    for(let v=length+2;v>(lane?1.6:-20);v-=.1){
      const u=lane*(pitch-(pitch-8.16)*Math.max(0,Math.min(1,(front-1-v)/9)))
      if(blocked(u,v)){fail.push('Library arch '+lane+' blocked at '+v);break}
    }
    for(const side of [-1,1]){
      const edge=pitch*lane+side*radius
      if(!blocked(edge-side*.12,front)||blocked(edge-side*.54,front))fail.push('Library opening '+edge)
    }
  }
  for(const [u,half] of beds)for(const side of [-1,1])for(let v=landing+.2;v<length;v+=.42){
    if(!blocked(side*(u-half-.17),v)){fail.push('Library planting strip '+[side*u,v]);break}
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
