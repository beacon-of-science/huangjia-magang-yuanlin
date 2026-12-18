import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createElement,X,ArrowUpFromLine} from 'lucide'
import nightWindow from '../../world/interiors/residence-night.glb?url&inline'
import {walkable,ground,insideBlock,footprints} from '../../world/map/layout.js'
import {Capsule} from 'three/addons/math/Capsule.js'

export const closedLibrary=(site,hour)=>site?.type==='library'&&(hour<8||hour>=22)
export async function nightEntries(scene,sites,world){
  const {scene:model}=await new GLTFLoader().loadAsync(nightWindow)
  const floor=new T.Group(),windows=new Map()
  floor.visible=false;scene.add(floor)
  const small=new T.Group()
  for(const obj of model.children)if(/^(SlidingPanel|FixedPanel|Track|Sill|Jamb|Canopy|Light_strip)/.test(obj.name))small.add(obj.clone())
  const capsule=new Capsule(new T.Vector3(),new T.Vector3(),.41)
  for(const site of sites.filter(s=>s.type==='dorm')){
    // Select an exterior wall with a clear landing beside the entrance passage.
    const {point,yaw}=site.passage||site,c=Math.cos(yaw),s=Math.sin(yaw)
    let best=null
    for(const u of [6,-6,8,-8,10,-10,12,-12,15,-15,18,-18,21,-21]){
      const a=point[0]+c*u,b=point[1]+s*u
      if(!insideBlock(site.block,a+s*.48,b-c*.48))continue
      const x=a-s*1.95,z=b+c*1.95,y=ground(x,z)
      if(!walkable(x,z)||footprints.some(block=>insideBlock(block,x,z)))continue
      capsule.start.set(x,y+.42,z);capsule.end.set(x,y+1.43,z)
      if(world.capsuleIntersect(capsule))continue
      const score=Math.hypot(x-site.x,z-site.z)
      if(!best||best.score>score)best={a,b,x,z,yaw,score}
    }
    if(!best)throw new Error('No free dorm window: '+site.id)
    const window=small.clone();window.name='LateEntry_'+site.id
    window.position.set(best.a-s*.16,0,best.b+c*.16);window.rotation.y=-yaw
    floor.add(window);windows.set(site.id,{...best,site,name:site.name+' · 夜归窗'})
  }
  return {windows,floor,model}
}

export function windowSession({hero,camera,finish,chime},model,site,enter){
  const scene=new T.Scene(),sash=model.getObjectByName('SlidingPanel'),left=sash.position.x
  scene.background=new T.Color(0x172539)
  const lamp=new T.PointLight(0xffd496,6,5);lamp.position.set(-.45,2.43,.57)
  const sky=new T.DirectionalLight(0xc4dfff,1.4);sky.position.set(3,4,5)
  const parent=hero.root.parent
  scene.add(model,hero.root,sky,lamp,new T.HemisphereLight(0xc2dafe,0x73675d,1.05))
  const bar=document.createElement('div');bar.id='nightEntry'
  bar.innerHTML=`<b>${site.name} · 夜归</b><button class="glass" id="vault"></button><button class="glass" title="离开" aria-label="离开"></button>`
  document.body.append(bar)
  const [action,exit]=bar.querySelectorAll('button')
  action.append(createElement(ArrowUpFromLine),'推窗');exit.append(createElement(X))
  let phase=0,age=0
  function press(){
    if(phase!==0&&phase!==2)return
    phase++;age=0;action.disabled=true;chime(385,.16,.06,595)
  }
  action.onclick=press;exit.onclick=finish
  const ease=T.MathUtils.smoothstep
  function update(t,dt){
    age+=dt
    if(phase===1){
      sash.position.x=left+ease(age,0,.65)*1.1
      if(age>.65){phase=2;action.disabled=false;action.lastChild.textContent='翻进宿舍'}
    }
    const p=phase===3?Math.min(1,age/1.8):0
    const up=ease(p,0,.32)-ease(p,.68,1),cross=ease(p,.22,.82)
    const {root}=hero;root.visible=true;root.rotation.y=0
    root.position.set(-.56,.88*up,1.03-.42*ease(phase===0?0:phase===1?age:1,0,.6)-1.38*cross)
    hero.animate(t,0,0,false,up)
    const torso=root.getObjectByName('Torso')
    torso.rotation.x-=up*.85
    for(const [side,sign] of [['Left',-1],['Right',1]]){
      root.getObjectByName(side+'Shoulder').rotation.x+=phase===1?1.56:up*1.27
      root.getObjectByName(side+'Hip').rotation.x+=up*(.79+sign*.44)
    }
    const fov=camera.aspect<.8?61:42
    if(fov!==camera.fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.position.set(1.07,1.75,Math.max(4.55,2.8/camera.aspect));camera.lookAt(-.26,1.28,0)
    if(p===1){finish();enter()}
  }
  function dispose(){sash.position.x=left;parent.add(hero.root);bar.remove();model.removeFromParent()}
  return {scene,press,update,dispose}
}
