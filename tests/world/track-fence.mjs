import assert from 'node:assert/strict'
import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {kit} from '../../src/shared/utils/draw.js'
import {canStep,ground,mixPoint,nearFence,roads,segmentDistance,stadium,standApron,stands,
  trackGaps,trackPoint,trackRails} from '../../src/world/map/layout.js'
import {accessible,routeBetween} from '../../src/world/map/routes.js'
import {basketballAprons} from '../../src/world/props/court-fencing.js'
import {trackBoundary} from '../../src/world/props/courts.js'
import {sportsFields} from '../../src/world/props/sports.js'
import {trackFence} from '../../src/world/props/track-fence.js'

const scene=new T.Scene(),k=kit(scene)
trackFence(k)
const fence=k.finish(),grid=scene.getObjectByName('Athletics_TrackFence')
const panels=trackRails.flatMap(r=>r.slice(1).map((b,i)=>[r[i],b]))
assert.equal(grid.geometry.index.count,panels.length*6)
assert.equal(grid.geometry.attributes.position.count,panels.length*4)
assert(scene.children.length<=4,'Keep the fence in one wire mesh and spatial frame batches')
assert(scene.children.every(m=>!m.castShadow&&(m===grid||m.isInstancedMesh)))
const {map,transparent,depthWrite,forceSinglePass,side}=grid.material
assert(transparent&&!depthWrite&&forceSinglePass&&side===T.DoubleSide)
assert(map.isDataTexture&&map.generateMipmaps&&map.minFilter===T.LinearMipmapLinearFilter)
assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping)
const alpha=map.image.data.filter((_,i)=>i%4===3)
const coverage=alpha.reduce((sum,a)=>sum+a,0)/(255*alpha.length)
assert(coverage>.06&&coverage<.16&&alpha.includes(0)&&alpha.includes(255))

// Exercise the same pair of builders as garden(). Skip texture painting only.
const sports=new T.Scene(),assembly=kit(sports),counts=new Map()
let zone
const instrumented={...assembly,
  local(...args){zone=args[7];assembly.local(...args)},
  wall(...args){counts.set(zone,(counts.get(zone)||0)+1);assembly.wall(...args)}
}
const noop=()=>{},paint=new Proxy({},{get:()=>noop})
const previous=globalThis.document
try{
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  trackBoundary(instrumented,new T.MeshBasicMaterial())
  sportsFields(instrumented)
}finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
}
const world=assembly.finish(),body=new Capsule(new T.Vector3(),new T.Vector3(),.335)
assert.equal(sports.children.filter(o=>o.name===grid.name).length,1,'One track net')
assert.equal(counts.get(grid.name),panels.length,'One full-height wall per panel')
assert.equal(counts.get('Athletics_Fence'),4,'Only the four floodlight masts remain in the old zone')
const bumper=new Capsule(new T.Vector3(),new T.Vector3(),.91)
const road=roads.find(r=>r.id==='athletics-link')
const [start,end]=road.points,R=stadium.radius,L=stadium.halfStraight
let clearance=Infinity,samples=0
function probe(x,z,y=ground(x,z)){
  body.start.set(x,y+.346,z);body.end.set(x,y+1.42,z)
  return fence.capsuleIntersect(body)
}

grid.updateMatrixWorld()
const position=grid.geometry.attributes.position,vertex=new T.Vector3()
const matrix=new T.Matrix4(),posts=[]
for(const batch of scene.children.filter(m=>m.isInstancedMesh)){
  const corners=batch.geometry.attributes.position
  for(let i=0;i<batch.count;i++){
    batch.getMatrixAt(i,matrix)
    if(matrix.elements[5]>3.9)posts.push(new T.Vector3().setFromMatrixPosition(matrix))
    for(let j=0;j<corners.count;j++){
      vertex.fromBufferAttribute(corners,j).applyMatrix4(matrix)
      clearance=Math.min(clearance,segmentDistance(vertex.x,vertex.z,start,end)-road.width/2)
    }
  }
}
assert.equal(posts.length,new Set(trackRails.flat().map(p=>p.join('/'))).size,'Duplicate corner posts')
for(const p of trackRails.flat()){
  const [x,z]=trackPoint(...p)
  assert.equal(posts.filter(v=>Math.hypot(v.x-x,v.z-z)<.001).length,1,`Missing or doubled post at ${p}`)
}
const ray=new T.Ray()
for(const [i,[a,b]] of panels.entries()){
  for(let j=0;j<4;j++){
    const [x,z]=trackPoint(...(j%2?b:a))
    vertex.fromBufferAttribute(position,i*4+j).applyMatrix4(grid.matrixWorld)
    assert(Math.hypot(vertex.x-x,vertex.z-z)<.0001,`Misregistered panel ${i}`)
    assert(j<2?vertex.y<.25:Math.abs(vertex.y-4)<.05)
  }
  const [u,v]=mixPoint(a,b,.5),angle=Math.atan2(b[1]-a[1],b[0]-a[0])
  assert(nearFence(...trackPoint(u,v))&&!accessible(...trackPoint(u,v)))
  assert(Math.hypot(u,Math.max(0,Math.abs(v)-L))>stadium.runoff+3)
  // Probe each exposed face above and below the old handrail height.
  for(const s of [-1,1])for(const y of [0,2.6])for(const d of [.52,.32,.12]){
    const p=trackPoint(u-s*d*Math.sin(angle),v+s*d*Math.cos(angle))
    assert.equal(!!probe(...p,y),d<.405,`Panel ${i} at ${p}, y=${y}`)
  }
  const [x,z]=trackPoint(u,v)
  ray.direction.set(-Math.sin(angle+stadium.yaw),0,Math.cos(angle+stadium.yaw))
  ray.origin.set(x,3.98,z).addScaledVector(ray.direction,-1)
  assert(Math.abs(fence.rayIntersect(ray).distance-.93)<.001,`Missing upper wall at ${i}`)
  ray.origin.y=4.15
  assert(!fence.rayIntersect(ray),'Collision above the post caps')
}
assert(clearance>6.5,'Fence encroaches on the basketball road')

