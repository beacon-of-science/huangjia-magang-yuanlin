import * as T from 'three'
import {createElement,List} from 'lucide'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {boundary,limits,footprints,lanes,water,fields,gate,gateway,screenWall,plaza,tower,culture,stadium,clinicDoor,towerWalk,towerWalkLength,collegeGardens} from './layout.js'
import {places,viewpoint,fieldView} from './places.js'
import {guide} from './guide.js'
import {buildingLabels,buildingStop,labelText} from '../../presentation/ui/building-labels.js'
import {labelGroup,landmarkStops,landmarkView} from './landmark-points.js'
import {gardenWallSegments,parkingOutline,lakeSteps} from './layout.js'
import {labelLayout,measureLabels,paintLabel} from './landmark-layout.js'
import {hill} from '../vegetation/wish-tree.js'
import {plan,planOutline,standBoxes,centerLawn,axisLawn,libraryCanopy,libraryGallery,zijing,residenceLinks,towerApron} from './official-plan.js'
import sourcePlan from './official-plan.webp'
import {sketchOutline,markedGates} from './sketch.js'
import {cultureOutline} from './layout.js'
import {hallAxes} from './official-plan.js'
import {brickPlaza} from './aerial-registration.js'
import {polygonShape} from '../buildings/blocks.js'

// The annotated sheet belongs to the optional local survey suite.
const sketchImage=import.meta.glob('./residence-sketch.png',{eager:true,import:'default'})['./residence-sketch.png']

const $=id=>document.getElementById(id)

