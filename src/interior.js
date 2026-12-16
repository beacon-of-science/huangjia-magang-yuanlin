import * as T from 'three'
import { kit } from './draw.js'
import { photo } from './places.js'
import {chunfengSites} from './layout.js'

const wood=0xa56b44,oak=0xe3b582,steel=0x40545b,light=0xfff7e9,teal=0x276561
const colors=[0x478fa4,0xd9875d,0x8b9f52,0x7c7db2,0xb65c6d,0x5d92cb]
export function roomNames(site,floor){
  if(floor===1&&[8,11,12,...chunfengSites].includes(site.id))return ['自习室','书院阅览室','学生厨房','会议室','健身房','活动室','职涯规划室','交流室']
  return site.rooms||Array.from({length:8},(_,i)=>`${floor}0${i+1} 宿舍`)
}

// Keep the outdoor world resident. Only the active interior owns GPU resources.
export function interior(site,room,floor){
  const scene=new T.Scene(),k=kit(scene),{box,wall,cyl,orb,sign}=k
  const doors=[],windows=[]
  const hall=!room,letters=roomNames(site,floor),seed=site.id+(parseInt(room)||letters.indexOf(room)+1)
  const shared={'健身房':'fitness','会议室':'office','职涯规划室':'office','活动室':'class','交流室':'class','学生厨房':'kitchen','二楼小吃街':'food','二楼爱心妈妈小屋':'staff'}
  const roomType=hall?'lobby':shared[room]||(/办公|借阅服务台|教室管理/.test(room)?'office':/自习|阅览/.test(room)?'library':/研讨|讨论/.test(room)?'class':site.type)
  const corridor=hall&&site.type==='dorm'
  const residence=chunfengSites.includes(site.id),compact=residence&&floor>1
  const dorm=roomType==='dorm',width=dorm?2.79:corridor?11:7.9,depth=dorm?5:corridor?(compact?2.38:5.3):8
  const ceiling=compact?3.06:4.6
  const guidePos=dorm?[-.84,-1.33]:[-1.65,hall?-.9:1.35]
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
      if(compact&&corridor&&i)continue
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
  if(corridor){
    const theme=residence?0x477567:colors[site.id%colors.length]
    for(const s of [-1,1]){
      windowPane(s*10.84,compact?1.65:2.23,0,compact?3.9:6.2,compact?1.82:2.6,-s*Math.PI/2)
      plant(s*10,depth*.64);plant(s*10,-depth*.64)
      sign(`${floor}F`,s*10.72,compact?1.72:2.15,0,1.55,1.18,-s*Math.PI/2,true)
      box(theme,0,ceiling-(compact?.18:.63),s*(depth-.19),22,compact?.13:.37,.14)
      box(theme,0,.005,s*depth*.615,22,.028,.08,null,false)
      for(let j=0;j<4;j++){
        const x=[-8.4,-3.02,3.02,8.4][j],z=s*(depth-.2),name=letters[j+(s>0?4:0)]
        portal(x,z,name,s>0?Math.PI:0);doors.push({x,z,name})
        box(0x988364,x+1.13,1.52,z-s*.11,.26,.41,.15)
        box(0xfff0cb,x+1.13,1.55,z-s*.21,.19,.15,.07)
      }
    }
    sign('楼层',0,compact?2.63:3.23,.29-depth,1.83,compact?.38:.62)
    for(const s of [-1,1])box(steel,s*.51,compact?1.1:1.36,.18-depth,.99,compact?2.2:2.72,.17)
    doors.push({x:0,z:.3-depth,levels:true})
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
  }else if(room==='卫浴'){
    windowPane(0,2.6,-4.82,4,1.7)
    solid(0x81b3b8,-.15,-3.1,.1,3.5,2.8)
    cyl(steel,-1.5,1.33,-4.48,.045,2.62);cyl(steel,-1.5,2.61,-4.31,.24,.09)
    solid(light,1.38,-4.3,.69,.48,1.06);orb(light,1.38,.38,-3.72,.43,.29,.65)
    solid(0xe9e2cf,2.12,1.21,1.1,2.55,.86);orb(light,2.1,.91,1.21,.44,.17,.63)
  }else if(dorm){
    windowPane(-.88,compact?1.74:2.25,-depth+.16,3.35,compact?1.78:2.2)
    for(const s of [-1,1]){
      solid(0xf4ead0,s*1.93,-2.86,1.65,.14,ceiling-.19)
      box(teal,s*1.09,compact?1.12:1.5,-2.85,.13,compact?2.24:3,.15)
    }
    box(teal,0,compact?2.24:3,-2.85,2.26,.12,.15)
    box(0x86b6c3,0,.006,-3.89,5.43,.02,2.12)
    for(let i=-5;i<=5;i++)box(steel,i*.31-.87,.83,-4.7,.033,1.66,.045)
    box(steel,-.87,1.66,-4.7,3.23,.056,.053)
    solid(0xdadbd3,-1.86,-4.18,1.48,.82,.84);orb(light,-1.86,.92,-4.13,.55,.14,.38)
    const clothesHeight=compact?2.56:2.86
    for(const z of [-3.47,-4.16]){
      for(const x of [-2.24,.45])cyl(steel,x,(clothesHeight+ceiling)/2,z,.014,ceiling-clothesHeight)
      box(0xb6bec0,-.89,clothesHeight,z,2.81,.035,.035)
      for(let i=0;i<6;i++){
        const x=-2.04+i*.38
        k.beam(0x9aa9ad,[x,clothesHeight,z],[x-.145,clothesHeight-.155,z],.009)
        k.beam(0x9aa9ad,[x,clothesHeight,z],[x+.145,clothesHeight-.155,z],.009)
        box(0x9aa9ad,x,clothesHeight-.155,z,.291,.016,.016)
      }
    }
    cyl(steel,-1.86,1.11,-4.45,.038,.42);box(steel,-1.86,1.31,-4.3,.07,.07,.37)
    solid(light,-2.26,3.81,.63,.63,1.07);cyl(0x76adc9,-2.26,1.35,3.81,.26,.56)
    box(steel,-2.26,.8,4.13,.39,.27,.05)
    for(const s of [-1,1])for(let i=0;i<2;i++){
      const x=s*2.11,z=1.69-i*3.01,c=colors[(seed+i+(s>0?2:0))%colors.length]
      box(steel,x,1.73,z,1,.105,2.02);wall(x,z,1,2.02,2.7)
      box(light,x,1.85,z,.90,.14,1.90);box(c,x,1.985,z+.22,.89,.13,1.42)
      box(0xf0dfba,x,1.99,z-.7,.74,.14,.38)
      for(const a of [-1,1])for(const b of [-1,1])box(steel,x+a*.48,1.19,z+b*.98,.068,2.38,.068)
      box(steel,x-s*.48,2.23,z,.055,.083,1.96)
      for(let j=1;j<6;j++)box(steel,x-s*.62,j*.29,z+.69,.26,.05,.49)
      table(x,z-.41,1.01,1.15)
      box(steel,x+s*.19,1.24,z-.41,.05,.43,.72);box(0x81bcd3,x+s*.159,1.24,z-.41,.016,.37,.65)
      box(steel,x+s*.19,1,z-.41,.047,.2,.086);box(steel,x-s*.2,.935,z-.41,.16,.025,.52)
      box(c,x-s*.91,.47,z-.41,.48,.095,.49);box(c,x-s*1.14,.78,z-.41,.07,.58,.49)
      cyl(steel,x-s*.91,.21,z-.41,.07,.42);wall(x-s*.91,z-.41,.48,.49,.91)
      for(let j=0;j<4;j++)box(colors[(j+seed)%6],x+s*.12,1.15,z+.014+j*.053,.29,.46,.047)
      solid(oak,x,z+.6,.93,.68,1.62);box(wood,x-s*.48,.89,z+.61,.06,.46,.059)
      for(const h of [1.19,2.17]){
        box(0xf7f5e8,x+s*.403,h,z-.73,.044,.131,.274)
        for(const t of [-.074,-.018])box(steel,x+s*.375,h,z-.73+t,.012,.042,.012)
        box(0x444b4c,x+s*.374,h,z-.646,.012,.048,.061)
      }
      box(c,x,2.88,z,1.03,.04,2.04);box(c,x-s*.48,2.52,z-.81,.11,.72,.34)
      if(residence){
        for(let j=0;j<6;j++)box(c,x-s*(.48+.021*Math.sin(j*1.7)),2.48,z-.95+j*.062,.046,.79,.064)
        for(const a of [-1,1]){
          box(0xd6a46c,x-s*.47,.83,z+.6+a*.164,.028,1.52,.315)
          box(steel,x-s*.5,.84,z+.6+a*.053,.035,.21,.024)
        }
        box(steel,x+s*.08,.94,z-.82,.18,.04,.17)
        cyl(steel,x+s*.08,1.15,z-.82,.018,.42)
        box(steel,x-s*.05,1.36,z-.82,.3,.046,.07)
        box(light,x-s*.12,1.33,z-.82,.15,.02,.061)
        for(let j=0;j<3;j++)box(j===2?c:light,x-s*.19,.93+j*.022,z-.12,.26,.021,.18,[0,.09*j,0])
      }
    }
    portal(1.76,-depth+.2,'卫浴')
    const ac=compact?2.65:3.53
    box(light,0,ac,-2.73,compact?1.56:2.3,compact?.46:.64,.43);box(steel,0,ac-.16,-2.5,compact?1.4:1.98,.076,.026)
    doors.push({x:1.76,z:-depth+.2,name:'卫浴'})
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
    windowPane(0,2.32,-7.83,13,2.29)
    for(let j=-2;j<=2;j++){
      const x=j*2.4
      solid(steel,x,-3.7,1.37,3,.24);box(0x18252a,x,.25,-3.7,1.07,.056,2.74)
      for(const s of [-1,1]){
        cyl(steel,x+s*.63,.78,-4.75,.048,1.43);box(steel,x+s*.63,1.34,-4.34,.12,.14,1.2)
      }
      box(teal,x,1.54,-4.82,1.42,.48,.19);box(0x92ced1,x,1.56,-4.71,.78,.27,.04)
    }
    for(const s of [-1,1])for(let j=0;j<3;j++)box(colors[j],s*(2+j*1.78),.045,2.92,1.06,.067,2.38)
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
  if(!hall&&!compact)sign(room,0,3.92,-depth+.32,4.33,.66,0,true)
  const world=k.finish()
  function dispose(){
    const materials=new Set(),geometries=new Set()
    scene.traverse(o=>{
      if(o.isInstancedMesh)o.dispose()
      if(o.geometry)geometries.add(o.geometry)
      if(o.material)materials.add(o.material)
    })
    materials.forEach(m=>{m.map?.dispose();m.dispose()});geometries.forEach(g=>g.dispose());key.shadow.dispose()
  }
  return {site,room,floor,scene,world,doors,guidePos,depth,width,dispose,windows,spawnZ:compact&&corridor?0:depth-3.85}
}
