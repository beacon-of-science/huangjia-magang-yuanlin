import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {boundary,limits,footprints,lanes,water,fields,gate,plaza,tower,culture,stadium,clinicDoor} from './layout.js'
import {places,viewpoint,sites,fieldView} from './places.js'
import {plan,planOutline,standBoxes,centerLawn,axisLawn} from './official-plan.js'
import sourcePlan from './official-plan.webp'
import {polygonShape} from './blocks.js'

const $=id=>document.getElementById(id)
export function survey(scene,canvas,state,travel,clear){
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,5800)
  const orbit=new OrbitControls(camera,canvas)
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
    gate:[2,-1,122,90,'north'],axis:[3,-151,188,295,'avenue'],classes:[0,-293,509,180,7],
    plaza:[1,-367,208,140,'flag'],lake:[118,-428,296,214,5],
    tower:[(tower[0]+clinicDoor[0])/2,(tower[1]+clinicDoor[1])/2,180,212,'lingyun'],
    rooms:[359,-613,194,206,10],athletics:[stadium.x-29,stadium.z+29,314,333,'track'],library:[0,-550,194,171,3]
  }
  function outline(group,ring,c,y){
    const geo=new T.BufferGeometry().setFromPoints(ring.map(([x,z])=>new T.Vector3(x,y,z)))
    group.add(new T.LineLoop(geo,new T.LineBasicMaterial({color:c})))
  }
  outline(layer,boundary,0xd9e9c3,2)
  for(const r of [gate,plaza,...standBoxes,centerLawn,axisLawn])outline(trace,r,0xffd581,39)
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
  const pins=[10,0,1,3,6,9,7,8,4,5,2].map(i=>{
    const p=places[i],btn=document.createElement('button');btn.className='pin3d';btn.textContent=p.name
    btn.onclick=()=>travel(viewpoint(p));$('pins').append(btn)
    const site=sites[[null,0,35,1,null,null,22,2,3,7,9][i]]
    const box=site?.block?.box||p
    return {btn,p,anchor:new T.Vector3(box.x,[17,26,25,32,2,5,41,26,29,21,24][i],box.z)}
  })
  let flat=false,labels=true,portrait=false,unit=1,dirty=true
  function resize(){
    portrait=innerWidth<innerHeight*.92
    unit=portrait?Math.max(1055/innerWidth,(flat?1410:1230)/(innerHeight-160)):Math.max(1450/innerWidth,(flat?1175:855)/innerHeight)
    camera.left=-(camera.right=innerWidth*unit/2);camera.bottom=-(camera.top=innerHeight*unit/2)
    camera.updateProjectionMatrix();dirty=true
  }
  function reset(vertical=false){
    flat=vertical;resize()
    orbit.target.set(limits.x,0,limits.z);camera.zoom=1
    const offset=aligning?new T.Vector3(0,2100,-.01):portrait?new T.Vector3(flat?.01:1290,2100,0):flat?new T.Vector3(0,2100,.01):new T.Vector3(-240,1370,1790)
    if(aligning){
      const [x,z,w,h]=areas[$('planFocus').value]||[limits.x,limits.z,limits.w+57,limits.d+34]
      unit=Math.max(w/(innerWidth-32),h/Math.max(140,innerHeight-(innerHeight<520?100:218)))
      camera.left=-(camera.right=innerWidth*unit/2);camera.bottom=-(camera.top=innerHeight*unit/2)
      orbit.target.set(x,0,z+unit*(innerHeight<520?0:32))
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
    $('survey').classList.toggle('aligned',on);$('pins').hidden=on||!labels;$('labels').disabled=on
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
  $('planFocus').onchange=()=>{reset(true);$('planFocus').blur()}
  $('arrive').onclick=()=>{
    const key=areas[$('planFocus').value]?.[4]??'north'
    travel(typeof key==='number'?viewpoint(places[key]):fieldView(key))
  }
  $('resetOrbit').onclick=()=>{if(aligning)$('planFocus').value='all';reset(flat)};$('zoomIn').onclick=()=>zoom(1.4);$('zoomOut').onclick=()=>zoom(1/1.4)
  $('labels').onclick=()=>{labels=!labels;$('pins').hidden=!labels}
  orbit.addEventListener('change',()=>dirty=true);addEventListener('resize',()=>reset(flat))
  function update(){
    orbit.update();if(!dirty)return
    camera.updateMatrixWorld();dirty=false
    const north=new T.Vector3(0,0,1).transformDirection(camera.matrixWorldInverse)
    $('north').style.transform=`rotate(${Math.atan2(north.x,north.y)}rad)`
    const used=[]
    for(const {btn,p,anchor} of pins){
      const v=anchor.clone().project(camera),x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2
      const w=portrait?48:67
      btn.hidden=x<w/2||x>innerWidth-w/2||y<(portrait?148:100)||y>innerHeight-68||used.some(([a,b])=>Math.abs(x-a)<w&&Math.abs(y-b)<34)
      if(!btn.hidden){btn.style.left=x+'px';btn.style.top=y+'px';used.push([x,y])}
    }
    const metres=[500,200,100,50,25,10,5].find(d=>d*camera.zoom/unit<(portrait?82:140))||5
    $('scale').textContent=`${metres} m`;$('scale').style.width=metres*camera.zoom/unit+'px'
    return true
  }
  return {camera,toggle,update,align}
}
