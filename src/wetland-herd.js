import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {boundary,contains,ground,heading,lanes,nearPath,segmentDistance,water,wet,wetlandTrails} from './layout.js'

const {PI,sin,cos}=Math, tau=2*PI
const {smoothstep:fade,lerp}=T.MathUtils
const cream=0xfff6e5,hoof=0x39302e,ink=0x1a1314

// Local +Z is forward. Merge the detail into each moving part separately.
function oval(color,x,y,z,w,h,d,tilt=0,roll=0,n=12){
  const g=new T.SphereGeometry(1,n,Math.ceil(n*.67)).scale(w,h,d)
  g.rotateX(tilt).rotateZ(roll).translate(x,y,z)
  const p=g.attributes.position,c=new T.Color(color),rgb=[]
  for(let i=0;i<p.count;i++)rgb.push(c.r,c.g,c.b)
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  return g
}

function barrel(lamb,coat){
  const g=oval(cream,0,0,0,1,1,1,0,0,lamb?56:88)
  const {position:p,color}=g.attributes,c=new T.Color(),mark=new T.Color(coat)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    // Broader haunches, tucked belly, and a shallow hollow behind the withers.
    const width=1+.43*z*z-.09*z,back=.031*z*z+.012*z
    const ripple=sin(17*x+4*z)*sin(15*y-6*x)*cos(24*z+4*y)
    const fleece=lamb?1+.059*ripple+.027*sin(27*x+6*y)*cos(26*y-9*z):1
    p.setXYZ(i,.27*x*width*fleece,(lamb?.322:.293)*y*width*fleece+back,.59*z*fleece)
    const patch=cos(8*z+1.4*x+sin(5*y))+sin(3*y+z)+.32*sin(14*z-8*y)+.1*ripple
    c.set(cream)
    if(!lamb)c.lerp(mark,fade(Math.max(patch-.37,8*(-.69-z),8*(z-.74)),-.14,.14))
    c.multiplyScalar((.68+.32*fade(y,-1,.38))*(lamb?.94+.06*ripple:1))
    color.setXYZ(i,c.r,c.g,c.b)
  }
  g.computeVertexNormals()
  return g
}

function features(lamb,coat){
  const face=lamb?coat:cream,lip=lamb?0x65504a:0xdf9587
  const skull=[oval(coat,0,.012,0,.179,.19,.17,0,0,24),
    oval(face,0,-.071,.109,lamb?.116:.136,.126,.175,.65,0,18),
    oval(lip,0,-.153,.228,lamb?.082:.132,.069,.081,.29,0,18)]
  const chin=[oval(face,0,0,0,lamb?.081:.112,.046,.094,.21),
    oval(lamb?ink:0x844941,0,.018,.042,lamb?.078:.103,.014,.063,.22)]
  if(!lamb)skull.push(oval(cream,0,.048,.146,.055,.133,.037,.08))
  for(const s of [-1,1]){
    skull.push(oval(ink,s*(lamb?.035:.067),-.145,.297,.016,.011,.01,0,-s*.42),
      oval(0x684336,s*.135,.017,.118,.036,.043,.027),
      oval(ink,s*.14,.018,.128,.032,.035,.025),
      oval(0xfffbee,s*.152,.031,.147,.008,.009,.007,0,0,8),
      oval(coat,s*.129,.066,.11,.05,.016,.026,0,-s*.28))
    if(!lamb)skull.push(oval(0xdec19b,s*.105,.168,-.031,.033,.065,.034,-.28,-s*.36))
  }
  for(let i=-2;i<=2;i++){
    const r=lamb?.072:.034
    skull.push(oval(lamb?cream:coat,i*r*.8,.17-.01*i*i,.069+.015*cos(4*i),r,.054,r,-.3,-i*.28))
  }
  const ear=[oval(coat,.093,0,0,.125,.062,.039,0,.15),
    oval(lamb?0xdca395:0xecaa94,.107,0,.023,.094,.039,.021,0,.15)]
  const tail=lamb?[oval(cream,0,-.079,-.037,.073,.143,.075,.46)]:[
    oval(coat,0,-.205,-.051,.023,.24,.023,.24),
    oval(0x362523,0,-.455,-.12,.044,.119,.04,.38)]
  return {skull:mergeGeometries(skull),chin:mergeGeometries(chin),ear:mergeGeometries(ear),tail:mergeGeometries(tail)}
}

