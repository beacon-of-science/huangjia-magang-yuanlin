import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {footwork} from './avatar-gait.js'

const {clamp,damp,smoothstep,euclideanModulo}=T.MathUtils
// Caller places the avatar root at waterLevel - swimRootDepth (+ surface bob).
export const swimRootDepth=1.23
let source,loading

// Vite rewrites this literal URL to embedded data for the single-file game.
// Keep loading explicit so tools that only export the rider need no GLB.
export async function prepareAvatar(){
  if(!loading)loading=(async()=>{
    const url=new URL('./avatar-campus.glb?inline',import.meta.url)
    const bytes=url.protocol==='file:'&&typeof process!=='undefined'
      ?await process.getBuiltinModule('node:fs').promises.readFile(url)
      :new Uint8Array(await (await fetch(url)).arrayBuffer())
    const asset=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
    if(!asset.scene.getObjectByName('StudentM')?.isSkinnedMesh||!asset.animations.some(a=>a.name==='Walk')){
      throw Error('Invalid campus avatar asset')
    }
    source=asset
    return asset.animations.map(c=>c.name)
  })()
  return loading
}

export const avatarReady=()=>!!source

function uniform(mesh){
  // Preserve the wardrobe's existing vertex-colour contract without mutating
  // another player's mesh or tinting the shoes and the whites of the eyes.
  mesh.geometry=mesh.geometry.clone()
  const colors=mesh.geometry.attributes.color,cloth=[],c=new T.Color()
  for(let i=0;i<colors.count;i++)if(c.fromBufferAttribute(colors,i).getHex()===0xfffbef)cloth.push(i)
  let last=0xfffbef
  return hex=>{
    if(last===hex)return
    last=hex;c.setHex(hex)
    for(const i of cloth)colors.setXYZ(i,c.r,c.g,c.b)
    colors.needsUpdate=true
  }
}

