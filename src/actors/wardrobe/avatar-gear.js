import * as T from 'three'
import {joint,part,tint} from '../avatar/avatar-mesh.js'
import {wheelRadius,crankRadius,hubHeight,pedalHalf,pedalX} from '../../vehicles/bicycle/cycling.js'

const rim=0xcad7dd,tire=0x242833,frame=0xf3aa26,sides=[-1,1]
const axle=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2)
const steerY=.8,steerZ=-.415

export function backpack({loft,strand,block,line},{bag,style,hero}){
  const web=tint(bag,0x131f29,.48),canvas=tint(bag,0xbfd9d8,.075)
  const tab=hero?0xf5a23d:0xd6a56d,small=!hero&&(style===1||style===4||style===5)
  const w=small?.126:.143,bottom=small?.177:.126
  for(const s of sides){
    strand(bag,[[s*.112,.403,.162,.01,.02],[s*.128,.489,.08,.012,.022],
      [s*.126,.519,.02,.012,.022],[s*.124,.515,-.04,.012,.022],
      [s*.123,.479,-.087,.012,.022],[s*.126,.393,-.119,.011,.021],
      [s*.143,.307,-.097,.011,.02],[s*.159,.248,-.068,.009,.018,web],
      [s*.171,.211,-.034,.007,.014,web]],8,[1,0,0])
    block(web,s*.147,.302,-.106,.044,.026,.01,0,[.27,-s*.39,s*.16])
    block(canvas,s*.148,.302,-.111,.026,.006,.005,0,[.27,-s*.39,s*.16])
    strand(web,[[s*.168,.218,-.047,.012,.007],[s*.177,.194,.035,.012,.007],
      [s*(w-.014),bottom+.025,.165,.012,.007]],6,[1,0,0])
  }
  strand(web,[[-.043,.444,.157,.008],[-.037,.486,.151,.008],[-.022,.496,.151,.008],
    [.022,.496,.151,.008],[.037,.486,.151,.008],[.043,.444,.157,.008]],6)
  loft(bag,[[bottom,w-.029,.044,.178,0,web],[bottom+.018,w-.005,.061,.177,0,web],
    [bottom+.055,w,.067,.177],[.337,w,.067,.175],[.403,w-.009,.058,.168],
    [.444,w-.035,.048,.163],[.461,w-.068,.032,.157]],16,.62)
  const top=small?.305:.288
  loft(canvas,[[bottom+.026,w-.061,.019,.237,0,web],[bottom+.045,w-.032,.027,.236],
    [top-.016,w-.032,.027,.235],[top,w-.048,.019,.233]],12,.54)
  block(web,0,top-.033,.263,(w-.044)*2,.007,.004)
  block(tab,w-.068,top-.048,.268,.011,.034,.006,0,[0,0,-.21])
  if(hero){
    // The small woven patch and loop read from the normal trailing camera.
    block(tab,0,.365,.242,.047,.047,.008,0,[-.13,0,.785])
    for(const s of sides)block(web,s*.008,.365,.247,.005,.023,.004,0,[-.13,0,0])
    block(0xfff9e7,-.052,.204,.264,.068,.026,.004)
    for(let i=0;i<3;i++)block([0x278b83,tab,0xcb5941][i],-.068+i*.016,.204,.267,.01,.014,.003)
    line(0x98c6cb,[-.144,.206,.172],[-.144,.342,.172],.028,.03,10)
    line(web,[-.144,.34,.172],[-.144,.366,.172],.024,.024,8)
    loft(bag,[[.164,.026,.034,.17,-.137],[.196,.04,.044,.17,-.137],
      [.262,.039,.043,.17,-.137,web]],10)
  }else{
    block(tab,0,.367,.242,.047,.018,.005,0,[-.14,0,0])
  }
}

function wheel({add,line}){
  for(const [r,w,c] of [[wheelRadius-.031,.031,tire],[.293,.013,rim]]){
    add(c,new T.TorusGeometry(r,w,8,36),new T.Vector3(),axle)
  }
  for(let j=0;j<12;j++)line(rim,[0,0,0],[0,.29*Math.cos(j*Math.PI/6),.29*Math.sin(j*Math.PI/6)],.004,.004,5)
  line(tire,[-.068,0,0],[.068,0,0],.032)
  line(frame,[0,.149,0],[0,.228,0],.012)
}