function planRuler(canvas,camera,state,focus,invalidate){
  const points=[],ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0)
  const trace=$('rulerTrace'),tool=$('measure'),pair=$('rulerPair')
  const presets={
    square:['塔心至广场','tower',tower,culture],
    clinic:['广场至门诊（估）','tower',culture,clinicDoor],
    across:['塔心至门诊（估）','tower',tower,clinicDoor],
    walk:['塔前至门诊步道','tower',towerWalk[0],clinicDoor],
    screen:['北门至照壁（估）','gate',[gateway.x,gateway.z],[screenWall.x,screenWall.z]]
  }
  for(const [id,[name]] of Object.entries(presets))pair.add(new Option(name,id))
  const steps=towerWalk.slice(1).map(()=>trace.appendChild(document.createElement('i')))
  let enabled=false,press=null
  function project(){
    if(!points.length)return
    const [a,b=a]=points.map(point=>point.clone().project(camera))
    const dx=(b.x-a.x)*innerWidth/2,dy=(a.y-b.y)*innerHeight/2
    trace.style.left=`${(a.x+1)*innerWidth/2}px`
    trace.style.top=`${(1-a.y)*innerHeight/2}px`
    trace.style.width=`${Math.hypot(dx,dy)}px`
    const angle=Math.atan2(dy,dx)
    trace.style.transform=`rotate(${angle}rad)`
    const walking=pair.value==='walk'
    trace.classList.toggle('walkTrace',walking)
    if(walking){
      let u=0,v=0
      steps.forEach((line,i)=>{
        const [x,z]=towerWalk[i+1],p=new T.Vector3(x,0,z).project(camera)
        const sx=(p.x-a.x)*innerWidth/2,sy=(a.y-p.y)*innerHeight/2
        const q=sx*Math.cos(angle)+sy*Math.sin(angle),r=sy*Math.cos(angle)-sx*Math.sin(angle)
        line.style.width=Math.hypot(q-u,r-v)+'px'
        line.style.transform=`translate(${u}px,${v}px) rotate(${Math.atan2(r-v,q-u)}rad)`
        u=q;v=r
      })
    }
  }
  function refresh(){
    const [start,end]=points
    if(!end)pair.value=''
    trace.hidden=!start;$('rulerEnd').hidden=!end
    $('clearPoints').disabled=$('undoPoint').disabled=!start
    const distance=pair.value==='walk'?towerWalkLength:end?start.distanceTo(end):null
    $('distance').value=distance!=null?`${distance.toFixed(1)} 米`:start?'已选起点':'待选起点'
    project()
  }
  function clear(){press=null;points.length=0;refresh()}
  function toggle(on){
    enabled=on;tool.setAttribute('aria-pressed',String(on));tool.classList.toggle('chosen',on)
    canvas.classList.toggle('measuring',on);$('rulerBar').hidden=!on;$('pins').classList.toggle('measuring',on);clear();invalidate()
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
  const ruler=planRuler(canvas,camera,state,area=>{$('planFocus').value=area;reset(true)},()=>dirty=true)
  orbit.enabled=false;orbit.minZoom=.6;orbit.maxZoom=12;orbit.maxPolarAngle=Math.PI*.416
  orbit.screenSpacePanning=false;orbit.zoomToCursor=true
  const layer=new T.Group();scene.add(layer);layer.visible=false
  const paper=new T.Mesh(new T.ShapeGeometry(polygonShape({ring:[[-4000,-4000],[-4000,4000],[4000,4000],[4000,-4000]],holes:[boundary]})).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x244144}))
  paper.position.y=1;layer.add(paper)
  const grid=new T.GridHelper(6000,120,0x466464,0x365456)
  grid.material.transparent=true;grid.material.opacity=.42
  grid.position.y=1.05;layer.add(grid)
  const trace=new T.Group();layer.add(trace)
  function sheet(corners){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(corners.flatMap(([x,z])=>[x,50,z]),3))
    geo.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
    geo.setIndex([0,2,1,0,3,2])
    return geo
  }
  const sources={plan:{mesh:sheet(planOutline),src:sourcePlan},sketch:{mesh:sheet(sketchOutline),src:sketchImage}}
  const source=$('planSource')
  if(!sketchImage)source.querySelector('option[value="sketch"]')?.remove()
  const ink=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,depthTest:false,toneMapped:false,opacity:0})
  const overlay=new T.Mesh(sources.plan.mesh,ink);overlay.renderOrder=20;overlay.visible=false;layer.add(overlay)
  $('planCredit').href=plan.page
  let aligning=false,showLines=true
  const areas={
    gate:[2,-20,133,118,'north'],axis:[3,-151,188,295,'avenue'],classes:[0,-293,509,180,7],
    plaza:[1,-367,208,140,'flag'],lake:[118,-428,296,214,5],
    tower:[(tower[0]+clinicDoor[0])/2,(tower[1]+clinicDoor[1])/2,180,212,'lingyun'],
    rooms:[359,-613,194,206,10],athletics:[stadium.x-29,stadium.z+29,314,333,'track'],library:[0,-550,194,171,'library'],
    rehab:[-314,-388,142,154,'rehab'],bme:[-355,-247,155,142,'bme'],wish:[hill.x,hill.z,72,72,'wish'],
    wetland:[90,-682,310,158,'wetland'],wetlandEast:[-168,-727,240,316,'wetlandEast'],
    residences:[393,-520,566,348,'chuncao'],chuncao:[413,-484,177,150,'chuncao'],
    chunfengGate:[366,-597,153,140,'chunfengGate'],chunhui:[592,-407,127,130,'chunhui'],
    chunlinGate:[522,-432,130,114,'chunlinGate'],taoran:[353,-390,125,123,'taoran'],
    chunhua:[131,-295,222,133,'chunhua'],qiushi:[-132,-291,226,128,'qiushi'],stands:[625,-213,90,177,'stands'],
    seven:[478,-429,171,109,'seven'],basketball:[443,-268,115,104,'basketball'],tennis:[452,-161,104,83,'tennis'],badminton:[455,-116,89,43,'badminton'],arena:[471,-38,101,114,'arena']
  }
  $('planFocus').add(new Option('宿舍园门与塔前广场','residences'))
  for(const id of ['chuncao','chunfengGate','chunlinGate','chunhui','chunhua','qiushi','rehab','bme','wetland','wetlandEast','wish','taoran','seven','basketball','tennis','badminton','arena','stands']){
    $('planFocus').add(new Option(fieldView(id).name,id))
  }
  for(const p of landmarkStops){
    if(areas[p.key]||p.key==='avenue')continue
    const [x,,z]=p.anchor
    areas[p.key]=[x,z,116,97,p]
    $('planFocus').add(new Option(p.name,p.key))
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
  outline(trace,brickPlaza,0xffd581,39)
  for(const {flights} of hallAxes)for(const f of flights)outline(trace,f.ring,0xffd581,39)
  for(const flight of [zijing.lower,zijing.upper]){
    outline(trace,Array.from({length:96},(_,i)=>zijing.point(Math.sin(i*Math.PI/48)*flight.start,Math.cos(i*Math.PI/48)*flight.start)),0xffe4b2,39)
  }
  for(const r of [gate,plaza,...standBoxes,centerLawn,axisLawn,libraryCanopy,libraryGallery,towerApron])outline(trace,r,0xffd581,39)
  for(const link of residenceLinks){
    outline(trace,link.ring,0xffc26e,39)
    if(!link.face)continue
    const tip=markedGates.get(link.site)?.depth??11,neck=Math.max(2,tip-4)
    const arrow=[[-1,0],[1,0],[1,neck],[3,neck],[0,tip],[-3,neck],[-1,neck]].map(([u,v])=>link.at(u,v))
    outline(trace,arrow,0xff7744,40)
  }
  for(const g of collegeGardens)outline(trace,Array.from({length:48},(_,i)=>[g.point[0]+g.radius*Math.sin(i*Math.PI/24),g.point[1]+g.radius*Math.cos(i*Math.PI/24)]),0x66d298,39)
  outline(trace,cultureOutline,0xffe4b2,39)
  outline(trace,Array.from({length:64},(_,i)=>[tower[0]+Math.sin(i*Math.PI/32)*10.58,tower[1]+Math.cos(i*Math.PI/32)*10.58]),0xffe4b2,39)
  for(const b of footprints)for(const r of [b.ring,...b.holes])outline(trace,r,0xffe4b2,39)
  for(const w of water)outline(trace,w.ring,0xa2fbf9,39)
  for(const {ring} of lakeSteps)outline(trace,ring,0xffdf92,39)
  if(parkingOutline.length)outline(trace,parkingOutline,0xaee8ff,39)
  if(gardenWallSegments.length){
    const walls=new T.BufferGeometry().setFromPoints(gardenWallSegments.flat().map(([x,z])=>new T.Vector3(x,39,z)))
    trace.add(new T.LineSegments(walls,new T.LineBasicMaterial({color:0xff995e})))
  }
  for(const f of fields)outline(trace,f.ring,0xcee7da,39)
  for(const r of lanes.filter(r=>r.id||r.source==='plan')){
    const line=new T.BufferGeometry().setFromPoints(r.points.map(([x,z])=>new T.Vector3(x,38,z)))
    trace.add(new T.Line(line,new T.LineBasicMaterial({color:0xfff4d6})))
  }
  const colors=trace.children.map(line=>line.material.color.clone())
  function inkLevel(){
    const amount=Number($('opacity').value)/100
    ink.opacity=ink.map?.image?amount:0;$('amount').textContent=Math.round(amount*100)+'%'
    trace.visible=flat&&(!aligning||showLines)
    trace.children.forEach((line,i)=>{
      line.renderOrder=21;line.material.transparent=aligning;line.material.depthTest=!aligning
      line.material.color.copy(colors[i]);if(aligning)line.material.color.lerp(new T.Color(0x154d58),Math.min(1,amount*1.65))
    })
    dirty=true
  }
  const featured=new Set([1,4,5,8,9,11,13,16,17,22,24,26,30,32,35])
  function makePin(p,building=false){
    const btn=document.createElement('button');btn.className='pin3d';btn.hidden=true
    if(building){
      btn.classList.add('buildingLabel');btn.dataset.site=p.site.id;btn.title=p.title
      btn.innerHTML=labelText(p);btn.onclick=()=>travel(buildingStop(p.site))
    }else{
      btn.title=p.code?`${p.code} ${p.name}`:p.name;btn.dataset.key=p.key
      if(p.garden)btn.classList.add('landmarkLabel')
      btn.innerHTML=(p.code?`<b>${p.code}</b>`:'')+labelText(p)
      btn.onclick=()=>travel(p.guide?p:landmarkView(p))
    }
    btn.setAttribute('aria-label',btn.title);$('pins').append(btn)
    const mark=markedGates.get(p.site)?.approach
    return {btn,p,group:labelGroup(p),anchor:new T.Vector3(...p.anchor),approach:mark&&new T.Vector3(mark[0],0,mark[1]),v:new T.Vector3()}
  }
  const pins=[...guide,...landmarkStops].map(p=>makePin(p))
  const buildings=buildingLabels.map(p=>makePin(p,true)),allPins=[...pins,...buildings]
  const details=[...buildings,...pins.filter(({p})=>!p.guide||p.site===null&&p.number!==17)]
  const controls=document.querySelectorAll('#identity,#directory,#projection,#magnify,#college,#walk,#planControls,#north,#scale,#osm,nav')
  const container=$('pins')
  // A stationary tap selects the label. Once the pointer moves, give the
  // original press to OrbitControls so dense labels do not block map drags.
  let pinPress=null
  container.style.touchAction='none'
  container.addEventListener('pointerdown',e=>{
    if(e.isPrimary&&e.target.closest('button'))pinPress=e
  })
  document.addEventListener('pointermove',e=>{
    if(pinPress?.pointerId!==e.pointerId||!e.buttons||!orbit.enabled)return
    if(Math.hypot(e.clientX-pinPress.clientX,e.clientY-pinPress.clientY)<(e.pointerType==='touch'?8:4))return
    const start=pinPress;pinPress=null
    canvas.dispatchEvent(new PointerEvent('pointerdown',start))
  },true)
  function releasePin(e){if(pinPress?.pointerId===e.pointerId)pinPress=null}
  document.addEventListener('pointerup',releasePin,true)
  document.addEventListener('pointercancel',releasePin,true)
  container.addEventListener('wheel',e=>{
    if(!orbit.enabled)return
    e.preventDefault();canvas.dispatchEvent(new WheelEvent('wheel',e))
  },{passive:false})
  const picker=document.createElement('label'),select=document.createElement('select')
  picker.id='landmarkPicker';picker.className='glass';picker.title='定位地标'
  select.setAttribute('aria-label',picker.title);select.add(new Option('定位地标',''))
  for(const [title,items] of [['校图地标',pins.filter(item=>item.p.guide)],['景点',pins.filter(item=>item.p.garden)],['楼栋',buildings]]){
    const group=document.createElement('optgroup');group.label=title
    for(const item of items)group.append(new Option(item.btn.title,allPins.indexOf(item)))
    select.append(group)
  }
  picker.append(createElement(List,{'aria-hidden':'true'}),select);$('magnify').prepend(picker)
  let focused,used,measurePins=true
  select.onchange=()=>{
    if(!select.value)return
    focused=allPins[Number(select.value)];select.value='';select.blur()
    camera.position.sub(orbit.target).add(focused.anchor);orbit.target.copy(focused.anchor)
    zoom(Math.max(5,camera.zoom)/camera.zoom);orbit.update()
  }
  let flat=false,labels=true,portrait=false,unit=1,dirty=true
  document.fonts.ready.then(()=>{measurePins=true;dirty=true})
  function resize(){
    portrait=innerWidth<innerHeight*.92
    unit=portrait?Math.max(1055/innerWidth,(flat?1410:1230)/(innerHeight-160)):Math.max(1450/innerWidth,(flat?1175:855)/innerHeight)
    camera.left=-(camera.right=innerWidth*unit/2);camera.bottom=-(camera.top=innerHeight*unit/2)
    camera.updateProjectionMatrix();dirty=true;measurePins=true
  }
  function reset(vertical=false){
    focused=null;flat=vertical;resize()
    orbit.target.set(limits.x,0,limits.z);camera.zoom=1
    const offset=flat?new T.Vector3(0,2100,-.01):portrait?new T.Vector3(1290,2100,0):new T.Vector3(-240,1370,1790)
    if(flat&&!aligning&&portrait){
      unit=Math.max(1450/innerWidth,1175/(innerHeight-160))
      camera.left=-(camera.right=innerWidth*unit/2);camera.bottom=-(camera.top=innerHeight*unit/2)
    }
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
  function switchSource(){
    const name=source.value,item=sources[name]
    $('planCredit').hidden=name!=='plan'
    overlay.geometry=item.mesh
    $('alignment').dataset.ready='false'
    function loaded(tex){
      tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
      if(source.value!==name)return
      $('alignment').dataset.ready='true';inkLevel()
    }
    item.texture??=new T.TextureLoader().load(item.src,loaded)
    ink.map=item.texture;ink.needsUpdate=true
    if(item.texture.image)loaded(item.texture)
    else inkLevel()
  }
  source.onchange=()=>{switchSource();source.blur()}
  function align(on,marked=false){
    aligning=on;overlay.visible=on;$('planControls').hidden=!on
    $('alignment').classList.toggle('chosen',on);$('alignment').setAttribute('aria-pressed',String(on))
    $('survey').classList.toggle('aligned',on);$('pins').hidden=!on&&!labels;picker.hidden=on||!labels;ruler.show(on)
    if(on){
      if(marked){source.value=sketchImage?'sketch':'plan';$('planFocus').value='residences';$('opacity').value=76}
      switchSource()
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
    travel(key.guide?key:key.garden?landmarkView(key):typeof key==='number'?viewpoint(places[key]):fieldView(key))
  }
  $('resetOrbit').onclick=()=>{if(aligning){ruler.clear();$('planFocus').value='all'}reset(flat)};$('zoomIn').onclick=()=>zoom(1.4);$('zoomOut').onclick=()=>zoom(1/1.4)
  $('labels').setAttribute('aria-pressed','true')
  $('labels').onclick=()=>{labels=!labels;picker.hidden=$('pins').hidden=!labels;$('labels').setAttribute('aria-pressed',String(labels));dirty=true}
  orbit.addEventListener('start',()=>{focused=null;dirty=true})
  orbit.addEventListener('change',()=>dirty=true);addEventListener('resize',()=>reset(flat))
  function update(){
    orbit.update();if(!dirty)return
    camera.updateMatrixWorld();dirty=false
    if(aligning)ruler.project()
    const north=new T.Vector3(0,0,1).transformDirection(camera.matrixWorldInverse)
    $('north').style.transform=`rotate(${Math.atan2(north.x,north.y)}rad)`
    const metres=[500,200,100,50,25,10,5,2,1,.5,.2,.1].find(d=>d*camera.zoom/unit<(portrait?82:140))||.1
    if($('scale').textContent!==`${metres} m`)$('scale').textContent=`${metres} m`
    $('scale').style.width=metres*camera.zoom/unit+'px'
    if(container.hidden||container.classList.contains('measuring'))return true
    const detailed=!aligning&&camera.zoom>=1.65
    const marked=aligning&&source.value==='sketch'
    const selected=aligning?areas[$('planFocus').value]?.[4]:focused?.p
    if(container.classList.contains('sketch')!==marked){container.classList.toggle('sketch',marked);measurePins=true}
    if(measurePins){
      measureLabels(allPins)
      // Reserve the compass's full rotation and the longest scale bar while orbiting.
      used=Array.from(controls,el=>{
        const b=el.getBoundingClientRect()
        if(el.id==='scale')return {...b.toJSON(),right:b.left+(portrait?82:140)}
        if(el.id==='north'){
          const x=b.left+b.width/2,y=b.top+b.height/2,r=Math.ceil(el.offsetWidth/Math.SQRT2)
          return {left:x-r,right:x+r,top:y-r,bottom:y+r,width:2*r}
        }
        return b
      }).filter(b=>b.width)
      measurePins=false
    }
    const candidates=[],pool=detailed?details:pins
    for(const pin of allPins)pin.position=null
    function project(pin){
      const {p,v}=pin
      if(marked&&!p.garden&&![17,18,20,22,23,24,25].includes(p.number)&&p!==selected)return
      v.copy(marked&&pin.approach||pin.anchor).project(camera)
      if(Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1)return
      pin.x=(1+v.x)*innerWidth/2;pin.y=(1-v.y)*innerHeight/2
      const r=v.x*v.x+v.y*v.y
      pin.rank=p===selected?-2:r-(!detailed&&featured.has(p.number)?.6:0)
      candidates.push(pin)
    }
    for(const pin of pool)project(pin)
    if(focused&&!pool.includes(focused))project(focused)
    candidates.sort((a,b)=>a.rank-b.rank)
    const place=labelLayout(innerWidth,innerHeight,used,candidates,detailed||aligning?146:portrait?82:104)
    const shown=new Set()
    for(const pin of candidates){
      const {p,x,y,w,h,btn,group}=pin
      if(shown.has(group))continue
      pin.position=place(x,y,w,h)
      if(!pin.position)continue
      shown.add(group);btn.classList.toggle('selectedPin',p===selected)
    }
    for(const pin of allPins)paintLabel(pin,pin.position)
    return true
  }
  return {camera,toggle,update,align}
}
