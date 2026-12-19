import * as T from 'three'
import {createElement,Feather,LogOut,Wind} from 'lucide'
import {part} from '../../actors/avatar/avatar-mesh.js'
import {student} from '../../actors/player/people.js'
import {solveLeg,soleOffset} from '../../vehicles/bicycle/cycling.js'
import './badminton.css'

const {smoothstep}=T.MathUtils
const up=new T.Vector3(0,1,0),strings=.48
const earliest=.36,latest=.055,refeed=.91
const feedTimes=[1.52,1.37,1.61,1.43]

function racket({add,line}){
  line(0x182d37,[-.09,0,0],[.105,0,0],.018)
  for(let i=0;i<6;i++)line(0xe9ac50,[i*.03-.08,0,0],[i*.03-.074,0,0],.019)
  line(0x145168,[.1,0,0],[.34,0,0],.007)
  add(0xf6b535,new T.TorusGeometry(.15,.009,7,40),new T.Vector3(strings,0,0),null,new T.Vector3(1,.77,1))
  for(let i=-6;i<=6;i++){
    const a=i/7,b=Math.sqrt(1-a*a)
    line(0xf5fff8,[strings+.15*a,-.115*b,0],[strings+.15*a,.115*b,0],.0017,.0017,4)
    line(0xf5fff8,[strings-.15*b,.115*a,0],[strings+.15*b,.115*a,0],.0017,.0017,4)
  }
}

export function shuttlecock({egg,loft,line}){
  egg(0xffce36,0,0,0,.034,.036,.034)
  loft(0x194454,[[.009,.033,.033],[.026,.031,.031]])
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7,x=Math.cos(a),z=Math.sin(a)
    line(0xffffff,[x*.024,.023,z*.024],[x*.068,.147,z*.068],.014,.004,6)
  }
  loft(0xffffed,[[.092,.053,.053],[.098,.056,.056]])
}

export function racketPlayer(person,equipment={key:'badminton:racket',draw:racket,reach:strings}){
  const {root}=person,get=name=>root.getObjectByName(name)
  const torso=get('Torso'),head=get('Head'),arm=get('RightShoulder'),elbow=get('RightElbow'),hand=get('RightHand')
  const sleeve=elbow.children.find(o=>o.isMesh),palm=hand.children.find(o=>o.isMesh)
  const legs=['Left','Right'].map(side=>({hip:get(side+'Hip'),knee:get(side+'Knee'),foot:get(side+'Foot'),angles:{}}))
  person.animate(0,0,0,false,0,false,false,true)
  const grip=sleeve.geometry,bat=part(hand,equipment.key,equipment.draw)
  const left=get('LeftShoulder'),leftElbow=get('LeftElbow')
  bat.name='BadmintonRacket'
  // At age zero the racket has a fixed strike point, independent of the wind-up duration.
  function pose(t,age,windup){
    person.animate(t,0,0,false,0)
    sleeve.geometry=grip;palm.visible=true
    const ready=smoothstep(age,-windup,-windup*.54),strike=smoothstep(age,-windup*.54,0)
    const follow=smoothstep(age,0,.16),recover=1-smoothstep(age,.16,.57)
    const load=(ready-strike)*recover,hit=strike*recover,sweep=follow*recover
    const h=.837-.083*load+.05*hit-.041*sweep
    torso.position.set(0,h-.01,0);torso.rotation.set(-.16+.11*load-.08*sweep,-.38*load+.08*hit+.37*sweep,0)
    head.rotation.set(.24,-torso.rotation.y,0)
    for(const [i,{hip,knee,foot,angles}] of legs.entries()){
      hip.position.y=h
      solveLeg(h-soleOffset,i?-.105:.105,0,angles)
      hip.rotation.x=angles.hip;knee.rotation.x=angles.knee;foot.rotation.x=angles.ankle
    }
    left.rotation.set(.37+.48*load-.43*hit,0,-.37-.3*hit)
    leftElbow.rotation.x=.68
    arm.rotation.set(.27-.48*load+.72*hit+.55*sweep,0,.36+.68*load+.13*hit-.83*sweep)
    elbow.rotation.x=1.08+.61*load-.44*hit+.4*sweep
    // Align the grip's X axis with the shaft while the elbow drives the stroke.
    elbow.getWorldQuaternion(hand.quaternion).invert().multiply(root.quaternion)
    hand.rotateX(-.34+.94*load-.97*sweep)
    hand.rotateZ(1.18-.37*load+.16*hit+.51*sweep)
  }
  pose(0,0,.3)
  const contact=bat.localToWorld(new T.Vector3(equipment.reach,0,0))
  return {pose,contact,bat}
}

function controls(){
  const game=document.createElement('section')
  game.id='badmintonGame';game.setAttribute('aria-label','羽毛球练习')
  game.innerHTML=`<div class="bm-score"><h2>羽毛球练习</h2><span>连续回球 <b>0</b></span><span>最佳 <strong>0</strong></span></div>
    <button type="button" class="bm-exit">退出</button>
    <div class="bm-bar"><div class="bm-timing"><div role="status"></div>
      <div class="bm-track"><span></span><i></i></div></div>
      <button type="button" class="bm-action">挥拍</button></div>`
  const find=s=>game.querySelector(s),exit=find('.bm-exit'),action=find('.bm-action')
  find('h2').prepend(createElement(Feather));exit.prepend(createElement(LogOut));action.prepend(createElement(Wind))
  document.body.append(game)
  return {game,action,exit,status:find('[role=status]'),count:find('b'),best:find('strong'),
    target:find('.bm-track span'),marker:find('.bm-track i')}
}