export function bicycle(parent){
  const bike=joint(parent,'Bicycle'),steer=joint(bike,'Steering',0,steerY,steerZ)
  const front=joint(steer,'FrontWheel',0,wheelRadius-steerY,-.56-steerZ)
  const rear=joint(bike,'RearWheel',0,wheelRadius,.56)
  part(front,'wheel',wheel);part(rear,'wheel',wheel)
  part(bike,'frame',({line,egg,block})=>{
    for(const s of sides){
      line(frame,[s*.064,wheelRadius,.56],[0,.85,.17],.019)
      line(frame,[s*.064,wheelRadius,.56],[s*.045,hubHeight,0],.018)
      line(tire,[.057,hubHeight+s*.103,0],[.057,wheelRadius+s*.044,.56],.005)
    }
    line(frame,[0,hubHeight,0],[0,.85,.17],.032)
    line(frame,[0,hubHeight,0],[0,steerY,steerZ],.032)
    line(frame,[0,.76,.13],[0,steerY,steerZ],.027)
    line(tire,[-.078,hubHeight,0],[.078,hubHeight,0],.034)
    egg(tire,0,.886,.16,.127,.048,.164)
    block(0xe03325,0,.781,.26,.094,.05,.05,.012)
  })
  const grips=sides.map(s=>joint(steer,s>0?'RightGrip':'LeftGrip',s*.273,1.14-steerY,-.37-steerZ))
  part(steer,'fork',({line})=>{
    const {y,z}=grips[0].position
    line(frame,[0,-.036,0],[0,y,z],.03)
    line(rim,[-.31,y,z],[.31,y,z],.015)
    for(const s of sides){
      line(frame,[s*.065,front.position.y,front.position.z],[0,.033,0],.021)
      line(tire,[s*.207,y,z],[s*.342,y,z],.017)
      line(rim,[s*.199,y,z],[s*.242,y-.034,z-.057],.008)
      line(rim,[s*.242,y-.034,z-.057],[s*.298,y-.03,z-.057],.008)
    }
  })
  const crank=joint(bike,'Crank',0,hubHeight)
  part(crank,'crank',({line,add})=>{
    add(tire,new T.TorusGeometry(.104,.011,8,32),new T.Vector3(.057,0,0),axle)
    for(const s of sides){
      line(rim,[s*.072,0,0],[s*.072,s*crankRadius,0],.016)
      line(tire,[s*.072,s*crankRadius,0],[s*pedalX,s*crankRadius,0],.012)
    }
  })
  const pedals=sides.map(s=>{
    const pedal=joint(crank,s>0?'RightPedal':'LeftPedal',pedalX*s,s*crankRadius)
    part(pedal,'pedal'+s,({block})=>{
      block(tire,0,0,0,.13,pedalHalf*2,.119,.007)
      block(frame,s*.066,0,0,.007,.018,.09,.002)
    })
    return pedal
  })
  bike.visible=false
  return {bike,steer,front,rear,crank,grips,pedals}
}

const rainFabric=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
let shadowMaterial
const shadowPlane=new T.PlaneGeometry(1.1,.87).rotateX(-Math.PI/2)
export function accessories(root,hero,variant){
  const color=hero?0x256266:[0x275264,0x987047,0x9e4450,0x42898b][variant%4]
  const umbrella=part(root,'rain'+color,({add,line})=>{
    add(color,new T.SphereGeometry(.785,12,5,0,2*Math.PI,0,Math.PI/2),
      new T.Vector3(-.235,0,.21),null,new T.Vector3(1,.39,1))
    line(0x554d46,[-.235,0,.21],[-.235,.393,.21],.013)
    line(0x554d46,[0,-.944,0],[0,.283,0],.013)
    line(0x554d46,[0,.263,0],[-.235,.263,.21],.012)
    for(let i=0;i<12;i++){
      const angle=Math.PI*i/6
      line(0x383940,[-.235,.262,.21],[-.235+.779*Math.sin(angle),0,.21+.779*Math.cos(angle)],.005,.005,5)
    }
  },rainFabric)
  umbrella.name='Umbrella';umbrella.visible=false
  if(!shadowMaterial){
    const pixels=new Uint8Array(64*64*4).fill(255)
    for(let i=0;i<64*64;i++)pixels[4*i+3]=156*Math.max(0,1-Math.hypot(i%64-31.5,(i>>6)-31.5)/32)
    const map=new T.DataTexture(pixels,64,64)
    map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
    shadowMaterial=new T.MeshBasicMaterial({map,color:0x21192a,transparent:true,depthWrite:false})
  }
  const shade=new T.Mesh(shadowPlane,shadowMaterial)
  root.add(shade);shade.position.y=.032
  return {umbrella,shade}
}
