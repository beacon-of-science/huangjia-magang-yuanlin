import * as T from 'three'
import {joint,part,geometry} from './avatar-mesh.js'
import {thigh,shin,pedalX,soleOffset,shoeCenter} from './cycling.js'

export const upper=.307,fore=.276
const ink=0x1a2b39,ivory=0xfff7e5,amber=0xe6a14e,teal=0x207570
const sides=[-1,1]
const tint=(a,b,u)=>new T.Color(a).lerp(new T.Color(b),u).getHex()

function portrait(m,{skin,hair,style,bag,hero}){
  const {loft,egg,line,block}=m,light=tint(hair,0x875340,.16),lip=tint(skin,0x702d2a,.8)
  const bob=style===4,cap=style===2,glasses=style===3||style===5
  loft(skin,[[-.132,.043,.056,-.035],[-.108,.09,.105,-.027],[-.056,.137,.139,-.015],
    [.011,.16,.16,-.005],[.074,.164,.163],[.154,.148,.148],[.213,.093,.091]],20,.9)
  for(const s of sides){
    egg(skin,s*.158,-.002,.005,.03,.046,.028)
    egg(tint(skin,lip,.35),s*.173,-.002,-.012,.012,.026,.011)
    egg(0x332328,s*.063,.019,-.158,.015,.024,.009,[0,-s*.31,0])
    egg(ivory,s*.063-.004,.027,-.166,.0045,.005,.003)
    line(hair,[s*.038,.064,-.163],[s*.072,.071,-.154],.0055,.0045)
    line(hair,[s*.072,.071,-.154],[s*.096,.063,-.143],.003,.0055)
    line(lip,[0,-.067,-.152],[s*.029,-.06,-.152],.0025,.0045)
    if(hero)egg(tint(skin,0xec8169,.42),s*.094,-.022,-.134,.024,.009,.005,[0,-s*.56,0])
    if(glasses){
      m.add(ink,new T.TorusGeometry(.051,.005,5,20),new T.Vector3(s*.064,.022,-.177),[0,-s*.1,0],new T.Vector3(1,.88,1))
      line(ink,[s*.113,.032,-.169],[s*.17,.026,.014],.004)
    }
  }
  if(glasses)block(ink,0,.03,-.182,.028,.008,.006)
  egg(skin,0,-.017,-.162,.016,.021,.017)

  // A continuous crown and nape with swept locks that taper to the temples.
  loft(hair,[[-.107,.094,.055,.072],[-.06,.139,.084,.086],[.024,.172,.114,.072],
    [.092,.184,.153,.035],[.156,.179,.181,.001],[.221,.148,.15,-.005],
    [.257,.105,.103,-.012,.012],[.277,.046,.052,-.012,.021]],20)
  for(const s of sides){
    egg(hair,s*.153,.079,-.052,.033,.103,.072,[-.26,0,.095*s])
    if(bob)egg(hair,s*.154,-.036,.032,.046,.151,.118,[-.14,0,.072*s])
  }
  if(bob)egg(hair,0,-.046,.11,.178,.159,.091)
  const sweep=style===3||bob?-1:1
  for(let i=0;i<5;i++){
    const u=i-2,x=.061*u*sweep,y=.101+.015*Math.sin(2*i),z=-.172+.013*u*u
    const drift=(i===4?-.048:.061)*sweep
    loft(i===1||i===4?light:hair,[[y,.005,.005,z,x-drift*.59],
      [y+.048,.042,.026,z,x-drift*.25],[.201,.061,.047,z+.018,x*.89+drift*.24],
      [.251,.036,.029,z+.083,x*.71+drift*.61]],8)
  }
  if(hero){
    egg(hair,.035,.245,-.063,.095,.044,.082,[.14,0,.19])
    egg(light,-.028,.258,-.069,.076,.026,.056,[0,0,-.26])
  }
  if(cap){
    loft(bag,[[.135,.202,.207],[.176,.205,.214],[.239,.183,.187],[.297,.117,.127],[.314,.042,.042]],16)
    egg(bag,0,.143,-.181,.19,.016,.154,[.047,0,0])
    egg(amber,0,.315,0,.019,.012,.019)
    block(ivory,0,.209,-.205,.041,.042,.008,0,[-.31,0,.785])
  }else if(style===1||style===5){
    egg(amber,0,.154,.19,.062,.062,.046)
    egg(hair,0,.158,.244,.087,.094,.079)
    if(style===1)loft(hair,[[-.152,.026,.034,.316,.025],[-.093,.057,.048,.308],
      [.036,.068,.069,.281],[.147,.052,.059,.248]],10)
  }
}

