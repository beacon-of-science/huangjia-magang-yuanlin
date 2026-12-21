import * as T from 'three'
import {createElement,PawPrint,HandHeart,WandSparkles,AudioLines,Soup,LogOut,MapPin} from 'lucide'
import * as symbols from 'lucide'
import {nameCat} from '../../actors/animals/campus-cats.js'
import {petContact} from '../../actors/animation/pet-contact.js'
import './pet-session.css'

const actions=[
  {key:'pet',label:'摸摸',icon:HandHeart,response:'舒服地眯起了眼睛',sound:'purr',beat:.56},
  {key:'play',label:'逗玩',icon:WandSparkles,response:'扑向了彩球！',sound:'rattle',beat:.68},
  {key:'call',label:'呼唤',icon:AudioLines,response:'转过头，喵了一声',sound:'cat',beat:.48},
  {key:'feed',label:'喂食',icon:Soup,response:'低头吃起了猫粮',sound:'crunch',beat:1.21},
  {key:'paw',label:'握爪',icon:PawPrint,response:'把小爪子搭在了你手上',beat:1}
]
const icon=shape=>createElement(shape,{'aria-hidden':'true'})

function controls(cat){
  const panel=document.createElement('section')
  panel.id='petSession'
  panel.setAttribute('aria-label',`和${cat.name}互动`)
  panel.innerHTML=`<div class="pet-name"><h2></h2><span></span><small></small><div class="pet-trust"></div></div>
    <div class="pet-tools"><button type="button" id="catRename" title="取名字" aria-label="取名字"></button>
      <button type="button" id="catPhoto" title="拍照 · P" aria-label="拍照"></button>
      <button type="button" class="pet-exit" title="退出" aria-label="退出"></button></div>
    <form hidden><label for="catNickname">给猫咪取名字</label><input id="catNickname" autocomplete="off" maxlength="8" placeholder="汉字、字母或数字">
      <output role="alert"></output><div><button type="button" id="catReset">原名</button><button type="button" id="catCancel">取消</button><button type="submit">保存</button></div></form>
    <div class="pet-dock"><p role="status" aria-live="polite"></p>
      <div class="pet-actions"></div></div>`
  const find=selector=>panel.querySelector(selector),exit=find('.pet-exit')
  find('h2').append(icon(PawPrint),cat.name)
  find('.pet-name span').append(icon(MapPin),cat.place)
  find('small').textContent=cat.home.coat+' · '+cat.home.trait
  const trust=find('.pet-trust'),hearts=Array.from({length:5},()=>icon(symbols.Heart||PawPrint))
  trust.append(...hearts)
  function affinity(){
    const level=cat.trust||0
    trust.setAttribute('aria-label',`亲近度 ${level}/5`)
    hearts.forEach((heart,i)=>heart.classList.toggle('earned',i<level))
  }
  affinity()
  find('#catRename').append(icon(symbols.Pencil||PawPrint))
  find('#catPhoto').append(icon(symbols.Camera||MapPin))
  find('#catPhoto').hidden=!document.getElementById('snap')
  exit.prepend(icon(LogOut))
  const form=find('form'),input=find('input')
  function edit(open){
    form.hidden=!open;find('output').textContent=''
    if(open){input.value=cat.name;input.focus();input.select()}
    else find('#catRename').focus()
  }
  find('#catRename').onclick=()=>edit(form.hidden)
  find('#catCancel').onclick=()=>edit(false)
  find('#catReset').onclick=()=>{input.value=cat.home.name}
  form.onkeydown=e=>{
    e.stopPropagation()
    if(e.code==='Escape'&&!e.isComposing){e.preventDefault();edit(false)}
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const message=nameCat(cat,input.value)
    find('h2').replaceChildren(icon(PawPrint),cat.name)
    panel.setAttribute('aria-label',`和${cat.name}互动`)
    if(message)find('output').textContent=message
    else edit(false)
  }
  const buttons=actions.map(({key,label,icon:shape})=>{
    const button=document.createElement('button')
    button.type='button';button.dataset.action=key
    button.append(icon(shape),label)
    find('.pet-actions').append(button)
    return button
  })
  document.body.append(panel)
  return {panel,exit,buttons,form,affinity,photo:find('#catPhoto'),status:find('[role=status]')}
}

