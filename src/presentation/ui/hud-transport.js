import {createElement,Footprints,Bike,Scooter,CarFront,Sailboat,X} from 'lucide'

const skateboard=[['path',{d:'M2 12q1.6 3 4 3h12q2.4 0 4-3'}],['circle',{cx:7,cy:18,r:1.4}],['circle',{cx:17,cy:18,r:1.4}]]
const modes=[['walk','步行',Footprints],['board','滑板',skateboard],['bike','自行车',Bike],
  ['scooter','小电驴',Scooter],['car','小汽车',CarFront],['boat','划船',Sailboat]]
const tau=Math.PI*2,hold=180
const icon=glyph=>createElement(glyph,{'aria-hidden':'true'})
const stop=e=>{e.preventDefault();e.stopImmediatePropagation()}
const point=(r,a)=>`${r*Math.cos(a)},${r*Math.sin(a)}`

function sector(angle,step,inner,radius){
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  const a=angle-step/2,b=angle+step/2
  path.setAttribute('d',`M${point(inner,a)}L${point(radius,a)}A${radius} ${radius} 0 0 1 ${point(radius,b)}L${point(inner,b)}A${inner} ${inner} 0 0 0 ${point(inner,a)}Z`)
  return path
}

export function transportWheel({state,api,actions,closeMenu,notice}){
  const root=document.getElementById('rideWheel'),trigger=document.getElementById('transport')
  let timer,closing,press,source,choices=[],selected=-1,cx,cy,radius,inner,fan,step,preview
  const blocked=()=>state.inside||state.seat||state.rest||state.deck||state.lookout||state.boat||state.swim||state.activity||
    state.paused||state.aerial||state.fall||trigger.hidden||document.querySelector('dialog[open]')||
    document.body.matches('.playing,.photographing,.studying,.hud-hidden')

  function highlight(i){
    if(i===selected)return
    selected=i
    choices.forEach(({button,path},j)=>{
      button.setAttribute('aria-pressed',j===i);path.classList.toggle('chosen',j===i)
    })
    const [,name,glyph]=modes[i]??['','取消',X]
    preview.replaceChildren(icon(glyph),name)
  }
  function aim(e){
    const dx=e.clientX-cx,dy=e.clientY-cy,distance=Math.hypot(dx,dy)
    if(distance<inner*.8||(!press&&distance>radius+12))return highlight(-1)
    // Angles start at the left edge on touch and at twelve o'clock on desktop.
    if(fan){
      if(dx>6||dy>6)return highlight(-1)
      const angle=Math.atan2(Math.max(0,-dy),Math.max(0,-dx))
      highlight(Math.min(choices.length-1,Math.floor(angle/step)))
    }else highlight(Math.floor(((Math.atan2(dy,dx)+tau+Math.PI/2+step/2)%tau)/step)%choices.length)
  }
  function open(kind='tap'){
    if(blocked()||source)return false
    closeMenu();api.clear();clearTimeout(closing)
    state.wheelOpen=true;source=kind;selected=-1
    trigger.setAttribute('aria-expanded','true')
    const rect=trigger.getBoundingClientRect()
    fan=kind!=='keyboard'&&(press?.touch||document.body.classList.contains('hud-touch')||matchMedia('(pointer:coarse)').matches)
    cx=fan?rect.left+rect.width/2:innerWidth/2;cy=fan?rect.top+rect.height/2:innerHeight/2
    const scale=state.hudScale/100
    radius=fan?Math.min(259*scale,cx-12,cy-12):Math.min(202*scale,cx-12,cy-12)
    inner=radius*(fan?.5:.39)
    const items=modes.slice(0,state.canSail?6:5)
    step=(fan?Math.PI/2:tau)/items.length
    root.className=fan?'ride-fan':'ride-circle'
    root.style.setProperty('--cx',cx+'px');root.style.setProperty('--cy',cy+'px')
    root.style.setProperty('--radius',radius+'px')
    const dial=document.createElement('div'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    dial.className='ride-dial';dial.append(svg);svg.setAttribute('aria-hidden','true')
    preview=document.createElement('div');preview.className='ride-preview';preview.setAttribute('aria-live','polite')
    preview.append(icon(X),'取消');dial.append(preview)
    choices=items.map(([id,label,glyph],i)=>{
      const angle=fan?Math.PI+(i+.5)*step:-Math.PI/2+i*step,r=(inner+radius)/2
      const path=sector(angle,step-.017,inner,radius);svg.append(path)
      const button=document.createElement('button');button.id='ride-'+id;button.title=label
      button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false')
      if(id===state.mode)button.setAttribute('aria-current','true')
      button.style.left=r*Math.cos(angle)+'px';button.style.top=r*Math.sin(angle)+'px'
      button.append(icon(glyph));if(!fan)button.append(label)
      button.onfocus=()=>highlight(i);button.onclick=()=>confirm(i);dial.append(button)
      return {button,path}
    })
    root.replaceChildren(dial);root.hidden=false
    document.body.classList.add('choosing-ride')
    if(press?.last)aim(press.last)
    return true
  }
  function close(){
    clearTimeout(timer);press=null
    if(!source)return
    source=null;state.wheelOpen=false;api.clear()
    trigger.setAttribute('aria-expanded','false');document.body.classList.remove('choosing-ride')
    root.classList.add('ride-closing')
    closing=setTimeout(()=>{root.hidden=true;root.replaceChildren();choices=[]},130)
  }
  function confirm(index){
    const id=modes[index]?.[0],cancel=blocked()
    close()
    if(cancel||!id)return
    if(id==='boat'){if(state.canSail)api.sail()}
    else if(api.changeMode(id)===false)notice('这里空间不足，请移到开阔路面。')
  }
  function begin(input){
    if(press||source||blocked())return
    press=input;closeMenu()
    timer=setTimeout(()=>{if(!open(input.kind))press=null},hold)
  }
  trigger.addEventListener('pointerdown',e=>{
    if(e.button!==0||press||source||blocked())return
    e.preventDefault();trigger.setPointerCapture(e.pointerId)
    begin({kind:'pointer',id:e.pointerId,touch:e.pointerType==='touch'})
  })
  trigger.addEventListener('pointerup',e=>{
    if(press?.id!==e.pointerId)return
    clearTimeout(timer)
    if(source){aim(e);confirm(selected)}
    else press=null
  })
  trigger.addEventListener('lostpointercapture',e=>{if(press?.id===e.pointerId)close()})
  trigger.addEventListener('contextmenu',e=>e.preventDefault())
  // Open a latched wheel on click, after the browser has finished dispatching the tap.
  trigger.addEventListener('click',e=>{stop(e);if(!source&&(!e.detail||root.hidden))open()},true)
  root.onclick=e=>{
    if(!source||e.target.closest('button'))return
    aim(e);confirm(selected)
  }
  window.addEventListener('pointermove',e=>{
    if(press?.kind==='pointer'){
      if(press.id!==e.pointerId)return
      press.last=e
    }
    if(source)aim(e)
  },true)
  window.addEventListener('keydown',e=>{
    if(source||press){
      if(e.code==='Escape'){stop(e);close();return}
      if(source&&['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Tab'].includes(e.code)){
        stop(e)
        const delta=e.shiftKey||['ArrowLeft','ArrowUp'].includes(e.code)?-1:1
        highlight(selected<0?0:(selected+delta+choices.length)%choices.length);return
      }
      if(source&&['Enter','Space'].includes(e.code)){stop(e);confirm(selected);return}
      stop(e);return
    }
    if(e.code!=='KeyB'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||blocked()||
      e.target.closest('input,textarea,select,[contenteditable]'))return
    stop(e);if(!e.repeat)begin({kind:'keyboard'})
  },true)
  window.addEventListener('keyup',e=>{
    if(e.code!=='KeyB'||press?.kind!=='keyboard')return
    stop(e)
    if(source)confirm(selected)
    else{close();if(!blocked())actions.bike()}
  },true)
  for(const event of ['resize','blur','hashchange'])window.addEventListener(event,close)
  document.addEventListener('visibilitychange',close)
  return {open:()=>open(),close}
}
