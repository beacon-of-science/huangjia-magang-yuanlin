import * as T from 'three'
import {createElement,RotateCcw,ZoomIn,ZoomOut} from 'lucide'
import {kit} from '../../shared/utils/draw.js'
import {skeleton} from './teaching-interiors.js'

const bones=[
  ['skull','颅骨',1.94,'围成颅腔，保护脑组织。','哪些骨围成颅腔？'],
  ['ribs','肋骨',1.48,'左右各十二根，与胸椎、胸骨等共同构成胸廓。','哪种骨左右各有十二根？'],
  ['spine','脊柱',1.36,'由椎骨等连接而成，支撑躯干，椎管内有脊髓。','哪一结构围成椎管？'],
  ['humerus','肱骨',1.51,'位于上臂，上端参与构成肩关节，下端参与构成肘关节。','上臂的长骨是哪一块？'],
  ['femur','股骨',.85,'位于大腿，是人体最长的骨。股骨头与髋臼构成髋关节。','人体最长的骨是哪一块？'],
  ['tibia','胫骨',.45,'位于小腿内侧，外侧是较细的腓骨。','小腿内侧主要承重的骨是哪一块？']
]

export function observeSkeleton(root){
  root.innerHTML=`<div class="class-model">
    <div class="class-specimen"><canvas aria-label="人体骨骼示意模型"></canvas><div class="class-pen"></div></div>
    <div class="class-lesson">
      <div class="class-modes"><button>观察</button><button>辨认</button><button>问答</button></div>
      <h3></h3><div class="class-bones"></div><p aria-live="polite"></p>
      <button class="cmd primary" id="nextBone">下一题</button>
    </div></div>`
  const find=s=>root.querySelector(s),canvas=find('canvas'),modes=[...find('.class-modes').children]
  const next=find('#nextBone'),info=find('p'),title=find('h3')
  const scene=new T.Scene(),k=kit(scene),renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0x153c42)
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,10),light=new T.DirectionalLight(0xfff6e9,2.2)
  light.position.set(-2,4,5);scene.add(light,new T.HemisphereLight(0xf0ffff,0xffe8c8,1.76))
  // Tag the six structures by instance colour before replacing it with the display palette.
  const tags=Object.fromEntries(bones.map(([key],i)=>[key,0xfed000+i]))
  skeleton(k,0,0,tags);k.finish()
  const groups=new Map(),tone=new T.Color(),tagList=Object.values(tags)
  for(const m of scene.children)if(m.isInstancedMesh){
    const parts=new Map()
    for(let i=0;i<m.count;i++){
      m.getColorAt(i,tone)
      const part=tagList.indexOf(tone.getHex())
      if(part>=0)parts.set(i,part)
    }
    if(parts.size)groups.set(m,parts)
  }
  let angle=0,zoom=1,index=0,mode=0,answered=false,drag
  function render(){
    const h=1.08/zoom,w=h*canvas.clientWidth/Math.max(1,canvas.clientHeight)
    const y=T.MathUtils.clamp(bones[index][2],1.13-1.08+h,1.13+1.08-h)
    Object.assign(camera,{left:-w,right:w,top:h,bottom:-h});camera.updateProjectionMatrix()
    camera.position.set(Math.sin(angle)*4,y,Math.cos(angle)*4);camera.lookAt(0,y,0)
    renderer.render(scene,camera)
  }
  const buttons=bones.map(([,label],i)=>{
    const b=document.createElement('button');b.textContent=label;b.className='cmd'
    find('.class-bones').append(b)
    b.onclick=()=>{
      if(!mode){index=i;refresh()}
      else if(!answered){
        answered=i===index
        if(answered)refresh()
        else info.textContent=label+' · 再想一想'
      }
    }
    return b
  })
  function refresh(){
    const [,label,,detail,question]=bones[index]
    title.textContent=mode===2?question:mode?'橙色标出的是哪一部分？':label
    info.textContent=mode?(answered?'答对了 · '+label+'。'+detail:''):detail
    next.hidden=!mode
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',(!mode||answered)&&index===i))
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
    for(const [m,parts] of groups){
      for(const [i,id] of parts)m.setColorAt(i,tone.set(id===index&&(mode!==2||answered)?0xff772b:0xefe3c6))
      m.instanceColor.needsUpdate=true
    }
    render()
  }
  function question(){
    index=(index+1+Math.floor(Math.random()*(bones.length-1)))%bones.length
    answered=false;zoom=1;angle=index===2?Math.PI:0;refresh()
  }
  next.onclick=question
  modes.forEach((b,i)=>b.onclick=()=>{mode=i;if(mode)question();else refresh()})
  for(const [title,icon,action] of [['缩小',ZoomOut,()=>zoom=Math.max(1,zoom-.5)],['放大',ZoomIn,()=>zoom=Math.min(3,zoom+.5)],['复位',RotateCcw,()=>{zoom=1;angle=0}]]){
    const b=document.createElement('button');b.title=title;b.setAttribute('aria-label',title);b.append(createElement(icon))
    b.onclick=()=>{action();render()};find('.class-pen').append(b)
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle}
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true
    if(drag.moved){angle=drag.angle+(drag.x-e.clientX)*.017;render()}
  }
  const picker=new T.Raycaster()
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.id||drag.moved||mode)return
    const r=canvas.getBoundingClientRect()
    picker.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera)
    for(const hit of picker.intersectObjects([...groups.keys()],false)){
      const selected=groups.get(hit.object).get(hit.instanceId)
      if(selected!==undefined){buttons[selected].click();break}
    }
  }
  canvas.onlostpointercapture=()=>{drag=null}
  const resize=new ResizeObserver(()=>{
    if(canvas.clientWidth&&canvas.clientHeight){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);render()}
  })
  resize.observe(canvas);refresh()
  // The shared dialog can be closed, replaced via Back, or cleared by map travel.
  const cleanup=new MutationObserver(()=>{
    if(canvas.isConnected)return
    cleanup.disconnect();resize.disconnect()
    for(const mesh of scene.children)if(mesh.isInstancedMesh){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}
    renderer.dispose();renderer.forceContextLoss()
  })
  cleanup.observe(root.parentNode,{childList:true,subtree:true})
}
