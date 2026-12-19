import * as T from 'three'
import {actorBytes} from '../assets/actor-data.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {part} from '../avatar/avatar-mesh.js'
import {boundary,contains,ground,heading,lanes,nearPath,segmentDistance,water,wet,wetlandTrails} from '../../world/map/layout.js'

const {sin,cos,atan2,hypot,PI}=Math
const {smoothstep:fade}=T.MathUtils
let source,loading

// Repaint the shared bind mesh once. The source's piebald pattern is baked into
// COLOR_0, so tinting the material alone would leave all the dark patches.
function yellowCattle(skin){
  const g=skin.geometry,{position:p,color:c,normal:n}=g.attributes
  const tint=new T.Color(),wheat=new T.Color(0xe6bd7f),ochre=new T.Color(0xb46d33),horn=new T.Color(0x4f3c2d)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),u=Math.abs(x),y=p.getY(i),z=p.getZ(i)
    if(y<.08||z<-.56||u>.094&&z>.79&&z<.91&&Math.abs(y-1.02)<.047)continue
    const crest=Math.exp(-((z-.26)**2/.041))*fade(y,.78,.96)
    p.setY(i,y+.052*crest)
    p.setX(i,x*(1+.075*fade(y,.4,.69)*(1-fade(z,.34,.66))))
    tint.copy(ochre).lerp(wheat,.12+.55*(1-fade(y,.18,.85))+.14*cos(z*5))
    if(z>.95&&y<.94)tint.set(y<.816?0xdeae7b:0x47372e)
    if(u>.155&&z>.6&&y>1.015)tint.set(z>.711?0xb66846:0x905024)
    if(y>1.125&&u<.155&&z<.78){
      const tip=fade(y,1.13,1.233)
      p.setX(i,x+Math.sign(x)*.06*tip);p.setZ(i,z-.036*tip)
      tint.set(0xc2a073).lerp(horn,tip)
    }
    tint.multiplyScalar(.91+.11*n.getY(i)+.035*sin(73*z+17*x))
    c.setXYZ(i,tint.r,tint.g,tint.b)
  }
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
  skin.material.name='YellowCattle'
}

export async function prepareHerd(){
  if(!loading)loading=(async()=>{
    const url=new URL('../assets/herd.glb?inline',import.meta.url)
    const asset=await new GLTFLoader().parseAsync(await actorBytes(url),'')
    for(const name of ['Calf','Lamb']){
      const skin=asset.scene.getObjectByName(name)
      if(!skin?.isSkinnedMesh||!skin.skeleton.getBoneByName('FLHoof'))throw Error('Invalid herd rig')
      if(name==='Calf')yellowCattle(skin)
      // Bounds cover the stretched grazing pose as well as the tucked legs.
      skin.boundingSphere=new T.Sphere(new T.Vector3(0,.55,.21),1.16)
    }
    const names=asset.animations.map(c=>c.name)
    for(const key of ['Idle','Walk','Look','Graze','LieDown','Rest'])if(!names.includes(key))throw Error('Missing '+key)
    source={scene:asset.scene,animations:asset.animations}
    return names
  })().catch(error=>{loading=null;throw error})
  return loading
}

const shade=new T.CircleGeometry(1,24).rotateX(-PI/2).scale(.41,1,.78)
const rgba=new Float32Array(shade.attributes.position.count*4)
rgba[3]=.34
shade.setAttribute('color',new T.BufferAttribute(rgba,4))
const shadeMaterial=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})