function model(scene,lamb,size,coat,material){
  const root=new T.Group(),shape=features(lamb,coat)
  root.name=lamb?'Wetland_Lamb':'Wetland_Calf'
  root.scale.setScalar(size);scene.add(root)
  function part(parent,g,name,x=0,y=0,z=0){
    const m=new T.Mesh(g,material)
    m.name=name;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true
    parent.add(m);return m
  }
  const body=part(root,barrel(lamb,coat),'Body')
  const neck=part(body,oval(lamb?cream:coat,0,0,.194,.17,.19,.31,0,0,20),'Neck',0,.061,.325)
  const head=part(neck,shape.skull,'Head',0,0,.46)
  const jaw=part(head,shape.chin,'Jaw',0,-.201,.178)
  const tail=part(body,shape.tail,'Tail',0,.151,-.516)
  const ears=[-1,1].map(s=>{
    const ear=part(head,shape.ear,'Ear',s*.143,.089,-.02)
    ear.scale.x=s;return ear
  })
  const upper=mergeGeometries([oval(lamb?cream:coat,0,.65,0,.099,.63,.115),
    oval(lamb?cream:coat,0,.19,0,.067,.36,.069)])
  const lower=mergeGeometries([oval(lamb?coat:cream,0,.49,0,.049,.61,.054),
    oval(lamb?coat:cream,0,.09,0,.054,.17,.059),
    ...[-1,1].map(s=>oval(hoof,s*.028,-.009,.021,.032,.134,.074,.08,-s*.036))])
  const legs=[]
  for(const end of [-1,1])for(const side of [-1,1])legs.push({end,side,
    thigh:part(root,upper,'Thigh'),shin:part(root,lower,'Shin')})
  // Soft contact beneath the belly even outside the directional shadow map.
  const shade=new T.CircleGeometry(1,24).rotateX(-PI/2).scale(.41,1,.78)
  const rgba=new Float32Array(shade.attributes.position.count*4)
  rgba[3]=.34
  shade.setAttribute('color',new T.BufferAttribute(rgba,4))
  const shadow=new T.Mesh(shade,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
  shadow.position.y=.006;root.add(shadow)
  return {root,body,neck,head,jaw,tail,ears,legs}
}

function bone(mesh,x,y,z,u,v,w){
  const dx=u-x,dy=v-y,dz=w-z
  mesh.position.set(x,y,z)
  mesh.scale.y=Math.hypot(dx,dy,dz)
  mesh.rotation.set(Math.atan2(dz,dy),0,-Math.asin(dx/mesh.scale.y))
}

// Each hoof holds a fixed point along the turn until its own swing interval.
// Trim the first and last steps to leave all four feet planted while feeding.
function step(leg,phase,strides,radius,stride,height,sway){
  const {side,end,thigh,shin}=leg,x=.152*side,z=.333*end
  const offset=(side>0?.48:0)+(end>0?.22:0)
  const cycle=Math.floor(phase-offset),u=fade(phase-offset-cycle,0,.30)
  const contact=i=>i<0?0:i>=strides-1?strides:i+offset+.65
  const delta=(lerp(contact(cycle-1),contact(cycle),u)-phase)*stride/radius
  const fx=(radius+x)*cos(delta)-z*sin(delta)-radius,fz=(radius+x)*sin(delta)+z*cos(delta)
  const fy=.042+.087*sin(PI*u),kneeZ=lerp(fz,z,.56)+end*(.04+.42*(fy-.042))
  const kneeX=lerp(fx,x+sway,.44),kneeY=lerp(fy,height,.44)
  bone(thigh,kneeX,kneeY,kneeZ,x+sway,height,z)
  bone(shin,fx,fy,fz,kneeX,kneeY,kneeZ)
}

function grazer(scene,material,lamb,size,coat,cx,cz,r,angle,delay,period){
  const rig=model(scene,lamb,size,coat,material)
  const {root,body,neck,head,jaw,ears,tail,legs}=rig
  const radius=r/size,strides=Math.round(Math.abs(radius)*3.1),stride=.496
  const walkTime=strides*(lamb?.73:.89)
  // Campus_202121397 turf sits below the pedestrian collision plane.
  const floor=ground(cx,cz)-.075
  function move(time){
    const t=time+delay,lap=Math.floor(t/period),local=t-period*lap
    const progress=fade(local,0,walkTime),phase=progress*strides
    const a=angle+(lap*strides+phase)*stride/radius
    root.position.set(cx+Math.abs(r)*cos(a),floor,cz+Math.abs(r)*sin(a))
    root.rotation.y=(r<0?PI:0)-a
    const walk=sin(progress*PI),beat=phase*tau
    const bite=fade(local,walkTime+.18,walkTime+1.46)*(1-fade(local,period-1.58,period-.34))
    const chew=sin(10*t+sin(2*t)),glance=sin(1.23*t+.48*cos(2*t))
    const sway=.015*walk*sin(beat),height=.708+.012*walk*sin(beat*2)+.004*sin(t*3.1)
    body.position.set(sway,height,0)
    body.rotation.z=-.026*walk*sin(beat)
    for(const leg of legs)step(leg,phase,strides,radius,stride,height,sway)
    const dip=lerp(-.51+.046*walk*cos(2*beat)+.052*glance,1.086+.024*chew,bite)
    neck.rotation.set(dip,.13*glance,0,'YXZ')
    head.rotation.set(lerp(.066+.052*sin(1.73*t),.88+.027*chew,bite)-dip,.21*glance,.051*cos(1.9*t),'YXZ')
    jaw.position.x=.011*chew*(.3+.7*bite)
    jaw.rotation.x=(.5+.5*cos(10*t+sin(2*t)))*(.043+.134*bite)
    const flick=fade(cos(1.64*t),.39,1)
    tail.rotation.set(.095+.23*flick,0,(.17+.82*flick)*sin(5.6*t+sin(t)))
    for(let i=0;i<2;i++){
      const s=2*i-1,twitch=fade(cos(t*2.1+2*s),.89,1)
      ears[i].rotation.set(.14,s*(.24+.14*glance),s*((lamb?-.44:.02)+.08*sin(t*3+s)+.39*twitch))
    }
  }
  return {root,species:lamb?'lamb':'calf',move}
}

export function herdView(){
  const east=wetlandTrails.find(l=>l.points[0][0]<0)
  const [u,z]=east.points.reduce((best,p)=>Math.abs(p[1]+649.14)<Math.abs(best[1]+649.14)?p:best)
  const x=u+east.width*.32
  return {x,z,yaw:heading([x,z],[-200,-649.38]),pitch:.171}
}

export function wetlandHerd(scene){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.86})
  // Two clearings between the staked saplings on the east brick trail.
  // Signed radius switches the direction of the grazing circuit.
  const sites=[
    [false,1.04,0x392d2a,-201.16,-650.35,.94,-1.36,1.21,8.3],
    [true,.71,0x594238,-198.77,-648.59,-.69,2.19,5.14,7.7],
    [false,.94,0xac5229,-205.78,-645.41,-1.34,1.46,7.2,10.6],
    [true,.64,0xd8ac7d,-204.1,-648.8,.81,.32,.26,8.8],
    [true,.69,0x483c36,-205.2,-652.3,1.04,-.56,3.12,9.6]
  ]
  const animals=sites.filter(([,size,,x,z,r])=>{
    const reach=Math.abs(r)+size*1.16
    const clear=ring=>ring.every((a,i)=>segmentDistance(x,z,a,ring[(i+1)%ring.length])>reach)
    return contains(boundary,x,z)&&clear(boundary)&&!wet(x,z)&&water.every(w=>clear(w.ring))&&
      !lanes.some(l=>nearPath(l,x,z,reach))
  }).map(site=>grazer(scene,material,...site))
  function update(t,state){
    for(const animal of animals)animal.move(t)
  }
  update(0)
  return {animals,update,focus:herdView}
}
