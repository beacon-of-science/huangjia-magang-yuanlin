import * as T from 'three'
import {createElement,Dumbbell,LogOut,RotateCcw,Play} from 'lucide'
import './fitness.css'

const sets=3,reps=5,liftTime=1.08
const {smoothstep}=T.MathUtils

function weights(hero){
  const geometry=new T.CylinderGeometry(1,1,1,12).rotateZ(Math.PI/2)
  const material=new T.MeshLambertMaterial()
  const parts=[[0,.021,.32,0xbac9ce]]
  for(const s of [-1,1])parts.push([s*.123,.096,.09,0x182c34],[s*.123,.098,.021,0xffae48],
    [s*.17,.064,.01,0x385359],[s*.177,.026,.008,0xffae48])
  // Borrow the avatar's closed grip. Normal animation restores its relaxed forearm.
  hero.animate(0,0,0,false,0,false,false,true)
  const arms=['Left','Right'].map((prefix,i)=>{
    const hand=hero.root.getObjectByName(prefix+'Hand'),elbow=hand.parent
    const sleeve=elbow.children.find(o=>o.isMesh),palm=hand.children.find(o=>o.isMesh)
    const weight=new T.InstancedMesh(geometry,material,parts.length)
    weight.name='Dumbbell';weight.castShadow=true
    parts.forEach(([x,r,length,color],j)=>{
      weight.setMatrixAt(j,new T.Matrix4().makeScale(length,r,r).setPosition(x,0,0))
      weight.setColorAt(j,new T.Color(color))
    })
    hand.add(weight)
    return {hand,elbow,sleeve,palm,grip:sleeve.geometry,weight,side:i*2-1}
  })
  return {
    pose(t,bend){
      hero.animate(t,0,0,false,0)
      for(const {hand,elbow,sleeve,palm,grip,side} of arms){
        sleeve.geometry=grip;palm.visible=true
        elbow.parent.rotation.set(-.06+.21*bend,0,side*.19)
        elbow.rotation.x=.29+2.03*bend
        hand.rotation.set(.14,-side*.28*(1-bend),0)
      }
    },
    dispose(){
      for(const {weight} of arms){weight.removeFromParent();weight.dispose()}
      geometry.dispose();material.dispose()
    }
  }
}

export function fitnessSession({state,hero,camera,finish,chime}){
  const game=document.createElement('section')
  game.id='fitnessGame'
  game.innerHTML=`<h2>哑铃弯举</h2><button type="button" class="fit-exit">退出</button>
    <div class="fit-panel">
      <div class="fit-stats"><b></b><span></span><strong></strong></div>
      <div class="fit-meter"><i></i></div>
      <div class="fit-feedback" role="status"></div>
      <button type="button" class="fit-action"></button>
    </div>`
  const find=selector=>game.querySelector(selector)
  const exit=find('.fit-exit'),action=find('.fit-action'),feedback=find('.fit-feedback')
  const meter=find('.fit-meter'),pointer=find('i'),panel=find('.fit-panel')
  exit.prepend(createElement(LogOut));find('h2').prepend(createElement(Dumbbell))
  document.body.append(game)

  const {root}=hero,visible=root.visible,fov=camera.fov
  const dumbbells=weights(hero)
  root.visible=true;root.position.set(0,.018,3.5);root.rotation.y=Math.PI-.52
  let set=1,count=0,score=0,perfect=0,phase=0,elapsed=0,lastTime=0
  let mode='ready',disposed=false

  function frame(){
    const rect=panel.getBoundingClientRect(),side=rect.left>innerWidth/2
    const height=side?innerHeight:rect.top
    const span=Math.max(2.16*innerHeight/Math.max(1,height-42),1.38/camera.aspect)
    const x=side?span*camera.aspect*(.5-rect.left/innerWidth/2):0
    camera.position.set(x,innerWidth<600&&!side?1.83:1.37,6.65)
    camera.lookAt(x,.98-span*(1-height/innerHeight)/2,3.5)
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(span/6.3));camera.updateProjectionMatrix()
  }

  function stats(){
    find('b').textContent=`第 ${set} / ${sets} 组`
    find('.fit-stats span').textContent=`${count} / ${reps} 次`
    find('strong').textContent=`${score} 分`
  }
  function startSet(){
    mode='ready';count=phase=elapsed=0
    meter.hidden=false;pointer.style.left='0%'
    feedback.textContent='瞄准绿色区域'
    action.replaceChildren(createElement(Dumbbell),'弯举')
    stats()
  }
  function endSet(){
    state.memory?.set('trained')
    const done=set===sets
    mode=done?'done':'rest';meter.hidden=true
    feedback.textContent=done?`训练完成 · ${sets*reps} 次 · 完美 ${perfect} 次`:`第 ${set} 组完成 · 休息一下`
    action.replaceChildren(createElement(done?RotateCcw:Play),done?'再练一次':'下一组')
    chime?.(660,.32,.09,done?1320:880)
  }
  function press(){
    if(disposed||state.paused)return
    if(mode==='rest'||mode==='done'){
      if(mode==='done'){set=1;score=perfect=0}else set++
      startSet();return
    }
    if(mode!=='ready')return
    const error=phase%1-.5
    elapsed=0
    if(Math.abs(error)>.15){
      mode='miss';feedback.textContent=error<0?'太早了':'太晚了'
      chime?.(220,.11,.05,120);return
    }
    const bullseye=Math.abs(error)<=.06
    mode='lift';count++;score+=bullseye?100:60
    if(bullseye)perfect++
    feedback.textContent=bullseye?'完美 +100':'不错 +60'
    stats();chime?.(bullseye?880:550,.16,.085)
  }
  function update(t,dt){
    if(disposed||state.paused)return
    lastTime=t;elapsed+=dt
    if(mode!=='rest'&&mode!=='done'){
      phase=(phase+dt/(1.8-.12*set))%2
      pointer.style.left=`${(1-Math.abs(1-phase))*100}%`
      if((mode==='lift'&&elapsed>=liftTime)||(mode==='miss'&&elapsed>=.4)){
        if(count===reps)endSet()
        else {mode='ready';feedback.textContent='瞄准绿色区域'}
      }
    }
    const bend=mode==='lift'?smoothstep(elapsed,0,.42)*(1-smoothstep(elapsed,.54,liftTime)):0
    dumbbells.pose(t,bend)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    window.removeEventListener('resize',frame)
    game.remove();dumbbells.dispose();hero.animate(lastTime,0,0,false,0)
    root.visible=visible;camera.fov=fov;camera.updateProjectionMatrix()
  }
  action.onclick=press;exit.onclick=()=>finish()
  window.addEventListener('resize',frame)
  startSet();frame();dumbbells.pose(0,0)
  return {update,press,dispose}
}
