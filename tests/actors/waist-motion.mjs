// Replay the player through real IK, wardrobe and arm tracks without changing game assets.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {mkdirSync,readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {student,prepareAvatar,gaitPhase} from '../../src/actors/player/people.js'
import {fields} from '../../src/actors/wardrobe/character-look.js'
import {gaitSpeeds} from '../../src/physics/movement/motion.js'

const out='local/test-output/phase2/waist',source='src/actors/assets/hero-toon.glb'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const hash=()=>digest(readFileSync(source))
const sha256=hash(),compare=process.argv.includes('--compare')
const fullIdle=process.argv.includes('--full-idle')
const commit='35a98b41ccef9db6f9ccf25fe485a7612d3b73ad'

async function historicalSkin(){
  const spec=`${commit}:${source}`
  const bytes=execFileSync('git',['--no-replace-objects','cat-file','blob',spec],{
    maxBuffer:128*1024*1024,windowsHide:true
  })
  assert.equal(bytes.toString('ascii',0,4),'glTF',`Expected a binary GLB at ${spec}`)
  const loader=new GLTFLoader().register(()=>({name:'WaistTest',loadTexture:async()=>new T.Texture()}))
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  return {scene,before:digest(bytes),baseline:spec}
}
const history=compare?await historicalSkin():null
mkdirSync(out,{recursive:true})
await prepareAvatar()
assert.equal(hash(),sha256,'Model changed during load')
const v=new T.Vector3()
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
const indices=o=>encode(Uint32Array.from(o.geometry.index.array))
function points(obj){
  const a=new Float32Array(3*obj.geometry.attributes.position.count)
  for(let i=0;i<a.length/3;i++)obj.getVertexPosition(i,v).applyMatrix4(obj.matrixWorld).toArray(a,i*3)
  return encode(a)
}

// The pose, morphs and vertices are current. Only the joint assignments and weights come from Git.
function reference(obj){
  const old=history.scene.getObjectByName(obj.name)
  assert(old?.isSkinnedMesh,`No historical skin for ${obj.name}`)
  const {position,skinIndex,skinWeight}=old.geometry.attributes
  const current=obj.geometry.attributes.position
  assert(position.count===current.count&&position.array.every((x,i)=>Math.abs(x-current.array[i])<1e-6),
    `${obj.name} vertex positions or order changed`)
  assert(old.geometry.index.count===obj.geometry.index.count&&
    old.geometry.index.array.every((x,i)=>x===obj.geometry.index.array[i]),`${obj.name} topology changed`)
  const remap=old.skeleton.bones.map((bone,i)=>{
    const j=obj.skeleton.bones.findIndex(b=>b.name===bone.name)
    assert(j>=0,`Missing current bone ${bone.name}`)
    assert(old.skeleton.boneInverses[i].elements.every((v,k)=>Math.abs(v-obj.skeleton.boneInverses[j].elements[k])<1e-5),
      `${obj.name} bind changed at ${bone.name}`)
    return j
  })
  assert.equal(new Set(remap).size,remap.length,'Ambiguous bone names')
  const geometry=obj.geometry.clone()
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(Uint16Array.from(skinIndex.array,i=>remap[i]),4))
  geometry.setAttribute('skinWeight',skinWeight.clone())
  const clone=obj.clone(false)
  clone.geometry=geometry
  return ()=>{
    clone.matrixWorld.copy(obj.matrixWorld)
    clone.bindMatrixInverse.copy(obj.bindMatrixInverse)
    clone.morphTargetInfluences=obj.morphTargetInfluences
    return points(clone)
  }
}

const args=['-b','-t','4','--factory-startup','--disable-autoexec','--python-exit-code','1','-P','tests/actors/waist-bvh.py']
const child=spawn(process.env.BLENDER||'E:/tools/blender/blender.exe',args,{stdio:['pipe','inherit','inherit'],windowsHide:true})
const closed=once(child,'close')
async function send(value){
  if(!child.stdin.write(JSON.stringify(value)+'\n'))await once(child.stdin,'drain')
}
try{
  await send({sha256,before:history?.before,baseline:history?.baseline,fullIdle,render:process.argv.includes('--render')})
  for(const sex of ['M','F']){
    const scene=new T.Scene(),hero=student(scene,0xfffbef,0x22475b,true),{root,avatar}=hero
    const look=root.getObjectByName('Portrait').userData
    look.setGender(sex==='F');Object.assign(look,fields,{bag:3})
    const [top,jeans,arms]=['Student','Jeans','Arms'].map(k=>avatar.model.getObjectByName(k+sex))
    const prevTop=compare&&reference(top),prevJeans=compare&&reference(jeans)
    await send({sex,indices:[top,jeans,arms].map(indices),rest:[top,jeans,arms].map(o=>encode(o.geometry.attributes.position.array))})
    function animate(time,phase,speed,opts){
      hero.animate(time,phase,speed,false,0,false,false,false,()=>0,opts)
      root.updateMatrixWorld(true)
    }
    async function sample(clip,i){
      assert(top.visible&&jeans.visible&&arms.visible)
      const hip=top.morphTargetInfluences[top.morphTargetDictionary.HipFlex]
      await send({clip,i,hip,points:[points(top),points(jeans),points(arms)],previous:compare?[prevTop(),prevJeans()]:null})
    }
    // These two frames match the run capture in garment-fit.mjs.
    hero.animate(0,0,0,false,0,false,false,false,null,{})
    top.skeleton.pose();root.updateMatrixWorld(true)
    await sample('capture',0)
    for(let i=1;i<=37;i++){
      animate(i/60,i*.21,5.38,{pose:null,support:{height:.45}})
      if(i===9||i===37)await sample('capture',i)
    }
    for(const [clip,speed] of [['idle',0],['walk',gaitSpeeds.walk],['run',gaitSpeeds.run],['sprint',gaitSpeeds.sprint]]){
      avatar.reset();root.position.setScalar(0)
      let phase=0
      const frames=speed?Math.ceil(2*Math.PI/gaitPhase(speed/60,speed)):360
      for(let i=0;i<60+frames;i++){
        root.position.z-=speed/60
        phase+=gaitPhase(speed/60,speed)
        animate(1+i/60,phase,speed,{forward:1})
        if(i>=60&&(speed||fullIdle||i%10===0))await sample(clip,i-60)
      }
    }
  }
}finally{
  child.stdin.end()
  const [code]=await closed
  assert.equal(code,0,'Blender waist checks failed')
}
assert.equal(hash(),sha256,'Model changed during test')
