import * as T from 'three'
import {geometry} from './avatar-mesh.js'
import {limits} from './crowds-routes.js'

const white=0xffffff,ink=0x202934,hair=[0x251e27,0x362b29,0x161a25,0x4d302b]
const skin=[0xf1bb90,0xd69364,0xffd2ad,0xe1a47a]
const tops=[0xd96149,0x44808b,0xe8eada,0xf7be54,0x759de2,0x425270,0xb66d83,0x8fa779,0xfaf5ee,0xa2d5c6,0xc04347,0xd7c3ae]
const trousers=[0x263346,0x49668a,0x2b3331,0xb3a78e,0x546679,0x42404c]
const bags=[0x335860,0x873939,0xedc18b,0x263452,0x5c4556,0x68754d]
const parasols=[0xe2b760,0x1d706c,0x395897,0xa93945,0xb2cfde,0x51465b]
const sides=[-1,1]
function portrait(index){
  const c=skin[index%4],h=hair[(index*3)%4]
  return ({egg,line,block})=>{
    line(c,[0,-.054,0],[0,.073,0],.054)
    egg(c,0,.129,-.009,.102+index%3*.005,.138,.11)
    egg(h,0,.188,.014,.12,.111,.125)
    egg(h,0,.132,.066,.112,.116,.079)
    for(const s of sides){
      egg(c,s*.104,.121,0,.017,.03,.019)
      egg(ink,s*.04,.134,-.11,.009,.011,.006)
      if(index===2||index===5)block(ink,s*.043,.135,-.113,.077,.038,.009)
      if(index===6)egg(ink,s*.12,.127,0,.024,.051,.049)
      if(index===3)egg(h,s*.103,.15,.035,.046,.115,.055)
    }
    if(index===1||index===5)egg(h,0,.034,.086,.118,.191,.065)
    if(index===2)egg(h,0,.11,.172,.055,.162,.052,[-.48,0,0])
    if(index===4){egg(0xe9bf86,0,.232,0,.131,.077,.136);egg(0xe9bf86,0,.202,-.107,.124,.014,.099)}
    if(index===7)block(0xc6e8ee,0,.08,-.104,.164,.083,.04,.014)
    egg(c,0,.104,-.116,.013,.017,.014)
  }
}

function garment({loft,line}){
  loft(white,[[-.047,.152,.119],[.02,.166,.117],[.152,.135,.102],[.335,.168,.108],
    [.418,.183,.092],[.46,.113,.079],[.474,.066,.058]],10,.8)
  for(const s of sides)line(0xd0d3d7,[s*.125,.39,-.064],[s*.112,.12,-.078],.014)
}
function pack({block,line}){
  block(white,0,.21,.168,.262,.365,.16,.048)
  block(0xc1bfc1,0,.145,.249,.223,.147,.049,.022)
  for(const s of sides)line(ink,[s*.123,.23,-.087],[s*.124,.425,.105],.021)
}
function shade({loft,line,egg}){
  line(0x424247,[.215,1.018,-.23],[.215,2.11,-.23],.01)
  loft(white,[[1.89,.669,.669,-.23,.215],[1.92,.664,.664,-.23,.215],
    [2.034,.479,.479,-.23,.215],[2.109,.19,.19,-.23,.215],[2.12,.04,.04,-.23,.215]],12)
  egg(ink,.215,2.12,-.23,.021,.028,.021)
}
function accessory(id){
  return ({line,block})=>{
    if(id===0){block(ink,-.18,1.24,-.292,.093,.157,.02,.008,[-.48,0,0]);return}
    if(id===1){block(0x315c72,-.102,1.065,-.168,.198,.26,.063,.008);block(white,-.102,1.1,-.202,.144,.042,.005);return}
    if(id===2){line(0xdba45c,[-.19,.964,-.228],[-.19,1.126,-.228],.054,.043);line(white,[-.19,1.126,-.228],[-.19,1.188,-.228],.006);return}
    block(0xc99861,0,1.055,-.248,.36,.223,.253);block(0xddbf92,0,1.168,-.248,.065,.005,.25)
  }
}