export function badmintonSession({state,hero,camera,finish,chime},object){
  const {scene}=state.inside,{root}=hero,{x,y=0,z}=object,ui=controls()
  const saved={position:root.position.clone(),rotation:root.rotation.clone(),visible:root.visible,
    camera:camera.position.clone(),view:camera.quaternion.clone(),fov:camera.fov}
  const partner=student(scene,0xf78c55,0x1d5761,false,3)
  partner.root.name='BadmintonPartner';partner.root.position.set(x+.23,y+.022,-z);partner.root.rotation.y=Math.PI
  root.visible=true;root.position.set(x-.23,y+.022,z);root.rotation.y=0
  const near=racketPlayer(hero),far=racketPlayer(partner),shuttle=part(scene,'badminton:shuttle',shuttlecock)
  shuttle.name='Shuttlecock'
  const shadow=new T.Mesh(new T.CircleGeometry(.103,24),new T.MeshBasicMaterial({color:0x10282c,transparent:true,opacity:.4,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2;scene.add(shadow)
  const velocity=new T.Vector3()
  let mode,elapsed,duration,arc,streak=0,best=0,feed=0,lastTime=0,disposed=false
  let swingAge=1,windup=.2,attempted=false,queued=false

  function frame(){
    if(disposed)return
    const short=innerHeight<500
    camera.position.set(x+.36,y+3.27,z+4.4)
    camera.lookAt(x+.14,y+(short?-.28:.07),0)
    camera.fov=Math.max(short?70:58,T.MathUtils.radToDeg(2*Math.atan(.33/camera.aspect)))
    camera.updateProjectionMatrix()
  }
  function incoming(){
    mode='incoming';elapsed=0;attempted=queued=false
    duration=feedTimes[feed++%feedTimes.length];arc=1.23*duration
    ui.target.style.left=`${100*(1-earliest/duration)}%`
    ui.target.style.width=`${100*(earliest-latest)/duration}%`
    ui.status.textContent='来球'
  }
  function press(){
    if(disposed||state.paused||mode!=='incoming'||attempted)return
    const remaining=duration-elapsed
    attempted=true;swingAge=0
    queued=remaining>=latest&&remaining<=earliest
    windup=queued?remaining:.16
    ui.status.textContent=queued?'挥拍':remaining>earliest?'过早':'过晚'
    ui.game.classList.remove('bm-ready')
  }
  function draw(){
    const feeding=mode==='incoming',miss=mode==='miss'
    near.pose(lastTime,swingAge-windup,windup)
    const farAge=feeding?elapsed:elapsed-(miss?refeed:duration)
    far.pose(lastTime,farAge,.32)
    const start=mode==='return'?near.contact:far.contact,end=mode==='return'?far.contact:near.contact
    // Decelerate horizontally and turn the cork into the tangent of the flight path.
    const ground=(1+Math.sqrt(1+(end.y-y-.06)/arc))/2
    const u=miss?Math.min(ground,1+elapsed/duration):elapsed/duration,travel=u*(1.34-.34*u)
    const p=shuttle.position.lerpVectors(start,end,travel)
    p.y+=4*arc*u*(1-u)
    velocity.subVectors(end,start).multiplyScalar(1.34-.68*u);velocity.y+=4*arc*(1-2*u)
    shuttle.quaternion.setFromUnitVectors(up,velocity.normalize().negate())
    shuttle.visible=shadow.visible=!miss||elapsed<.55
    shadow.position.set(p.x,y+.027,p.z);shadow.scale.setScalar(1+.17*p.y)
    const left=duration-elapsed,ready=feeding&&!attempted&&left<=earliest&&left>=latest
    ui.game.classList.toggle('bm-ready',ready)
    ui.marker.style.left=`${feeding?100*elapsed/duration:0}%`
    if(feeding&&!attempted){
      const status=ready?'回球':left<latest?'过晚':'来球'
      if(status!==ui.status.textContent)ui.status.textContent=status
    }
  }
  function update(t,dt){
    if(disposed||state.paused)return
    lastTime=t
    while(dt>0){
      const end=mode==='miss'?refeed:duration,step=Math.min(dt,end-elapsed)
      elapsed+=step;swingAge+=step;dt-=step
      if(end-elapsed>1e-9)break
      if(mode==='incoming'){
        elapsed=0
        if(queued){
          mode='return';streak++;best=Math.max(best,streak)
          const clean=Math.abs(windup-.2)<.065
          duration=clean?1.09:1.31;arc=clean?1.14:1.65
          ui.count.textContent=streak;ui.best.textContent=best
          ui.status.textContent=clean?'漂亮回球':'成功回球';chime?.(690,.09,.06,380)
        }else{
          mode='miss';streak=0;ui.count.textContent='0'
          if(!attempted)ui.status.textContent='未接到'
          chime?.(193,.12,.04,115)
        }
      }else{incoming();chime?.(475,.08,.045,270)}
    }
    draw()
  }
  function dispose(){
    if(disposed)return
    disposed=true;window.removeEventListener('resize',frame)
    ui.action.onclick=ui.exit.onclick=null;ui.game.remove()
    near.bat.removeFromParent();partner.root.removeFromParent();shuttle.removeFromParent();shadow.removeFromParent()
    shadow.geometry.dispose();shadow.material.dispose()
    root.position.copy(saved.position);root.rotation.copy(saved.rotation);root.visible=saved.visible
    hero.animate(lastTime,0,0,false,0)
    camera.position.copy(saved.camera);camera.quaternion.copy(saved.view);camera.fov=saved.fov;camera.updateProjectionMatrix()
  }
  ui.action.onclick=press;ui.exit.onclick=()=>finish()
  window.addEventListener('resize',frame)
  incoming();frame();draw()
  return {update,press,dispose}
}
