import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, vec } from './draw.js'
import {wheelRadius,gearRatio,crankRadius,hubHeight,pedalHalf,thigh,shin,legPose,hipY,hipZ} from './cycling.js'

const round = new T.SphereGeometry(1,16,12), pi=Math.PI
const fabric=new T.MeshLambertMaterial({vertexColors:true})
const mats=new Map()
function put(parent,geo,c,x,y,z){
  if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}))
  const part=new T.Mesh(geo,mats.get(c));part.position.set(x,y,z)
  part.castShadow=true;part.receiveShadow=true;parent.add(part);return part
}
function group(parent,x,y,z){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function egg(parent,c,x,y,z,w,h,d){const o=put(parent,round,c,x,y,z);o.scale.set(w,h,d);return o}
function block(parent,c,x,y,z,w,h,d,r=.02){return put(parent,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)}
function line(parent,c,a,b,r,base=r){
  const p=vec(...a),q=vec(...b),l=q.distanceTo(p),m=p.clone().lerp(q,.5)
  const o=put(parent,new T.CylinderGeometry(r,base,l,12),c,m.x,m.y,m.z)
  o.quaternion.setFromUnitVectors(vec(0,1,0),q.sub(p).normalize());return o
}
// Bake the rigid pieces of each limb to keep the articulated model light.
function bake(g){
  const pieces=[]
  for(const o of [...g.children]){
    if(o.isGroup){bake(o);continue}
    o.updateMatrix();const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    geo.applyMatrix4(o.matrix); const rgb=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)o.material.color.toArray(rgb,i)
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));pieces.push(geo);g.remove(o)
  }
  if(!pieces.length)return
  const m=new T.Mesh(mergeGeometries(pieces),fabric);m.castShadow=true;m.receiveShadow=true;g.add(m)
}

function bikeModel(parent){
  const b=group(parent,0,0,0),tires=[],rim=0xcad7dd,tire=0x242833,frame=0xf3aa26
  for(const z of [-.56,.56]){
    const wheel=group(b,0,wheelRadius,z);tires.push(wheel)
    wheel.name=z<0?'FrontWheel':'RearWheel'
    for(const [r,w,c] of [[.325,.031,tire],[.293,.013,rim]])put(wheel,new T.TorusGeometry(r,w,8,36),c,0,0,0).rotation.y=pi/2
    for(let j=0;j<8;j++)line(wheel,rim,[0,0,0],[0,.29*Math.cos(j*pi/4),.29*Math.sin(j*pi/4)],.006)
    for(const s of [-1,1])line(b,frame,[s*.065,.355,z],[0,.85,z<0?-.42:.17],.023)
  }
  for(const [a,e] of [[[0,.35,.56],[0,.35,0]],[[0,.35,0],[0,.85,.17]],[[0,.35,0],[0,.79,-.41]],[[0,.76,.13],[0,.8,-.41]],[[0,.76,-.43],[0,1.14,-.37]]])line(b,frame,a,e,.032)
  line(b,tire,[-.32,1.14,-.37],[.32,1.14,-.37],.025)
  egg(b,tire,0,.88,.16,.14,.045,.18);block(b,0xe03325,0,.76,.36,.094,.05,.05)
  const crank=group(b,0,hubHeight,0),pedals=[]
  crank.name='Crank'
  line(b,tire,[-.078,hubHeight,0],[.078,hubHeight,0],.034)
  put(crank,new T.TorusGeometry(.104,.011,8,32),tire,.057,0,0).rotation.y=pi/2
  for(const s of [-1,1]){
    line(crank,rim,[s*.072,0,0],[s*.072,s*crankRadius,0],.016)
    line(b,tire,[.057,hubHeight+s*.103,0],[.057,.355+s*.044,.56],.005)
    const pedal=group(crank,.114*s,s*crankRadius,0)
    pedal.name=s>0?'RightPedal':'LeftPedal';pedals.push(pedal)
    block(pedal,tire,0,0,0,.13,pedalHalf*2,.119,.007)
    block(pedal,frame,s*.066,0,0,.007,.018,.09,.002)
  }
  bake(b);return {b,tires,crank,pedals}
}