// One instance stream per part, with stable owner IDs for occlusion measurements.
export function crowdModel(group){
  const batches=[],dummy=new T.Object3D(),base=new T.Matrix4(),upper=new T.Matrix4(),limb=new T.Matrix4()
  const color=new T.Color(),material=new T.MeshLambertMaterial({vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float arrival; varying float coverage;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      coverage=arrival;`)
    shader.fragmentShader='varying float coverage;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      if(coverage<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>=coverage) discard;`)
  }
  function batch(name,draw,double=false){
    const capacity=limits[3]*(double?2:1)
    const shared=geometry('crowd-'+name,draw),geo=new T.BufferGeometry()
    geo.setIndex(shared.index)
    for(const [key,attribute] of Object.entries(shared.attributes))geo.setAttribute(key,attribute)
    geo.setAttribute('arrival',new T.InstancedBufferAttribute(new Float32Array(capacity),1))
    const mesh=new T.InstancedMesh(geo,material,capacity)
    mesh.name='Crowd_'+name;mesh.owners=new Uint16Array(capacity);mesh.count=0
    mesh.boundingSphere=new T.Sphere()
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.receiveShadow=true
    group.add(mesh);batches.push(mesh);return mesh
  }
  const heads=Array.from({length:8},(_,i)=>batch('head'+i,portrait(i)))
  const shirt=batch('shirt',garment),bag=batch('pack',pack),umbrella=batch('umbrella',shade)
  const coat=batch('coat',({loft,block})=>{
    loft(0xf7fbff,[[-.25,.213,.157],[-.06,.181,.14],[.25,.159,.126],[.42,.19,.112]],10,.8)
    block(0x388377,-.086,.285,-.119,.066,.049,.012)
  })
  const skirt=batch('skirt',({loft})=>loft(white,[[-.408,.245,.266],[-.208,.19,.185],[.045,.155,.122]],10))
  const sleeve=batch('sleeve',({line,egg})=>{egg(white,0,0,0,.071,.071,.071);line(white,[0,0,0],[0,-.257,0],.051,.066)},true)
  const arm=batch('arm',({line,egg})=>{line(white,[0,.022,0],[0,-.234,0],.033,.05);egg(white,0,-.255,0,.039,.06,.041)},true)
  const thigh=batch('thigh',({line})=>line(white,[0,.026,0],[0,-.407,0],.063,.086),true)
  const shin=batch('shin',({line,egg})=>{egg(white,0,0,0,.065,.063,.067);line(white,[0,0,0],[0,-.349,0],.045,.064)},true)
  const shoe=batch('shoe',({egg,block})=>{egg(white,0,-.035,-.044,.066,.056,.129);block(ink,0,-.081,-.04,.129,.021,.239)},true)
  const items=Array.from({length:4},(_,i)=>batch('carry'+i,accessory(i)))
  const distant=batch('distant',({line,egg})=>{
    line(white,[0,.74,0],[0,1.25,0],.17,.143);egg(0xffd2af,0,1.42,0,.116,.16,.113)
    egg(ink,0,1.49,.015,.123,.111,.126)
    for(const s of sides)line(white,[s*.155,1.19,0],[s*.218,.77,-.066],.035,.062)
  })
  const stride=batch('stride',({line,block})=>{line(white,[0,.026,0],[0,-.763,0],.049,.085);block(ink,0,-.787,-.046,.119,.084,.208)},true)
  const shadow=batch('shadow',({egg})=>egg(0x313c42,0,.019,0,.266,.012,.19))
  function transform(parent,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(sx,sy,sz);dummy.updateMatrix()
    if(parent)dummy.matrix.premultiply(parent)
    return dummy.matrix
  }
  let actor
  function put(mesh,matrix,tint=white){
    const i=mesh.count++
    mesh.boundingSphere.expandByPoint(actor.root.position)
    mesh.owners[i]=actor.id;mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(tint))
    mesh.geometry.attributes.arrival.setX(i,actor.alpha)
  }
  function draw(p,quality){
    actor=p
    const {id,root,posePhase:phase,speed,style,kind,carry,look,lean,umbrella:wet}=p
    const {x,y,z}=root.position,scale=p.height,width=p.width
    const active=Math.min(1,speed/.85),run=Math.max(0,Math.min(1,(speed-1.8)/1.15))
    const swing=Math.sin(phase)*active,clock=p.poseTime+id*5.1
    const pants=trousers[style%trousers.length],tone=skin[style%4],lab=kind==='lab'&&id%3!==0
    const tint=lab?white:tops[(style>>3)%tops.length],dress=!lab&&kind!=='sport'&&style%9===1
    base.copy(transform(null,x,y+.17*Math.abs(lean),z,0,root.rotation.y,lean,width,scale,width))
    if(!p.down&&p.range<25)put(shadow,base)
    if(wet&&!p.down)put(umbrella,base,parasols[id%parasols.length])
    if(p.range>[21,31,40,49][quality]){
      put(distant,base,tint)
      for(const side of sides)put(stride,transform(base,side*.08,.834,0,side*swing*.4),pants)
      return
    }
    const hip=.84-.024*active*Math.cos(phase*2)+.004*Math.sin(clock*2.6)
    upper.copy(transform(base,0,hip,0,-.04-.16*run,-swing*.105,.036*active*Math.cos(phase)))
    put(shirt,upper,tint)
    if(lab)put(coat,upper)
    if(dress)put(skirt,upper,pants)
    if(kind!=='sport'&&style%5)put(bag,upper,bags[(style>>4)%bags.length])
    put(heads[style%8],transform(upper,0,.47,-.006,carry===0?-.34:.026*Math.sin(clock),look+.102*Math.sin(clock*.86)))
    if(carry>=0)put(items[carry],base)
    for(const side of sides){
      const wave=side*swing,bend=.08+Math.max(0,-side*Math.cos(phase))*active*(.62+run*.64)
      limb.copy(transform(base,side*.082,hip,0,wave*(.395+.23*run)+bend*.38))
      put(thigh,limb,pants)
      limb.copy(transform(limb,0,-.4,0,-bend))
      put(shin,limb,dress||kind==='sport'?tone:pants)
      put(shoe,transform(limb,0,-.345,0,.47*bend-wave*.29),style%3?white:0x544858)
      const holds=side===1?wet||carry===3:carry>=0
      const gesture=p.chat&&!holds?Math.max(0,Math.sin(clock*1.8))*.84:0
      limb.copy(transform(upper,side*.174,.38,0,holds?.18:-wave*.41,0,side*.116))
      put(sleeve,limb,tint)
      const angle=holds?(carry===0&&side===-1?1.49:.98):.19+run*.82+gesture
      put(arm,transform(limb,0,-.245,0,angle,-side*.22),lab?tint:tone)
    }
  }
  return function render(people,quality){
    for(const mesh of batches){mesh.count=0;mesh.boundingSphere.makeEmpty()}
    for(const p of people)if(p.root.visible)draw(p,quality)
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.boundingSphere.radius+=2.6
      for(const a of [mesh.instanceMatrix,mesh.instanceColor,mesh.geometry.attributes.arrival]){
        a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true
      }
    }
  }
}
