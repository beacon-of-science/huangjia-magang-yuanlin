import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {boundary,limits,footprints,lanes,water,fields,gate,gateway,screenWall,plaza,tower,culture,stadium,clinicDoor} from './layout.js'
import {places,viewpoint,fieldView} from './places.js'
import {guide,guideByKey} from './guide.js'
import {buildingLabels,buildingStop,labelText,pinPosition,positionPin} from './building-labels.js'
import {hill} from './wish-tree.js'
import {plan,planOutline,standBoxes,centerLawn,axisLawn,libraryCanopy,libraryGallery,zijing} from './official-plan.js'
import sourcePlan from './official-plan.webp'
import {polygonShape} from './blocks.js'

const $=id=>document.getElementById(id)

function planRuler(canvas,camera,state,focus){
  const points=[],ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0)
  const trace=$('rulerTrace'),tool=$('measure'),pair=$('rulerPair')
  const presets={
    square:['塔心至广场','tower',tower,culture],
    clinic:['广场至门诊（估）','tower',culture,clinicDoor],
    across:['塔心至门诊（估）','tower',tower,clinicDoor],
    screen:['北门至照壁（估）','gate',[gateway.x,gateway.z],[screenWall.x,screenWall.z]]
  }
  for(const [id,[name]] of Object.entries(presets))pair.add(new Option(name,id))
  let enabled=false,press=null
  function project(){
    if(!points.length)return
    const [a,b=a]=points.map(point=>point.clone().project(camera))
    const dx=(b.x-a.x)*innerWidth/2,dy=(a.y-b.y)*innerHeight/2
    trace.style.left=`${(a.x+1)*innerWidth/2}px`
    trace.style.top=`${(1-a.y)*innerHeight/2}px`
    trace.style.width=`${Math.hypot(dx,dy)}px`
    trace.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`
  }
  function refresh(){
    const [start,end]=points
    if(!end)pair.value=''
    trace.hidden=!start;$('rulerEnd').hidden=!end
    $('clearPoints').disabled=$('undoPoint').disabled=!start
    $('distance').value=end?`${start.distanceTo(end).toFixed(1)} 米`:start?'已选起点':'待选起点'
    project()
  }
  function clear(){press=null;points.length=0;refresh()}
  function toggle(on){
    enabled=on;tool.setAttribute('aria-pressed',String(on));tool.classList.toggle('chosen',on)
    canvas.classList.toggle('measuring',on);$('rulerBar').hidden=!on;$('pins').classList.toggle('measuring',on);clear()
  }
  tool.onclick=()=>toggle(!enabled)
  pair.onchange=()=>{
    const preset=presets[pair.value]
    pair.blur()
    if(!preset)return clear()
    const [,area,a,b]=preset
    focus(area)
    camera.updateMatrixWorld()
    points.length=0
    for(const [x,z] of [a,b])points.push(new T.Vector3(x,0,z))
    refresh()
  }
  $('undoPoint').onclick=()=>{points.pop();refresh()}
  $('clearPoints').onclick=clear
  // OrbitControls owns the drag and pinch gestures. Only a stationary primary tap picks a point.
  const cancel=()=>{press=null}
  canvas.addEventListener('pointerdown',e=>{
    press=enabled&&state.aerial&&e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null
  })
  const moved=e=>Math.hypot(e.clientX-press.x,e.clientY-press.y)>(e.pointerType==='touch'?8:4)
  canvas.addEventListener('pointermove',e=>{if(press?.id===e.pointerId&&moved(e))cancel()})
  canvas.addEventListener('pointercancel',cancel)
  canvas.addEventListener('wheel',cancel,{passive:true})
  window.addEventListener('blur',cancel)
  canvas.addEventListener('pointerup',e=>{
    if(press?.id!==e.pointerId)return
    const tap=!moved(e);cancel()
    if(!tap||!enabled||!state.aerial||state.paused)return
    const r=canvas.getBoundingClientRect()
    camera.updateMatrixWorld()
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera)
    const point=ray.ray.intersectPlane(ground,new T.Vector3())
    if(!point)return
    if(points.length===2)points.length=0
    points.push(point);refresh()
  })
  return {project,clear,show(on){tool.hidden=!on;$('labels').hidden=on;toggle(false)}}
}

export function survey(scene,canvas,state,travel,clear){
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,5800)
  const orbit=new OrbitControls(camera,canvas)
  const ruler=planRuler(canvas,camera,state,area=>{$('planFocus').value=area;reset(true)})
  orbit.enabled=false;orbit.minZoom=.6;orbit.maxZoom=12;orbit.maxPolarAngle=Math.PI*.416
  orbit.screenSpacePanning=false;orbit.zoomToCursor=true
  const layer=new T.Group();scene.add(layer);layer.visible=false
  const paper=new T.Mesh(new T.ShapeGeometry(polygonShape({ring:[[-4000,-4000],[-4000,4000],[4000,4000],[4000,-4000]],holes:[boundary]})).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x244144}))
  paper.position.y=1;layer.add(paper)
  const grid=new T.GridHelper(6000,120,0x466464,0x365456)
  grid.material.transparent=true;grid.material.opacity=.42
  grid.position.y=1.05;layer.add(grid)
  const trace=new T.Group();layer.add(trace)
  const sheet=new T.BufferGeometry()
  sheet.setAttribute('position',new T.Float32BufferAttribute(planOutline.flatMap(([x,z])=>[x,50,z]),3))
  sheet.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
  sheet.setIndex([0,2,1,0,3,2])
  const ink=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,depthTest:false,toneMapped:false,opacity:0})
  const overlay=new T.Mesh(sheet,ink);overlay.renderOrder=20;overlay.visible=false;layer.add(overlay)
  $('planCredit').href=plan.page
  let aligning=false,showLines=true,loaded=false
  const areas={
    gate:[2,-20,133,118,'north'],axis:[3,-151,188,295,'avenue'],classes:[0,-293,509,180,7],
    plaza:[1,-367,208,140,'flag'],lake:[118,-428,296,214,5],
    tower:[(tower[0]+clinicDoor[0])/2,(tower[1]+clinicDoor[1])/2,180,212,'lingyun'],
    rooms:[359,-613,194,206,10],athletics:[stadium.x-29,stadium.z+29,314,333,'track'],library:[0,-550,194,171,'library'],
    rehab:[-314,-388,142,154,'rehab'],bme:[-355,-247,155,142,'bme'],wish:[hill.x,hill.z,72,72,'wish'],
    wetland:[90,-682,310,158,'wetland'],wetlandEast:[-168,-727,240,316,'wetlandEast'],
    chunlinGate:[502,-432,130,114,'chunlinGate'],taoran:[353,-390,125,123,'taoran'],
    chunhua:[131,-295,222,133,'chunhua'],qiushi:[-132,-291,226,128,'qiushi'],stands:[625,-213,90,177,'stands'],
    seven:[478,-429,171,109,'seven'],basketball:[443,-268,115,104,'basketball'],tennis:[452,-161,104,83,'tennis'],badminton:[455,-116,89,43,'badminton'],arena:[471,-38,101,114,'arena']
  }
  for(const id of ['chunhua','qiushi','rehab','bme','wetland','wetlandEast','wish','chunlinGate','taoran','seven','basketball','tennis','badminton','arena','stands']){
    $('planFocus').add(new Option(fieldView(id).name,id))
  }
  const legend=document.createElement('optgroup');legend.label='管委会导览图'
  for(const point of guide){
    const id='guide-'+point.key
    areas[id]=[point.x,point.z,point.site===null?95:146,point.site===null?87:125,point]
    legend.append(new Option(`${point.code} ${point.name}`,id))
  }
  $('planFocus').append(legend)
  function outline(group,ring,c,y){
    const geo=new T.BufferGeometry().setFromPoints(ring.map(([x,z])=>new T.Vector3(x,y,z)))
    group.add(new T.LineLoop(geo,new T.LineBasicMaterial({color:c})))
  }
  outline(layer,boundary,0xd9e9c3,2)
  for(const flight of [zijing.lower,zijing.upper]){
    outline(trace,flight.ring,0xffd581,39)
    outline(trace,Array.from({length:96},(_,i)=>zijing.point(Math.sin(i*Math.PI/48)*flight.start,Math.cos(i*Math.PI/48)*flight.start)),0xffe4b2,39)
  }
  for(const r of [gate,plaza,...standBoxes,centerLawn,axisLawn,libraryCanopy,libraryGallery])outline(trace,r,0xffd581,39)
  for(const [p,r] of [[tower,10.58],[culture,23.3]])outline(trace,Array.from({length:64},(_,i)=>[p[0]+Math.sin(i*Math.PI/32)*r,p[1]+Math.cos(i*Math.PI/32)*r]),0xffe4b2,39)
  for(const b of footprints)for(const r of [b.ring,...b.holes])outline(trace,r,0xffe4b2,39)
  for(const w of water)outline(trace,w.ring,0xa2fbf9,39)
  for(const f of fields)outline(trace,f.ring,0xcee7da,39)
  for(const r of lanes.filter(r=>r.id||r.source==='plan')){
    const line=new T.BufferGeometry().setFromPoints(r.points.map(([x,z])=>new T.Vector3(x,38,z)))
    trace.add(new T.Line(line,new T.LineBasicMaterial({color:0xfff4d6})))
  }
  const colors=trace.children.map(line=>line.material.color.clone())
  function inkLevel(){
    const amount=Number($('opacity').value)/100
    ink.opacity=loaded?amount:0;$('amount').textContent=Math.round(amount*100)+'%'
    trace.visible=flat&&(!aligning||showLines)
    trace.children.forEach((line,i)=>{
      line.renderOrder=21;line.material.transparent=aligning;line.material.depthTest=!aligning
      line.material.color.copy(colors[i]);if(aligning)line.material.color.lerp(new T.Color(0x154d58),Math.min(1,amount*1.65))
    })
    dirty=true
  }
  const featured=new Set([1,4,5,8,9,11,13,16,17,22,24,26,30,32,35])
  const extras=[4,5].map(i=>({...places[i],short:places[i].name,anchor:[places[i].x,4,places[i].z]}))
  function makePin(p,building=false){
    const btn=document.createElement('button');btn.className='pin3d';btn.hidden=true
    if(building){
      btn.classList.add('buildingLabel');btn.dataset.site=p.site.id;btn.title=p.title
      btn.innerHTML=labelText(p);btn.onclick=()=>travel(buildingStop(p.site))
    }else{
      btn.title=p.name;btn.dataset.key=p.key||p.name
      btn.innerHTML=(p.code?`<b>${p.code}</b>`:'')+`<span>${p.short}</span>`
      btn.onclick=()=>travel(p.guide?p:viewpoint(p))
    }
    btn.setAttribute('aria-label',`${p.code||''} ${btn.title}`.trim());$('pins').append(btn)
    return {btn,p,anchor:new T.Vector3(...p.anchor),v:new T.Vector3()}
  }
  const pins=[...guide,...extras].sort((a,b)=>Number(featured.has(b.number))-Number(featured.has(a.number))).map(p=>makePin(p))
  const buildings=buildingLabels.map(p=>makePin(p,true)),allPins=[...pins,...buildings]
  const surroundings=pins.filter(({p})=>!p.guide||p.site===null&&p.number!==17)
  let measurePins=true
  let flat=false,labels=true,portrait=false,unit=1,dirty=true
  function resize(){
    portrait=innerWidth<innerHeight*.92
    unit=portrait?Math.max(1055/innerWidth,(flat?1410:1230)/(innerHeight-160)):Math.max(1450/innerWidth,(flat?1175:855)/innerHeight)
    camera.left=-(camera.right=innerWidth*unit/2);camera.bottom=-(camera.top=innerHeight*unit/2)
    camera.updateProjectionMatrix();dirty=true;measurePins=true
  }
  function reset(vertical=false){
    flat=vertical;resize()
    orbit.target.set(limits.x,0,limits.z);camera.zoom=1
    const offset=aligning?new T.Vector3(0,2100,-.01):portrait?new T.Vector3(flat?.01:1290,2100,0):flat?new T.Vector3(0,2100,.01):new T.Vector3(-240,1370,1790)
    if(aligning){
      const [x,z,w,h]=areas[$('planFocus').value]||[limits.x,limits.z,limits.w+57,limits.d+34]
      const sidePanel=innerHeight<=520&&innerWidth>580
      const panel=$('planControls').getBoundingClientRect()
      const left=sidePanel?panel.right+12:16,right=sidePanel?$('magnify').getBoundingClientRect().left-10:innerWidth-16
      const top=sidePanel?54:panel.bottom+12+($('rulerBar').hidden?46:0)
      const bottom=$('walk').getBoundingClientRect().top-10
      unit=Math.max(w/(right-left),h/Math.max(140,bottom-top))
      camera.left=-(camera.right=innerWidth*unit/2);camera.bottom=-(camera.top=innerHeight*unit/2)
      orbit.target.set(x+unit*(left+right-innerWidth)/2,0,z+unit*(top+bottom-innerHeight)/2)
    }
    camera.position.copy(orbit.target).add(offset)
    orbit.enableRotate=!flat
    orbit.mouseButtons.LEFT=flat?T.MOUSE.PAN:T.MOUSE.ROTATE
    orbit.touches.ONE=flat?T.TOUCH.PAN:T.TOUCH.ROTATE
    $('vertical').classList.toggle('chosen',flat);$('oblique').classList.toggle('chosen',!flat)
    inkLevel();camera.updateProjectionMatrix();orbit.update();dirty=true
  }
  function align(on){
    aligning=on;overlay.visible=on;$('planControls').hidden=!on
    $('alignment').classList.toggle('chosen',on);$('alignment').setAttribute('aria-pressed',String(on))
    $('survey').classList.toggle('aligned',on);$('pins').hidden=!on&&!labels;ruler.show(on)
    if(on&&!ink.map){
      ink.map=new T.TextureLoader().load(sourcePlan,tex=>{tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;loaded=true;inkLevel();$('alignment').dataset.ready='true'})
      ink.needsUpdate=true
    }
    reset(true)
  }
  function toggle(open){
    if(state.inside||state.lookout)return
    clear();state.aerial=open;layer.visible=open;orbit.enabled=open
    document.body.classList.toggle('aerial',open);$('survey').hidden=!open
    if(!open&&aligning)align(false)
    if(open){reset();$('place').textContent='校园总览'}
  }
  function zoom(scale){camera.zoom=T.MathUtils.clamp(camera.zoom*scale,.6,12);camera.updateProjectionMatrix();dirty=true}
  $('walk').onclick=()=>toggle(false);$('oblique').onclick=()=>{if(aligning)align(false);reset()};$('vertical').onclick=()=>align(false)
  $('alignment').onclick=()=>align(!aligning);$('opacity').oninput=inkLevel
  $('linework').onclick=()=>{showLines=!showLines;$('linework').setAttribute('aria-pressed',String(showLines));inkLevel()}
  $('planFocus').onchange=()=>{ruler.clear();reset(true);$('planFocus').blur()}
  $('arrive').onclick=()=>{
    const key=areas[$('planFocus').value]?.[4]??'north'
    travel(key.guide?key:typeof key==='number'?viewpoint(places[key]):fieldView(key))
  }
  $('resetOrbit').onclick=()=>{if(aligning){ruler.clear();$('planFocus').value='all'}reset(flat)};$('zoomIn').onclick=()=>zoom(1.4);$('zoomOut').onclick=()=>zoom(1/1.4)
  $('labels').setAttribute('aria-pressed','true')
  $('labels').onclick=()=>{labels=!labels;$('pins').hidden=!labels;$('labels').setAttribute('aria-pressed',String(labels));dirty=true}
  orbit.addEventListener('change',()=>dirty=true);addEventListener('resize',()=>reset(flat))
  function update(){
    orbit.update();if(!dirty)return
    camera.updateMatrixWorld();dirty=false
    if(aligning)ruler.project()
    const north=new T.Vector3(0,0,1).transformDirection(camera.matrixWorldInverse)
    $('north').style.transform=`rotate(${Math.atan2(north.x,north.y)}rad)`
    const metres=[500,200,100,50,25,10,5,2,1,.5,.2,.1].find(d=>d*camera.zoom/unit<(portrait?82:140))||.1
    $('scale').textContent=`${metres} m`;$('scale').style.width=metres*camera.zoom/unit+'px'
    if($('pins').hidden)return true
    if(measurePins&&$('pins').clientWidth){
      for(const {btn} of allPins){btn.classList.remove('compactPin');btn.hidden=false}
      for(const pin of allPins){pin.w=pin.btn.offsetWidth;pin.h=pin.btn.offsetHeight}
      measurePins=false
    }
    const used=['identity','directory','projection','magnify','walk','planControls','north','scale','osm'].map(id=>$(id).getBoundingClientRect()).filter(b=>b.width)
    used.push(document.querySelector('nav').getBoundingClientRect())
    const selected=aligning&&guideByKey.get($('planFocus').value.slice(6))
    const detailed=!aligning&&camera.zoom>=1.65
    for(const pin of allPins){pin.btn.hidden=true;pin.v.copy(pin.anchor).project(camera)}
    // Panning any roof to the centre gives its label first choice of space.
    const radius=({v})=>v.x*v.x+v.y*v.y
    const priority=detailed?buildings.slice().sort((a,b)=>radius(a)-radius(b)).concat(surroundings):
      selected?pins.filter(pin=>pin.p===selected).concat(pins.filter(pin=>pin.p!==selected)):pins
    for(const {btn,p,v,w,h} of priority){
      if(aligning&&!p.guide)continue
      const x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2
      const compact=aligning?p!==selected:!!p.code&&!featured.has(p.number)&&!detailed
      const position=pinPosition(x,y,compact?24:w,compact?24:h,used)
      if(!position)continue
      btn.classList.toggle('compactPin',compact);btn.classList.toggle('selectedPin',p===selected)
      positionPin(btn,x,y,position);used.push(position.box)
    }
    return true
  }
  return {camera,toggle,update,align}
}