function walk(label,a,b,offsets=[0]){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),steps=Math.ceil(len/.18)
  for(const off of offsets){
    let prev
    for(let i=0;i<=steps;i++){
      const x=a[0]+dx*i/steps+off*dz/len,z=a[1]+dz*i/steps-off*dx/len
      assert(!probe(x,z)&&!world.capsuleIntersect(body),`${label} collision ${x},${z}`)
      assert(accessible(x,z),`${label} navigation ${x},${z}`)
      if(prev)assert(canStep(...prev,x,z)&&canStep(x,z,...prev),`${label} step ${x},${z}`)
      prev=[x,z];samples++
    }
  }
}
function route(label,a,b){
  const path=routeBetween(a,b)
  assert(path.length>=2,`Missing ${label} route`)
  for(let i=1;i<path.length;i++)walk(label,path[i-1],path[i])
}

for(const s of [-1,1]){
  for(const v of trackGaps)walk('side gate',trackPoint(s*55,v),trackPoint(s*45,v),[-1.2,0,1.2])
  walk('end gate',trackPoint(0,s*(L+R+5)),trackPoint(0,s*(L+R-6)),[-1.3,0,1.3])
  walk('stand return',trackPoint(54,s*(standApron.end-4)),trackPoint(54,s*(standApron.end+4)),[-1,0,1])
  // The surveyed +U walk overlaps the first row at its outer edge. Check the
  // full lane against the new fence, and the usable aisle against all walls.
  for(const offset of [-2,2])for(let i=-420;i<=420;i++)assert(!probe(...trackPoint(55*s+offset,i/10)))
  walk('track footway',trackPoint(55*s,-42),trackPoint(55*s,42),[-1.45,0,s>0?.55:1.45])
  walk('runners',trackPoint(42*s,-42),trackPoint(42*s,42),[-4,0,4])
  // The inner and outer lane centres follow both semicircles as well as the straights.
  for(const r of [36.5+.61,36.5+7.5*1.22]){
    walk('straight',trackPoint(s*r,-L),trackPoint(s*r,L))
    const turn=t=>trackPoint(r*Math.cos(t),s*(L+r*Math.sin(t)))
    for(let i=0;i<180;i++)walk('bend',turn(i*Math.PI/180),turn((i+1)*Math.PI/180))
  }
}
walk('stand frontage',trackPoint(52.85,1-standApron.end),trackPoint(52.85,standApron.end-1),[-3,0,2])
walk('pull-up station',trackPoint(-R-1.28,-10),trackPoint(-R-1.28,-6),[-.4,0,.4])
for(const stand of stands){
  for(const aisle of stand.aisles){
    const a=stand.approach(aisle),b=stand.local(5.17,aisle)
    walk('stand stairs',a,b,[-.38,0,.38]);route('track to rear aisle',a,b)
    assert.equal(ground(...b),4.62)
  }
  walk('rear passage',stand.local(5.17,stand.aisles[0]),stand.local(5.17,stand.aisles.at(-1)))
}
const court=basketballAprons.find(b=>b.right<start[0]&&b.right>0)
for(const z of [-253,-283.4])route('basketball to track',[court.right-1,z],trackPoint(-56,-32))
route('track entrance',trackPoint(-56,0),trackPoint(-40,0))
route('road north',start,end);route('road south',end,start)
walk('road width',start,end,[-4,4])
const axis=new T.Vector3(end[0]-start[0],0,end[1]-start[1]).normalize()
for(const off of [-2.25,2.25])for(let i=0;i<=1200;i++){
  const [x,z]=mixPoint(start,end,i/1200)
  bumper.start.set(x+off*axis.z,.91,z-off*axis.x).addScaledVector(axis,-.88)
  bumper.end.copy(bumper.start).addScaledVector(axis,1.76)
  assert(!fence.capsuleIntersect(bumper)&&!world.capsuleIntersect(bumper),'Vehicle lane blocked')
}
console.log(`Track fence: ${panels.length} panels, ${posts.length} posts, ${scene.children.length} batches, `+
  `${(100*coverage).toFixed(1)}% wire coverage, ${clearance.toFixed(2)} m road clearance, `+
  `${samples} walk samples, ${stands.flatMap(s=>s.aisles).length} stairways`)
