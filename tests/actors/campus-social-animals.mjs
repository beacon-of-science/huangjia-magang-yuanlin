import assert from 'node:assert/strict'
import * as T from 'three'
import {PNG} from 'pngjs'
import {prepareCats,campusCats} from '../../src/actors/animals/campus-cats.js'
import {prepareHerd,wetlandHerd} from '../../src/actors/animals/wetland-herd.js'
import {blackSwans} from '../../src/actors/animals/black-swans.js'
import {waterLevel,wet,onLakeSteps,ground,lakeSteps} from '../../src/world/map/layout.js'

// Decode the same embedded normal maps used by the browser without a canvas.
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>PNG.sync.read(Buffer.from(await blob.arrayBuffer()))
await Promise.all([prepareCats(),prepareHerd()])
const scene=new T.Scene(),herd=wetlandHerd(scene),cats=campusCats(scene),swans=blackSwans(scene)
const state={pos:new T.Vector3(),quality:2,hour:10,night:0,speed:0}
const pos=o=>o.getWorldPosition(new T.Vector3())
assert.equal(herd.animals.length,5)
assert.equal(herd.animals.filter(a=>a.species==='calf').length,2)
let time=0,maxGap=0
for(const animal of herd.animals){
  const {root,skin,species}=animal
  assert(skin.isSkinnedMesh&&skin.material.normalMap.image.width>1)
  if(species==='calf'){
    assert.equal(skin.material.name,'YellowCattle')
    const {position:p,color:c}=skin.geometry.attributes
    let torso=0
    for(let i=0;i<p.count;i++)if(Math.abs(p.getZ(i))<.43&&p.getY(i)>.52){
      torso++
      assert(c.getX(i)>.23&&c.getX(i)>c.getY(i)*1.25&&c.getY(i)>c.getZ(i)*1.3,'Piebald torso')
    }
    assert(torso>100)
  }else assert.equal(skin.material.name,'Fleece')
  state.pos.copy(root.position);state.pos.z+=.52
  herd.update(time,state)
  assert.equal(herd.nearest(state.pos),animal)
  assert.equal(herd.feed(animal,time,{x:0,z:0}),0)
  const duration=herd.feed(animal,time,state.pos)
  assert(duration>=5&&animal.feeding)
  assert.equal(herd.feed(animal,time,state.pos),0)
  const hay=root.getObjectByName('PastureHay'),jaw=skin.skeleton.getBoneByName('Jaw')
  for(let i=0;i<=(duration+.1)*30;i++){
    const u=i/30;herd.update(time+u,state)
    if(u>duration-2.36&&u<duration-1.69){
      assert(hay.visible&&animal.mode==='Graze')
      const muzzle=root.worldToLocal(jaw.localToWorld(new T.Vector3(0,.205,0)))
      maxGap=Math.max(maxGap,muzzle.distanceTo(hay.position))
    }
  }
  time+=duration+1
  assert(!animal.feeding&&!hay.visible)
  assert(herd.feed(animal,time,state.pos));herd.cancel(animal);assert(!animal.feeding)
  assert(herd.feed(animal,time,state.pos));state.pos.set(0,0,0);herd.update(time+.1,state)
  assert(!root.visible&&!animal.feeding&&!hay.visible)
  time+=1
}
assert(maxGap<.16,`Muzzle-to-feed distance ${maxGap}`)
assert.equal(herd.nearest(state.pos),null)
for(const cat of cats.cats){
  state.pos.copy(cat.root.position);state.pet=cat
  const duration=cats.interact(cat,'paw',time)
  assert.equal(duration,3.2)
  const hand=cat.root.getObjectByName('Pet'),paw=cat.legs.find(l=>l.front&&l.s>0).paw
  for(let i=0;i<105;i++){
    cats.update(time+i/30,state)
    if(i===46){
      assert(hand.visible&&pos(paw).distanceTo(pos(hand))<.035)
      assert(cat.root.worldToLocal(pos(paw)).y>.15)
    }
  }
  assert(!hand.visible&&!cat.action)
  for(const key of ['paw','pet','play','call','feed']){
    assert(cats.interact(cat,key,time+4)>0);cats.update(time+5,state);cats.cancel(cat)
    assert(!hand.visible&&!cat.action)
  }
  time+=10
}
assert.equal(swans.pair.length,2)
const [first,second]=swans.pair
swans.restart(0)
let onWater=false,onShore=false
for(let i=0;i<=600;i++){
  swans.update(i/10)
  assert(first.position.distanceTo(second.position)>.36)
  for(const {position:p} of swans.pair){
    if(p.y===waterLevel&&wet(p.x,p.z))onWater=true
    if(onLakeSteps(p.x,p.z))onShore=true
  }
}
assert(onWater&&onShore)
swans.restart(0)
const head=first.getObjectByName('Head'),neutral=head.quaternion.clone()
state.pos.copy(first.position);state.pos.x+=1
swans.update(.1,state);assert(head.quaternion.angleTo(neutral)>.05)
swans.restart(1);assert(head.quaternion.angleTo(neutral)<.001)

