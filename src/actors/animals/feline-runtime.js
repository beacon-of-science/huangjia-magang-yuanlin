import * as T from 'three'
import {actorBytes} from '../assets/actor-data.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'

let asset,pending
const {damp,clamp,smoothstep}=T.MathUtils
const names=['Walk','Trot','Run','Feed','Pet','Play','Curl','JumpUp','JumpDown']

async function load(){
  const url=new URL('../assets/felines.glb?inline',import.meta.url)
  const local=url.protocol==='file:'&&typeof process!=='undefined'
  const gltf=await new GLTFLoader().parseAsync(await actorBytes(url),'')
  const fur=gltf.scene.getObjectByName('Mantle'),face=gltf.scene.getObjectByName('Vibrissae')
  if(!fur?.isSkinnedMesh||!face?.isSkinnedMesh||!fur.geometry.attributes.color_7||names.some(n=>!gltf.animations.find(a=>a.name===n)))throw Error('Invalid feline rig')
  if(!local){
    const loader=new T.TextureLoader()
    const maps=await Promise.all([
      new URL('../assets/textiles/fur-base.webp?inline',import.meta.url),
      new URL('../assets/textiles/fur-normal.webp?inline',import.meta.url),
      new URL('../assets/textiles/fur-orm.webp?inline',import.meta.url)
    ].map(u=>loader.loadAsync(u.href)))
    for(const texture of maps){
      texture.flipY=false
      texture.wrapS=texture.wrapT=T.RepeatWrapping
    }
    const [map,normalMap,orm]=maps
    map.colorSpace=T.SRGBColorSpace
    Object.assign(fur.material,{map,normalMap,roughnessMap:orm,aoMap:orm,aoMapIntensity:.4,roughness:1})
    fur.material.normalScale.setScalar(.38)
    fur.material.color.setScalar(1.13)
    fur.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight+=diffuseColor.rgb*.19*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);\n#include <opaque_fragment>')
    }
  }
  asset={scene:gltf.scene,animations:gltf.animations}
  return asset.animations.map(c=>c.name)
}
export async function prepareCats(){
  if(!pending)pending=load().catch(error=>{pending=null;throw error})
  return pending
}
export const catsReady=()=>!!asset

// Share index, normal, UV and skin buffers. Only the colour binding differs.
function coatGeometry(source,id){
  const geo=new T.BufferGeometry()
  geo.setIndex(source.index)
  for(const [name,attribute] of Object.entries(source.attributes)){
    if(!name.startsWith('color'))geo.setAttribute(name,attribute)
  }
  geo.setAttribute('color',source.attributes[id?'color_'+id:'color'])
  return geo
}

export function felineRig(body,id){
  const model=clone(asset.scene),at=n=>model.getObjectByName(n)
  body.add(model)
  const coat=at('Mantle'),detail=at('Vibrissae')
  for(const m of [coat,detail]){
    m.geometry=coatGeometry(m.geometry,id)
    m.receiveShadow=true
    m.boundingSphere=new T.Sphere(new T.Vector3(0,.24,0),.89)
  }
  const head=at('Head'),mouth=new T.Object3D()
  at('Jaw').add(mouth);mouth.position.set(0,-.053,-.009)
  const eyes=[],ears=[],tail=[],legs=[]
  for(const side of ['L','R']){
    eyes.push({eye:at('Eye'+side),pupil:at('Pupil'+side),lid:at('Lid'+side)})
    ears.push(at('Ear'+side))
    for(const front of [true,false]){
      const key=(front?'Front':'Rear')+side
      legs.push({front,paw:at('Paw'+key),upper:at('Upper'+key),s:side==='L'?-1:1})
    }
  }
  for(let i=0;i<10;i++)tail.push(at('Tail0'+i))
  const mixer=new T.AnimationMixer(model),clips=new Map(asset.animations.map(clip=>[clip.name,clip]))
  const actions=new Map()
  let previous,blinkAt=1.5+.68*id,blinkStart=-1,phase=id*.271,clock=id*.37
  function pose(name,dt,t,speed,size,closed,light,progress,far){
    if(!actions.has(name)){
      const a=mixer.clipAction(clips.get(name))
      a.paused=true
      actions.set(name,a)
    }
    const current=actions.get(name)
    if(!current.isScheduled()){
      current.weight=previous?0:1
      current.play()
    }
    const stride=name==='Walk'?.406:name==='Trot'?.597:.895
    phase=(phase+dt*speed/(stride*size))%1
    clock+=dt
    const blend=previous?1-Math.exp(-dt*(speed>1?19:13)):1
    for(const [key,action] of actions){
      if(!action.isScheduled())continue
      action.weight+=((action===current?1:0)-action.weight)*blend
      if(action!==current&&action.weight<.0008){action.stop();continue}
      const clip=clips.get(key)
      if(key==='Walk'||key==='Trot'||key==='Run')action.time=phase*clip.duration
      else if(action===current&&progress!=null)action.time=clamp(progress,0,1)*clip.duration
      else if(!key.startsWith('Jump'))action.time=clock%clip.duration
    }
    previous=name
    mixer.update(0)
    model.userData.gaitPhase=phase
    detail.visible=!far
    coat.castShadow=!far
    if(t>blinkAt){blinkStart=t;blinkAt=t+2.4+Math.random()*4.7}
    const blink=Math.max(closed,1-smoothstep(Math.abs(t-blinkStart-.085),.014,.1))
    for(const {eye,pupil,lid} of eyes){
      eye.scale.z=Math.max(.001,1-blink)
      eye.scale.y=1-.95*blink
      pupil.scale.x=damp(pupil.scale.x,light,8,dt)
      lid.scale.setScalar(Math.max(.001,smoothstep(blink,.53,.98)))
    }
  }
  return {model,head,mouth,eyes,legs,ears,tail,pose}
}
