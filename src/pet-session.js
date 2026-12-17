import * as T from 'three'
import {createElement,PawPrint,HandHeart,WandSparkles,AudioLines,LogOut,MapPin} from 'lucide'
import './pet-session.css'

const actions=[
  {key:'pet',label:'摸摸',icon:HandHeart,response:'呼噜呼噜…',tone:[392,.26,.055,523]},
  {key:'play',label:'玩',icon:WandSparkles,response:'抓到啦！',tone:[659,.18,.06,988]},
  {key:'call',label:'呼唤',icon:AudioLines,response:'喵呜！',tone:[784,.22,.052,587]}
]
const icon=shape=>createElement(shape,{'aria-hidden':'true'})

function controls(cat){
  const panel=document.createElement('section')
  panel.id='petSession'
  panel.setAttribute('aria-label',`和${cat.name}互动`)
  panel.innerHTML=`<div class="pet-name"><h2></h2><span></span></div>
    <button type="button" class="pet-exit">退出</button>
    <div class="pet-dock"><p role="status" aria-live="polite"></p>
      <div class="pet-actions"></div></div>`
  const find=selector=>panel.querySelector(selector),exit=find('.pet-exit')
  find('h2').append(icon(PawPrint),cat.name)
  find('.pet-name span').append(icon(MapPin),cat.place)
  exit.prepend(icon(LogOut))
  const buttons=actions.map(({key,label,icon:shape})=>{
    const button=document.createElement('button')
    button.type='button';button.dataset.action=key
    button.append(icon(shape),label)
    find('.pet-actions').append(button)
    return button
  })
  document.body.append(panel)
  return {panel,exit,buttons,status:find('[role=status]')}
}

export function petSession({state,hero,camera,finish,chime},cats,cat,t){
  const ui=controls(cat),visible=hero.root.visible
  const {root,home}=cat,focus=new T.Vector3(),pointer=new T.Vector2(),ray=new T.Raycaster()
  const targets=[cat.body,...cat.legs.map(l=>l.paw)]
  let now=t,started=t,duration=0,current=-1,disposed=false,leaving=false
  let zoom=0,forward=0

  function frame(dt){
    const angle=root.rotation.y,x=Math.sin(angle),z=Math.cos(angle),size=root.scale.x
    // Follow the approach, but leave the side-to-side pounce in the frame.
    const depth=(root.position.x-home.x)*x+(root.position.z-home.z)*z
    forward=T.MathUtils.damp(forward,depth,14,dt)
    zoom=T.MathUtils.damp(zoom,current===1?1:0,9,dt)
    const aspect=camera.aspect,narrow=aspect<.86,short=innerHeight<520
    const fov=narrow?52:42
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    const span=Math.max((short?1.12:.96)+.13*zoom,(.73+.38*zoom)/aspect)
    const distance=size*span/(2*Math.tan(T.MathUtils.degToRad(fov/2)))
    const tilt=.32+.075*zoom,side=angle-.125*(1-zoom)
    const center=forward+.14*size
    focus.set(home.x+x*center,home.y+size*(.294-(short?.09:.043)*span),home.z+z*center)
    camera.position.set(Math.sin(side)*Math.cos(tilt),Math.sin(tilt),Math.cos(side)*Math.cos(tilt))
      .multiplyScalar(distance).add(focus)
    camera.lookAt(focus)
  }

  function act(i){
    if(disposed||leaving||state.paused)return
    const action=actions[i],seconds=cats.interact(cat,action.key,now)
    if(!seconds)return
    started=now;duration=seconds;current=i
    ui.buttons.forEach((button,j)=>button.classList.toggle('responding',i===j))
    ui.buttons[i].style.setProperty('--remaining',1)
    ui.status.textContent=action.response
    chime?.(...action.tone)
  }
  function press(){act(0)}
  function update(t,dt){
    if(disposed||leaving||state.paused)return
    now=t
    if(current>=0){
      const ratio=(now-started)/duration,button=ui.buttons[current]
      if(ratio>=1){
        button.classList.remove('responding');current=-1
        ui.status.textContent=''
      }else button.style.setProperty('--remaining',1-ratio)
    }
    frame(dt)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    ui.panel.remove()
    hero.root.visible=visible
    if(current>=0&&cat.start===started)cats.cancel(cat)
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
  frame(1);press()
  return {update,press,dispose}
}
