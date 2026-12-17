import './style.css'
import * as T from 'three'
import { Capsule } from 'three/addons/math/Capsule.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { kit,vec } from './draw.js'
import { architecture } from './architecture.js'
import { atmosphere } from './sky.js'
import { garden } from './garden.js'
import { ground,places,dock,sites,viewpoint,fieldViews,fieldView,danceRoom,teachingFloor } from './places.js'
import {canStep,canRow,mooring,gateway,hong,tower,towerBase,nearPath,flagBase,chunfengSites,shopDoor,wishPoint,springWings,autumnWings,stairApproach,onEntranceLanding,onLakeSteps,waterLevel} from './layout.js'
import {shopKeeper} from './convenience.js'
import {setWishText,hillHeight} from './wish-tree.js'
import {campusLife} from './life.js'
import {crankAngle} from './cycling.js'
import {applyOcclusion} from './static-mesh.js'
import {setWind} from './courts.js'
import courtyardShadows from './chunfeng-ao.json'
import { interior } from './interior.js'
import { rowingBoat } from './boat.js'
import { student,fallDuration } from './people.js'
import { interfaceFor } from './ui.js'
import { studyDesk } from './study.js'
import {labSideDoors,deckHeight,onDeck,linksFrom} from './teaching-access.js'
import {guideByKey} from './guide.js'
import {blackSwans} from './black-swans.js'
import {campusCats} from './campus-cats.js'
import {wetlandHerd} from './wetland-herd.js'
import {memories} from './encounters.js'
import {fitnessSession} from './fitness.js'
import {basketballSession} from './basketball.js'
import {danceSession} from './dance-session.js'
import {sportSession} from './outdoor-sports.js'
import {benchNear,benchSession} from './benches.js'
import {petSession} from './pet-session.js'
import {playerCar} from './player-car.js'
import {boardScooter} from './board-scooter.js'
import {nightEntries,windowSession,closedLibrary} from './night-entry.js'
import {patrol,posts} from './patrol.js'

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
  const nightEntriesBySite=await nightEntries(scene,sites,world)
  const swans=blackSwans(scene),cats=campusCats(scene),herd=wetlandHerd(scene)
  applyOcclusion(scene,courtyardShadows)
  const nationalFlag=scene.getObjectByName('Administration_FiveStars')
  const hero=student(scene,0xfffbef,0x22475b,true)
  const car=playerCar(hero),ride=boardScooter(hero),head=hero.root.getObjectByName('Head')
  const memory=memories()
  function gender(female){memory.set('female',female);hero.root.getObjectByName('Portrait').userData.setGender(female)}
  gender(!!memory.get('female'))
  const guide=student(scene,0x74aaa6,0x335964),auntie=shopKeeper(scene)
  let host=guide
  guide.root.removeFromParent();auntie.root.removeFromParent()
  const crowd=campusLife(scene),security=patrol(scene)
  const track=fieldView('track')
  const volunteers=[['dragon',41.8,-469,'龙舟队在喊你'],['race',track.x+1,track.z,'短跑检录'],['student',-2,32,'学生队招新']].map(([id,x,z,label],i)=>{
    const npc=student(scene,[0xed7446,0x52a1c7,0xf2bc49][i],0x345976,false,i+2)
    npc.root.position.set(x,ground(x,z),z);npc.root.visible=false
    return {...npc,id,label}
  })
  const pos=hero.root.position,vel=vec(0,0,0),dir=vec(0,0,0),ray=new T.Ray()
  const state={pos,memory,mode:'walk',bike:false,sideView:false,run:false,paused:false,yaw:0,lookout:false,
    hour:10.5,weather:0,night:0,boat:false,inside:null,near:null,first:false,aerial:false,fall:null,pet:null}
  try{state.wish=localStorage.getItem('smu:wish')?.slice(0,40)||''}catch{state.wish=''}
  if(state.wish)setWishText(scene,state.wish)
  function hangWish(text){
    state.wish=text;setWishText(scene,text)
    try{if(text)localStorage.setItem('smu:wish',text);else localStorage.removeItem('smu:wish');return true}catch{return false}
  }
  const capsule=new Capsule(vec(0,0,0),vec(0,0,0),.335),keys=new Set(),stick=document.querySelector('#stick')
  let pitch=0,camDist=5.5,t=0,phase=0,vertical=0,lift=0,heading=0,joyX=0,joyZ=0,dusk=0
  let prev=performance.now(),drag,controlId,lastHud=-1,cycleDistance=0,eyeFloor=0
  const previousPos=vec(0,0,0)
  const bumper=new Capsule(vec(),vec(),.91)
  let motorSpeed=0,lastMoving=0,runDistance=0,session,restore
  function fitsCar(x,z,yaw){
    const dx=Math.sin(yaw),dz=-Math.cos(yaw),y=ground(x,z)
    for(const d of [-1.63,0,1.63])for(const w of [-.83,.83]){
      const a=x+d*dx-w*dz,b=z+d*dz+w*dx
      if(!canStep(x,z,a,b)||Math.abs(ground(a,b)-y)>.45)return false
    }
    bumper.start.set(x-.88*dx,y+.91,z-.88*dz);bumper.end.set(x+.88*dx,y+.91,z+.88*dz)
    return !world.capsuleIntersect(bumper)
  }
  function changeMode(mode){
    if(mode!=='walk'&&(state.inside||state.boat||state.lookout||state.deck||state.fall||session||lift>0))return false
    if(mode==='car'&&!fitsCar(pos.x,pos.z,state.yaw))return false
    ride.hide();car.hide();head.visible=true;motorSpeed=lastMoving=0;vel.setScalar(0)
    state.mode=mode;state.bike=mode==='bike';state.sideView=false;lastHud=-1
    if(mode==='scooter'||mode==='car'){heading=state.yaw;pitch=.13}
    return true
  }
  function finish(){
    if(!session)return
    session.dispose();session=null;state.pet=null;state.activity=null
    document.body.classList.remove('playing');clear()
    pos.copy(restore.pos);state.yaw=restore.yaw;heading=restore.heading;pitch=restore.pitch
    hero.root.visible=true;hero.root.rotation.y=-heading;hero.animate(t,0,0,false,0)
    camera.fov=restore.fov;camera.updateProjectionMatrix();lastHud=-1;invulnerableUntil=t+.7
    state.near=null
  }
  function start(kind,object){
    if(session||state.fall||state.seat)return
    changeMode('walk');clear();vertical=lift=0
    restore={pos:pos.clone(),yaw:state.yaw,heading,pitch,fov:camera.fov}
    const context={state,hero,host,camera,finish,kind,scene,chime:ui.chime}
    state.activity=kind;state.near=null
    document.body.classList.add('playing')
    if(kind==='pet'){
      state.pet=object
      if(!memory.get('care'+object.id))memory.set('care'+object.id,1)
      session=petSession(context,cats,object,t)
    }else if(kind==='window')session=windowSession(context,nightEntriesBySite.model,object.site,object.arrive)
    else if(kind==='bench')session=benchSession(context,object)
    else if(kind==='dance')session=danceSession(context)
    else if(kind==='gym')session=fitnessSession(context)
    else if(kind==='basket'||kind==='cup')session=basketballSession(context)
    else session=sportSession(context)
  }
  let invulnerableUntil=0,wallImpact=0
  function fallOver(side){
    if(!state.bike)changeMode('walk')
    state.fall={start:t,side,riding:state.bike}
    state.sideView=false;state.near=null;lastHud=-1
    invulnerableUntil=t+fallDuration+1.25;vertical=lift=0;vel.setScalar(0)
    pos.y=ground(pos.x,pos.z);hero.fall(t,0,side,state.bike)
  }
  const desk=studyDesk(standUp)
  function sit(seat){
    if(!state.inside?.seats.includes(seat)||state.seat)return
    memory.set('study')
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
    motorSpeed=lastMoving=0
    keys.clear();joyX=joyZ=0;drag=controlId=null;stick.firstElementChild.style.transform='';vel.setScalar(0)
  }
  function outdoors(){
    finish();changeMode('walk')
    standUp()
    state.fall=null;invulnerableUntil=t+.35
    if(state.inside){
      scene.add(hero.root);host.root.removeFromParent();state.inside.dispose();state.inside=null
    }
    state.near=null;state.boat=false;state.lookout=false;state.deck=null;state.arrival=null;eyeFloor=0
  }
  function enter(site,room='',floor=1,exit=state.inside?.site===site?state.inside.exit:null,byWindow=false){
    if(closedLibrary(site,state.hour)){ui.closed();return false}
    if(site.type==='dorm'&&state.inside?.site!==site&&state.hour<6&&!byWindow){
      const window=nightEntriesBySite.windows.get(site.id)
      travel(window)
      start('window',{site,arrive:()=>{memory.set('late'+site.id);enter(site,room,floor,exit,true)}})
      return
    }
    const parent=state.inside?.room
    if(site.id===1)floor=room==='四楼赠书专区'?4:room==='三楼中文社科书库'?3:2
    if(room&&(springWings.includes(site.id)||autumnWings.includes(site.id)))floor=teachingFloor(room)??floor
    outdoors();clear();state.bike=false;heading=state.yaw=0;camDist=4;pitch=.065;lift=vertical=0
    if(site.type==='tower'&&room==='观景台'){
      state.lookout=true;state.yaw=-2.09;pitch=.38;pos.set(tower[0],towerBase.podium+29.5,tower[1]);lastHud=-1
      return
    }
    const inside=interior(site,room,floor);state.inside=inside
    if(inside.card)inside.card.visible=!memory.get('card')
    if(room===danceRoom||room==='四楼赠书专区'||room==='社团活动室')inside.guidePos=[-1.24,inside.spawnZ-1.94]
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
    travel({x:mooring[0],z:mooring[1],yaw:1.58});state.boat=true;state.bike=false;pitch=.24
    pos.y=eyeFloor=waterLevel+.074
  }
  function travel(p){
    outdoors()
    clear()
    // Travel starts at the foot of the stairs. An indoor exit returns to its landing.
    if(p?.guide||p===places[3]||p===places[2]){
      const approach=stairApproach(p.guide?p.site:p===places[3]?1:35)
      if(approach)p={...p,...approach,field:true}
    }
    // Back up the photographic viewpoints to frame the entrance on a narrow screen.
    if((p?.field&&!p.guide||p?.landmark===places[10])&&camera.aspect<1.36){
      const frame={library:[28.6,21.2],chunlinGate:[12.8,17.1],taoran:[15.2,21.7],chuncao:[10,13],chunhui:[10,15],chunfengGate:[11,19.6],screen:[16.5,17],ruyi:[15.8,23.6]}[p.landmark===places[10]?'chunfengGate':p.key]
      if(frame){
        const [span,range]=frame,halfWidth=camera.aspect*Math.tan(camera.fov*pi/360)
        const extra=clamp(span/(2*halfWidth)-range,0,p.key==='library'?27:6)
        p={...p,x:p.x-extra*Math.sin(p.yaw),z:p.z+extra*Math.cos(p.yaw),pitch:Math.atan(Math.tan(p.pitch)*range/(range+extra))}
      }
    }
    const gateView=!p||p.key==='north'||p.key==='01'||p.landmark===places[0]||p===places[0]
    pos.set(p?.x??gateway.x,0,gateView?46:p.z);pos.y=ground(pos.x,pos.z)
    state.arrival={x:pos.x,z:pos.z,name:p?.name||p?.landmark?.name||'北大门'}
    state.yaw=heading=p?.yaw||0;pitch=p===places[6]?-.23:p===places[4]?-.034:.023;camDist=5.5;lift=vertical=0
    if(p?.landmark||p?.field)pitch=p.pitch??0
    if(p?.field)state.first=false
    if(p?.key==='swans')swans.restart(t)
    if(/^(swans|herd|cat\d)$/.test(p?.key))state.first=true
    if(gateView)pitch=camera.aspect<.83?-.19:-.205
    eyeFloor=pos.y
    hero.root.rotation.y=-heading;lastHud=-1
  }
  const firstStop=location.hash.slice(1)
  const readingRooms={study:'自习室',libraryLobby:'',digital:'二楼电子阅览区',pods:'单人学习舱',seminar:'研讨室',discussion:'研讨室 1',donations:'四楼赠书专区',social:'三楼中文社科书库'}
  const interiors={gym:[7,'健身房',1],club:[7,'社团活动室',1],auntie:[24,sites[24].rooms[0],1],court:[7,'主球场',1],room303:[9,'303 宿舍',3],chunlin303:[11,'303 宿舍',3],
    corridor:[9,'',3],kitchen:[9,'学生厨房',1],reading:[9,'书院阅览室',1],
    lecture:[17,'4102 教室',1],computer:[3,'2F 计算机实验室',2],anatomy:[20,'2F 局解实验室',2],lab:[4,'1F 物理实验室',1],dance:[3,danceRoom,1]}
  resize()
  function jump(){if(!state.paused&&!state.fall&&lift<=0&&state.mode==='walk'&&!state.boat&&!state.lookout&&!state.deck)vertical=4.85}
  function photo(){
    renderer.render(state.inside?.scene||scene,camera);return canvas.toDataURL('image/jpeg',.94)
  }
  const ui=interfaceFor(trees,state,{clear,jump,travel,photo,enter,leave,sail,hangWish,crossGallery,changeMode,gender,start,
    takeSeat(site,room,id){
      if(closedLibrary(site,state.hour)){ui.closed();return false}
      if(state.inside?.site!==site||state.inside.room!==room)enter(site,room)
      const seat=state.inside.seats.find(s=>s.id===id)
      if(!seat)return
      pos.set(seat.x,0,seat.z+(room==='单人学习舱'?1.62:.83));sit(seat)
    }})
  function openStop(key){
    finish()
    if(document.querySelector('#overlay').open)document.querySelector('#overlay').close()
    state.bike=false;state.first=false;state.sideView=false
    if(key==='bench')return travel({x:13.3,z:-97,yaw:pi/2})
    if(key==='guard')return travel({...posts[0],z:posts[0].z+4})
    if(Object.hasOwn(readingRooms,key))return enter(sites[1],readingRooms[key])
    if(Object.hasOwn(interiors,key)){
      const [id,room,floor]=interiors[key];return enter(sites[id],room,floor)
    }
    if(key==='walkway')return crossGallery(linksFrom(34).find(g=>g.exits.some(e=>e.site===21)),sites[34])
    const p=key==='chunfeng'?viewpoint(places[10]):key==='bridge'?viewpoint(places[5]):Object.hasOwn(fieldViews,key)?fieldView(key):guideByKey.get(key)
    travel(p)
    if(key==='map'){
      follow(.016);renderer.render(scene,camera);load.hidden=true;ui.campus()
    }
  }
  openStop(firstStop)
  addEventListener('hashchange',()=>openStop(location.hash.slice(1)))
  addEventListener('resize',resize);addEventListener('blur',clear)
  const shortcuts={KeyB:'bike',KeyM:'map',KeyJ:'journal',KeyP:'snap',Escape:'pause',Space:'jump',KeyT:'time',KeyE:'interact',KeyG:'directory',KeyR:'weather',KeyV:'view'}
  addEventListener('keydown',e=>{
    if(session){
      if(e.code==='Escape'||e.code==='KeyE'||e.code==='Space'){
        e.preventDefault();if(!e.repeat){if(e.code==='Escape')finish();else session.press()}
      }
      return
    }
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
    if(!state.paused&&!state.aerial&&!e.repeat&&/^Digit[1-5]$/.test(e.code)){
      const mode=['walk','board','bike','scooter','car'][Number(e.key)-1]
      if(mode&&!changeMode(mode)&&mode==='car'&&!state.inside&&!state.deck&&!state.boat&&!state.lookout&&!state.fall)ui.shortcut('transport')
      return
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
    wallImpact=0
    if(state.fall){
      const {start,side,riding}=state.fall
      if(t-start<fallDuration){hero.fall(t,t-start,side,riding);return 0}
      state.fall=null;lastHud=-1
    }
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
    const driving=state.mode==='car',motor=driving||state.mode==='scooter',board=state.mode==='board'
    const top=state.boat?(boost?5:3):driving?(boost?19:12):motor?(boost?16:10):board?(boost?9:5.5):state.bike?(boost?15.9:10.7):(boost?6.55:3.25)
    dir.set(key('KeyD')-key('KeyA')+joyX,0,key('KeyS')-key('KeyW')+joyZ).clampLength(0,1)
    const steering=-dir.x
    if(motor){
      motorSpeed=T.MathUtils.damp(motorSpeed,-dir.z*(dir.z>0?3.4:top),dir.z===0?6:3,dt)
      const turn=-steering*clamp(motorSpeed*(driving?.23:.48),-1.95,1.95)*dt
      if(!driving||fitsCar(pos.x,pos.z,heading+turn)){heading+=turn;state.yaw+=turn}
      if(!drag&&motorSpeed>1)state.yaw+=Math.sin(heading-state.yaw)*dt*4
      hero.root.rotation.y=-heading;vel.set(Math.sin(heading)*motorSpeed,0,-Math.cos(heading)*motorSpeed)
    }else{
      dir.applyAxisAngle(T.Object3D.DEFAULT_UP,-state.yaw).multiplyScalar(top)
      vel.lerp(dir,1-Math.exp(-dt*(state.boat?2.4:state.mode!=='walk'?7:17)))
    }
    const speed=vel.length()
    if(speed>.15&&!motor){
      const turn=Math.atan2(vel.x,-vel.z)-heading
      heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-14*dt))
      hero.root.rotation.y=-heading
    }
    vertical-=dt*13.55;lift=Math.max(0,lift+vertical*dt);if(!lift)vertical=0
    if(state.boat){
      const x=pos.x+vel.x*dt,z=pos.z+vel.z*dt
      if(canRow(x,pos.z))pos.x=x
      if(canRow(pos.x,z))pos.z=z
      pos.y=waterLevel+.074+.018*Math.sin(t*2.5);phase+=dt*(.56+speed*1.06)
      hero.animate(t,phase,speed,false,0,true);return speed
    }
    // Keep the capsule at leg height even mid-jump to prevent hopping through the lake edge.
    const n=Math.max(1,Math.ceil(dt*speed/.2))
    const oldX=pos.x,oldZ=pos.z
    for(let i=0;i<n;i++){
      const x=pos.x+vel.x*dt/n,z=pos.z+vel.z*dt/n
      if(driving){
        if(fitsCar(x,z,heading)){pos.x=x;pos.z=z}
        else {motorSpeed=0;vel.setScalar(0);break}
        continue
      }else if(state.deck){
        if(onDeck(state.deck.gallery,x,pos.z))pos.x=x
        if(onDeck(state.deck.gallery,pos.x,z))pos.z=z
      }else{
        if(state.inside||canStep(pos.x,pos.z,x,pos.z))pos.x=x
        if(state.inside||canStep(pos.x,pos.z,pos.x,z))pos.z=z
      }
      const floor=state.deck?deckHeight:state.inside?0:ground(pos.x,pos.z)
      capsule.start.set(pos.x,floor+.346,pos.z);capsule.end.set(pos.x,floor+1.42,pos.z)
      const hit=(state.inside?.world||world).capsuleIntersect(capsule)
      if(hit){
        pos.x+=hit.normal.x*hit.depth;pos.z+=hit.normal.z*hit.depth
        if(state.mode!=='walk'&&lastMoving>6&&-vel.dot(hit.normal)>8.4)wallImpact=vel.x*hit.normal.z-vel.z*hit.normal.x<0?-1:1
      }
    }
    pos.y=(state.deck?deckHeight:state.inside?0:ground(pos.x,pos.z))+lift
    const distance=Math.hypot(pos.x-oldX,pos.z-oldZ)
    const stair=!state.inside&&!state.deck&&!state.bike&&(onLakeSteps(pos.x,pos.z)||nearPath(hong,pos.x,pos.z)||Math.abs(pos.x)<35&&pos.z< -360&&pos.z> -511&&pos.y>0)
    if(state.mode!=='walk')cycleDistance+=motorSpeed<0?-distance:distance
    else phase+=distance*(stair?4.19:2.54)
    const moving=distance/dt
    lastMoving=moving
    if(state.mode==='walk'&&!state.inside&&moving>4.6&&!memory.get('ran')){
      runDistance+=distance;if(runDistance>6)memory.set('ran')
    }
    hero.animate(t,state.bike?crankAngle(cycleDistance):phase,driving?0:moving,state.bike,lift,false,state.mode==='walk'&&!state.inside&&!state.deck&&state.weather===2,driving,stair&&state.mode==='walk'?ground:null)
    if(driving)car.update(t,moving,cycleDistance,steering,state.night)
    else if(board||motor)ride.update(state.mode,t,moving,cycleDistance,steering,state.night)
    return moving
  }
  function follow(dt){
    const driving=state.mode==='car'
    head.visible=!(driving&&state.first)
    if(driving&&state.first){
      hero.root.visible=true;camera.fov=68;camera.updateProjectionMatrix()
      camera.position.set(-.344,1.27,.077).applyQuaternion(hero.root.quaternion).add(pos)
      camera.rotation.set(-pitch,-state.yaw,0,'YXZ');return
    }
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
    const fall=state.fall?Math.sin(pi*clamp((t-state.fall.start)/fallDuration,0,1)):0
    const yaw=side?heading-pi/2:state.yaw,tilt=side?.038:pitch+fall*.16
    const distance=side?clamp(camDist*.65,2.7,6)*Math.max(1,1.06/camera.aspect):camDist+(driving?2:state.bike?.8:0)
    const fov=state.lookout?clamp(camDist*13,30,78):side?38:camera.aspect<.83?68:state.first||state.inside?64:54
    if(fov!==camera.fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.rotation.set(-tilt,-yaw,0,'YXZ')
    if(state.lookout){
      camera.position.set(tower[0]+Math.sin(yaw)*6.18,towerBase.podium+29.91,tower[1]-Math.cos(yaw)*6.18)
      hero.root.visible=false;return
    }
    if(state.first||(state.boat&&nearPath(hong,pos.x,pos.z,6.5))){
      hero.root.visible=false;camera.position.copy(pos);camera.position.y=eyeFloor+lift+(state.boat?1.26:1.59-fall*1.06)
      if(state.fall)camera.rotateZ(fall*state.fall.side*.32)
      return
    }
    ray.origin.set(pos.x,eyeFloor+lift*.34+(side?.92:1.49),pos.z)
    ray.direction.set(-Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt)+(side?0:.51/5.5),Math.cos(yaw)*Math.cos(tilt)).normalize()
    if(state.inside&&ray.direction.y>0)ray.direction.y=Math.min(ray.direction.y,.54)
    const hit=(state.inside?.world||world).rayIntersect(ray)
    let d=hit?Math.min(distance,Math.max(.15,hit.distance-.2)):distance
    if(state.deck&&ray.direction.y>0)d=Math.min(d,(7.18-ray.origin.y)/ray.direction.y)
    camera.position.copy(ray.origin).addScaledVector(ray.direction,d)
    camera.position.y=Math.max((state.inside?0:state.boat?waterLevel:ground(camera.position.x,camera.position.z))+.32,camera.position.y)
    if(!state.inside&&!state.boat&&hillHeight(pos.x,pos.z)>0){
      camera.position.y=Math.max(camera.position.y,hillHeight(camera.position.x,camera.position.z)+1.06)
    }
    hero.root.visible=d>1.28
  }
  function proximity(){
    let nearest=Infinity;state.near=null
    if(state.seat||state.fall)return
    if(state.lookout){state.near={label:'返回塔下',act:leave};return}
    function offer(point,radius,label,act){
      const d=Math.hypot(pos.x-point.x,pos.z-point.z)
      if(d<radius&&d<nearest){nearest=d;state.near={label,act}}
    }
    const h=state.inside,story=ui.story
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
      const {room,site}=h
      if(h.card?.visible)offer(h.card.position,1.85,'捡起饭卡',()=>story.open('card'))
      if(room==='健身房')offer({x:0,z:3.5},1.9,'哑铃弯举',()=>start('gym'))
      if(room==='主球场'&&site.id===7){
        offer({x:0,z:20},2.8,story.eligible('cup')?'报名院际五球赛':'罚球练习',()=>story.eligible('cup')?story.open('captain'):start('basket'))
        offer({x:7.9,z:0},3.5,'罚球练习',()=>start('basket'))
        offer(host.root.position,3.1,'和阿岑聊聊',()=>story.open('captain'))
      }
      if(room==='4102 教室'&&site.id===17){
        const exam=story.eligible('exam')
        offer({x:1.92,z:8.5},2.45,exam?'参加期末考':'看看复习纸条',()=>story.open(exam?'exam':'lecture'))
        offer(host.root.position,2.6,'和小满复习',()=>story.open('lecture'))
      }
      if(room==='2F 局解实验室'&&site.id===20)offer({x:2.45,z:3.98},2.86,'观察心脏模型',()=>story.open('model'))
      if(room==='四楼赠书专区'&&story.eligible('service'))offer(host.root.position,3,'支教队在备课',()=>story.open('service'))
      if(room===danceRoom&&story.eligible('dance'))offer(host.root.position,3,'街舞队合练',()=>story.open('dance'))
      if(room==='社团活动室'&&site.id===7&&story.eligible('comic'))offer(host.root.position,3,'动漫社在赶稿',story.comic)
      if(h.shop)offer(host.root.position,3.56,'和红阿姨聊聊',ui.auntie)
      else if(host.root.visible)offer(host.root.position,2.45,'交谈',()=>ui.talk(-1))
      state.near??={label:'楼层与房间',act:ui.directory}
    }else if(state.boat){state.near={label:'返回景湖西阶',act:sail}}
    else{
      offer(dock,4.6,'景湖划船',sail)
      if(onLakeSteps(pos.x,pos.z)?.sign===1)offer(pos,1,'景湖划船',sail)
      offer(shopDoor,4.21,'进入 7-Eleven',()=>enter(sites[24],sites[24].rooms[0]))
      offer(wishPoint,3.86,state.wish?'查看许愿牌':'挂许愿牌',ui.wish)
      for(const door of labSideDoors){
        const site=sites[door.site]
        offer(door,3.35,`进入${site.name}`,()=>enter(site,'',1,door))
      }
      sites.forEach(s=>{
        if(!onEntranceLanding(s.id,pos.x,pos.z))return
        const enterSite=()=>enter(s)
        const label=state.hour<6&&s.type==='dorm'?'门禁 · 去夜归窗':closedLibrary(s,state.hour)?'图书馆已闭馆':`进入${s.name}`
        offer(s,s.id===35?2.25:4.2,label,enterSite)
        if(s.link){
          const [x,z]=s.link.at(0,-s.link.depth/2-1.4)
          offer({x,z},3.7,`进入${s.name}`,()=>enter(s,'',1,{x,z,yaw:s.yaw+Math.PI}))
        }
        if(chunfengSites.includes(s.id)||s.block?.court){
          offer(s.block.box,3.65,`进入${s.name}`,enterSite)
          offer({x:s.block.box.x,z:s.block.box.top-.5},3.5,`进入${s.name}`,enterSite)
          if(s.id===11)offer({x:s.block.box.x,z:s.block.box.bottom+.5},3.5,`进入${s.name}`,enterSite)
        }
        if(s.id===1)for(const side of [-1,1])offer({x:s.x+side*8.16,z:s.z-1.6},4.34,'进入图书馆',enterSite)
      })
      if(state.hour<6)for(const w of nightEntriesBySite.windows.values())offer(w,2.6,`翻窗进入${w.site.name}`,()=>enter(w.site))
      for(const post of posts)offer(post,3.9,post.name,ui.guard)
      for(const guard of security.guards)if(guard.root.visible)offer(guard.root.position,3.1,'和保安交谈',ui.guard)
      for(const npc of volunteers)if(npc.root.visible){
        const patrol=npc.id==='student'&&story.eligible('patrol')
        offer(npc.root.position,3.5,patrol?'值勤同学叫住了你':npc.label,()=>{changeMode('walk');story.open(patrol?'patrol':npc.id)})
      }
      const seat=benchNear(k.benches,pos)
      if(seat&&state.mode==='walk')offer(seat,1.66,'坐下休息',()=>start('bench',seat))
      if(state.mode==='walk')for(const cat of cats.cats){
        const stage=memory.get('care'+cat.id)
        const pet=()=>start('pet',cat)
        offer(cat.root.position,2.65,stage===2?'查看送医记录':stage?`看看${cat.name}`:`摸摸${cat.name}`,()=>{
          if(stage)story.cat(cat,()=>{document.querySelector('#overlay').close();pet()})
          else pet()
        })
      }
      if(!state.near)crowd.people.forEach(s=>{if(s.root.visible&&!s.down)offer(s.root.position,2.7,s.visitor!=null?'和国际访客交谈':'交谈',()=>s.visitor!=null?ui.visitor(s.visitor):ui.talk(s.role))})
    }
  }
  function frame(now){
    const dt=clamp((now-prev)*.001,.001,.085);prev=now
    if(state.paused||document.hidden)return
    t+=dt
    if(session){
      session.update(t,dt)
      if(!session)return
      if(session.scene){renderer.render(session.scene,camera);return}
      if(!state.inside){
        sky(t,pos,dusk,state,heading);crowd.update(t,state,null,dt);cats.update(t,state);swans.update(t,state);herd.update(t,state)
      }
      renderer.render(state.inside?.scene||scene,camera);return
    }
    previousPos.copy(pos)
    const speed=walk(dt)
    if(!state.inside&&Math.abs(pos.z-flagBase.z)<220&&Math.abs(pos.x)<220)setWind(nationalFlag,t,state.weather)
    if(!state.inside){
      if(state.arrival&&Math.hypot(pos.x-state.arrival.x,pos.z-state.arrival.z)>10)state.arrival=null
      const contact=!state.deck&&!state.boat&&!state.lookout&&!state.fall&&t>=invulnerableUntil&&lift<.48
      const hit=crowd.update(t,state,contact?previousPos:null,dt)
      if(contact&&(wallImpact||hit)){
        if(state.mode==='car'){clear();invulnerableUntil=t+1.5}
        else fallOver(wallImpact||hit.side)
      }
      for(const npc of volunteers){
        const p=npc.root.position
        npc.root.visible=!state.boat&&p.distanceToSquared(pos)<1600&&(ui.story.eligible(npc.id)||npc.id==='student'&&ui.story.eligible('patrol'))
        if(npc.root.visible){npc.root.rotation.y=Math.atan2(p.x-pos.x,p.z-pos.z);npc.animate(t,0,0,false,0)}
      }
    }
    swans.update(t,state);cats.update(t,state);herd.update(t,state);security.update(t,state)
    state.hour=(state.hour+dt/60)%24
    nightEntriesBySite.floor.visible=state.hour<6
    if(closedLibrary(state.inside?.site,state.hour)){
      travel(state.inside.site);ui.closed();return
    }
    for(const cat of cats.cats){
      const key='care'+cat.id
      if(memory.get(key)!==2)continue
      if((state.hour-memory.get(key+'At')+24)%24>=3)memory.set(key,3)
      else cat.root.visible=false
    }
    const solar=12-Math.abs(state.hour-12)
    dusk=T.MathUtils.damp(dusk,clamp((8-solar)/1.55,0,1),4.2,dt)
    state.night=T.MathUtils.damp(state.night,clamp((6.1-solar)/1.3,0,1),4.2,dt)
    if(state.inside){
      if(state.inside.room===danceRoom)host.root.visible=ui.story.eligible('dance')
      host.root.rotation.y=Math.atan2(host.root.position.x-pos.x,host.root.position.z-pos.z)
      host.animate(t,0,0,false,0)
      state.inside.windows.forEach(m=>m.color.set(0xc2e9fa).multiplyScalar((1-state.night*.94)*(state.weather?.68:1)))
    }else{sky(t,pos,dusk,state,heading);boatUpdate(state,heading,t,phase)}
    follow(dt)
    if(t-lastHud>.047){proximity();ui.update(t,speed);lastHud=t}
    renderer.render(state.inside?.scene||scene,camera)
    if(!load.hidden)load.hidden=true
  }
  renderer.setAnimationLoop(frame)
}

boot().catch(error=>{
  load.textContent='场景加载失败，请确认浏览器已打开 WebGL 2。';console.error(error)
})