export function student(scene,shirt=0xfff9ea,bag=0x244357,hero=false,variant=0,rider=false){
  const root=group(scene,0,0,0),body=group(root,0,.9,0),head=group(body,0,.731,-.014)
  const skin=[0xe5a178,0xeeb995,0xd9a075,0xf3c4a1][variant%4],hair=[0x241e23,0x372124,0x271f1a][variant%3]
  const pants=[0x263449,0x476478,0x292832,0x706352][variant%4],seam=0x132531,trim=0xbe743d,white=0xfff8dd
  const limbs=[]
  block(body,pants,0,.014,0,.413,.218,.284,.088)
  block(body,shirt,0,.31,0,.49,.61,.33,.112)
  block(body,shirt,0,.107,0,.47,.126,.338,.042)
  line(body,skin,[0,.53,0],[0,.73,0],.086,.096)
  egg(body,shirt,0,.586,0,.151,.045,.152)
  egg(head,skin,0,.035,0,.179,.223,.171)
  egg(head,hair,0,.128,.026,.203,.196,.2)
  for(let j=0;j<(hero?20:8);j++){
    const a=j*2.4
    const fringe=Math.max(0,-Math.cos(a))*.11
    egg(head,j%4===1?0x35272a:hair,Math.sin(a)*.144,.093+.049*Math.sin(j*1.4)+fringe,Math.cos(a)*.14,.068,.134,.066).rotation.z=Math.sin(a)*.36
  }
  if(variant%4===1){
    egg(head,hair,0,.04,.192,.107,.116,.084)
    egg(head,hair,0,-.078,.266,.078,.181,.082).rotation.x=-.34
  }else if(variant%4===2){
    egg(head,bag,0,.206,.01,.222,.155,.232)
    egg(head,bag,0,.132,-.191,.2,.018,.15)
  }else if(variant%4===3){
    for(const x of [-.072,.072])put(head,new T.TorusGeometry(.058,.005,6,16),seam,x,.029,-.178)
    block(head,seam,0,.039,-.181,.035,.011,.01)
  }
  if(hero){
    for(let i=0;i<7;i++)egg(head,0x36282a,(i-3)*.043,.29+Math.sin(i)*.021,0,.039,.075,.09).rotation.z=.52
    egg(head,skin,0,.015,-.167,.022,.035,.023)
    egg(head,0x9d493f,0,-.05,-.162,.034,.006,.006)
  }
  block(body,seam,0,.33,.204,.428,.527,.21,.095)
  block(body,bag,0,.324,.242,.424,.516,.222,.085)
  block(body,trim,0,.112,.251,.422,.126,.212,.052)
  block(body,0x30536a,0,.226,.352,.367,.212,.088,.026)
  block(body,seam,0,.302,.393,.327,.012,.012)
  block(body,0xeeaf68,.102,.28,.404,.016,.055,.015)
  if(hero){
    block(body,0xdda566,0,.456,.358,.078,.078,.011,.008).rotation.z=pi/4
    for(const s of [-1,1])block(body,seam,.013*s,.456,.366,.008,.036,.006)
    block(body,0xfaf5df,-.083,.222,.399,.108,.055,.012)
    for(let i=0;i<3;i++)block(body,0xb8472c,-.115+i*.03,.223,.408,.014,.027,.004)
    line(body,0xaebfc9,[.213,.34,.239],[.24,.22,.284],.009)
    egg(body,0xf8c029,.241,.206,.288,.036,.043,.034)
  }
  for(const side of [-1,1]){
    egg(head,skin,.177*side,.001,0,.032,.053,.031)
    egg(head,0x26212a,.071*side,.026,-.158,.012,.021,.009)
    block(body,bag,.169*side,.451,0,.067,.342,.372,.035).rotation.x=.13
    const arm=group(body,.273*side,.505,0),elbow=group(arm,0,-.307,0)
    line(arm,shirt,[0,0,0],[.026*side,-.232,0],.093,.107)
    egg(arm,shirt,0,0,0,.108,.103,.116)
    line(arm,skin,[.018*side,-.221,0],[0,-.33,0],.064,.07)
    line(elbow,skin,[0,0,0],[0,-.239,0],.046,.067)
    egg(elbow,skin,0,-.276,-.003,.047,.075,.054)
    if(side<0)line(elbow,seam,[0,-.199,0],[0,-.236,0],.054)
    const leg=group(root,.114*side,.91,0),knee=group(leg,0,-thigh,0),foot=group(knee,0,-shin,0)
    leg.name=side>0?'RightHip':'LeftHip';knee.name=side>0?'RightKnee':'LeftKnee';foot.name=side>0?'RightFoot':'LeftFoot'
    line(leg,pants,[0,0,0],[0,-.426,0],.096,.113)
    egg(knee,pants,0,0,0,.097,.091,.097)
    line(knee,pants,[0,0,0],[0,-.343,0],.071,.096)
    line(knee,white,[0,-.344,0],[0,-.424,0],.058)
    block(foot,0xece9dc,0,-.031,-.055,.161,.124,.312,.05)
    block(foot,white,0,-.085,-.055,.169,.046,.327,.021)
    block(foot,0xb73726,0,-.027,.101,.122,.036,.014)
    limbs.push({arm,elbow,leg,knee,foot,side})
  }
  bake(root)
  const cycle=hero||rider?bikeModel(root):null
  const umbrella=group(root,.035,2.07,-.08)
  const fabricColor=hero?0x256266:[0x275264,0x987047,0x9e4450,0x42898b][variant%4]
  const canopy=put(umbrella,new T.SphereGeometry(.785,12,5,0,2*pi,0,pi/2),fabricColor,0,0,0)
  canopy.scale.y=.39;canopy.material.side=T.DoubleSide
  line(umbrella,0x554d46,[0,0,0],[0,.393,0],.013)
  line(umbrella,0x554d46,[0,0,0],[.16,-.84,-.19],.013)
  for(let i=0;i<12;i++){
    const angle=pi*i/6
    line(umbrella,0x383940,[0,.262,0],[.779*Math.sin(angle),0,.779*Math.cos(angle)],.005)
  }
  bake(umbrella);umbrella.children[0].material=fabric.clone();umbrella.children[0].material.side=T.DoubleSide
  umbrella.visible=false
  const smudge=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#21192a9c');g.addColorStop(1,'#21192a00');c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const shade=new T.Mesh(new T.PlaneGeometry(1.1,.87).rotateX(-pi/2),new T.MeshBasicMaterial({map:smudge,transparent:true,depthWrite:false}))
  root.add(shade);shade.position.y=.032
  function animate(t,phase,v,riding,jump,rowing=false,raining=false,seated=false){
    umbrella.visible=raining&&!riding&&!rowing
    umbrella.position.y=2.07+Math.abs(Math.sin(phase))*.037
    const amp=Math.min(v/2,1),run=Math.min(v/6,1),lift=riding?.123:Math.abs(Math.sin(phase))*.057*amp
    body.position.y=.9+lift+Math.sin(t*2.7)*.006;body.position.z=riding?hipZ:0
    body.rotation.x=riding?-.49:-.13*run
    body.rotation.y=riding?0:.094*Math.sin(phase)*amp
    head.rotation.x=-body.rotation.x*.82;head.rotation.y=Math.sin(t*.94)*.094
    if(cycle){
      cycle.b.visible=riding
      cycle.tires.forEach(w=>w.rotation.x=-phase*gearRatio)
      cycle.crank.rotation.x=-phase
      cycle.pedals.forEach(p=>p.rotation.x=phase)
    }
    shade.position.y=.032-jump;shade.scale.setScalar(1+jump*.27)
    for(const {arm,elbow,leg,knee,foot,side:s} of limbs){
      const stride=Math.sin(phase)*s*amp
      arm.rotation.z=s*(.076+run*.06);arm.rotation.x=riding?1.12:-stride*(.39+run*.39)
      elbow.rotation.x=riding?.47:.13+run*.61
      if(umbrella.visible&&s>0){arm.rotation.x=.77;arm.rotation.z=-.21;elbow.rotation.x=1.94}
      leg.position.y=.91+lift;leg.position.z=body.position.z
      if(seated){
        body.position.set(0,.552,-.02);body.rotation.x=-.21;head.rotation.x=-.25+.036*Math.sin(t*1.7)
        leg.position.set(.114*s,.554,-.02);leg.rotation.x=1.57;knee.rotation.x=-1.47;foot.rotation.x=-.1
        arm.rotation.set(.73+.037*Math.sin(t*1.8),0,-s*.13);elbow.rotation.x=1.06
        continue
      }
      if(riding){
        leg.position.set(.114*s,hipY,hipZ)
        const down=body.position.y+.505*Math.cos(body.rotation.x)-1.14
        const forward=hipZ+.505*Math.sin(body.rotation.x)+.37
        const bend=Math.acos((down*down+forward*forward-.307**2-.276**2)/(2*.307*.276))
        arm.rotation.z=0;arm.rotation.x=Math.atan2(forward,down)-Math.atan2(.276*Math.sin(bend),.307+.276*Math.cos(bend))-body.rotation.x
        elbow.rotation.x=bend
        const angles=legPose(phase,s)
        leg.rotation.x=angles.hip;knee.rotation.x=angles.knee;foot.rotation.x=angles.ankle
        continue
      }
      leg.rotation.x=stride*(.42+run*.37)+.094+(s===1?jump*.5:0)
      knee.rotation.x=-.12-Math.max(0,-Math.cos(phase)*s)*amp*(.56+run*.72)-jump*.45
      foot.rotation.x=-(leg.rotation.x+knee.rotation.x)*.82
      if(rowing){
        body.position.y=.45;body.rotation.x=-.13+Math.sin(phase)*.17
        leg.rotation.x=1.38;knee.rotation.x=-.76;foot.rotation.x=-.5
        arm.rotation.x=1.08+.46*Math.sin(phase);arm.rotation.z=.52*s;elbow.rotation.x=.43
      }
    }
    shade.visible=!rowing
  }
  return {root,animate}
}
