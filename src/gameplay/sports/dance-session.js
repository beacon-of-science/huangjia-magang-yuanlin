import * as T from 'three'
import {createElement,Disc3,LogOut,RotateCcw,Drum} from 'lucide'
import {solveLeg,soleOffset} from '../../vehicles/bicycle/cycling.js'
import './dance-session.css'

const {PI,cos}=Math,{lerp,smoothstep}=T.MathUtils
const period=.6,countIn=4,beats=16,windowSize=.16
const icon=shape=>createElement(shape,{'aria-hidden':'true'})

function controls(){
  const panel=document.createElement('section')
  panel.id='danceGame';panel.setAttribute('aria-label','街舞队合练')
  panel.innerHTML=`<div class="dance-title"><h2>街舞队</h2><span></span></div>
    <button type="button" class="dance-exit">退出</button>
    <div class="dance-bar">
      <div class="dance-score"><b></b><strong role="status"></strong><span></span></div>
      <div class="dance-track" aria-hidden="true"><i></i></div>
      <button type="button" class="dance-tap"></button>
    </div>`
  const find=s=>panel.querySelector(s),track=find('.dance-track'),exit=find('.dance-exit')
  find('h2').prepend(icon(Disc3));exit.prepend(icon(LogOut))
  const notes=Array.from({length:beats},(_,i)=>{
    const note=document.createElement('em')
    if(i%4===0)note.className='downbeat'
    track.append(note)
    return note
  })
  document.body.append(panel)
  return {panel,exit,notes,bar:find('.dance-bar'),tap:find('.dance-tap'),leader:find('.dance-title span'),
    score:find('.dance-score b'),feedback:find('strong'),combo:find('.dance-score span')}
}

// Each count sets one arm out, the other in. Mirror the phrase across the pair.
// Rows: outside shoulder pitch, flare, elbow bend, inside pitch, flare, bend, twist.
const phrase=[
  [.32,1.47,.22,.62,.23,1.37,.23],
  [.62,.36,1.28,.38,.5,1.16,-.08],
  [.43,2.43,.23,-.35,.71,1.62,-.26],
  [.29,.28,1.03,.78,-.31,1.1,.12],
  [.07,1.36,1.58,.07,1.36,1.58,0],
  [1.16,.14,.32,-.48,.55,1.19,.38],
  [.42,2.26,.38,.56,1.98,.58,-.15],
  [.54,-.35,1.31,.33,-.28,1.42,0]
]

export function dancer(student,side){
  const {root}=student,at=name=>root.getObjectByName(name)
  const frame=at('RiderFrame'),body=at('Torso'),head=at('Head')
  const limbs=[-1,1].map(s=>{
    const node=name=>at((s<0?'Left':'Right')+name)
    return {s,arm:node('Shoulder'),elbow:node('Elbow'),leg:node('Hip'),
      knee:node('Knee'),foot:node('Foot'),angles:{}}
  })
  const restore=[]
  function save(node){
    const p=node.position.clone(),rotation=node.rotation.clone(),scale=node.scale.clone()
    const shown=node.visible,geometry=node.geometry,lid=node.morphTargetDictionary?.Blink,blink=node.morphTargetInfluences?.[lid]
    restore.push(()=>{
      node.position.copy(p);node.rotation.copy(rotation);node.scale.copy(scale);node.visible=shown
      if(geometry)node.geometry=geometry
      if(blink!=null)node.morphTargetInfluences[lid]=blink
    })
  }
  save(root);frame.traverse(save)
  for(const node of root.children)if(node.isMesh)save(node)
  root.visible=true;root.rotation.set(0,PI,0)
  root.position.set(side*.867,.012,-6.35)

  function pose(t,beat,accent){
    student.animate(t,0,0,false,0)
    const lead=smoothstep(beat,6.95,7.99),role=side*(1-2*lead)
    const phase=beat+.063*role,groove=cos(PI*phase),bounce=.5+.5*cos(2*PI*phase)
    const start=smoothstep(beat,-.75,0),end=smoothstep(beat,15,16)
    const step=(phase+8)%8,index=Math.floor(step),next=(index+1)%8
    const mix=smoothstep(step-index,.31,.98),a=phrase[index],b=phrase[next]
    const kick=start*smoothstep(step,4.29,5)*(1-smoothstep(step,5.02,5.76))
    const amplitude=.28+.72*start,shift=side*.104*groove*amplitude
    const hip=.833-.095*bounce*amplitude-.027*accent+.033*end
    frame.position.set(shift,0,-.206*role)
    body.position.set(0,hip-.01,0)
    body.rotation.set(-.084-.155*bounce*amplitude+.21*kick,
      side*lerp(a[6],b[6],mix)*start,side*(.132*groove+.091*kick)*amplitude)
    head.rotation.set(-body.rotation.x*.68-.087*bounce,-body.rotation.y*.72,-body.rotation.z*.48)
    for(const {s,arm,elbow,leg,knee,foot,angles} of limbs){
      const out=s===-side,offset=out?0:3
      const pitch=lerp(a[offset],b[offset],mix),flare=lerp(a[offset+1],b[offset+1],mix)
      arm.rotation.set(lerp(.12,pitch,start),s*.14,s*(lerp(.26,flare,start)+.126*accent))
      elbow.rotation.x=lerp(.65,lerp(a[offset+2],b[offset+2],mix),start)
      // The stance foot stays fixed while the hips travel across it. Solve the
      // raised knee independently and cancel the lateral roll at the ankle.
      const lift=Math.max(0,-groove*s*side)**2*amplitude*(1-end),reach=out?0:kick*lift
      const dx=s*(.134+.053*lift)-shift,down=hip-soleOffset-.148*lift-.195*reach
      solveLeg(Math.hypot(dx,down),.079*lift+.281*reach,0,angles)
      leg.position.set(leg.position.x,hip,0)
      leg.rotation.set(angles.hip,0,Math.atan2(dx,down),'ZXY')
      knee.rotation.x=angles.knee
      foot.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
      foot.rotateY(-s*.19);foot.rotateX(.32*reach)
    }
  }
  function reset(){
    for(const restoreNode of restore)restoreNode()
  }
  return {pose,reset}
}