export function animatedStudent(root,frame,rig,shirt){
  if(!source)return null
  const model=clone(source.scene),at=name=>model.getObjectByName(name)
  model.name='CampusAvatar';model.visible=false;model.animations=source.animations
  const male=at('StudentM'),female=at('StudentF'),pelvis=at('Pelvis'),chest=at('Chest'),head=at('Skull')
  const foot=footwork(root,at),mixer=new T.AnimationMixer(model)
  const paintM=uniform(male),paintF=uniform(female),color=new T.Color()
  const colors=rig.body.children.find(o=>o.isMesh).geometry.attributes.color
  let index=0
  while(index<colors.count&&color.fromBufferAttribute(colors,index).getHex()!==shirt)index++
  male.castShadow=female.castShadow=true
  male.receiveShadow=female.receiveShadow=true
  root.add(model)
  const actions=new Map()
  for(const clip of source.animations){
    const action=mixer.clipAction(clip)
    action.paused=true;action.enabled=false;action.play()
    actions.set(clip.name,action)
  }
  // The mixer skips unchanged tracks. Restore the sampled pose before solving
  // new contacts, including frames where the gait clock is held still.
  const saved=[]
  model.traverse(o=>{if(o.isBone)saved.push([o,o.quaternion.clone()])})
  const savedPosition=pelvis.position.clone()
  let last=null,speedBefore=0,yaw=0,turn=0,move=0,stepTime=0,direction=1,side=0
  let airTime=0,landTime=1,wasAir=false,drive=0,swimming=false,swimClock=0
  function reset(){
    if(last===null)return
    frame.visible=true;model.visible=false;last=null;foot.reset()
  }
  function sample(name,weight,phase){
    if(weight<.00001)return
    const action=actions.get(name)
    action.enabled=true;action.setEffectiveWeight(weight)
    action.time=clamp(phase,0,.999999)*action.getClip().duration
  }
  function update(t,phase,speed,lift,floor,options){
    const {swim=false,forward=1,lateral=0,vertical=0}=options
    if(last!==null&&(t<last||t-last>.3||!!swim!==swimming))reset()
    const dt=last===null?0:t-last,active=smoothstep(speed,.03,.65)
    const delta=root.rotation.y-yaw,angle=Math.atan2(Math.sin(delta),Math.cos(delta))
    const norm=Math.hypot(forward,lateral)||1
    if(last===null){
      move=active;turn=drive=airTime=0;landTime=1;wasAir=false
      side=lateral/norm;direction=forward/norm;stepTime=1
    }else if(dt>0){
      const accel=(speed-speedBefore)/dt
      drive=damp(drive,clamp(accel/10,-1,1),10,dt)
      turn=damp(turn,clamp(angle/(dt*3.5),-1,1),9,dt)
      move=damp(move,active,speed>.1?13:9,dt)
      if(active){side=damp(side,lateral/norm,13,dt);direction=damp(direction,forward/norm,13,dt)}
      if(speedBefore<.12&&speed>=.12||speedBefore>.25&&speed<=.25)stepTime=0
      stepTime+=dt
    }
    last=t;speedBefore=speed;yaw=root.rotation.y;swimming=!!swim
    const isFemale=rig.female,scale=isFemale?.958:1
    model.visible=true;frame.visible=false;model.scale.setScalar(scale)
    male.visible=!isFemale;female.visible=isFemale
    const hex=index<colors.count?color.fromBufferAttribute(colors,index).getHex():shirt
    if(isFemale)paintF(hex);else paintM(hex)
    const skin=isFemale?female:male
    skin.morphTargetInfluences[0]=rig.face.morphTargetInfluences[0]
    for(const [bone,rotation] of saved)bone.quaternion.copy(rotation)
    pelvis.position.copy(savedPosition)
    for(const action of actions.values())action.enabled=false
    const u=euclideanModulo(phase/(2*Math.PI),1)
    let stairs=false,air=0
    if(swim){
      swimClock+=dt*(.46+.22*speed)
      sample('Swim',1,swimClock%1)
      model.position.y=swimRootDepth-.803*scale
    }else{
      model.position.y=0
      if(lift>0){airTime+=dt;landTime=1}
      else{landTime=wasAir?0:landTime+dt;airTime=0}
      wasAir=lift>0
      air=smoothstep(lift,0,.28)
      const land=landTime<.4?Math.sin(Math.PI*landTime/.4):0
      const start=stepTime<.44?Math.sin(Math.PI*stepTime/.44)*.42:0
      const bend=Math.abs(turn)*.29
      const base=(1-air)*(1-land),gait=base*(1-start)*(1-bend)
      sample('Jump',air,clamp(airTime/.76,.17,.84))
      sample('Land',land,landTime/.4)
      sample(active?'Walk Start':'Walk Stop',base*start,stepTime/.44)
      sample('Turn',base*(1-start)*bend,.5)
      sample('Idle',gait*(1-move),t/6%1)
      const walk=gait*move
      const p=root.position,s=(Math.sin(yaw)*direction-Math.cos(yaw)*side)*.39
      const c=(Math.cos(yaw)*direction+Math.sin(yaw)*side)*.39
      const rise=floor?floor(p.x-s,p.z-c)-floor(p.x+s,p.z+c):0
      stairs=Math.abs(rise)>.045
      if(stairs)sample(rise>0?'Stairs Up':'Stairs Down',walk,u)
      else if(Math.abs(side)>.68)sample(side<0?'Strafe Left':'Strafe Right',walk,u)
      else if(direction<-.35)sample('Backward',walk,u)
      else{
        const jog=smoothstep(speed,1.96,3.02),run=smoothstep(speed,3.02,4.5),sprint=smoothstep(speed,4.5,6.2)
        sample('Walk',walk*(1-jog),u);sample('Jog',walk*(jog-run),u)
        sample('Run',walk*(run-sprint),u);sample('Sprint',walk*sprint,u)
      }
    }
    mixer.update(0)
    for(const [bone,rotation] of saved)rotation.copy(bone.quaternion)
    savedPosition.copy(pelvis.position)
    if(!swim){
      chest.rotateZ(turn*(.06+.12*smoothstep(speed,1.7,5)))
      chest.rotateX(-.073*drive)
      head.rotateY(.26*turn);head.rotateZ(-.07*turn)
      if(isFemale){pelvis.rotateY(.022*move*Math.cos(phase));chest.rotateX(.022*move)}
      if(lift>0)pelvis.position.y-=.048*smoothstep(vertical,0,4)
      if(air===1)foot.reset()
      else foot.update(phase,speed,scale,move,floor,stairs,direction,side,dt,air)
    }
  }
  return {model,mixer,feet:foot.feet,update,reset}
}
