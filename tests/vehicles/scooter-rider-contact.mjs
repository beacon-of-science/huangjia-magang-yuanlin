import assert from 'node:assert/strict'
import {Matrix4,Scene,Vector3} from 'three'
import {prepareAvatar} from '../../src/actors/avatar/avatar-runtime.js'
import {campusRiders} from '../../src/actors/npc/social-riders.js'
import {traffic} from '../../src/vehicles/traffic/traffic.js'

await prepareAvatar()
const {abs,max,min,hypot}=Math
const v=new Vector3(),matrix=new Matrix4()
const stats=new Map()

// Measure the actual end ring of the visible bar independently of the IK targets.
function handle(chassis,side){
  const {position}=chassis.geometry.attributes
  let low=Infinity,high=-Infinity,back=-Infinity,front=Infinity
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i)
    if(abs(side*v.x-.26)>.0001||v.y<1)continue
    low=min(low,v.y);high=max(high,v.y);back=max(back,v.z);front=min(front,v.z)
  }
  const radius=(high-low)/2
  assert(radius>.014&&radius<.027&&abs(back-front-2*radius)<.0001,'Missing handlebar')
  return {y:(low+high)/2,z:(front+back)/2,radius}
}

function probe(root,phase,expected){
  const frame=root.getObjectByName('Lean'),[,,far,chassis]=frame.children.filter(o=>o.isMesh)
  assert(root.visible&&frame.visible&&chassis.visible)
  const meshes=[]
  frame.traverseVisible(o=>{if(o===far||/^(Hands|CampusLOD1)[MF]$/.test(o.name))meshes.push(o)})
  assert.equal(meshes.length,1,'Expected exactly one visible rider')
  const [mesh]=meshes,level=mesh===far?'far':mesh.name.startsWith('Hands')?'near':'mid'
  if(expected)assert.equal(level,expected)
  const key=phase+' '+level
  if(!stats.has(key))stats.set(key,{key,hands:0,gap:0,depth:0,wraps:0})
  const row=stats.get(key),{position,skinIndex}=mesh.geometry.attributes
  matrix.copy(chassis.matrixWorld).invert().multiply(mesh.matrixWorld)
  for(const side of [-1,1]){
    const {y,z,radius}=handle(chassis,side),prefix=side<0?'L':'R'
    let palm=Infinity,fingers=Infinity,above=false,below=false
    for(let i=0;i<position.count;i++){
      const bone=skinIndex?mesh.skeleton.bones[skinIndex.getX(i)].name:''
      if(skinIndex&&(bone[0]!==prefix||!/(Palm|Digit)/.test(bone)))continue
      mesh.getVertexPosition(i,v).applyMatrix4(matrix)
      if(abs(side*v.x-.205)>.055)continue
      const gap=hypot(v.y-y,v.z-z)-radius
      if(!skinIndex&&gap>.055)continue
      if(!skinIndex||bone.endsWith('Palm'))palm=min(palm,gap)
      if(!skinIndex||bone.includes('Digit')){
        fingers=min(fingers,gap);above||=v.y-y>.005;below||=v.y-y<-.005
      }
    }
    row.hands++;row.wraps+=Number(above&&below)
    row.gap=max(row.gap,palm,fingers);row.depth=max(row.depth,-palm,-fingers)
  }
}

for(const index of [0,2,4,6]){
  const scene=new Scene(),riders=traffic(scene,{capsuleIntersect:()=>false}),align=campusRiders(null,riders)
  const rider=riders.people[index],{root}=rider,lean=root.getObjectByName('Lean')
  assert.equal(root.name,'Traffic_scooter_'+index)
  const state={pos:new Vector3(0,50,0),crowdFocus:new Vector3(),quality:3,hour:8}
  let t=0
  function tick(range,dt=1/60){
    state.crowdFocus.copy(root.position);state.crowdFocus.x+=range
    t+=dt;riders.update(t,dt,state);align();root.updateMatrixWorld(true)
  }
  tick(3,0);probe(root,'idle','near')
  for(const [range,level] of [[3,'near'],[12,'mid'],[20,'mid'],[30,'far'],[20,'far'],[12,'mid'],[3,'near']]){
    for(let j=0;j<18;j++){
      tick(range);assert(rider.speed>0)
      if(j%3===0)probe(root,'drive',level)
    }
  }
  for(let j=0;j<1800&&abs(lean.rotation.z)<.1;j++)tick(3,.05)
  const yaw=root.rotation.y
  for(const [range,level] of [[3,'near'],[12,'mid'],[28,'far'],[3,'near']]){
    for(let j=0;j<8;j++){
      tick(range);assert(abs(lean.rotation.z)>.08,root.name+' failed to bank')
      probe(root,'turn',level)
    }
  }
  assert(abs(root.rotation.y-yaw)>.1)
  assert(rider.knockDown(t,1,{mode:'scooter',dx:1,dz:0,impactSpeed:9,range:3}))
  const model=root.getObjectByName('ShundeStudent').parent,hand=model.getObjectByName('HandsM')
  const [range,level]=index===2?[12,'mid']:index===6?[29,'far']:[3,'near']
  let separated=false
  for(let j=0;j<720&&rider.down;j++){
    tick(range)
    if(!rider.down)break
    assert(model.parent===root&&model.visible&&hand.visible)
    assert.equal(hand.morphTargetInfluences[hand.morphTargetDictionary.Handle],0,'Still gripping after ejection')
    separated||=lean.position.length()>.6
  }
  assert(separated&&!rider.down&&model.parent===lean,'Rider failed to return to the scooter')
  probe(root,'remount',level)
  for(let j=0;j<6;j++){
    tick(range);probe(root,'remount',level)
  }
  for(const [range,level] of [[3,'near'],[12,'mid'],[29,'far']]){
    tick(range);probe(root,'remount',level)
  }
}
console.table([...stats.values()].map(({key,hands,gap,depth,wraps})=>({key,hands,wraps,gapMm:gap*1000,depthMm:depth*1000})))
for(const row of stats.values()){
  assert(row.gap<.004&&row.depth<.003&&row.wraps===row.hands,JSON.stringify(row))
}