// Match the first-person eye height and vertical field of view in follow().
const view=swans.focus(),east=lakeSteps[1]
assert.equal(onLakeSteps(view.x,view.z),east)
state.pos.set(view.x,ground(view.x,view.z),view.z)
const cameras=[[1280,720,64],[390,844,68],[360,800,68]].map(([w,h,fov])=>{
  const camera=new T.PerspectiveCamera(fov,w/h,.075,330)
  camera.position.copy(state.pos);camera.position.y+=1.59
  camera.rotation.set(-view.pitch,-view.yaw,0,'YXZ');camera.updateMatrixWorld()
  return camera
})
function silhouette(root,camera){
  const bounds=new T.Box3(),vertex=new T.Vector3()
  root.getObjectByName('Body').traverseVisible(mesh=>{
    const points=mesh.geometry.attributes.position
    for(let i=0;i<points.count;i++){
      vertex.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld)
      if(vertex.y>=waterLevel)bounds.expandByPoint(vertex.project(camera))
    }
  })
  assert(bounds.min.z>0&&bounds.max.z<1&&bounds.min.x>-.95&&bounds.max.x<.95,'Clipped swan')
  assert(bounds.min.y>-.7&&bounds.max.y<.7&&bounds.max.y-bounds.min.y>.42,'Small or cropped silhouette')
  return bounds
}
swans.restart(0)
const tracks=swans.pair.map(root=>({root,start:root.position.clone(),last:root.position.clone(),
  feet:root.children.filter(o=>o.name==='Foot'),levels:new Set(),ashore:false,dipped:false,stretched:false}))
for(let i=0;i<=1800;i++){
  swans.update(i/30,state)
  if(i<=240&&i%6===0){
    for(const bird of swans.pair){
      bird.updateMatrixWorld(true)
      assert(bird.visible&&bird.position.y===waterLevel&&wet(bird.position.x,bird.position.z))
      assert(bird.position.distanceTo(state.pos)<4.5)
      assert(bird.children.some(o=>o.name==='Wake'&&o.visible&&pos(o).y>waterLevel))
    }
    for(const camera of cameras){
      const left=silhouette(first,camera),right=silhouette(second,camera)
      assert(left.max.x<right.min.x,'Swan silhouettes overlap at '+i/30)
    }
  }
  for(const track of tracks){
    const {root,last,feet,levels}=track,p=root.position,d=east.sign*(p.x-east.x)
    assert(p.distanceTo(last)<.06&&Math.abs(p.y-last.y)<.022,'Discontinuous shore transition')
    last.copy(p)
    if(d<0)track.ashore=true
    if(d>east.length+.55){
      assert.equal(p.y,waterLevel);assert(feet.every(f=>!f.visible))
      const height=pos(root.getObjectByName('Head')).y-waterLevel
      assert(height>.3);track.dipped||=height<.6
    }else if(d>.5&&d<east.length-.4){
      levels.add(ground(p.x,p.z));assert(feet.every(f=>f.visible))
      const gaps=feet.map(f=>{const v=pos(f);return v.y-ground(v.x,v.z)})
      assert(Math.abs(Math.min(...gaps))<.004,'Foot lost contact on the east steps')
    }
    track.stretched||=Math.abs(root.getObjectByName('Wing').rotation.z)>.2
  }
}
for(const {root,start,levels,ashore,dipped,stretched} of tracks){
  assert.equal(levels.size,east.steps)
  assert(ashore&&dipped&&stretched&&root.position.distanceTo(start)<1e-6)
}
console.log(`5 grazers, ${Math.round(maxGap*1000)} mm peak hay gap, ${cats.cats.length} paw contacts and 2 swans verified`)
