import './style.css'
import * as T from 'three'
import { Capsule } from 'three/addons/math/Capsule.js'
import { kit,vec } from './draw.js'
import { architecture } from './architecture.js'
import { atmosphere } from './sky.js'
import { garden } from './garden.js'
import { ground,places,dock,sites,viewpoint,fieldViews,fieldView } from './places.js'
import {walkable,canRow,mooring,gateway,hong,tower,nearPath} from './layout.js'
import {campusLife} from './life.js'
import {crankAngle} from './cycling.js'
import {applyOcclusion} from './static-mesh.js'
import {setWind} from './courts.js'
import courtyardShadows from './chunfeng-ao.json'
import {survey} from './survey.js'
import { interior } from './interior.js'
import { rowingBoat } from './boat.js'
import { student } from './people.js'
import { interfaceFor } from './ui.js'

const canvas=document.querySelector('#scene'),load=document.querySelector('#load')
const small=matchMedia('(pointer:coarse)').matches
const clamp=T.MathUtils.clamp, pi=Math.PI
async function boot(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.075,330)
  const sky=atmosphere(scene,small),k=kit(scene)
  await architecture(k)
  const trees=garden(k),boatUpdate=rowingBoat(scene,k),world=k.finish()
  applyOcclusion(scene,courtyardShadows)
  const nationalFlag=scene.getObjectByName('Administration_FiveStars')
  const hero=student(scene,0xfffbef,0x22475b,true)
  const host=student(scene,0x74aaa6,0x335964)
  host.root.removeFromParent()
  const crowd=campusLife(scene)
  let records=[]
  try{records=JSON.parse(localStorage.getItem('smu:places')||'[]').filter(id=>places[id])}catch{}
  const pos=hero.root.position,vel=vec(0,0,0),dir=vec(0,0,0),ray=new T.Ray()
  const state={pos,bike:false,sideView:false,run:false,paused:false,visited:new Set(records),target:null,yaw:0,lookout:false,
    hour:10.5,weather:0,night:0,boat:false,inside:null,near:null,first:false,aerial:false}
  const capsule=new Capsule(vec(0,0,0),vec(0,0,0),.335),keys=new Set(),stick=document.querySelector('#stick')
  let pitch=0,camDist=5.5,t=0,phase=0,vertical=0,lift=0,heading=0,joyX=0,joyZ=0,dusk=0
  let prev=performance.now(),drag,controlId,lastHud=-1,cycleDistance=0
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.fov=camera.aspect<.83?68:54;camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,small?1.42:1.65,Math.sqrt(2400000/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  function clear(){
    keys.clear();joyX=joyZ=0;drag=controlId=null;stick.firstElementChild.style.transform='';vel.setScalar(0)
  }
  function outdoors(){
    if(state.aerial)bird.toggle(false)
    if(state.inside){
      scene.add(hero.root);host.root.removeFromParent();state.inside.dispose();state.inside=null
    }
    state.near=null;state.boat=false;state.lookout=false;state.vista=null;state.field=null;state.route=null
  }
  function enter(site,room='',floor=1){
    const parent=state.inside?.room
    outdoors();clear();state.bike=false;state.target=null;heading=state.yaw=0;camDist=4;pitch=.065;lift=vertical=0
    if(site.type==='tower'&&room==='观景台'){
      state.lookout=true;state.yaw=-2.09;pitch=.38;pos.set(tower[0],29.5,tower[1]);lastHud=-1
      return
    }
    const inside=interior(site,room,floor);state.inside=inside
    inside.parent=parent;inside.scene.add(hero.root,host.root)
    const [x,z]=inside.guidePos
    host.root.position.set(x,0,z);host.root.rotation.y=Math.PI
    host.root.visible=room!=='卫浴'
    pos.set(0,0,inside.spawnZ);hero.root.rotation.y=0;lastHud=-1
  }
  function leave(){
    if(state.lookout)return enter(sites[22])
    if(!state.inside)return
    const {site,room,floor,parent}=state.inside
    if(room)return enter(site,room==='卫浴'?parent:'',floor)
    travel(site)
  }
  function sail(){
    if(state.boat){travel(places[4]);return}
    travel({x:mooring[0],z:mooring[1],yaw:.66});state.boat=true;state.bike=false;pitch=.24
  }
  function travel(p){
    outdoors()
    clear();state.target=null
    pos.set(p?.x??gateway.x,0,p?.z??(camera.aspect<.83?44:37));pos.y=ground(pos.x,pos.z)
    state.yaw=heading=p?.yaw||0;pitch=p===places[6]?-.23:p===places[4]?-.034:.023;camDist=5.5;lift=vertical=0
    if(p?.landmark){state.vista=p;pitch=p.pitch}
    if(p?.field){state.field=p;pitch=p.pitch;state.bike=false;state.sideView=false;state.first=false}
    if(p===places[0])pos.z=gateway.z+5.65
    hero.root.rotation.y=-heading;lastHud=-1
  }
  const firstStop=location.hash.slice(1)||document.documentElement.dataset.start
  const start=firstStop==='chunfeng'?viewpoint(places[10]):firstStop==='bridge'?viewpoint(places[5]):Object.hasOwn(fieldViews,firstStop)?fieldView(firstStop):null
  resize();travel(start)
  const bird=survey(scene,canvas,state,travel,clear)
  function jump(){if(!state.paused&&lift<=0&&!state.bike&&!state.boat&&!state.lookout)vertical=4.85}
  function photo(){
    renderer.render(state.inside?.scene||scene,state.aerial?bird.camera:camera);return canvas.toDataURL('image/jpeg',.94)
  }
  const ui=interfaceFor(trees,state,{clear,jump,travel,photo,enter,leave,sail,aerial:()=>bird.toggle(!state.aerial)})
  bird.toggle(!start&&firstStop!=='walk')
  if(firstStop==='plan')bird.align(true)
  addEventListener('resize',resize);addEventListener('blur',clear)
  const shortcuts={KeyB:'bike',KeyM:'map',KeyJ:'journal',KeyP:'snap',Escape:'pause',Space:'jump',KeyT:'time',KeyE:'interact',KeyG:'directory',KeyR:'weather',KeyV:'view'}
  addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='KeyH'&&!state.paused&&!state.inside&&!state.lookout&&!e.repeat){bird.toggle(!state.aerial);return}
    if(state.aerial&&!state.paused&&['KeyW','KeyS','KeyA','KeyD','KeyB','KeyV','Space','Escape'].includes(e.code)){
      bird.toggle(false);if(e.code==='Escape')return
    }
    if(e.code==='Escape'&&state.paused)return
    if(shortcuts[e.code]){
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return
      e.preventDefault();if(!e.repeat)ui.shortcut(shortcuts[e.code]);return
    }
    if(state.paused)return
    if(e.code.startsWith('Arrow'))e.preventDefault()
    keys.add(e.code)
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  canvas.onpointerdown=e=>{
    if(drag||state.paused||state.aerial)return
    document.activeElement?.blur();canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const sensitivity=e.pointerType==='touch'?.0072:.0051
    state.yaw+=(e.clientX-drag.x)*sensitivity;pitch=clamp(pitch+(e.clientY-drag.y)*sensitivity*.75,-.36,.94)
    drag.x=e.clientX;drag.y=e.clientY
  }
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
  canvas.onwheel=e=>{if(!state.aerial)camDist=clamp(camDist+e.deltaY*.006,2.55,9.4)}
  canvas.oncontextmenu=e=>e.preventDefault()
  function moveStick(e){
    if(controlId!==e.pointerId)return
    const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2
    const radius=r.width*.31,d=Math.max(Math.hypot(x,z),radius)
    joyX=x/d;joyZ=z/d;stick.firstElementChild.style.transform=`translate(${joyX*radius}px,${joyZ*radius}px)`
  }
  stick.onpointerdown=e=>{controlId=e.pointerId;stick.setPointerCapture(e.pointerId);moveStick(e)}
  stick.onpointermove=moveStick
  stick.onlostpointercapture=()=>{controlId=null;joyX=joyZ=0;stick.firstElementChild.style.transform=''}
  function walk(dt){
    const key=k=>+keys.has(k)
    state.yaw+=(key('ArrowRight')-key('ArrowLeft'))*dt*2.19
    pitch=clamp(pitch+(key('ArrowDown')-key('ArrowUp'))*dt*1.24,-.36,.94)
    if(state.lookout){
      state.yaw+=(key('KeyD')-key('KeyA'))*dt*1.2
      pitch=clamp(pitch+(key('KeyS')-key('KeyW'))*dt,-.16,1.1)
      return 0
    }
    const boost=state.run||key('ShiftLeft')||key('ShiftRight')
    const top=state.boat?(boost?5:3):state.bike?(boost?15.9:10.7):(boost?6.55:3.25)
    dir.set(key('KeyD')-key('KeyA')+joyX,0,key('KeyS')-key('KeyW')+joyZ).clampLength(0,1)
    dir.applyAxisAngle(T.Object3D.DEFAULT_UP,-state.yaw).multiplyScalar(top)
    vel.lerp(dir,1-Math.exp(-dt*(state.boat?2.4:state.bike?7:17)))
    const speed=vel.length()
    if(speed>.15){
      const turn=Math.atan2(vel.x,-vel.z)-heading
      heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-14*dt))
      hero.root.rotation.y=-heading
    }
    vertical-=dt*13.55;lift=Math.max(0,lift+vertical*dt);if(!lift)vertical=0
    if(state.boat){
      const x=pos.x+vel.x*dt,z=pos.z+vel.z*dt
      if(canRow(x,pos.z))pos.x=x
      if(canRow(pos.x,z))pos.z=z
      pos.y=.033+.018*Math.sin(t*2.5);phase+=dt*(.56+speed*1.06)
      hero.animate(t,phase,speed,false,0,true);return speed
    }
    // Keep the capsule at leg height even mid-jump to prevent hopping through the lake edge.
    const n=Math.max(1,Math.ceil(dt*speed/.2))
    const oldX=pos.x,oldZ=pos.z
    for(let i=0;i<n;i++){
      const x=pos.x+vel.x*dt/n,z=pos.z+vel.z*dt/n
      if(state.inside||walkable(x,pos.z))pos.x=x
      if(state.inside||walkable(pos.x,z))pos.z=z
      const floor=state.inside?0:ground(pos.x,pos.z)
      capsule.start.set(pos.x,floor+.346,pos.z);capsule.end.set(pos.x,floor+1.56,pos.z)
      const hit=(state.inside?.world||world).capsuleIntersect(capsule)
      if(hit){pos.x+=hit.normal.x*hit.depth;pos.z+=hit.normal.z*hit.depth}
    }
    pos.y=(state.inside?0:ground(pos.x,pos.z))+lift
    const distance=Math.hypot(pos.x-oldX,pos.z-oldZ)
    if(state.bike)cycleDistance+=distance
    else phase+=distance*2.54
    const moving=distance/dt
    hero.animate(t,state.bike?crankAngle(cycleDistance):phase,moving,state.bike,lift,false,!state.inside&&state.weather===2)
    return moving
  }
  function follow(){
    // Orbit the camera independently of the steering direction when watching the crank.
    const side=state.bike&&state.sideView
    const yaw=side?heading-pi/2:state.yaw,tilt=side?.038:pitch
    const distance=side?clamp(camDist*.65,2.7,6)*Math.max(1,1.06/camera.aspect):camDist+(state.bike?.8:0)
    const fov=state.lookout?clamp(camDist*13,30,78):side?38:camera.aspect<.83?68:state.first||state.inside?64:54
    if(fov!==camera.fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.rotation.set(-tilt,-yaw,0,'YXZ')
    if(state.lookout){
      camera.position.set(tower[0]+Math.sin(yaw)*6.18,29.91,tower[1]-Math.cos(yaw)*6.18)
      hero.root.visible=false;return
    }
    if(state.first||(state.boat&&nearPath(hong,pos.x,pos.z,6.5))){
      hero.root.visible=false;camera.position.copy(pos);camera.position.y+=state.boat?1.26:1.65
      return
    }
    ray.origin.set(pos.x,pos.y-lift*.66+(side?.92:1.54),pos.z)
    ray.direction.set(-Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt)+(side?0:.51/5.5),Math.cos(yaw)*Math.cos(tilt)).normalize()
    if(state.inside&&ray.direction.y>0)ray.direction.y=Math.min(ray.direction.y,.54)
    const hit=(state.inside?.world||world).rayIntersect(ray)
    const d=hit?Math.min(distance,Math.max(.15,hit.distance-.2)):distance
    camera.position.copy(ray.origin).addScaledVector(ray.direction,d)
    camera.position.y=Math.max((state.inside||state.boat?0:ground(camera.position.x,camera.position.z))+.32,camera.position.y)
    hero.root.visible=d>1.28
  }
  function proximity(){
    let nearest=Infinity;state.near=null
    if(state.lookout){state.near={label:'返回塔下',act:leave};return}
    function offer(point,radius,label,act){
      const d=Math.hypot(pos.x-point.x,pos.z-point.z)
      if(d<radius&&d<nearest){nearest=d;state.near={label,act}}
    }
    const h=state.inside
    if(h){
      offer({x:0,z:h.depth},2.1,h.room==='卫浴'?'返回宿舍':h.room?'返回大堂':'离开建筑',leave)
      h.doors.forEach(d=>offer(d,2,d.levels?'选择楼层':`进入${d.name}`,d.levels?ui.directory:()=>enter(h.site,d.name,h.floor)))
      if(host.root.visible)offer(host.root.position,2.45,'交谈',()=>ui.talk(-1))
      state.near??={label:'楼层与房间',act:ui.directory}
    }else if(state.boat){state.near={label:'返回码头',act:sail}}
    else{
      offer(dock,4.6,'景湖划船',sail)
      sites.forEach(s=>offer(s,4.2,`进入${s.name}`,()=>enter(s)))
      if(!state.near)crowd.people.forEach(s=>{if(s.root.visible)offer(s.root.position,2.7,'交谈',()=>ui.talk(s.role))})
    }
  }
  function frame(now){
    const dt=clamp((now-prev)*.001,.001,.085);prev=now
    if(state.paused||document.hidden)return
    t+=dt
    if(state.aerial){
      if(bird.update()||!load.hidden){sky(t,pos,dusk,state);renderer.render(scene,bird.camera);load.hidden=true}
      return
    }
    const speed=walk(dt)
    if(!state.inside&&Math.abs(pos.z+348)<220&&Math.abs(pos.x)<220)setWind(nationalFlag,t,state.weather)
    if(!state.inside)crowd.update(t,state)
    state.hour=(state.hour+dt/60)%24
    const solar=12-Math.abs(state.hour-12)
    dusk=T.MathUtils.damp(dusk,clamp((8-solar)/1.55,0,1),4.2,dt)
    state.night=T.MathUtils.damp(state.night,clamp((6.1-solar)/1.3,0,1),4.2,dt)
    if(state.inside){
      host.root.rotation.y=Math.atan2(host.root.position.x-pos.x,host.root.position.z-pos.z)
      host.animate(t,0,0,false,0)
      state.inside.windows.forEach(m=>m.color.set(0xc2e9fa).multiplyScalar((1-state.night*.94)*(state.weather?.68:1)))
    }else{sky(t,pos,dusk,state,heading);boatUpdate(state,heading,t,phase)}
    follow()
    if(t-lastHud>.047){proximity();ui.update(t,speed);lastHud=t}
    renderer.render(state.inside?.scene||scene,camera)
    if(!load.hidden)load.hidden=true
  }
  renderer.setAnimationLoop(frame)
}

boot().catch(error=>{
  load.textContent='场景加载失败，请确认浏览器已打开 WebGL 2。';console.error(error)
})
