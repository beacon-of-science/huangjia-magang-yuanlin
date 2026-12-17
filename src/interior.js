import * as T from 'three'
import { kit } from './draw.js'
import { photo,teachingFloor,danceRoom } from './places.js'
import {chunfengSites,autumnWings,springWings} from './layout.js'
import {teachingInterior} from './teaching-interiors.js'
import {linksFrom} from './teaching-access.js'
import {bedDesk,balcony} from './residence-room.js'
import {libraryRoom} from './library.js'
import {shopInterior} from './convenience.js'
import {arenaInterior} from './sports.js'

const wood=0xa56b44,oak=0xe3b582,steel=0x40545b,light=0xfff7e9,teal=0x276561
const colors=[0x478fa4,0xd9875d,0x8b9f52,0x7c7db2,0xb65c6d,0x5d92cb]
export function roomNames(site,floor){
  if(floor===1&&[8,11,12,...chunfengSites].includes(site.id))return ['自习室','书院阅览室','学生厨房','会议室','健身房','活动室','职涯规划室','交流室']
  return site.rooms||Array.from({length:8},(_,i)=>`${floor}0${i+1} 宿舍`)
}

// Keep the outdoor world resident. Only the active interior owns GPU resources.
export function interior(site,room,floor){
  const scene=new T.Scene(),k=kit(scene),{box,wall,cyl,orb,sign}=k
  const doors=[],windows=[],seats=[]
  const hall=!room,letters=roomNames(site,floor),seed=site.id+(parseInt(room)||letters.indexOf(room)+1)
  const shared={'健身房':'fitness','会议室':'office','职涯规划室':'office','活动室':'class','交流室':'class','学生厨房':'kitchen','二楼小吃街':'food','二楼爱心妈妈小屋':'staff'}
  const roomType=hall?'lobby':shared[room]||(/办公|借阅服务台|教室管理/.test(room)?'office':/自习|阅览/.test(room)?'library':/研讨|讨论/.test(room)?'class':site.type)
  const corridor=hall&&site.type==='dorm'
  const residence=chunfengSites.includes(site.id),compact=(residence||site.id===11||site.id===8)&&floor>1
  const library=site.type==='library',shop=site.id===24&&room==='一楼 7-Eleven'
  const dorm=roomType==='dorm',bath=dorm&&room==='卫浴'
  const court=site.id===7&&room==='主球场'
  const academic=springWings.includes(site.id)||autumnWings.includes(site.id)
  const teaching=academic&&/教室$|实验室|数字语音|舞房|舞蹈/.test(room)
  const lecture=teaching&&room.endsWith('教室')
  const width=teaching?9.8:court?18:library?11.4:bath?1.56:dorm?2.79:corridor?11:7.9
  const depth=teaching?(lecture?12.8:11.8):court?24:library?10:bath?1.91:dorm?5:corridor?(compact?2.38:5.3):8
  const ceiling=teaching?(lecture?5.1:4.8):court?11:compact?3.06:4.6
  const guidePos=teaching?[-.98,-depth+4.65]:court?[-4.8,10.6]:library?[-6.4,-1.8]:dorm?[-.84,-1.33]:[-1.65,hall?-.9:1.35]
  scene.background=new T.Color(0xc2d9e9)
  const key=new T.DirectionalLight(0xfff2d4,1.8);key.position.set(5,10,5);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.1,far:32})
  key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.017
  scene.add(key,new T.HemisphereLight(0xf0f9ff,0xffe8c8,2.34))
  function solid(c,x,z,w,d,h){box(c,x,h/2,z,w,h,d);wall(x,z,w,d,h)}
  for(let j=-Math.ceil(depth);j<depth;j++)for(let i=-Math.ceil(width);i<width;i++){
    box((i+j)%2?0xe0d7c8:0xe9dfce,i+.5,-.061,j+.5,.996,.12,.996,null,false)
  }
  for(const s of [-1,1]){
    solid(0xf2ede1,0,s*depth,width*2+.1,.16,ceiling)
    solid(0xf2ede1,s*width,0,.16,depth*2,ceiling)
    box(teal,s*(width-.1),.5,0,.09,1,depth*2)
    box(teal,0,.5,s*(depth-.1),width*2,1,.09)
    for(let i=-1;i<=1;i++){
      if((bath||compact&&corridor)&&i)continue
      const z=i*Math.min(4,depth*.8)
      box(0xd4d0c5,s*width*.5,ceiling-.19,z,2.12,.13,.74)
      box(0xfffffc,s*width*.5,ceiling-.28,z,2.04,.055,.67)
    }
  }
  box(0xf4eee5,0,ceiling+.02,0,width*2,.17,depth*2,null,false)
  function portal(x,z,title,angle=0){
    const h=compact?2.15:2.78,w=compact?1.13:1.67
    box(wood,x,h/2,z,w,h,.16,[0,angle,0]);box(0x603d30,x,h+.08,z,w+.16,.16,.24,[0,angle,0])
    const n=Math.cos(angle)
    box(0xb4d9d6,x,h*.65,z+n*.1,w-.4,compact?.55:.95,.07)
    orb(0xdba24a,x+w*.34,1,z+n*.15,.07,.07,.07)
    sign(title,x,h+.53,z+n*.16,compact?1.94:2.7,compact?.42:.59,angle)
  }
  portal(0,depth-.17,hall?'出口':room==='卫浴'?'返回宿舍':'返回大堂',Math.PI)
  function windowPane(x,y,z,w,h,angle=0){
    const mat=new T.MeshBasicMaterial({color:0xc2e9fa})
    const win=k.mesh(new T.PlaneGeometry(w,h),mat,x,y,z,false);win.rotation.y=angle;windows.push(mat)
    for(let j=-2;j<=2;j++)box(steel,x+j*w/4*Math.cos(angle),y,z-j*w/4*Math.sin(angle),.046,h+.08,.046)
    for(const offset of [-h/2,h/2,.33])box(steel,x,y+offset,z,w,.067,.09,[0,angle,0])
  }
  function table(x,z,w=2.35,d=.91){
    box(oak,x,.86,z,w,.1,d);wall(x,z,w,d,.91)
    for(const a of [-1,1])for(const b of [-1,1])box(steel,x+a*(w/2-.09),.4,z+b*(d/2-.09),.062,.8,.062)
  }
  function chair(x,z,c=teal){
    box(c,x,.49,z,.52,.09,.5);box(c,x,.76,z+.22,.52,.53,.075)
    cyl(steel,x,.235,z,.065,.47);cyl(steel,x,.047,z,.225,.07);wall(x,z,.48,.48,.91)
  }
  function pc(x,z){
    box(steel,x,1.21,z,.68,.42,.075);box(0x79b6c1,x,1.21,z+.041,.62,.36,.01)
    box(steel,x,1,z,.09,.23,.09);box(0x505853,x,.928,z+.27,.46,.03,.155)
  }
  function plant(x,z){
    cyl(0xc16c3f,x,.32,z,.33,.66);cyl(0x73462c,x,.66,z,.34,.04)
    for(let i=0;i<7;i++)orb(i%2?0x63994a:0x368359,x+Math.sin(i)*.19,1.03,z+Math.cos(i)*.2,.12,.57,.18,[.5*Math.cos(i),0,-.54*Math.sin(i)])
  }
  function stacks(x,z){
    solid(wood,x,z,2.62,.44,2.6)
    for(let j=0;j<5;j++){
      box(oak,x,.31+j*.46,z+.25,2.63,.078,.33)
      for(let i=0;i<20;i++)box(colors[(i*j+i+seed)%colors.length],x-1.15+i*.12,.53+j*.46,z+.26,.104,.29+(i%3)*.045,.2)
    }
  }
  if(teaching){
    teachingInterior(k,{room,width,depth,ceiling,windowPane,solid,plant,portal,doors})
  }else if(court||site.id===7&&room==='社团活动室'){
    arenaInterior(k,{room,width,depth})
  }else if(shop){
    const [x,z]=shopInterior(k,{box,wall,sign,solid,plant})
    guidePos[0]=x;guidePos[1]=z
  }else if(library){
    libraryRoom(k,{room,letters,width,depth,doors,seats,windowPane,portal,plant,pc,stacks,solid})
  }else if(corridor){
    const theme=residence?0x477567:site.id===11?0x446c83:colors[site.id%colors.length]
    for(const s of [-1,1]){
      windowPane(s*10.84,compact?1.65:2.23,0,compact?3.9:6.2,compact?1.82:2.6,-s*Math.PI/2)
      plant(s*10,depth*.64);plant(s*10,-depth*.64)
      if(compact){
        table(s*10.35,0,.88,1.43);chair(s*9.53,0,theme)
        for(let i=0;i<3;i++)box(colors[i],s*10.44,.93+i*.049,.33,.38,.043,.51)
      }
      sign(`${site.name} ${floor}F`,s*10.72,compact?1.84:2.15,0,2.38,.56,-s*Math.PI/2,true)
      box(theme,0,ceiling-(compact?.18:.63),s*(depth-.19),22,compact?.13:.37,.14)
      box(theme,0,.005,s*depth*.615,22,.028,.08,null,false)
      for(let j=0;j<4;j++){
        const x=[-8.4,-3.02,3.02,8.4][j],z=s*(depth-.2),name=letters[j+(s>0?4:0)]
        portal(x,z,name,s>0?Math.PI:0);doors.push({x,z,name})
        if(compact){
          for(const a of [-1,1])box(theme,x+a*.60,1.09,z-s*.09,.07,2.18,.089)
          box(theme,x,2.20,z-s*.09,1.26,.074,.089)
          box(steel,x+.38,1.05,z-s*.12,.092,.28,.041)
          box(0xcbd5d4,x+.31,1.01,z-s*.16,.21,.032,.052)
          box(0xfff8d8,x,2.862,z-s*.47,.85,.048,.16)
        }
        box(0x988364,x+1.13,1.52,z-s*.11,.26,.41,.15)
        box(0xfff0cb,x+1.13,1.55,z-s*.21,.19,.15,.07)
      }
    }
    sign('楼层',0,compact?2.63:3.23,.29-depth,1.83,compact?.38:.62)
    for(const s of [-1,1])box(steel,s*.51,compact?1.1:1.36,.18-depth,.99,compact?2.2:2.72,.17)
    doors.push({x:0,z:.3-depth,levels:true})
  }else if(hall&&(academic||site.id===33||site.id===34)){
    const names=letters.filter(name=>academic?teachingFloor(name)===floor:floor===1)
    if(floor===1&&autumnWings.includes(site.id))names.push(danceRoom)
    const links=floor===2?linksFrom(site.id):[]
    const tone=site.type==='lab'?0x325965:0x974438
    for(const side of [-1,1]){
      windowPane(side*(width-.18),2.26,0,11.4,2.42,-side*Math.PI/2)
      box(tone,side*(width-.27),1.07,0,.19,.14,14.91)
      box(tone,side*1.25,.009,0,.064,.012,15.35)
      for(const z of [-5.4,4.2])plant(side*6.7,z)
      solid(wood,side*5.35,2.55,3.21,.58,.49)
    }
    sign(`${site.name} · ${floor}F`,0,4.05,-depth+.27,5.43,.76,0,true)
    const cells=names.length+links.length+1
    for(let i=0;i<cells;i++){
      const x=(i-(cells-1)/2)*Math.min(3.64,13.4/cells),z=-depth+.23
      const gallery=links[i-names.length]
      if(gallery){
        const number=links.length>1?String(i-names.length+1):''
        const name='二层连廊'+number
        portal(x,z,name);doors.push({x,z,name,gallery})
      }else{
        portal(x,z,names[i]||'楼层与房间');doors.push({x,z,name:names[i],levels:!names[i]})
      }
    }
  }else if(hall){
    const perRow=Math.min(4,letters.length)
    letters.forEach((name,i)=>{
      const x=(i%perRow-(perRow-1)/2)*3.35,z=(i>=4?1:-1)*(depth-.2)
      portal(x,z,name,i>=4?Math.PI:0);doors.push({x,z,name})
    })
    for(const s of [-1,1]){
      plant(s*6.7,-6.5);plant(s*6.7,6.5)
      windowPane(s*(width-.16),2.21,0,9,2.1,-s*Math.PI/2)
      for(let j=-1;j<=1;j++)chair(s*5+j,3)
    }
    solid(wood,-3.65,-.3,3.26,1,1.04);pc(-3.7,-.45)
    sign(site.name,-3.65,.65,.23,2.62,.61,0,true)
    box(0x3e8279,0,.012,2.23,2.47,.016,11.29,null,false)
  }else if(bath){
    windowPane(0,2.27,-1.743,2.56,.79)
    solid(0xabcac9,0,-1.02,.085,1.49,2.03)
    box(steel,0,2.05,-1.02,.095,.041,1.5)
    for(const s of [-1,1])box(0xa0bcb9,s*.72,.008,-.95,1.34,.017,1.57)
    cyl(steel,-.77,1.65,-1.66,.019,1.34)
    box(steel,-.77,2.30,-1.48,.036,.04,.39);cyl(steel,-.77,2.27,-1.29,.134,.047)
    box(steel,-.77,1.05,-1.61,.33,.059,.09);box(steel,-.77,.024,-1.4,.16,.014,.16)
    solid(light,.78,-1.46,.55,.33,.84);orb(light,.78,.34,-1.01,.325,.23,.47)
    wall(.78,-1,.64,.93,.56);orb(0xc1d2ce,.78,.548,-.94,.23,.043,.318)
  }else if(dorm){
    const mirror=residence||site.id===11?-1:1
    windowPane(-.88*mirror,compact?1.74:2.25,-depth+.16,3.35,compact?1.78:2.2)
    for(const s of [-1,1]){
      solid(0xf4ead0,s*1.93,-2.86,1.65,.14,ceiling-.19)
      box(teal,s*1.09,compact?1.12:1.5,-2.85,.13,compact?2.24:3,.15)
    }
    box(teal,0,compact?2.24:3,-2.85,2.26,.12,.15)
    box(0x86b6c3,0,.006,-3.89,5.43,.02,2.12)
    for(let i=-5;i<=5;i++)box(steel,i*.31-.87*mirror,.83,-4.7,.033,1.66,.045)
    box(steel,-.87*mirror,1.66,-4.7,3.23,.056,.053)
    balcony(k,doors,depth,mirror)
    const clothesHeight=compact?2.56:2.86
    for(const z of [-3.47,-4.16]){
      for(const x of [-2.24,.45])cyl(steel,x*mirror,(clothesHeight+ceiling)/2,z,.014,ceiling-clothesHeight)
      box(0xb6bec0,-.89*mirror,clothesHeight,z,2.81,.035,.035)
      for(let i=0;i<6;i++){
        const x=(-2.04+i*.38)*mirror
        k.beam(0x9aa9ad,[x,clothesHeight,z],[x-.145,clothesHeight-.155,z],.009)
        k.beam(0x9aa9ad,[x,clothesHeight,z],[x+.145,clothesHeight-.155,z],.009)
        box(0x9aa9ad,x,clothesHeight-.155,z,.291,.016,.016)
      }
    }
    solid(light,-2.26,3.81,.63,.63,1.07);cyl(0x76adc9,-2.26,1.35,3.81,.26,.56)
    box(steel,-2.26,.8,4.13,.39,.27,.05)
    for(const s of [-1,1])for(let i=0;i<2;i++){
      const x=s*2.11,z=1.69-i*3.01,c=colors[(seed+i+(s>0?2:0))%colors.length]
      box(steel,x,1.73,z,1,.105,2.02);wall(x,z,1,2.02,2.7)
      box(light,x,1.85,z,.90,.14,1.90);box(c,x,1.985,z+.22,.89,.13,1.42)
      box(0xf0dfba,x,1.99,z-.7,.74,.14,.38)
      for(const a of [-1,1])for(const b of [-1,1])box(steel,x+a*.48,1.19,z+b*.98,.068,2.38,.068)
      const chairZ=bedDesk(k,x,z,s,c,colors)
      wall(x-s*.91,chairZ,.48,.49,.91)
      wall(x-s*.55,z+s*.75,.14,.43,1.79)
      box(c,x,2.88,z,1.03,.04,2.04)
    }
    const ac=compact?2.65:3.53
    box(light,0,ac,-2.73,compact?1.56:2.3,compact?.46:.64,.43);box(steel,0,ac-.16,-2.5,compact?1.4:1.98,.076,.026)
  }else if(room.endsWith('报告厅')){
    const panel=0x87462f,velvet=0x8d2e30,birch=0xe4c392
    for(const s of [-1,1]){
      for(let j=0;j<17;j++)box(j%3?panel:0xa76541,s*(width-.16),2.23,-7.35+j*.91,.19,4.42,.85)
      for(let j=0;j<9;j++)cyl(j%2?velvet:0x692327,s*(4.67+.26*j),2.29,-depth+.61,.186,4.48)
      box(0xf8dfaf,s*5.88,4.36,0,.32,.08,14.1)
      for(let row=0;row<7;row++)for(let seat=0;seat<6;seat++){
        const x=s*(1.45+seat*.91),z=-3.25+row*1.22,y=.072*row
        box(0xb79974,x,y/2,z,.92,y+.01,1.22)
        box(0x453535,x,y+.25,z,.12,.5,.55)
        box(velvet,x,y+.48,z,.745,.13,.57)
        box(velvet,x,y+.875,z+.28,.744,.88,.14,[.097,0,0])
        box(birch,x+s*.411,y+.68,z,.08,.082,.64)
        wall(x,z,.88,1.15,1.39+y)
      }
      for(let i=0;i<4;i++)box(panel,s*6.54,.056*(4-i),-5.42+.35*i,1.91,.112*(4-i),.37)
    }
    solid(panel,0,-6.7,15.26,2.57,.44)
    box(0x442c28,0,2.41,-7.76,9.24,3.96,.19)
    box(0xe9ece5,0,2.47,-7.61,8.97,3.64,.13)
    sign(site.id===40?'医工楼南塔 S1-12':'南方医科大学',0,2.69,-7.51,site.id===40?6.2:4.92,1.01,0,true)
    box(panel,-3.65,1.03,-6.08,1.29,1.18,.72);box(birch,-3.65,1.66,-6.08,1.46,.087,.86)
    for(const x of [-3.96,-3.34])k.beam(0x262b2a,[x,1.72,-6.17],[x,2.1,-6.24],.023)
    guidePos[0]=-.69;guidePos[1]=-4.32
  }else if(roomType==='class'&&room.endsWith('教室')){
    for(const s of [-1,1]){
      windowPane(s*(width-.17),2.28,0,12.8,2.21,-s*Math.PI/2)
      for(let j=0;j<5;j++)box(0x456778,s*(width-.32),2.19,-6+j*3,.25,2.86,.36)
      for(let j=0;j<4;j++){
        box(light,s*5.79,3.99,-6+j*3.4,1.46,.39,.68)
        box(steel,s*5.79,3.78,-6+j*3.4,1.28,.05,.3)
      }
    }
    box(wood,0,1.95,-7.77,13.57,3.16,.14);box(0x244b43,0,1.95,-7.66,13.39,2.99,.09)
    box(steel,0,3.58,-7.43,6.73,.19,.18);box(0xe9eeed,0,2.21,-7.4,6.54,2.61,.083)
    box(steel,0,3.89,-.37,.052,1.01,.041);box(light,0,3.43,-.37,.73,.24,.49)
    solid(wood,-2.43,-5.96,1.52,.93,1.09);pc(-2.43,-5.89)
    for(const s of [-1,1])for(let j=0;j<7;j++){
      const z=-4.08+j*1.44
      table(s*3.78,z,5.51,.46)
      for(let n=0;n<7;n++)chair(s*(1.51+n*.77),z+.56,j%2?0x496b7c:0x345668)
    }
  }else if(roomType==='kitchen'){
    windowPane(0,2.22,-7.83,13,2.3)
    for(let j=-4;j<=4;j++){
      const x=j*1.52
      solid(oak,x,-6.9,1.49,.97,.89);box(light,x,.92,-6.9,1.54,.09,1.04)
      box(steel,x,.72,-6.4,.49,.052,.062)
      if(j%3===0){box(steel,x,.99,-6.87,.96,.039,.69);cyl(steel,x,1.15,-7.24,.037,.38)}
      else{cyl(teal,x,1.1,-6.87,.23,.26);cyl(light,x,1.24,-6.87,.24,.049)}
    }
    for(const x of [-3.46,3.46])for(const z of [-2.71,1.04]){
      table(x,z,3.11,1.42);chair(x-.87,z+1.04);chair(x+.87,z+1.04)
      for(const u of [-.74,.74])cyl(light,x+u,.94,z,.26,.055)
    }
  }else if(roomType==='fitness'){
    guidePos[0]=-2.32
    windowPane(0,2.32,-7.83,13,2.29)
    for(let j=-2;j<=2;j++){
      const x=j*2.4
      solid(steel,x,-3.7,1.37,3,.24);box(0x18252a,x,.25,-3.7,1.07,.056,2.74)
      for(const s of [-1,1]){
        cyl(steel,x+s*.63,.78,-4.75,.048,1.43);box(steel,x+s*.63,1.34,-4.34,.12,.14,1.2)
      }
      box(teal,x,1.54,-4.82,1.42,.48,.19);box(0x92ced1,x,1.56,-4.71,.78,.27,.04)
    }
    for(const s of [-1,1])for(let j=1;j<3;j++)box(colors[j],s*(2+j*1.78),.045,2.92,1.06,.067,2.38)
    box(0x236860,0,.009,3.5,1.84,.018,2.14)
    for(const s of [-1,1]){
      box(0x98ded0,s*.84,.02,3.5,.025,.004,1.96)
      box(0x98ded0,0,.02,3.5+s*.97,1.69,.004,.025)
    }
    const rackX=1.68,rackZ=2.08,axis=[0,0,Math.PI/2]
    wall(rackX,rackZ,2,.62,1.05)
    for(const s of [-1,1]){
      box(steel,rackX+s*.93,.49,rackZ,.075,.98,.12)
      box(steel,rackX+s*.93,.045,rackZ,.13,.09,.62)
    }
    for(let row=0;row<2;row++){
      const z=rackZ+.12-row*.24,y=.37+row*.46,r=.112-.022*row
      box(steel,rackX,y,z,2,.07,.33)
      for(let i=0;i<4;i++){
        const x=rackX+(i-1.5)*.44,h=y+.035+r
        cyl(0xbac9ce,x,h,z,.024,.34,axis)
        for(const s of [-1,1]){
          cyl(0x1c3036,x+s*.13,h,z,r,.096,axis)
          cyl(row?0xffae48:0x49b7a0,x+s*.13,h,z,r+.002,.02,axis)
        }
      }
    }
  }else if(roomType==='staff'){
    windowPane(0,2.35,-7.81,11.2,2.44)
    if(room==='教工公寓标间'){
      for(const x of [-2,2]){
        solid(wood,x,-4.88,1.52,2.34,.34)
        box(light,x,.51,-4.88,1.52,.31,2.32);box(0xcab99b,x,.76,-5.7,1.14,.19,.39)
        box(teal,x,.71,-4.11,1.49,.12,.5)
      }
    }else{
      for(const s of [-1,1]){
        solid(0x527f79,s*3.58,-2.21,3.39,1.17,.51)
        box(0x71978e,s*3.58,.91,-2.74,3.39,.84,.24)
        for(const j of [-1,1])box(0x497d76,s*3.58+j*1.56,.62,-2.2,.32,.57,1.22)
        table(3.58*s,-.45,2.24,.74)
      }
    }
    table(-5,3.5);chair(-5,4.43);solid(oak,6.5,2,1.45,3.97,2.45);plant(-6,-6)
  }else if(roomType==='clinic'){
    windowPane(0,2.44,-7.84,13,2.39)
    solid(0xe7e0cd,0,-5.77,9,1.1,1.03);box(teal,0,.63,-5.18,9,.52,.08)
    for(const x of [-3,0,3]){pc(x,-5.9);chair(x,-6.79)}
    for(const s of [-1,1]){
      for(let j=0;j<3;j++)for(let n=0;n<5;n++)chair(s*(2.1+n*.85),j*1.98-2,0x4d8d99)
      plant(6.88*s,5.06);plant(6.88*s,-6.73)
    }
    sign('服务台',0,2.95,-5.26,5,.8,0,true)
  }else if(roomType==='shop'){
    for(const s of [-1,1])for(let i=0;i<4;i++){
      stacks(s*3.49,-5.71+i*2.96);stacks(s*6.15,-5.71+i*2.96)
    }
    solid(teal,-3.3,5.41,3.16,.92,1.12);pc(-3.41,5.46)
    windowPane(0,2.36,-7.83,13,2.4)
  }else if(roomType==='rotunda'){
    k.mesh(new T.CylinderGeometry(7.78,7.78,4.6,48,1,true),new T.MeshLambertMaterial({color:0xe7cda3,side:T.BackSide}),0,2.23,0)
    if(room==='二楼会议室'){
      table(0,-2.66,5.6,1.85)
      for(let j=-3;j<=3;j++)for(const s of [-1,1])chair(j*.79,-2.66+1.35*s)
    }
    for(let j=0;j<24;j++){
      const a=Math.PI*j/12,x=Math.sin(a),z=Math.cos(a)
      if(j!==0){wall(x*7.46,z*7.46,2,2,4.6);cyl(0x952e21,x*6.29,2.26,z*6.29,.22,4.52)}
      if(j%3===0&&j){
        const key=['lake','plaza','library','gate','bridge','spring','aerial'][j/3-1]
        const map=new T.TextureLoader().load(photo(key).src);map.colorSpace=T.SRGBColorSpace
        k.mesh(new T.PlaneGeometry(3.65,2.13),new T.MeshBasicMaterial({map}),x*5.77,2.23,z*5.77,false).rotation.y=a+Math.PI
      }
    }
    for(const r of [1.2,3.82,5.1])k.mesh(new T.RingGeometry(r,r+.08,64).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:wood}),0,.012,0,false)
  }else if(roomType==='gym'){
    box(0x599e8a,0,.012,0,12,.022,14,null,false)
    for(const s of [-1,1]){
      box(light,s*5.9,.027,0,.063,.011,14)
      box(light,0,.027,s*6.9,12,.011,.067)
      box(0xfefefe,0,3.13,s*6.85,2.15,1.14,.1)
      k.mesh(new T.TorusGeometry(.35,.042,8,20).rotateX(Math.PI/2),new T.MeshLambertMaterial({color:0xe85121}),0,2.82,s*6.45)
      for(let i=0;i<5;i++)orb(0xcc5a28,5.2,.26,i*.56,.24,.24,.24)
    }
    box(light,0,.027,0,12,.014,.05)
    k.mesh(new T.RingGeometry(1.61,1.67,50).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:light}),0,.04,0)
  }else if(roomType==='tower'){
    windowPane(0,2.2,-7.82,13,3.2)
    for(const s of [-1,1]){
      const texture=new T.TextureLoader().load(photo(s<0?'lake':'aerial').src);texture.colorSpace=T.SRGBColorSpace
      k.mesh(new T.PlaneGeometry(6.2,3.3),new T.MeshBasicMaterial({map:texture}),s*3.25,2.16,-7.69,false)
      plant(s*5.7,-4.8);plant(s*5.7,4.8)
    }
  }else{
    const food=roomType==='food',shelves=roomType==='library'||roomType==='office'
    windowPane(-width+.19,2.32,0,12,2.1,Math.PI/2)
    windowPane(width-.19,2.32,0,12,2.1,-Math.PI/2)
    if(shelves)for(const x of [-5.7,-2.86,0,2.86,5.7])stacks(x,-7.41)
    else if(food){
      for(let i=-2;i<=2;i++){
        solid(0xb7ced2,i*2.51,-5,2.52,1.2,1.06);sign(['粥粉','小炒','烧味','点心','糖水'][i+2],i*2.51,2.84,-5,2.46,.78)
        for(const n of [-1,0,1])cyl(light,i*2.51+n*.59,1.14,-5,.23,.12)
      }
    }else{
      box(wood,0,2.29,-7.76,7.45,2.57,.19);box(0x1e584e,0,2.29,-7.63,7.21,2.38,.08)
      table(0,-5.87,3);pc(-.89,-5.88)
    }
    for(let j=0;j<3;j++)for(const s of [-1,1]){
      const x=s*3.67,z=-2.95+j*2.75
      table(x,z,3.25,1.14);chair(x-.74,z+.83);chair(x+.74,z+.83)
      if(roomType==='office'||roomType==='lab'){pc(x-.65,z);pc(x+.65,z)}
      else if(food){cyl(light,x,.96,z,.25,.088);cyl(colors[seed%6],x+.5,1.06,z,.087,.3)}
      else for(let i=0;i<3;i++)box(colors[(seed+j)%6],x+.67,.94+i*.045,z,.33,.041,.5)
    }
    plant(-6.46,-6);plant(6.46,-6)
  }
  if(!hall&&!compact&&!library&&!teaching)sign(room,0,3.92,-depth+.32,4.33,.66,0,true)
  if(teaching)sign(room,0,ceiling-.53,depth-.32,4.33,.66,Math.PI,true)
  let card
  if(site.id===1&&room==='自习室'){
    card=k.mesh(new T.BoxGeometry(.23,.018,.154),new T.MeshLambertMaterial({color:0xf7b42c}),1.49,.802,4.34)
    card.rotation.y=-.21;card.name='Lost card'
    const stripe=new T.Mesh(new T.BoxGeometry(.205,.004,.039),new T.MeshLambertMaterial({color:0x125756}))
    stripe.position.set(0,.01,-.04);card.add(stripe)
  }
  if(site.id===17&&room==='4102 教室'){
    box(0xfff4cb,1.92,1.608,8.5,.44,.012,.31)
    for(let j=0;j<5;j++)box(0x40545b,1.92,1.617,8.4+j*.043,j?.32:.18,.004,.01)
  }
  if(site.id===20&&room==='2F 局解实验室'){
    box(0xf6e9cb,2.45,.975,3.98,.55,.075,.44);cyl(steel,2.45,1.14,3.98,.026,.26)
    orb(0xb24947,2.45,1.37,3.98,.19,.25,.16,[0,0,.44]);orb(0x6b819b,2.35,1.45,4.04,.115,.13,.1)
    for(const s of [-1,1])cyl(s<0?0x608499:0xb03135,2.45+s*.089,1.61,3.96,.046,.22,[0,0,-s*.28])
  }
  const world=k.finish()
  function dispose(){
    const materials=new Set(),geometries=new Set()
    scene.traverse(o=>{
      if(o.isInstancedMesh||o.isReflector)o.dispose()
      if(o.geometry)geometries.add(o.geometry)
      if(o.material)materials.add(o.material)
    })
    materials.forEach(m=>{m.map?.dispose();m.dispose()});geometries.forEach(g=>g.dispose());key.shadow.dispose()
  }
  return {site,room,floor,scene,world,doors,seats,guidePos,depth,width,dispose,windows,shop,card,spawnZ:bath?.98:compact&&corridor?0:depth-3.85}
}
