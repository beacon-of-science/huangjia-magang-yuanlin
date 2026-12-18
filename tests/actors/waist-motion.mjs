// Replay the player through real IK, wardrobe and arm tracks without changing game assets.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {mkdirSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {student,prepareAvatar,gaitPhase} from '../../src/actors/player/people.js'
import {fields} from '../../src/actors/wardrobe/character-look.js'
import {gaitSpeeds} from '../../src/physics/movement/motion.js'

const out='local/test-output/phase2/waist',source='src/actors/assets/hero-toon.glb'
const hash=()=>createHash('sha256').update(readFileSync(source)).digest('hex')
const sha256=hash(),compare=process.argv.includes('--compare')
const delta=compare?JSON.parse(gunzipSync(readFileSync(`${out}/previous/weights-delta.json.gz`))):null
if(compare)assert.equal(delta.after,sha256,'Historical comparison requires the exact post-fix model')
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

// Restore only the changed skin entries on private geometry. Both variants share the exact same pose.
function reference(obj){
  const geometry=obj.geometry.clone(),{skinIndex,skinWeight}=geometry.attributes
  for(const [i,old,current] of delta.meshes[obj.name]){
    const prev=Buffer.from(old,'base64'),live=Buffer.from(current,'base64')
    for(let k=0;k<4;k++){
      assert.equal(skinIndex.array[i*4+k],live.readUInt32LE(k*4))
      assert.equal(skinWeight.array[i*4+k],live.readFloatLE(16+k*4))
      skinIndex.array[i*4+k]=prev.readUInt32LE(k*4)
      skinWeight.array[i*4+k]=prev.readFloatLE(16+k*4)
    }
  }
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
  await send({sha256,before:delta?.before,render:process.argv.includes('--render')})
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
        if(i>=60&&(speed||i%10===0))await sample(clip,i-60)
      }
    }
  }
}finally{
  child.stdin.end()
  const [code]=await closed
  assert.equal(code,0,'Blender waist checks failed')
}
assert.equal(hash(),sha256,'Model changed during test')
