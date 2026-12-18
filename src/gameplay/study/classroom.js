import {createElement,Armchair,Bone,Presentation,Pencil,Eraser,Undo2,Trash2,Type} from 'lucide'
import {classroomState} from '../../world/interiors/teaching-interiors.js'
import {observeSkeleton} from '../../world/interiors/classroom-model.js'
import './classroom.css'

export function classroomActions(inside){return classroomState(inside)?.actions??[]}

export function openClassroom(context,tab='room',side=0){
  const {inside,panel,close,takeSeat}=context,state=classroomState(inside)
  if(!state)return false
  const entries=[['seats','自由选座',Armchair,state.seats.length],['board','黑板书写',Presentation,state.boards.length],
    ['model','骨骼学习',Bone,state.actions.some(a=>a.tab==='model')]].filter(entry=>entry[3])
  const title=entries.find(entry=>entry[0]===tab)?.[1]
  panel('classroom','GraduationCap',title||inside.room,'<section id="classroom"></section>',title?()=>openClassroom(context):context.back)
  const root=document.getElementById('classroom')
  if(title&&tab==='board')blackboard(root,state.boards,side)
  else if(title&&tab==='model')observeSkeleton(root)
  else if(title&&tab==='seats')seatMap(root,state.seats,id=>{
    if(takeSeat(inside.site,inside.room,id)!==false)close()
  })
  else{
    const links=document.createElement('div');links.className='grid';root.append(links)
    for(const [key,label,icon] of entries){
      const button=document.createElement('button')
      button.className='cmd primary';button.id='class-'+key
      button.append(createElement(icon),label);button.onclick=()=>openClassroom(context,key);links.append(button)
    }
    const switches=document.createElement('div');switches.className='class-switches';root.append(switches)
    for(const item of state.controls){
      const label=document.createElement('label'),input=document.createElement('input')
      input.type='checkbox';input.role='switch';input.checked=item.active;input.id='class-'+item.id
      input.onchange=()=>{item.set(input.checked);input.checked=item.active}
      label.append(item.label,input);switches.append(label)
    }
  }
  return true
}

function seatMap(root,seats,choose){
  root.innerHTML=`<div class="class-stage">讲台 · ${seats.length} 席</div><div class="class-seating"></div>`
  const grid=root.lastElementChild
  for(const s of [-1,1]){
    const group=document.createElement('div'),block=seats.filter(a=>a.x*s>0)
    group.style.setProperty('--cols',block.filter(a=>a.z===block[0].z).length)
    for(const {id} of block){
      const button=document.createElement('button')
      button.textContent=id;button.id='class-seat-'+id;button.onclick=()=>choose(id);group.append(button)
    }
    grid.append(group)
  }
}

const chalk=['#fffbea','#ffd278','#8ee6e7','#ffa7a1']
function blackboard(root,boards,side){
  root.innerHTML=`<div class="class-tools">
    <select aria-label="黑板位置"><option>左侧黑板</option><option>右侧黑板</option></select>
    <div class="class-chalk"></div>
    <input type="range" aria-label="笔画粗细" min="2" max="20" value="5">
    <div class="class-pen"></div></div>
    <div class="class-slate"></div>
    <form class="class-text"><input aria-label="板书文字" placeholder="板书文字" maxlength="30" autocomplete="off"><button class="cmd" title="写到黑板上">写入</button></form>`
  const find=s=>root.querySelector(s),select=find('select'),slate=find('.class-slate'),size=find('[type=range]')
  const form=find('form'),text=find('form input'),history=[[],[]]
  form.lastElementChild.prepend(createElement(Type))
  let map,canvas,ctx,stroke,color=chalk[0],eraser=false
  const tool=(label,icon,action)=>{
    const b=document.createElement('button');b.title=label;b.setAttribute('aria-label',label)
    b.append(createElement(icon));b.onclick=action;find('.class-pen').append(b);return b
  }
  const pen=tool('粉笔',Pencil,()=>mode(false)),rubber=tool('板擦',Eraser,()=>mode(true))
  const undo=tool('撤销',Undo2,()=>{
    const prev=history[side].pop()
    if(prev){ctx.putImageData(prev.image,0,0);map.userData.line=prev.line;map.needsUpdate=true}
    undo.disabled=!history[side].length
  })
  tool('清空黑板',Trash2,()=>{
    save();ctx.fillStyle='#214e42';ctx.fillRect(0,0,canvas.width,canvas.height);map.userData.line=0;map.needsUpdate=true
  })
  function mode(erase){
    eraser=erase;pen.setAttribute('aria-pressed',!erase);rubber.setAttribute('aria-pressed',erase)
    for(const b of find('.class-chalk').children)b.setAttribute('aria-pressed',!erase&&b.dataset.color===color)
  }
  for(const [i,c] of chalk.entries()){
    const b=document.createElement('button');b.title=['白色','黄色','蓝色','粉色'][i];b.setAttribute('aria-label',b.title)
    b.style.setProperty('--chalk',c);b.dataset.color=c;b.onclick=()=>{color=c;mode(false)};find('.class-chalk').append(b)
  }
  function save(){
    const stack=history[side]
    if(stack.length===5)stack.shift()
    stack.push({image:ctx.getImageData(0,0,canvas.width,canvas.height),line:map.userData.line});undo.disabled=false
  }
  function point(e){
    const r=canvas.getBoundingClientRect()
    return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]
  }
  function draw(e){
    if(e.pointerId!==stroke?.id)return
    const next=point(e)
    ctx.strokeStyle=eraser?'#214e42':color;ctx.lineWidth=Number(size.value)*(eraser?7:1);ctx.lineCap='round'
    ctx.beginPath()
    if(e.type==='pointerdown'){
      ctx.fillStyle=ctx.strokeStyle;ctx.arc(...next,ctx.lineWidth/2,0,2*Math.PI);ctx.fill()
    }else{ctx.moveTo(...stroke.point);ctx.lineTo(...next);ctx.stroke()}
    stroke.point=next;map.needsUpdate=true
  }
  function load(){
    stroke=null;side=select.selectedIndex;map=boards[side];canvas=map.image;ctx=canvas.getContext('2d')
    slate.replaceChildren(canvas);canvas.setAttribute('aria-label',select.value);undo.disabled=!history[side].length
  }
  // Bind events to the disposable wrapper. Texture canvases outlive the dialog.
  slate.onpointerdown=e=>{
    if(stroke||e.button!==0)return
    e.preventDefault();slate.setPointerCapture(e.pointerId);save();stroke={point:point(e),id:e.pointerId};draw(e)
  }
  slate.onpointermove=draw
  slate.onpointerup=slate.onpointercancel=slate.onlostpointercapture=e=>{if(stroke?.id===e.pointerId)stroke=null}
  form.onsubmit=e=>{
    e.preventDefault();if(!text.value.trim())return
    save();mode(false);ctx.fillStyle=color;ctx.font='48px KaiTi, serif'
    const line=map.userData.line??0
    ctx.fillText(text.value.trim(),37,267+line*64,canvas.width-74);map.userData.line=(line+1)%7
    map.needsUpdate=true;text.value=''
  }
  mode(false);select.selectedIndex=side;select.onchange=load;load()
  const cleanup=new MutationObserver(()=>{
    if(!root.isConnected){cleanup.disconnect();slate.replaceChildren()}
  })
  cleanup.observe(root.parentNode,{childList:true})
}
