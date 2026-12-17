import './style.css'
import * as T from 'three'
import { Capsule } from 'three/addons/math/Capsule.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { kit,vec } from './draw.js'
import { architecture } from './architecture.js'
import { atmosphere } from './sky.js'
import { garden } from './garden.js'
import { ground,places,dock,sites,viewpoint,fieldViews,fieldView,danceRoom,teachingFloor } from './places.js'
import {canStep,canRow,mooring,gateway,hong,tower,nearPath,flagBase,chunfengSites,shopDoor,wishPoint,springWings,autumnWings,stairApproach,onEntranceLanding} from './layout.js'
import {shopKeeper} from './convenience.js'
import {setWishText,hillHeight} from './wish-tree.js'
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
import { studyDesk } from './study.js'
import {labSideDoors,deckHeight,onDeck,linksFrom} from './teaching-access.js'
import {guideByKey} from './guide.js'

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
  const guide=student(scene,0x74aaa6,0x335964),auntie=shopKeeper(scene)
  let host=guide
  guide.root.removeFromParent();auntie.root.removeFromParent()
  const crowd=campusLife(scene)
  let records=[]
  try{records=JSON.parse(localStorage.getItem('smu:places')||'[]').filter(id=>places[id])}catch{}
  const pos=hero.root.position,vel=vec(0,0,0),dir=vec(0,0,0),ray=new T.Ray()
  const state={pos,bike:false,sideView:false,run:false,paused:false,visited:new Set(records),target:null,yaw:0,lookout:false,
    hour:10.5,weather:0,night:0,boat:false,inside:null,near:null,first:false,aerial:false}
  try{state.wish=localStorage.getItem('smu:wish')?.slice(0,40)||''}catch{state.wish=''}
  if(state.wish)setWishText(scene,state.wish)
  function hangWish(text){
    state.wish=text;setWishText(scene,text)
    try{if(text)localStorage.setItem('smu:wish',text);else localStorage.removeItem('smu:wish');return true}catch{return false}
  }
  const capsule=new Capsule(vec(0,0,0),vec(0,0,0),.335),keys=new Set(),stick=document.querySelector('#stick')
  let pitch=0,camDist=5.5,t=0,phase=0,vertical=0,lift=0,heading=0,joyX=0,joyZ=0,dusk=0
  let prev=performance.now(),drag,controlId,lastHud=-1,cycleDistance=0,eyeFloor=0
  const desk=studyDesk(standUp)
  function sit(seat){
    if(!state.inside?.seats.includes(seat)||state.seat)return
    clear();state.seat={...seat,returnPoint:pos.clone(),yaw:state.yaw,pitch,first:false}
    state.seat.first=state.inside.room==='单人学习舱'
    state.near=null;pos.set(seat.x,0,seat.z);hero.root.rotation.y=0
    lift=vertical=heading=state.yaw=0;pitch=.32;lastHud=-1;desk.open(seat)
  }
  function standUp(){
    if(!state.seat)return
    clear();pos.copy(state.seat.returnPoint);pos.y=0
    heading=state.yaw=state.seat.yaw;pitch=state.seat.pitch;hero.root.rotation.y=-heading
    state.seat=null;lastHud=-1;desk.close()
  }
  document.querySelector('#deskView').onclick=()=>{if(state.seat)state.seat.first=!state.seat.first}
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
    standUp()
    if(state.aerial)bird.toggle(false)
    if(state.inside){
      scene.add(hero.root);host.root.removeFromParent();state.inside.dispose();state.inside=null
    }
    state.near=null;state.boat=false;state.lookout=false;state.vista=null;state.field=null;state.route=null;state.deck=null;eyeFloor=0
  }
  function enter(site,room='',floor=1,exit=state.inside?.site===site?state.inside.exit:null){
    const parent=state.inside?.room
    if(site.id===1)floor=room==='四楼赠书专区'?4:room==='三楼中文社科书库'?3:2
    if(room&&(springWings.includes(site.id)||autumnWings.includes(site.id)))floor=teachingFloor(room)??floor
    outdoors();clear();state.bike=false;state.target=null;heading=state.yaw=0;camDist=4;pitch=.065;lift=vertical=0
    if(site.type==='tower'&&room==='观景台'){
      state.lookout=true;state.yaw=-2.09;pitch=.38;pos.set(tower[0],29.5,tower[1]);lastHud=-1
      return
    }
    const inside=interior(site,room,floor);state.inside=inside
    if(room===danceRoom&&renderer.extensions.has('EXT_color_buffer_float')){
      const panel=inside.scene.getObjectByName('Studio mirror')
      const mirror=new Reflector(panel.geometry,{textureWidth:small?384:896,textureHeight:512,color:0x858986,multisample:0,clipBias:.001})
      mirror.position.copy(panel.position);mirror.name='Dance studio live mirror'
      panel.removeFromParent();panel.material.map.dispose();panel.material.dispose();inside.scene.add(mirror)
    }
    host=inside.shop?auntie:guide
    inside.parent=parent;inside.exit=exit;inside.scene.add(hero.root,host.root)
    const [x,z]=inside.guidePos
    host.root.position.set(x,0,z);host.root.rotation.y=Math.PI
    host.root.visible=room!=='卫浴'&&room!==danceRoom&&!inside.seats.length
    pos.set(0,0,inside.spawnZ);hero.root.rotation.y=0;lastHud=-1
  }
  function leave(){
    if(state.lookout)return enter(sites[22])
    if(state.deck)return enter(sites[state.deck.start.site],'',2)
    if(!state.inside)return
    const {site,room,floor,parent,exit}=state.inside
    if(state.inside.shop)return travel(shopDoor)
    if(room)return enter(site,room==='卫浴'?parent:room.startsWith('研讨室 ')?'研讨室':'',floor)
    travel(exit||site)
  }
  function crossGallery(gallery,site){
    const start=gallery.exits.find(e=>e.site===site.id)
    travel({x:start.x,z:start.z,yaw:start.facing})
    state.deck={gallery,start};state.bike=false;state.sideView=false
    pos.y=deckHeight;pitch=.053;camDist=2.85
  }
  function sail(){
    if(state.boat){travel(places[4]);return}
    travel({x:mooring[0],z:mooring[1],yaw:.66});state.boat=true;state.bike=false;pitch=.24
  }
  function travel(p){
    outdoors()
    clear();state.target=null
    // Travel starts at the foot of the stairs. An indoor exit returns to its landing.
    if(p?.guide||p===places[3]||p===places[2]){
      const approach=stairApproach(p.guide?p.site:p===places[3]?1:35)
      if(approach)p={...p,...approach,field:true}
    }
    // Back up the photographic viewpoints to frame the entrance on a narrow screen.
    if(p?.field&&!p.guide&&camera.aspect<1.36){
      const frame={library:[28.6,21.2],chunlinGate:[12.8,19.5],taoran:[15.2,21.7]}[p.key]
      if(frame){
        const [span,range]=frame,halfWidth=camera.aspect*Math.tan(camera.fov*pi/360)
        const extra=clamp(span/(2*halfWidth)-range,0,p.key==='library'?27:6)
        p={...p,x:p.x-extra*Math.sin(p.yaw),z:p.z+extra*Math.cos(p.yaw),pitch:Math.atan(Math.tan(p.pitch)*range/(range+extra))}
      }
    }
    const gateView=!p||p.key==='north'||p.key==='01'||p.landmark===places[0]||p===places[0]
    pos.set(p?.x??gateway.x,0,gateView?(camera.aspect<.83?46:36):p.z);pos.y=ground(pos.x,pos.z)
    state.yaw=heading=p?.yaw||0;pitch=p===places[6]?-.23:p===places[4]?-.034:.023;camDist=5.5;lift=vertical=0
    if(p?.landmark){state.vista=p;pitch=p.pitch}
    if(p?.field){state.field=p;pitch=p.pitch;state.bike=false;state.sideView=false;state.first=false}
    if(gateView)pitch=camera.aspect<.83?-.212:-.253
    eyeFloor=pos.y
    hero.root.rotation.y=-heading;lastHud=-1
  }
  const firstStop=location.hash.slice(1)
  const readingRooms={study:'自习室',libraryLobby:'',digital:'二楼电子阅览区',pods:'单人学习舱',seminar:'研讨室',discussion:'研讨室 1',donations:'四楼赠书专区',social:'三楼中文社科书库'}
  const interiors={auntie:[24,sites[24].rooms[0],1],court:[7,'主球场',1],room303:[9,'303 宿舍',3],chunlin303:[11,'303 宿舍',3],
    corridor:[9,'',3],kitchen:[9,'学生厨房',1],reading:[9,'书院阅览室',1],
    lecture:[17,'4102 教室',1],computer:[3,'2F 计算机实验室',2],anatomy:[20,'2F 局解实验室',2],lab:[4,'1F 物理实验室',1],dance:[3,danceRoom,1]}
  resize()
  const bird=survey(scene,canvas,state,travel,clear)
  function jump(){if(!state.paused&&lift<=0&&!state.bike&&!state.boat&&!state.lookout&&!state.deck)vertical=4.85}
  function photo(){
    renderer.render(state.inside?.scene||scene,state.aerial?bird.camera:camera);return canvas.toDataURL('image/jpeg',.94)
  }
  const ui=interfaceFor(trees,state,{clear,jump,travel,photo,enter,leave,sail,hangWish,crossGallery,aerial:()=>bird.toggle(!state.aerial),
    takeSeat(site,room,id){
      if(state.inside?.site!==site||state.inside.room!==room)enter(site,room)
      const seat=state.inside.seats.find(s=>s.id===id)
      if(!seat)return
      pos.set(seat.x,0,seat.z+(room==='单人学习舱'?1.62:.83));sit(seat)
    }})
  function openStop(key){
    if(document.querySelector('#overlay').open)document.querySelector('#overlay').close()
    state.bike=false;state.first=false;state.sideView=false
    if(Object.hasOwn(readingRooms,key))return enter(sites[1],readingRooms[key])
    if(Object.hasOwn(interiors,key)){
      const [id,room,floor]=interiors[key];return enter(sites[id],room,floor)
    }
    if(key==='walkway')return crossGallery(linksFrom(34).find(g=>g.exits.some(e=>e.site===21)),sites[34])
    const p=key==='chunfeng'?viewpoint(places[10]):key==='bridge'?viewpoint(places[5]):Object.hasOwn(fieldViews,key)?fieldView(key):guideByKey.get(key)
    travel(p)
    bird.toggle(!p&&key!=='walk')
    if(key==='plan')bird.align(true)
    if(key==='map'){
      renderer.render(scene,bird.camera);load.hidden=true;ui.campus()
    }
  }
  openStop(firstStop)
  addEventListener('hashchange',()=>openStop(location.hash.slice(1)))
  addEventListener('resize',resize);addEventListener('blur',clear)
  const shortcuts={KeyB:'bike',KeyM:'map',KeyJ:'journal',KeyP:'snap',Escape:'pause',Space:'jump',KeyT:'time',KeyE:'interact',KeyG:'directory',KeyR:'weather',KeyV:'view'}
  addEventListener('keydown',e=>{
    if(state.seat){
      if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return
      if(e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement){
        if(e.code==='Escape')e.target.blur()
        return
      }
      if(e.repeat)return
      if(e.code==='Escape'||e.code==='KeyE')standUp()
      else if(e.code==='KeyV')state.seat.first=!state.seat.first
      else if(e.code==='ArrowLeft'||e.code==='ArrowRight')document.querySelector(e.code==='ArrowLeft'?'#previousPage':'#nextPage').click()
      return
    }
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)return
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
  canvas.onwheel=e=>{if(!state.aerial&&!state.seat)camDist=clamp(camDist+e.deltaY*.006,2.55,9.4)}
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
    if(state.seat){desk.tick();hero.animate(t,0,0,false,0,false,false,true);return 0}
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
      if(state.deck){
        if(onDeck(state.deck.gallery,x,pos.z))pos.x=x
        if(onDeck(state.deck.gallery,pos.x,z))pos.z=z
      }else{
        if(state.inside||canStep(pos.x,pos.z,x,pos.z))pos.x=x
        if(state.inside||canStep(pos.x,pos.z,pos.x,z))pos.z=z
      }
      const floor=state.deck?deckHeight:state.inside?0:ground(pos.x,pos.z)
      capsule.start.set(pos.x,floor+.346,pos.z);capsule.end.set(pos.x,floor+1.42,pos.z)
      const hit=(state.inside?.world||world).capsuleIntersect(capsule)
      if(hit){pos.x+=hit.normal.x*hit.depth;pos.z+=hit.normal.z*hit.depth}
    }
    pos.y=(state.deck?deckHeight:state.inside?0:ground(pos.x,pos.z))+lift
    const distance=Math.hypot(pos.x-oldX,pos.z-oldZ)
    const stair=!state.inside&&!state.deck&&!state.bike&&Math.abs(pos.x)<23&&pos.z< -450&&pos.z> -511&&pos.y>0
    if(state.bike)cycleDistance+=distance
    else phase+=distance*(stair?4.19:2.54)
    const moving=distance/dt
    hero.animate(t,state.bike?crankAngle(cycleDistance):phase,moving,state.bike,lift,false,!state.inside&&!state.deck&&state.weather===2,false,stair?ground:null)
    return moving
  }
  function follow(dt){
    const floor=pos.y-lift
    eyeFloor=Math.abs(floor-eyeFloor)>.55?floor:T.MathUtils.damp(eyeFloor,floor,13,dt)
    if(state.seat){
      const first=state.seat.first,booth=state.inside.room==='单人学习舱',angle=state.yaw+(first||booth?0:.63)
      hero.root.visible=!first
      camera.position.copy(pos);camera.position.y=first?1.26:1.79
      if(!first){camera.position.x+=1.43*Math.sin(angle);camera.position.z+=1.43*Math.cos(angle)}
      const targetY=first?.87:1.04
      camera.lookAt(pos.x+Math.sin(state.yaw)*.71,targetY-(pitch-.32)*(first?1:2),pos.z-Math.cos(state.yaw)*.71)
      return
    }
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
      hero.root.visible=false;camera.position.copy(pos);camera.position.y=eyeFloor+lift+(state.boat?1.26:1.59)
      return
    }
    ray.origin.set(pos.x,eyeFloor+lift*.34+(side?.92:1.49),pos.z)
    ray.direction.set(-Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt)+(side?0:.51/5.5),Math.cos(yaw)*Math.cos(tilt)).normalize()
    if(state.inside&&ray.direction.y>0)ray.direction.y=Math.min(ray.direction.y,.54)
    const hit=(state.inside?.world||world).rayIntersect(ray)
    let d=hit?Math.min(distance,Math.max(.15,hit.distance-.2)):distance
    if(state.deck&&ray.direction.y>0)d=Math.min(d,(7.18-ray.origin.y)/ray.direction.y)
    camera.position.copy(ray.origin).addScaledVector(ray.direction,d)
    camera.position.y=Math.max((state.inside||state.boat?0:ground(camera.position.x,camera.position.z))+.32,camera.position.y)
    if(!state.inside&&!state.boat&&hillHeight(pos.x,pos.z)>0){
      camera.position.y=Math.max(camera.position.y,hillHeight(camera.position.x,camera.position.z)+1.06)
    }
    hero.root.visible=d>1.28
  }
  function proximity(){
    let nearest=Infinity;state.near=null
    if(state.seat)return
    if(state.lookout){state.near={label:'返回塔下',act:leave};return}
    function offer(point,radius,label,act){
      const d=Math.hypot(pos.x-point.x,pos.z-point.z)
      if(d<radius&&d<nearest){nearest=d;state.near={label,act}}
    }
    const h=state.inside
    if(state.deck){
      for(const exit of state.deck.gallery.exits){
        const site=sites[exit.site]
        offer(exit,2.35,`进入${site.name}二楼`,()=>enter(site,'',2))
      }
    }else if(h){
      offer({x:0,z:h.depth},2.1,h.shop?'回到如意坊':h.room==='卫浴'?'返回宿舍':h.room?'返回大堂':'离开建筑',leave)
      for(const d of h.doors){
        if(d.selectSeat)offer(d,2.1,'自助选座',()=>ui.selectSeat(h.site,'自习室'))
        else if(d.gallery)offer(d,2,`前往${d.name}`,()=>crossGallery(d.gallery,h.site))
        else if(d.exit)offer(d,2,'返回大堂',leave)
        else offer(d,2,d.levels?'选择楼层':`进入${d.name}`,d.levels?ui.directory:()=>enter(h.site,d.name,h.floor))
      }
      for(const seat of h.seats){
        const d=Math.hypot(pos.x-seat.x,pos.z-seat.z)
        if(d<2.47&&d<nearest&&pos.z>seat.z-.45&&(h.room!=='单人学习舱'||Math.abs(pos.x-seat.x)<1.23)){
          nearest=d;state.near={seat,label:`坐下学习 · ${seat.id}`,act:()=>sit(seat)}
        }
      }
      if(h.shop)offer(host.root.position,3.56,'和红阿姨聊聊',ui.auntie)
      else if(host.root.visible)offer(host.root.position,2.45,'交谈',()=>ui.talk(-1))
      state.near??={label:'楼层与房间',act:ui.directory}
    }else if(state.boat){state.near={label:'返回码头',act:sail}}
    else{
      offer(dock,4.6,'景湖划船',sail)
      offer(shopDoor,4.21,'进入 7-Eleven',()=>enter(sites[24],sites[24].rooms[0]))
      offer(wishPoint,3.86,state.wish?'查看许愿牌':'挂许愿牌',ui.wish)
      for(const door of labSideDoors){
        const site=sites[door.site]
        offer(door,3.35,`进入${site.name}`,()=>enter(site,'',1,door))
      }
      sites.forEach(s=>{
        if(!onEntranceLanding(s.id,pos.x,pos.z))return
        const enterSite=()=>enter(s)
        offer(s,s.id===35?2.25:4.2,`进入${s.name}`,enterSite)
        if(chunfengSites.includes(s.id)||s.block?.court){
          offer(s.block.box,3.65,`进入${s.name}`,enterSite)
          offer({x:s.block.box.x,z:s.block.box.top-.5},3.5,`进入${s.name}`,enterSite)
          if(s.id===11)offer({x:s.block.box.x,z:s.block.box.bottom+.5},3.5,`进入${s.name}`,enterSite)
        }
        if(s.id===1)for(const side of [-1,1])offer({x:s.x+side*8.16,z:s.z-1.6},4.34,'进入图书馆',enterSite)
      })
      if(!state.near)crowd.people.forEach(s=>{if(s.root.visible)offer(s.root.position,2.7,'交谈',()=>ui.talk(s.role))})
    }
  }
  function frame(now){
    const dt=clamp((now-prev)*.001,.001,.085);prev=now
    if(state.paused||document.hidden)return
    t+=dt
    if(state.aerial){
      ui.updateBuildingLabels(camera,world)
      if(bird.update()||!load.hidden){sky(t,pos,dusk,state);renderer.render(scene,bird.camera);load.hidden=true}
      return
    }
    const speed=walk(dt)
    if(!state.inside&&Math.abs(pos.z-flagBase.z)<220&&Math.abs(pos.x)<220)setWind(nationalFlag,t,state.weather)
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
    follow(dt)
    if(t-lastHud>.047){proximity();ui.update(t,speed);lastHud=t}
    renderer.render(state.inside?.scene||scene,camera)
    ui.updateBuildingLabels(camera,world)
    if(!load.hidden)load.hidden=true
  }
  renderer.setAnimationLoop(frame)
}

boot().catch(error=>{
  load.textContent='场景加载失败，请确认浏览器已打开 WebGL 2。';console.error(error)
})