function outfit({loft,line,block,egg},{shirt,bag,pants,skin,hero,style}){
  const trim=hero?teal:tint(shirt,ink,.45),pocket=tint(bag,ivory,.046)
  loft(pants,[[-.103,.147,.097,.012],[-.067,.2,.133,.009],[.04,.212,.139],[.113,.194,.129]],16,.79)
  loft(shirt,[[.047,.211,.155],[.071,.221,.166],[.17,.204,.149],[.27,.196,.15],
    [.41,.225,.166,-.009],[.493,.246,.155],[.548,.231,.138],[.594,.132,.11],[.6,.092,.094]],16,.84)
  loft(trim,[[.063,.222,.167],[.075,.222,.167]],16,.84)
  line(skin,[0,.545,0],[0,.735,-.015],.079,.083,12)
  egg(trim,0,.589,-.012,.129,.026,.117)
  egg(shirt,0,.602,-.011,.104,.019,.098)
  if(hero||style%2===0){
    block(trim,-.083,.425,-.169,.058,.066,.011,.008,[0,.2,0])
    block(ivory,-.083,.429,-.176,.03,.009,.006,0,[0,.2,0])
    block(ivory,-.083,.429,-.176,.009,.03,.006,0,[0,.2,0])
    block(amber,-.084,.403,-.177,.034,.006,.006,0,[0,.2,0])
  }
  for(const s of sides){
    loft(bag,[[.138,.027,.018,-.065,s*.197],[.283,.033,.017,-.119,s*.173],
      [.411,.033,.019,-.136,s*.162],[.526,.032,.021,-.116,s*.156],
      [.578,.03,.04,-.066,s*.153],[.602,.03,.096,.018,s*.151]],8,.5)
    block(ink,s*.171,.317,-.148,.066,.039,.018,.006,[0,-s*.26,0])
    line(bag,[s*.197,.138,-.07],[s*.182,.114,.222],.023)
    line(bag,[s*.15,.579,.075],[s*.145,.502,.213],.032)
    line(ink,[s*.06,.515,.218],[s*.048,.583,.208],.015)
  }
  line(ink,[-.05,.582,.208],[.05,.582,.208],.015)
  loft(bag,[[.058,.155,.082,.226],[.101,.201,.107,.226],[.385,.196,.108,.225],
    [.486,.174,.092,.215],[.53,.11,.071,.209]],16,.53)
  loft(0xb16f43,[[.056,.157,.081,.227],[.078,.194,.105,.229],[.134,.204,.108,.228]],16,.5)
  block(pocket,0,.224,.331,.332,.185,.092,.035)
  block(ink,0,.286,.378,.286,.011,.008)
  block(amber,.091,.268,.387,.016,.043,.013)
  block(amber,0,.417,.334,.066,.066,.014,.006,[-.13,0,.785])
  for(const s of sides)block(ink,.012*s,.417,.343,.007,.031,.007)
  if(hero){
    block(ivory,-.075,.211,.381,.11,.046,.009)
    for(let i=0;i<3;i++)block([teal,amber,0xca5537][i],-.103+i*.028,.211,.387,.016,.024,.005)
    line(0xa9c9cc,[-.196,.209,.226],[-.196,.371,.226],.043)
    line(ink,[-.196,.363,.226],[-.196,.397,.226],.034)
    block(teal,-.197,.199,.228,.103,.144,.118,.021)
    line(0xc9d4dd,[.171,.412,.308],[.211,.302,.328],.006)
    egg(amber,.211,.283,.33,.029,.033,.022)
  }
}

function arms({arm,elbow,hand,side:s},{shirt,skin,hero}){
  part(arm,`sleeve:${shirt}:${skin}:${hero}`,({loft,egg,line})=>{
    loft(shirt,[[-.218,.086,.089],[-.197,.091,.095],[-.085,.094,.101],
      [0,.095,.104],[.051,.074,.082],[.079,.033,.041]])
    line(hero?teal:tint(shirt,ink,.38),[0,-.207,0],[0,-.184,0],.093,.092,12)
    line(skin,[0,-.203,0],[0,-upper,0],.059,.07,12)
    egg(skin,0,-upper,0,.061,.06,.061)
  })
  function forearm({loft,line,block,egg}){
    loft(skin,[[-.252,.042,.042],[-.188,.044,.047],[-.078,.057,.06],[-.026,.061,.062],[0,.059,.059]])
    egg(skin,0,-.238,0,.043,.041,.043)
    if(s<0){
      line(ink,[0,-.217,0],[0,-.186,0],.051,.05,12)
      block(ink,-.049,-.202,0,.019,.048,.046,.008)
      block(0x86c7bc,-.06,-.202,0,.005,.032,.03)
    }
  }
  const sleeve=part(elbow,`cuff:${skin}:${s}`,forearm),bare=sleeve.geometry
  // Walking has a loose hand fixed to the forearm, so it needs no extra draw.
  const relaxed=geometry(`relaxed:${skin}:${s}`,m=>{
    forearm(m)
    m.egg(skin,0,-fore,0,.039,.054,.048)
    for(let i=0;i<4;i++)m.egg(skin,-s*.008,-.321+i*.003,(i-1.5)*.02,.019,.033,.014,[0,0,-s*.34])
    m.egg(skin,-s*.021,-.276,-.042,.02,.033,.019,[.47,0,0])
  })
  // The palm origin is the bar axis. Fingers curl around local X.
  const palm=part(hand,`hand:${skin}:${s}`,({egg})=>{
    egg(skin,0,.023,-.017,.048,.04,.033,[.38,0,0])
    for(let i=0;i<4;i++){
      const x=s*(i-1.5)*.021
      egg(skin,x,-.016,-.023,.014,.035-i*.002,.018,[-.45,0,0])
      egg(skin,x,-.034+i*.001,.005,.013,.015,.025,[.12,0,0])
    }
    egg(skin,-s*.033,.013,.023,.019,.031,.018,[-.68,0,s*.39])
  })
  return gripping=>{
    sleeve.geometry=gripping?bare:relaxed
    palm.visible=gripping
  }
}

