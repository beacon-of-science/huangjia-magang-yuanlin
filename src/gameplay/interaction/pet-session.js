import * as T from 'three'
import {createElement,PawPrint,HandHeart,WandSparkles,AudioLines,Soup,LogOut,MapPin} from 'lucide'
import * as symbols from 'lucide'
import {nameCat} from '../../actors/animals/campus-cats.js'
import './pet-session.css'

const actions=[
  {key:'pet',label:'摸摸',icon:HandHeart,response:'呼噜呼噜…',tone:[392,.26,.055,523]},
  {key:'play',label:'玩',icon:WandSparkles,response:'抓到啦！',tone:[659,.18,.06,988]},
  {key:'call',label:'呼唤',icon:AudioLines,response:'喵呜！',tone:[784,.22,.052,587]},
  {key:'feed',label:'喂食',icon:Soup,response:'嚼嚼嚼…',tone:[523,.21,.045,659]},
  {key:'paw',label:'握爪',icon:PawPrint,response:'小爪子搭上来了。',tone:[660,.23,.05,880]}
]
const icon=shape=>createElement(shape,{'aria-hidden':'true'})

function controls(cat){
  const panel=document.createElement('section')
  panel.id='petSession'
  panel.setAttribute('aria-label',`和${cat.name}互动`)
  panel.innerHTML=`<div class="pet-name"><h2></h2><span></span><small></small></div>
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
  return {panel,exit,buttons,form,photo:find('#catPhoto'),status:find('[role=status]')}
}

export function petSession({state,hero,camera,finish,chime},cats,cat,t){
  const ui=controls(cat),visible=hero.root.visible
  const {root,anchor:home}=cat,focus=new T.Vector3(),pointer=new T.Vector2(),ray=new T.Raycaster()
  const targets=[cat.body,...cat.legs.map(l=>l.paw)]
  const player=hero.root,startPos=player.position.clone(),startYaw=player.rotation.y
  const posture={pose:'stroke',support:{size:root.scale.x}},canStroke=!!hero.avatar&&!!cat.pose
  cat.playerStroke=canStroke
  let now=t,started=t,duration=0,current=-1,disposed=false,leaving=false
  let zoom=0,forward=0,feeding=0,pendingPet=state.paused

  function frame(dt){
    const angle=root.rotation.y,x=Math.sin(angle),z=Math.cos(angle),size=root.scale.x
    // Follow the approach, but leave the side-to-side pounce in the frame.
    const depth=(root.position.x-home.x)*x+(root.position.z-home.z)*z
    forward=T.MathUtils.damp(forward,depth,14,dt)
    zoom=T.MathUtils.damp(zoom,actions[current]?.key==='play'?1:0,9,dt)
    feeding=T.MathUtils.damp(feeding,actions[current]?.key==='feed'?1:0,6,dt)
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
    started=now;duration=seconds;current=i
    if(canStroke){
      player.visible=action.key==='pet'
      if(player.visible){
        const a=root.rotation.y,c=Math.cos(a),s=Math.sin(a),x=.573,z=.185+.206*root.scale.x
        player.position.set(home.x+x*c+z*s,home.y,home.z+z*c-x*s)
        player.rotation.y=a+Math.PI/2
        hero.animate(now-.54,0,0,false,0,false,false,false,null,posture)
        for(let j=1;j<=6;j++)hero.animate(now-.54+j*.09,0,0,false,0,false,false,false,null,posture)
      }
    }
    ui.buttons.forEach((button,j)=>button.classList.toggle('responding',i===j))
    ui.buttons[i].style.setProperty('--remaining',1)
    const trust=cat.trust||0
    state.memory?.set('trust:'+cat.id,trust)
    ui.status.textContent=action.response+(trust?`　亲近 ${trust}/5`:'')
    chime?.(...action.tone)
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
    if(canStroke&&player.visible)hero.animate(t,0,0,false,0,false,false,false,null,posture)
    if(current>=0){
      const ratio=(now-started)/duration,button=ui.buttons[current]
      if(ratio>=1){
        button.classList.remove('responding');current=-1;player.visible=false
        ui.status.textContent=''
      }else button.style.setProperty('--remaining',1-ratio)
    }
    frame(dt)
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
    if(ray.intersectObjects(targets,true).length)press()
  }
  hero.root.visible=false
  frame(1);if(!pendingPet)press()
  return {update,press,dispose}
}
