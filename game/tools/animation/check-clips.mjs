// Offline read-only check against the real hero skeleton. No GLB merge or runtime changes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {AnimationMixer,LoopOnce,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const fixture=process.argv.includes('--fixture')
const dir='../local/mixamo/converted'+(fixture?'/non-mixamo':'')
const out='local/test-output/animation/'+(fixture?'non-mixamo':'fbx')
const loader=new GLTFLoader().register(()=>({name:'NoTextures',loadTexture:async()=>null}))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const load=bytes=>loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const current='src/actors/assets/hero-toon.glb'
const bytes=readFileSync(existsSync(current)?current:'src/hero-toon.glb'),hero=await load(bytes)
const packing=existsSync(`${dir}/packing.json`)?JSON.parse(readFileSync(`${dir}/packing.json`)):null
const bones=hero.scene.getObjectByName('StudentM').skeleton.bones
const results=[]
for(const name of ['Idle','Walk','Run']){
  const data=readFileSync(`${dir}/${name}.glb`),asset=await load(data),json=asset.parser.json
  const record=JSON.parse(readFileSync(`${dir}/${name}.json`,'utf8'))
  assert.equal(record.blenderAction.file,`${name}.blend`)
  assert.equal(record.blenderAction.sha256,hash(readFileSync(`${dir}/${name}.blend`)))
  assert.equal(record.blenderAction.frames,record.keys)
  assert(record.blenderAction.maxPositionErrorM<1e-5&&record.blenderAction.maxRotationErrorRad<1e-4)
  assert.equal(record.sha256,hash(data))
  if(record.targetSha256!==hash(bytes)){
    assert.equal(packing?.sha256,hash(bytes),'Unrelated installed character')
    assert.equal(packing.base,record.targetSha256)
    assert.equal(packing.changes.find(c=>c.name===name)?.source,record.sha256)
  }
  assert.equal(json.animations[0].extras.origin.startsWith('NON-MIXAMO'),fixture)
  assert.equal(json.animations[0].extras.sourceSha256,hash(readFileSync(`../local/mixamo/${fixture?'non-mixamo':'animations'}/${name}.fbx`)))
  assert.equal(json.animations[0].extras.referenceSha256,hash(readFileSync(`../local/mixamo/${fixture?'non-mixamo':'characters'}/TPose.fbx`)))
  assert(!json.meshes&&!json.skins&&!json.images&&!json.materials)
  assert.deepEqual(json.nodes.map(n=>n.name),bones.map(b=>b.name))
  for(const b of bones){
    const node=asset.scene.getObjectByName(b.name)
    if(b.parent.isBone)assert.equal(node.parent.name,b.parent.name)
    assert(node.position.distanceTo(b.position)<1e-5)
    assert(node.quaternion.clone().normalize().angleTo(b.quaternion.clone().normalize())<1e-5)
    assert(node.scale.distanceTo(b.scale)<1e-5)
  }
  assert.equal(asset.animations.length,1)
  const clip=asset.animations[0],ref=hero.animations.find(a=>a.name===name)
  assert.equal(clip.name,name)
  assert(clip.validate()&&clip.duration>0)
  assert.deepEqual(clip.tracks.map(t=>t.name).sort(),ref.tracks.map(t=>t.name).sort())
  let maxSeam=0,maxStep=0
  for(const t of clip.tracks){
    const a=t.values,n=t.getValueSize(),q=n===4
    assert(t.name==='Pelvis.position'||(t.name.endsWith('.quaternion')&&q))
    assert(t.times.length===record.keys&&t.times[0]===0&&t.times.at(-1)===clip.duration)
    assert(t.times.every((v,i)=>Number.isFinite(v)&&(!i||v>t.times[i-1]))&&a.every(Number.isFinite))
    for(let i=0;i<a.length;i+=n){
      if(!q)continue
      assert(Math.abs(Math.hypot(...a.subarray(i,i+n))-1)<1e-5)
      if(i){
        const dot=a.subarray(i,i+n).reduce((s,v,j)=>s+v*a[i+j-n],0)
        assert(dot>=0,`Quaternion sign jump in ${t.name}`)
        maxStep=Math.max(maxStep,2*Math.acos(Math.min(1,dot)))
      }
    }
    const sign=q&&a.slice(0,n).reduce((s,v,j)=>s+v*a[a.length-n+j],0)<0?-1:1
    for(let i=0;i<n;i++)maxSeam=Math.max(maxSeam,Math.abs(a[i]-sign*a[a.length-n+i]))
  }
  assert(maxSeam<1e-5&&maxStep<Math.PI/2)
  const mixer=new AnimationMixer(hero.scene),action=mixer.clipAction(clip)
  action.setLoop(LoopOnce,1).play()
  action.clampWhenFinished=true
  const ankle=side=>hero.scene.getObjectByName(side+'Ankle').getWorldPosition(new Vector3()).z
  const lead=[]
  for(let i=0;i<=60;i++){
    mixer.setTime(i*clip.duration/60)
    hero.scene.updateMatrixWorld(true)
    for(const b of bones)assert(b.matrixWorld.elements.every(Number.isFinite))
    lead.push(ankle('L')-ankle('R'))
  }
  if(name!=='Idle')assert(lead[0]>.10&&lead[30]<-.10)
  mixer.stopAllAction()
  results.push({name,origin:record.origin,tracks:clip.tracks.length,seconds:clip.duration,maxSeam,
    maxStepDegrees:maxStep*180/Math.PI,lead:[Math.min(...lead),Math.max(...lead)]})
}
mkdirSync(out,{recursive:true})
writeFileSync(`${out}/clips.json`,JSON.stringify(results,null,2)+'\n')
console.log(results)