function grazer(scene,lamb,size,cx,cz,r,angle,seed,initial){
  const root=clone(source.scene),skin=root.getObjectByName(lamb?'Lamb':'Calf')
  root.getObjectByName(lamb?'Calf':'Lamb').removeFromParent()
  root.name=lamb?'Wetland_Lamb':'Wetland_Calf'
  root.scale.setScalar(size)
  skin.receiveShadow=true
  const shadow=new T.Mesh(shade,shadeMaterial)
  shadow.position.y=.006
  root.add(shadow)
  scene.add(root)
  const mixer=new T.AnimationMixer(root),actions={}
  for(const clip of source.animations){
    const action=mixer.clipAction(clip)
    action.paused=true;action.enabled=false;action.play()
    actions[clip.name]=action
  }
  // Each animal keeps a private clock and random stream when culled.
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const stride=.59*size,period=(lamb?.88:1.1)*(.94+.12*rand())
  const pos=root.position
  pos.set(cx-r*.71*sin(angle),ground(cx,cz)-.075,cz-r*.71*cos(angle))
  root.rotation.y=angle
  let current=initial,previous=initial,age=0,phase=rand()*3,oldPhase=phase,blend=0
  let duration=2.6+rand()*3,arc=0,from=angle,leg=0,travel=0,startX=pos.x,startZ=pos.z
  let last=null,poseDelay=0,feeding=null,hay
  function offer(t,player){
    if(feeding)return 0
    if(!hay){
      hay=part(root,'PastureHay',({line})=>{
        for(let i=0;i<25;i++){
          const x=.12*sin(i*7),z=.086*cos(i*11)
          line([0x698633,0xb5b151,0x5f932c][i%3],[x,.012,z],[x+.09*cos(i),.052+.053*sin(i)**2,z+.1*sin(i)],.009,.003)
        }
      })
      hay.name='PastureHay';hay.position.set(0,0,.60);hay.visible=false
    }
    const turn=atan2(player.x-pos.x,player.z-pos.z)-root.rotation.y
    const rise=current==='Rest'||current==='LieDown'
    feeding={t,initial:root.rotation.y,turn:atan2(sin(turn),cos(turn)),rise:rise?actions.LieDown.getClip().duration:0}
    change(rise?'Rise':'Look');poseDelay=0;last=t
    return feeding.rise+5
  }
  function cancel(){
    if(!feeding)return
    feeding=null;hay.visible=false;change('Look');poseDelay=0
  }
  function path(first){
    const a=first?angle:rand()*2*PI
    const radius=r*(.58+.35*rand())
    startX=pos.x;startZ=pos.z
    let dx=cx+sin(a)*radius-startX,dz=cz+cos(a)*radius-startZ
    if(hypot(dx,dz)<.4*size){dx=cx-sin(a)*radius-startX;dz=cz-cos(a)*radius-startZ}
    from=root.rotation.y
    const delta=atan2(dx,dz)-from
    arc=atan2(sin(delta),cos(delta))
    travel=hypot(dx,dz)
    leg=Math.abs(arc)/1.53
    duration=leg+travel/stride*period+.32
  }
  if(initial==='Walk')path(true)
  function change(next){
    previous=current;oldPhase=phase;current=next;age=phase=0
    blend=next==='Graze'||previous==='Graze'?.84:.32
    if(next==='Walk')path(false)
    else if(next==='Rest')duration=8+rand()*11
    else if(next==='LieDown'||next==='Rise')duration=actions.LieDown.getClip().duration
    else duration=next==='Graze'?3.6+rand()*5:1.45+rand()*2.8
  }
  function sample(mode,time,weight){
    const action=actions[mode==='Rise'?'LieDown':mode],length=action.getClip().duration
    action.enabled=true;action.setEffectiveWeight(weight)
    action.time=mode==='Rise'?Math.max(0,length-time):mode==='LieDown'?Math.min(time,length):time%length
  }
  function move(t,distance=0,night=0){
    const dt=last===null?0:Math.max(0,Math.min(.12,t-last))
    last=t;age+=dt
    if(feeding){
      const u=t-feeding.t-feeding.rise
      if(u>=5)cancel()
      else{
        const next=u<0?'Rise':u<1?'Look':u<4.35?'Graze':'Look'
        if(current!==next)change(next)
        root.rotation.y=feeding.initial+feeding.turn*fade(u,0,1)
        hay.visible=u>.8&&u<4.4
        hay.scale.setScalar(fade(u,.8,1.14)*(1-fade(u,2.2,4.4)))
      }
    }else if(age>=duration){
      const roll=rand()
      if(current==='Rest')change('Rise')
      else if(current==='LieDown')change('Rest')
      else if(current==='Rise')change('Look')
      else if(current==='Walk')change(roll<.73?'Graze':'Look')
      else if(current==='Graze')change(roll<.34?'Walk':roll<.61?'Idle':'Look')
      else change(roll<.14+.26*night?'LieDown':roll<.72?'Walk':'Graze')
    }
    if(current==='Walk'){
      const turn=fade(age,0,leg||.001),a=from+arc
      root.rotation.y=from+arc*turn
      // Integrate a trapezoidal speed profile. The clip advances by distance.
      const u=Math.max(0,age-leg),remain=duration-age
      const seconds=u<.32?u*u/.64:remain<.32?duration-leg-.32-remain*remain/.64:u-.16
      const d=Math.min(travel,seconds*stride/period)
      pos.x=startX+sin(a)*d;pos.z=startZ+cos(a)*d
      phase=(d+.19*Math.abs(arc)*turn)/stride*actions.Walk.getClip().duration
    }else phase+=dt
    poseDelay-=dt
    if(poseDelay>0&&distance>26)return
    poseDelay=distance>50?.095:.045
    skin.castShadow=distance<23
    for(const name in actions)actions[name].enabled=false
    const weight=blend?fade(age,0,blend):1
    if(weight<1)sample(previous,oldPhase,1-weight)
    sample(current,phase,weight)
    mixer.update(0)
  }
  move(0)
  function lead(distance,t){
    for(const key in actions)actions[key].enabled=false
    sample('Walk',distance/stride*actions.Walk.getClip().duration,1)
    mixer.update(0)
    skin.skeleton.getBoneByName('Head').rotateY(.06*sin(t*1.2+angle))
  }
  return {root,skin,species:lamb?'lamb':'calf',move,offer,cancel,lead,get feeding(){return !!feeding},
    get mode(){return current},get cycle(){return phase/actions.Walk.getClip().duration}}
}

