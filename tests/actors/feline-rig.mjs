import assert from 'node:assert/strict'
import {writeFileSync,statSync,mkdirSync} from 'node:fs'
import * as T from 'three'
import {prepareCats,campusCats,homes,nameCat} from '../../src/actors/animals/campus-cats.js'

const out='local/renders/actors/cats/'
mkdirSync(out,{recursive:true})
const bytes=statSync('src/actors/assets/felines.glb').size
const maps=['base','normal','orm'].map(n=>statSync('src/actors/assets/textiles/fur-'+n+'.webp').size)
const scripts=['campus-cats','feline-runtime','feline-behavior'].reduce((s,n)=>s+statSync('src/actors/animals/'+n+'.js').size,0)
const embedded=[bytes,...maps].reduce((s,n)=>s+4*Math.ceil(n/3),scripts)
assert(embedded<8e6)
const clips=await prepareCats()
assert.equal(clips.length,23)
assert.equal(await prepareCats(),clips)
const result={bytes,maps,estimatedBase64PlusSourceBytes:embedded,clips}
const colony=campusCats(new T.Scene()),{cats}=colony
assert.equal(cats.length,8)
const skins=new Set(),source=cats[0].model.getObjectByName('Mantle')
const face=cats[0].model.getObjectByName('Vibrissae')
result.triangles=(source.geometry.index.count+face.geometry.index.count)/3
result.bones=source.skeleton.bones.length
assert(result.triangles>=20000&&result.triangles<=40000)
assert.equal(result.bones,41)
const point=new T.Vector3()
const mm=n=>Math.round(n*1e5)/100
const world=o=>o.getWorldPosition(new T.Vector3())
let low=1,high=0,maxOffset=0
const bowl=cats[0].root.parent.getObjectByName('Bowl')
for(const c of cats){
  const mantle=c.model.getObjectByName('Mantle'),h=homes[c.id]
  assert.equal(c.home,h);assert.equal(c.name,h.name)
  assert.equal(c.legs.length,4);assert.equal(c.tail.length,10)
  assert.equal(mantle.geometry.attributes.position,source.geometry.attributes.position)
  skins.add(mantle.geometry.attributes.color.array.join(','))
  assert(nameCat(c,'<x>'));assert.equal(c.name,h.name)
  const state={pos:colony.focus(c),hour:8,pet:c}
  let t=10*c.id
  assert.equal(colony.interact(c,'feed',t),5.2)
  for(let i=0;i<320;i++){
    colony.update(t+i/60,state)
    if(i>80&&i<259){
      assert(bowl.visible&&bowl.parent===c.root)
      const pos=bowl.worldToLocal(world(c.mouth))
      low=Math.min(low,pos.y);high=Math.max(high,pos.y)
      maxOffset=Math.max(maxOffset,Math.hypot(pos.x,pos.z))
    }
  }
  assert(!bowl.visible&&!c.action)
  for(const [key,duration] of [['pet',3.6],['play',4.2],['call',2.8]]){
    assert.equal(colony.interact(c,key,t+6),duration)
    colony.update(t+6.5,state);assert.equal(c.action,key)
    colony.cancel(c);assert.equal(c.action,null)
  }
}
result.coats=skins.size
assert.equal(skins.size,8)
result.feedingMm={low:mm(low),high:mm(high),maxOffset:mm(maxOffset)}
assert(low>.05&&high<.11&&maxOffset<.085,JSON.stringify(result.feedingMm))
const rig=cats[0]
rig.root.scale.setScalar(1);rig.root.rotation.y=0;rig.root.position.set(0,0,0)
result.lowestBodyMm={}
for(const name of clips){
  let floor=1
  for(let i=0;i<=24;i++){
    rig.pose(name,1,i,.55,1,0,1,i/24,false)
    rig.root.updateMatrixWorld(true)
    for(let j=0;j<source.geometry.attributes.position.count;j++){
      source.getVertexPosition(j,point)
      floor=Math.min(floor,point.y)
    }
  }
  result.lowestBodyMm[name]=mm(floor)
}
result.stance={}
for(const [name,speed,duty,lag] of [['Walk',.52,.61,.23],['Trot',1.18,.42,.49],['Run',2.62,.275,.43]]){
  let max=0,sum=0,n=0
  const starts=new Map()
  for(let i=0;i<480;i++){
    const dt=1/120
    rig.pose(name,dt,i*dt,speed,1,0,1,null,false)
    rig.root.position.z+=speed*dt
    rig.root.updateMatrixWorld(true)
    if(i<120)continue
    for(const leg of rig.legs){
      const f=(rig.model.userData.gaitPhase-(leg.front?lag:0)-(leg.s<0?0:name==='Run'?.12:.5)+2)%1
      if(f<.02||f>duty-.02){starts.delete(leg);continue}
      const p=world(leg.paw)
      if(!starts.has(leg))starts.set(leg,p)
      const slip=p.distanceTo(starts.get(leg))
      max=Math.max(max,slip);sum+=slip;n++
    }
  }
  assert(n>50)
  result.stance[name]={samples:n,metresPerSecond:speed,maxSlipMm:mm(max),meanSlipMm:mm(sum/n)}
}
const roaming=campusCats(new T.Scene()),observed=new Set()
let seed=8192
const rng=Math.random
Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
try{
  for(const c of roaming.cats){
    const h=c.home,st={hour:8,speed:0,pos:{x:h.x+6,z:h.z}},base=c.id*100
    for(let i=0;i<1200;i++){
      if(i===900)st.hour=12
      if(i===1120)st.raining=true
      if(i===1180){st.hour=9;st.raining=false;st.speed=5;st.pos.x=h.x+.5}
      roaming.update(base+i/20,st)
      observed.add(c.behavior)
      assert(Math.hypot(c.anchor.x-h.x,c.anchor.z-h.z)<=h.range+.001)
      assert(Number.isFinite(c.root.rotation.y))
      if(i===1119)assert(c.sleep>.95,h.name+' noon')
      if(i===1179)assert.equal(c.behavior,'shelter')
      if(i===1180)assert.equal(c.behavior,'flee')
    }
  }
}finally{Math.random=rng}
const perch=campusCats(new T.Scene()),song=perch.cats[4],home=song.home
const visitor={hour:9,speed:0,pos:{x:home.x-5,z:home.z}}
for(let i=0;i<=65;i++)perch.update(i/60,visitor)
assert.equal(song.anchor.y,.5445)
visitor.pos.x=home.x-.8
for(let i=66;i<=86;i++)perch.update(i/60,visitor)
perch.interact(song,'pet',1.44);visitor.pet=song
for(let i=87;i<=130;i++)perch.update(i/60,visitor)
assert.equal(song.anchor.y,home.y)
assert(!song.flight&&song.action==='pet')
result.benchInteraction=true
result.observed=[...observed]
for(const key of ['walk','jump','chase','nap','shelter','flee'])assert(observed.has(key))
console.log(result)
assert(Object.values(result.stance).every(r=>r.maxSlipMm<3))
assert(Object.values(result.lowestBodyMm).every(y=>y>=-4))
writeFileSync(out+'verification.json',JSON.stringify(result,null,2)+'\n')