function legs({leg,knee,foot},{pants,hero}){
  const edge=tint(pants,ink,.37),accent=hero?0xc65735:edge
  part(leg,`thigh:${pants}`,({loft,egg})=>{
    egg(pants,0,0,0,.102,.1,.111)
    loft(pants,[[-thigh,.084,.088],[-.32,.091,.097,-.004],[-.17,.105,.115,-.007],
      [-.06,.107,.119],[0,.101,.109]],12,.9)
    egg(pants,0,-thigh,0,.086,.087,.09)
  })
  part(knee,`calf:${pants}`,({loft,line,egg})=>{
    loft(pants,[[-.317,.065,.069],[-.273,.067,.073,.003],[-.133,.079,.09,.009],
      [-.048,.081,.086,.002],[0,.084,.088]],12,.9)
    line(edge,[0,-.329,0],[0,-.297,0],.073,.07,12)
    line(ivory,[0,-shin,0],[0,-.314,0],.054,.055,12)
    line(edge,[0,-.355,0],[0,-.347,0],.056,.056,12)
    egg(ivory,0,-shin,0,.055,.054,.055)
  })
  part(foot,`sneaker:${accent}`,({loft,line,block})=>{
    loft(ink,[[-soleOffset,.073,.143,-shoeCenter],[-.098,.08,.154,-shoeCenter]],16,.58)
    loft(ivory,[[-.099,.08,.155,-shoeCenter],[-.074,.082,.16,-shoeCenter],
      [-.065,.079,.155,-shoeCenter]],16,.58)
    loft(0xe6e6df,[[-.069,.078,.153,-shoeCenter],[-.041,.076,.149,-shoeCenter],
      [-.024,.073,.127,-.039],[.007,.07,.092,-.008],[.027,.065,.064,.005]],16,.67)
    block(accent,0,-.019,.088,.103,.041,.017,.007,[.19,0,0])
    for(const s of sides){
      line(accent,[s*.073,-.016,-.026],[s*.075,-.054,-.089],.009)
      line(accent,[s*.073,-.016,.004],[s*.077,-.054,-.056],.008)
    }
    for(let i=0;i<3;i++)line(0xfffdf4,[-.038,.013-i*.012,-.084-i*.024],[.038,.013-i*.012,-.084-i*.024],.006)
  })
}

export function makeStudent(frame,shirt,bag,hero,variant){
  const style=hero?0:variant%6
  const skin=[0xe6a980,0xf1bd99,0xd99a70,0xf3c3a0][variant%4]
  const hair=[0x2b2123,0x412a26,0x221f23][variant%3]
  const pants=[0x28384e,0x476478,0x303143,0x75685c][variant%4]
  const look={shirt,bag,hero,style,skin,hair,pants}
  const body=joint(frame,'Torso',0,.9),head=joint(body,'Head',0,.657,-.019)
  // Preserve the hand and pedal constraints while bringing the crown to 1.75 m.
  head.scale.set(.68,.69,.69)
  part(body,`torso:${shirt}:${bag}:${skin}:${pants}:${hero}:${style%2}`,m=>outfit(m,look))
  part(head,`face:${style}:${skin}:${hair}:${style===2?bag:0}:${hero}`,m=>portrait(m,look))
  const limbs=sides.map(side=>{
    const prefix=side>0?'Right':'Left'
    const arm=joint(body,prefix+'Shoulder',.253*side,.505),elbow=joint(arm,prefix+'Elbow',0,-upper)
    const hand=joint(elbow,prefix+'Hand',0,-fore)
    const leg=joint(frame,prefix+'Hip',pedalX*side,.91),knee=joint(leg,prefix+'Knee',0,-thigh)
    const foot=joint(knee,prefix+'Foot',0,-shin)
    const limb={arm,elbow,hand,leg,knee,foot,side,angles:{}}
    limb.grip=arms(limb,look);legs(limb,look)
    return limb
  })
  return {body,head,limbs}
}