export function danceSession({state,hero,camera,chime,finish,host}){
  const ui=controls(),pair=[dancer(hero,-1),dancer(host,1)]
  const position=camera.position.clone(),rotation=camera.rotation.clone(),fov=camera.fov
  let elapsed,heard,hits,combo,perfect,next,lastHit,lastResult,done,disposed=false
  let width,height,aspect

  function frame(){
    width=innerWidth;height=innerHeight;aspect=camera.aspect
    const bar=ui.bar.getBoundingClientRect(),bottom=height-bar.top,top=height<520?52:78
    const space=Math.max(.35,1-(top+bottom)/height)
    const span=Math.max(2.35/space,3.92/aspect)
    const distance=Math.max(4.05,span*.86)
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(.5*span/distance));camera.updateProjectionMatrix()
    camera.position.set(0,1.24,distance-6.35)
    camera.lookAt(0,.975-(bottom-top)*span/(2*height),-6.35)
  }
  function score(){
    ui.score.textContent=`合拍 ${hits} / ${beats}`
    ui.combo.textContent=done?`精准 ${perfect}`:`连击 ${combo}`
  }
  function start(){
    elapsed=-countIn*period;heard=-countIn-1;hits=combo=perfect=next=0
    done=false;lastHit=lastResult=-Infinity
    for(const note of ui.notes){note.hidden=true;delete note.dataset.result}
    ui.tap.replaceChildren(icon(Drum),'踩拍')
    ui.bar.dataset.result='';ui.feedback.textContent='预备 4'
    ui.leader.textContent='双人合练 · 100 BPM'
    score();frame();update(0,0)
  }
  function result(index,kind,text){
    ui.notes[index].dataset.result=kind
    ui.bar.dataset.result=kind;ui.feedback.textContent=text
    lastResult=elapsed;next=index+1;score()
  }
  function press(){
    if(disposed||state.paused)return
    if(done){start();return}
    const error=elapsed-next*period
    if(next>=beats||Math.abs(error)>windowSize+1e-8){
      if(elapsed>=0&&elapsed-lastResult>.27&&next<beats){
        ui.bar.dataset.result='';ui.feedback.textContent='早了'
      }
      return
    }
    const exact=Math.abs(error)<=.075+1e-8
    lastHit=elapsed;hits++;combo++;if(exact)perfect++
    result(next,exact?'exact':'hit',exact?'精准！':'合拍！')
    chime?.(exact?784:523,.14,.058,exact?1175:659)
  }
  function complete(){
    done=true;state.memory.set('dance',hits)
    ui.leader.textContent='合练完成';ui.feedback.textContent=hits===beats?'全中！':'收拍'
    ui.tap.replaceChildren(icon(RotateCcw),'再跳一次')
    ui.bar.dataset.result='done';score();chime?.(523,.47,.085,1046)
  }
  function update(t,dt){
    if(disposed||state.paused)return
    if(width!==innerWidth||height!==innerHeight||aspect!==camera.aspect)frame()
    if(done)return
    elapsed+=dt
    const beat=elapsed/period,whole=Math.floor(beat+1e-8)
    if(whole>heard&&whole<beats){
      heard=whole
      if(whole<0)ui.feedback.textContent=`预备 ${-whole}`
      else{
        ui.leader.textContent=whole<8?'阿乔领舞 · 1 / 2':'你领舞 · 2 / 2'
        if(whole===0&&next===0)ui.feedback.textContent='踩拍'
      }
      if(whole<0)chime?.(whole===-1?880:660,.098,.05)
      else{
        chime?.([147,196,220,165][Math.floor(whole/2)%4],.28,.075,65)
        chime?.(whole%2?988:330,.085,.04,whole%2?392:164)
      }
    }
    while(next<beats&&elapsed>next*period+windowSize+1e-8){
      combo=0;result(next,'miss','漏拍')
    }
    for(let i=0;i<beats;i++){
      const offset=i-beat,note=ui.notes[i]
      note.hidden=Math.abs(offset)>2.35
      if(!note.hidden)note.style.left=`${50+offset*20}%`
    }
    ui.bar.style.setProperty('--pulse',Math.max(0,1-4*Math.abs(beat-Math.round(beat))))
    const accent=Math.max(0,1-(elapsed-lastHit)/.27)
    for(const dancer of pair)dancer.pose(t,Math.min(beat,beats),accent)
    if(beat>=beats-1e-8)complete()
  }
  function dispose(){
    if(disposed)return
    disposed=true;ui.panel.remove()
    for(const dancer of pair)dancer.reset()
    camera.position.copy(position);camera.rotation.copy(rotation);camera.fov=fov;camera.updateProjectionMatrix()
  }
  ui.tap.onclick=press
  ui.exit.onclick=()=>{if(!disposed){dispose();finish()}}
  start()
  return {update,press,dispose}
}