export function ledCattle(group){
  if(!source)return null
  return [1.17,1.09].map((size,i)=>grazer(group,false,size,0,0,0,i,641+i,'Idle'))
}

export function herdView(){
  const east=wetlandTrails.find(l=>l.points[0][0]<0)
  const [u,z]=east.points.reduce((best,p)=>Math.abs(p[1]+649.14)<Math.abs(best[1]+649.14)?p:best)
  const x=u+east.width*.32
  return {x,z,yaw:heading([x,z],[-200,-649.38]),pitch:.171}
}

export function wetlandHerd(scene){
  if(!source){
    const animals=[]
    let ready
    prepareHerd().then(()=>{
      ready=wetlandHerd(scene)
      animals.push(...ready.animals)
    }).catch(error=>console.error('Wetland herd:',error))
    return {animals,update:(t,state)=>ready?.update(t,state),focus:herdView,
      nearest:p=>ready?.nearest(p)??null,feed:(...args)=>ready?.feed(...args)??0,cancel:a=>ready?.cancel(a)}
  }
  const sites=[
    [false,1.04,-201.16,-650.35,.94,1.07,132,'Walk'],
    [true,.71,-198.77,-648.59,.69,1.96,781,'Graze'],
    [false,.94,-205.78,-645.41,1.34,2.11,412,'Look'],
    [true,.64,-204.1,-648.8,.81,.4,329,'Walk'],
    [true,.69,-205.2,-652.3,1.04,.89,219,'Rest']
  ]
  const animals=sites.filter(([,size,x,z,r])=>{
    const reach=r+size*1.16
    const clear=ring=>ring.every((a,i)=>segmentDistance(x,z,a,ring[(i+1)%ring.length])>reach)
    return contains(boundary,x,z)&&clear(boundary)&&!wet(x,z)&&water.every(w=>clear(w.ring))&&
      !lanes.some(l=>nearPath(l,x,z,reach))
  }).map(site=>grazer(scene,...site))
  function distance(animal,pos){
    const p=animal.root.position
    return Math.hypot(p.x-pos.x,p.z-pos.z,p.y-(pos.y??0))
  }
  function nearest(pos){
    let best=2.65,found=null
    for(const animal of animals){
      if(!animal.root.visible||animal.feeding)continue
      const d=distance(animal,pos)
      if(d<best){best=d;found=animal}
    }
    return found
  }
  function feed(animal,t,pos){
    if(!animals.includes(animal)||!animal.root.visible||!pos||!Number.isFinite(t)||!(distance(animal,pos)<2.65))return 0
    return animal.offer(t,pos)
  }
  function update(t,state){
    const eye=state.crowdFocus||state.pos
    for(const animal of animals){
      const p=animal.root.position,d=eye?hypot(eye.x-p.x,eye.z-p.z):0
      animal.root.visible=d<68+12*(state.quality??2)
      if(animal.feeding&&(!animal.root.visible||state.inside||state.pos&&distance(animal,state.pos)>5))animal.cancel()
      if(animal.root.visible&&!state.paused)animal.move(t,d,state.night)
    }
  }
  return {animals,update,focus:herdView,nearest,feed,cancel:animal=>{if(animals.includes(animal))animal.cancel()}}
}