export function petSession({state,hero,camera,finish,chime,audio,world,trees=[],saplings=[],garage},cats,cat,t){
  const ui=controls(cat),visible=hero.root.visible
  const {root,anchor:home}=cat,focus=new T.Vector3(),pointer=new T.Vector2(),ray=new T.Raycaster()
  const targets=[cat.body,...cat.legs.map(l=>l.paw)]
  const player=hero.root,startPos=player.position.clone(),startYaw=player.rotation.y
  const canStroke=!!hero.avatar&&!!cat.pose,viewRay=new T.Ray()
  cat.playerStroke=canStroke
  let now=t,started=t,duration=0,current=-1,disposed=false,leaving=false
  let zoom=0,forward=0,feeding=0,pendingPet=state.paused,responded=false,viewAngle,framing

  function pairFrame(){
    const landing=cat.flight||cat.jump,anchor=landing?cat.home:home,a=landing?-Math.PI/2:root.rotation.y
    const s=Math.sin(a),c=Math.cos(a),portrait=camera.aspect<.86
    const landscape=innerHeight<=520&&camera.aspect>=1.5
    const fov=portrait?48:38
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    const span=Math.max(landscape?1.64:innerHeight<560?2.15:1.77,(1.61+.13*zoom)/camera.aspect)+.12*zoom
    const distance=span/(2*Math.tan(fov*Math.PI/360)),tilt=.22+.13*feeding+.055*zoom
    const x=landscape?.44:.245,z=.2+.045*feeding
    focus.set(anchor.x+c*x+s*z,anchor.y+(portrait?.46:landscape?.44:.36),anchor.z+c*z-s*x)
    // Keep a stable view of both faces when there is a wall behind the camera.
    const layout=portrait?'tall':landscape?'wide':'normal'
    if(framing!==layout){
      framing=layout
      viewAngle=-.43
      if(world){
        viewRay.origin.copy(focus)
        function clear(x,z,width){
          const dx=x-focus.x,dz=z-focus.z,dir=viewRay.direction
          const depth=dx*dir.x+dz*dir.z
          return depth<-.08||depth>distance+width||Math.abs(dx*dir.z-dz*dir.x)>width
        }
        const parked=garage?[...garage.fleet.values()]:[]
        for(const angle of [-.43,-.76,-.15,.12,-1.04,.38,-1.31,.67]){
          viewRay.direction.set(Math.sin(a+angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(a+angle)*Math.cos(tilt))
          if((world.rayIntersect(viewRay)?.distance??Infinity)<distance+.12)continue
          if(saplings.some(([x,z])=>!clear(x,z,1.28)))continue
          if(trees.some(([x,z])=>!clear(x,z,.81))||parked.some(v=>!clear(v.x,v.z,v.length*.5+.3)))continue
          viewAngle=angle;break
        }
      }
    }
    const angle=a+viewAngle-.12*feeding+.07*zoom
    camera.position.set(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt)).multiplyScalar(distance).add(focus)
    camera.lookAt(focus)
  }

  function frame(dt){
    const angle=root.rotation.y,x=Math.sin(angle),z=Math.cos(angle),size=root.scale.x
    // Follow the approach, but leave the side-to-side pounce in the frame.
    const depth=(root.position.x-home.x)*x+(root.position.z-home.z)*z
    forward=T.MathUtils.damp(forward,depth,14,dt)
    zoom=T.MathUtils.damp(zoom,actions[current]?.key==='play'?1:0,9,dt)
    feeding=T.MathUtils.damp(feeding,actions[current]?.key==='feed'?1:0,6,dt)
    if(canStroke&&!leaving)return pairFrame()
    const aspect=camera.aspect,narrow=aspect<.86,short=innerHeight<520
    const fov=narrow?52:42
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    const span=Math.max((short?1.12:.96)+.13*zoom+.11*feeding,(.73+.38*zoom+.08*feeding)/aspect)
    const distance=size*span/(2*Math.tan(T.MathUtils.degToRad(fov/2)))
    const tilt=.32+.075*zoom+.19*feeding,side=angle-.125*(1-zoom)-.53*feeding
    const center=forward+(.14+.068*feeding)*size
    focus.set(home.x+x*center,home.y+size*(.294-(short?.09:.043)*span-.067*feeding),home.z+z*center)
    camera.position.set(Math.sin(side)*Math.cos(tilt),Math.sin(tilt),Math.cos(side)*Math.cos(tilt))
      .multiplyScalar(distance).add(focus)
    camera.lookAt(focus)
  }

  function act(i){
    if(disposed||leaving||state.paused||!ui.form.hidden)return
    const action=actions[i],seconds=cats.interact(cat,action.key,now)
    if(!seconds)return
    started=now;duration=seconds;current=i;responded=false
    ui.buttons.forEach((button,j)=>{
      button.classList.toggle('responding',i===j);button.setAttribute('aria-pressed',String(i===j))
    })
    ui.buttons[i].style.setProperty('--remaining',1)
    const trust=cat.trust||0
    state.memory?.set('trust:'+cat.id,trust)
    ui.affinity();ui.status.textContent=''
  }
  function press(){act(0)}
  function photo(){
    if(disposed||leaving||!ui.form.hidden||ui.photo.hidden)return
    leaving=true
    cat.photoUntil=now+10;cat.awakeUntil=now+10
    finish()
    // Finish restores walking state synchronously. Use the pet framing before follow() runs.
    forward=zoom=feeding=0;current=-1;frame(1)
    document.getElementById('snap').click()
    const player=document.getElementById('ph-player')
    if(player?.checked)player.click()
  }
  function keydown(e){
    if(!ui.form.hidden){
      if(!ui.form.contains(e.target)){e.stopImmediatePropagation();if(e.code==='Escape')ui.form.hidden=true}
      return
    }
    if(e.code!=='KeyP'||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||ui.photo.hidden)return
    e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)photo()
  }
  window.addEventListener('keydown',keydown,true)
  ui.photo.onclick=photo
  function update(t,dt){
    if(disposed||leaving||state.paused)return
    now=t
    if(pendingPet){pendingPet=false;press()}
    if(current>=0){
      const ratio=(now-started)/duration,button=ui.buttons[current],action=actions[current]
      if(!responded&&now-started>=action.beat&&ratio<1){
        responded=true;ui.status.textContent=cat.name+action.response
        if(action.key==='paw')chime?.(660,.23,.05,880)
        else audio?.event(action.sound,root.position)
      }
      if(ratio>=1){
        button.classList.remove('responding');button.setAttribute('aria-pressed','false');current=-1
        ui.status.textContent=''
      }else button.style.setProperty('--remaining',1-ratio)
    }
    if(!canStroke)frame(dt)
  }
  function afterCats(dt){
    if(!canStroke||disposed||leaving)return
    petContact(hero,cat,now);frame(dt)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    cat.playerStroke=false
    window.removeEventListener('keydown',keydown,true)
    ui.panel.remove()
    hero.root.visible=visible
    if(canStroke){player.position.copy(startPos);player.rotation.y=startYaw}
    if(cat.start===started)cats.cancel(cat)
  }
  ui.buttons.forEach((button,i)=>button.onclick=()=>act(i))
  ui.exit.onclick=()=>{
    if(leaving||disposed)return
    leaving=true;finish()
  }
  ui.panel.onclick=e=>{
    if(e.target!==ui.panel||disposed||leaving)return
    const rect=ui.panel.getBoundingClientRect()
    pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
    camera.updateMatrixWorld();root.updateWorldMatrix(true,true)
    ray.setFromCamera(pointer,camera)
    const foot=cat.legs.find(leg=>leg.front&&leg.s>0)?.paw
    // The GLB paw is a bone, not a raycastable mesh. Give it a fingertip-sized target.
    const paw=foot?.getWorldPosition(new T.Vector3()).project(camera)
    if(paw&&Math.hypot((paw.x-pointer.x)*rect.width,(paw.y-pointer.y)*rect.height)<38)act(4)
    else if(ray.intersectObjects(targets,true).length)press()
  }
  hero.root.visible=canStroke
  frame(1);if(!pendingPet)press()
  return {update,afterCats,press,dispose}
}
