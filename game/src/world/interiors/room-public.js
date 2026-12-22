import * as T from 'three'
import {photo} from '../map/places.js'
import {paint} from '../../shared/utils/draw.js'

const oak=0xd7af7c,cream=0xf6f3e7,ink=0x35464c,green=0x2d6b61,red=0xa45139,steel=0xa6b3b4,sides=[-1,1]
const hues=[green,red,0x537f94,0x98652d,0x67618c,0x7f8b51]

function placard(k,label,x,y,z,w,h,tone){
  const map=paint(512,Math.round(512*h/w),(c,W,H)=>{
    c.fillStyle='#'+tone.toString(16).padStart(6,'0');c.fillRect(0,0,W,H)
    c.fillStyle='#f7e7c3';c.fillRect(0,H*.91,W,H*.045)
    c.font=`bold ${Math.floor(H*.49)}px Microsoft YaHei,sans-serif`;c.textAlign='center';c.textBaseline='middle'
    c.fillText(label,W/2,H*.463,W*.91)
  })
  k.mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,emissiveMap:map,emissive:cream,emissiveIntensity:.31}),x,y,z,false)
}

function tap(k,x,z){
  k.cyl(steel,x,1.09,z-.22,.025,.35);k.box(steel,x,1.26,z-.1,.05,.05,.28)
  k.cyl(steel,x,1.23,z+.026,.025,.081)
  k.orb(cream,x,.967,z,.39,.062,.21);k.orb(0xb8cccc,x,.995,z,.31,.04,.18)
}

// The floors and Ruyi bakery follow Guide-evidence.md. Stall widths, dishes,
// counter positions and seating plans are illustrative, not a vendor directory.
export function diningRoom(k,ctx){
  const {box,cyl,orb,sign}=k,{room,site,solid,chair,table,windowPane,locations,guidePos}=ctx
  const bakery=room.includes('饼屋'),street=room.includes('小吃街'),second=site.id===41
  const level=room.startsWith('三')?3:room.startsWith('二')?2:1
  const menu=bakery?['菠萝包','蛋挞','椰蓉包','奶油卷','鲜奶']:street?['牛杂','鱼蛋','云吞面','炸串','柠檬茶']:
    second?(level===1?['艇仔粥','蒸点','烧腊饭','时蔬','豆浆']:['牛肉粉','砂锅粥','煲仔饭','小炒','姜撞奶']):
    [['肠粉','白切鸡','自选餐','烧腊饭','双皮奶'],['牛腩粉','煲仔饭','小炒','竹升面','凉茶'],['艇仔粥','顺德鱼饼','蒸点','陈村粉','糖水']][level-1]
  const accent=bakery?0x985333:street?0x28726e:second?0x3c7086:[red,green,0x845126][level-1]
  guidePos.splice(0,2,-1.17,-3.08)
  for(const s of sides)windowPane(s*7.711,2.24,.56,10.96,2.25,-s*Math.PI/2)
  for(const [i,label] of menu.entries()){
    const x=(i-2)*2.73,z=-5.47,tone=street||level>1?hues[(i+level)%6]:accent
    solid(tone,x,z,2.715,1.05,.93);box(cream,x,.959,z,2.73,.068,1.14)
    for(let j=-9;j<=9;j++)box(oak,x+j*.14,.45,z+.53,.035,.86,.034)
    box(steel,x,1.37,-7.59,2.72,2.74,.36)
    for(let j=0;j<5;j++)box(0xd6dbd6,x,.41+j*.48,-7.39,2.69,.46,.04)
    for(const u of [-1.31,1.31])box(ink,x+u,1.87,z-.34,.067,1.82,.067)
    box(tone,x,2.86,z-.13,2.714,.71,.92)
    box(cream,x,2.47,z-.11,2.34,.064,.23)
    placard(k,label,x,2.87,z+.342,2.68,.68,tone)
    for(let j=-1;j<=1;j++){
      const u=x+j*.662
      box(steel,u,1.016,z,.617,.043,.654)
      if(i===4){
        for(const a of sides){
          cyl(cream,u+a*.117,1.185,z,.09,.29);cyl(tone,u+a*.117,1.177,z,.091,.105)
          cyl(ink,u+a*.117,1.337,z,.103,.019);cyl(cream,u+a*.117,1.4,z,.009,.13)
        }
      }else if(bakery){
        for(const a of sides)for(const b of sides){
          orb(0xba7133,u+a*.137,1.103,z+b*.14,.127,.075,.112)
          orb(i===1?0xffd359:0xeca654,u+a*.137,1.135,z+b*.14,.099,.061,.093)
        }
      }else{
        cyl(cream,u,1.081,z,.256,.083)
        for(let a=0;a<8;a++)orb([0xe6d8a2,0xa65732,0x72a140,0xe99449,0xf9e5bf][(i+j+1+a%2)%5],u+.13*Math.sin(a*.79),1.146,z+.113*Math.cos(a*.79),.082,.044,.069)
      }
    }
    const glass=new T.MeshStandardMaterial({color:0xcce6e6,roughness:.21,transparent:true,opacity:.18,depthWrite:false})
    k.mesh(new T.PlaneGeometry(2.54,.581),glass,x,1.48,z+.335,false).rotation.x=-.16
    box(steel,x,1.775,z+.292,2.57,.039,.042)
    for(const s of sides)box(steel,x+s*1.26,1.386,z+.35,.041,.8,.041,[-.16,0,0])
    box(ink,x+1.07,1.134,z+.48,.28,.251,.122,[-.21,0,0]);box(0x7dd4bb,x+1.07,1.155,z+.551,.22,.113,.02,[-.21,0,0])
    locations.push({kind:'food',label,x,y:1.04,z:z+.69,yaw:0})
    for(const s of sides)box(tone,x+s*.73,.008,-3.64,.04,.011,1.73,null,false)
    box(tone,x,.008,-3.17,1.44,.011,.041,null,false)
  }
  for(const s of sides){
    const x=s*(second?3.31:3.86)
    for(let j=0;j<(street||bakery?2:3);j++){
      const z=-1.28+j*(street?3.31:2.31),w=bakery?1.73:second?3.79:3.24
      table(x,z,w,.983)
      for(const a of sides){
        const u=x+a*w*.24
        chair(u,z+.817,accent)
        if((j+s+a)%3){
          box(0x869e97,u,.93,z,.57,.032,.39);cyl(cream,u-.071,.98,z,.155,.074)
          cyl(0xf5d298,u-.071,1.021,z,.129,.021)
          for(const d of sides)box(ink,u+.151+d*.012,.953,z,.012,.014,.313)
        }
      }
      box(cream,x,1.012,z-.227,.254,.191,.128);box(ink,x,1.108,z-.227,.146,.009,.022)
      if(bakery||street){cyl(ink,x,3.687,z,.016,1.62);cyl(accent,x,2.838,z,.291,.209);cyl(cream,x,2.733,z,.243,.043)}
    }
    const u=s*4.83
    solid(steel,u,6.52,3.12,.83,.925)
    sign(s<0?'洗手区':'餐具回收',u,1.91,6.956,2.21,.44,Math.PI)
    for(const a of [-1,0,1]){
      if(s<0)tap(k,u+a,6.52)
      else for(let j=0;j<4;j++)box(j%2?green:cream,u+a,.951+j*.045,6.52,.739,.044,.466)
    }
  }
  if(bakery){
    // Two low pastry cases leave the main sightline to the counter clear.
    for(const s of sides){
      const x=s*3.86,z=4.24
      solid(oak,x,z,3.37,1.08,.71)
      for(const a of sides)for(const b of sides)box(ink,x+a*1.64,1.106,z+b*.495,.056,.839,.056)
      for(let j=0;j<3;j++){
        const y=.75+j*.351
        box(cream,x,y,z,3.369,.048,1.056)
        if(j===2)break
        for(let i=-5;i<=5;i++)for(const a of sides){
          const u=x+i*.282,v=z+a*.226
          orb(0xac5829,u,y+.104,v,.121,.088,.159)
          orb(j?0xf2bc63:0xec9e43,u,y+.145,v,.106,.069,.141)
          for(const r of [-1,0,1])box(cream,u,y+.214,v+r*.044,.096,.008,.01,[0,.32,0])
        }
      }
      k.mesh(new T.BoxGeometry(3.34,.683,1.04),new T.MeshStandardMaterial({color:0xa3cecf,transparent:true,opacity:.135,roughness:.17,depthWrite:false}),x,1.104,z,false)
      placard(k,s<0?'每日烘焙':'新鲜出炉',x,.431,z+.554,1.84,.389,accent)
    }
  }else if(street){
    for(const s of sides)for(let i=-2;i<=2;i++){
      const x=s*4.31+i*.94,z=4.68
      cyl(ink,x,3.919,z,.013,1.23);orb(i%2?0xe8a340:0xb94536,x,3.07,z,.219,.282,.219)
      cyl(oak,x,2.781,z,.113,.074);cyl(red,x,2.626,z,.027,.254)
    }
  }
}

function piano(k,ctx,x,z){
  const {box}=k
  ctx.solid(0x262526,x,z,1.67,.53,1.29)
  box(ink,x,.724,z+.351,1.65,.131,.324)
  for(let i=0;i<52;i++){
    const u=x+(i-25.5)*.029
    box(cream,u,.803,z+.354,.027,.038,.262)
    if(![1,4].includes(i%7)&&i<51)box(0x211d1b,u+.014,.836,z+.309,.015,.044,.166)
  }
  for(const s of sides)box(cream,x+s*.119,1.029,z+.295,.235,.299,.024,[-.112,0,0])
  for(let i=-1;i<=1;i++)box(0xc1a553,x+i*.105,.057,z+.34,.056,.045,.17)
  ctx.solid(ink,x,z+1,.91,.437,.485)
  ctx.locations.push({kind:'piano',label:'钢琴',x,y:.485,z:z+1,yaw:0})
}

function lockers(k,ctx,x,z,count){
  const {box}=k
  ctx.solid(ink,x,z,count*.56,.66,2.12)
  for(let i=0;i<count;i++)for(const h of [.55,1.58]){
    const u=x+(i-(count-1)/2)*.56
    box(i%2?0x85aaa9:0xb9cfc7,u,h,z+.344,.535,1.008,.043)
    box(ink,u+.194,h,z+.38,.035,.135,.046)
    for(let j=0;j<3;j++)box(ink,u,h+.32-j*.055,z+.369,.301,.019,.011)
  }
}

function display(k,ctx,x,z,key,title){
  const map=new T.TextureLoader().load(photo(key).src);map.colorSpace=T.SRGBColorSpace
  ctx.solid(ink,x,z,2.58,.34,2.52)
  k.mesh(new T.PlaneGeometry(2.41,1.56),new T.MeshBasicMaterial({map}),x,1.65,z+.18,false)
  placard(k,title,x,.56,z+.18,2.41,.43,green)
}

export function foyerDetails(k,ctx){
  const {box,cyl,sign}=k,{site,width,depth,doors,floor,solid,trim,locations}=ctx
  const dorm=site.type==='dorm',academic=doors.some(d=>d.levels)&&!dorm
  const x=dorm?5.61:academic?5.21:4.68,z=dorm?-depth+.246:-2.04
  if(dorm){
    sign('早睡早起身体好',-5.71,1.78,z,2.76,.46,0,true)
    for(const s of sides)box(0xb7c8c8,s*.492,1.14,-depth+.272,.96,2.08,.035)
    box(ink,1.12,1.13,-depth+.18,.19,.347,.076);cyl(0xffda86,1.12,1.16,-depth+.234,.044,.036,[Math.PI/2,0,0])
  }else if(academic){
    solid(cream,-6.52,-1.33,.85,.76,1.14);cyl(0x77b1c9,-6.52,1.46,-1.33,.308,.64)
    box(ink,-6.52,.834,-.936,.55,.311,.047)
    for(const s of sides){
      box(s===1?red:0x558cac,-6.52+s*.14,.94,-.9,.084,.084,.077)
      for(let j=-1;j<=1;j++)locations.push({kind:'seat',label:'休息',x:5.35*s+j,y:.49,z:2.55,yaw:0})
    }
    sign('饮水处',-6.52,2.19,-1.55,1.29,.34)
  }else{
    const themes={gym:['运动场馆','aerial'],office:['校园导览','gate'],hall:['学术交流','library'],tower:['景湖风光','lake'],
      food:['校园生活','bridge'],clinic:['门诊服务','lake'],staff:['教工之家','spring'],class:['校园风貌','aerial'],rotunda:['紫荆坛','plaza'],shop:['如意坊','spring']}
    const [title,key]=themes[site.type]||['校园风貌','aerial']
    display(k,ctx,4.87,1.02,key,title)
    locations.push({kind:'service',label:site.name,x:-3.65,y:1.05,z:.27,yaw:0})
  }
  if(!dorm)solid(ink,x,z,3.31,.136,2.48)
  box(trim,x,1.62,z+.09,3.26,1.65,.079)
  sign(dorm?'书院公告':academic?`${floor} 楼 · 课程公告`:'校园公告',x,2.213,z+.157,2.12,.34,0,true)
  for(let i=-2;i<=2;i++){
    const u=x+i*.576
    box(cream,u,1.398,z+.153,.512,.847,.018)
    box(hues[(site.id+i+2)%6],u,1.61,z+.17,.426,.298,.023)
    for(let j=0;j<5;j++)box(ink,u,1.38-j*.077,z+.167,j===4?.22:.401,.018,.013)
  }
}

function lounge(k,ctx,x,z){
  ctx.solid(ctx.trim,x,z,3.12,1.01,.415)
  for(let i=-1;i<=1;i++){
    k.box(0xb6c4b6,x+i*.96,.455,z-.036,.929,.126,.841)
    k.box(ctx.trim,x+i*.96,.82,z+.375,.929,.672,.21,[.081,0,0])
    ctx.locations.push({kind:'seat',label:'休息',x:x+i*.96,y:.518,z:z-.062,yaw:0})
  }
  ctx.solid(oak,x,z-1.55,1.88,.84,.394)
  for(let i=0;i<3;i++)k.box(hues[i],x-.47,.417+i*.044,z-1.55,.29,.044,.369,[0,.14*i,0])
  k.cyl(cream,x+.494,.493,z-1.55,.079,.196)
}

// The square tower is only about ten metres across. Keep both rows off the central path.
export function qiushiTowerRoom(k,ctx){
  const {floor,width,depth,table,chair,windowPane,stacks,solid,plant,pc,guidePos}=ctx
  const {box,cyl}=k
  guidePos.splice(0,2,-.98,-2.65)
  for(const s of sides){
    windowPane(s*(width-.19),2.24,0,6.2,2.3,-s*Math.PI/2)
    plant(s*4.12,3.54)
  }
  if(floor<3){
    box(ink,0,2.1,.22-depth,5.52,2.23,.1)
    box(floor===1?green:cream,0,2.1,.29-depth,5.36,2.1,.05)
    for(let j=-2;j<=2;j++)box(floor===1?cream:green,-1.45,2.15+j*.18,.33-depth,1.4+.13*j,.022,.015)
    for(const s of sides)for(const a of sides)cyl(s<0?0xc5784d:0x78aca8,1.29+s*.49,2.09+a*.32,.334-depth,.25,.034,[Math.PI/2,0,0])
  }
  for(const s of sides){
    const x=s*2.68
    if(floor===1){
      for(const z of [-1.32,.88]){
        table(x,z,2.36,.76)
        for(const a of sides)chair(x+a*.55,z+.76,green)
      }
      solid(ink,x,-3.43,1.65,.7,.94)
      cyl(steel,x,1,-3.43,.31,.12);cyl(steel,x,1.32,-3.43,.035,.65)
      k.orb(s<0?red:green,x,1.67,-3.43,.32,.41,.27)
    }else if(floor===2){
      table(x,-.55,2.43,1.48)
      for(const a of sides)for(const b of sides){
        chair(x+a*.58,-.55+b*1.17,green,b<0?Math.PI:0)
        box(cream,x+a*.58,.925,-.55+b*.38,.37,.03,.27,[0,a*.08,0])
      }
      cyl(ink,x,1.04,-.55,.08,.26)
    }else{
      stacks(x,-depth+.52)
      if(floor===3){
        table(x,-1.18,2.66,1.18);chair(x,-.2);pc(x,-1.32)
        chair(x+.73,-2.18,0x93644e,Math.PI)
        for(let j=0;j<4;j++)box(hues[j],x-.96+j*.087,1.085,-1.31,.08,.35,.31)
      }else{
        lounge(k,ctx,x,1.53)
        const lamp=x+s*1.42
        cyl(ink,lamp,1.28,-.91,.038,2.56)
        cyl(0xf5cd8f,lamp,2.42,-.91,.31,.37)
        k.wall(lamp,-.91,.35,.35,2.6)
      }
    }
  }
}

// Department layouts, counters and exhibit displays below are interpretations
// of the directory functions. Photographs are from the local Shunde collection.
export function publicRoom(k,ctx){
  const {box,wall,sign,cyl,orb}=k,{room,site,roomType,solid,table,chair,pc,stacks,windowPane,locations,guidePos,seed}=ctx
  if(room.endsWith('报告厅')){
    for(const s of sides){
      wall(6.54*s,-4.91,1.91,1.43,.48)
      for(let row=0;row<7;row++)for(let j=0;j<6;j++)locations.push({kind:'seat',label:`第 ${row+1} 排`,x:s*(1.45+j*.91),y:.545,z:-3.25+1.22*row,baseY:.072*row,yaw:0})
      for(let i=-3;i<=3;i++)box(0xe8c57e,s*1.016,.014,i*1.22,.066,.023,.323)
    }
    return
  }
  if(roomType==='clinic'){
    for(let i=-1;i<=1;i++){
      const x=i*3
      placard(k,['咨询','挂号','取药'][i+1],x,2.104,-5.197,1.21,.354,green)
      if(i!==1)box(steel,x+1.5,1.395,-5.78,.054,.72,1.03)
    }
    if(room==='服务台'){
      lockers(k,ctx,4.62,4.63,8);solid(green,-4.62,4.65,3.6,.86,.98);pc(-4.62,4.62)
      placard(k,'自助查询',-4.62,.64,5.094,2.43,.45,green)
    }else{
      for(const s of sides)for(let j=0;j<3;j++)box(steel,s*3.8,.331,j*1.98-2,4.01,.074,.091)
    }
    locations.push({kind:'service',label:'门诊服务',x:0,y:1,z:-5.06,yaw:0})
    return
  }
  if(roomType==='staff'){
    if(room==='教工公寓标间')for(const x of [-2,2]){
      solid(oak,x,-6.15,1.68,.114,1.14)
      locations.push({kind:'bed',label:'休息',x,y:.665,z:-4.88,yaw:0})
      solid(oak,x+1.159,-5.41,.612,.65,.576);cyl(ink,x+1.159,.789,-5.41,.026,.43);cyl(cream,x+1.159,1.024,-5.41,.201,.296)
    }
    else{
      for(const s of sides)for(const u of [-.75,.75])locations.push({kind:'seat',label:'休息',x:3.58*s+u,y:.51,z:-2.21,yaw:Math.PI})
      if(room.includes('妈妈')){
        solid(0xebd3bc,0,-4.33,6.43,.14,2.18)
        for(let i=-24;i<=24;i++)box(i%2?0xc59786:0xe2b5a4,i*.13,1.081,-4.208,.13,2.16,.1)
        solid(cream,4.35,3.4,1.61,.84,.9);tap(k,4.35,3.4)
      }else if(room==='接待室'){
        solid(oak,0,-5.11,4.19,.95,.983);pc(1.13,-5.13);placard(k,'接待登记',0,.6,-4.62,2.45,.53,green)
      }else if(room==='公共休息厅')piano(k,ctx,0,-5.51)
      else stacks(0,-6.74)
    }
    return
  }
  if(roomType==='rotunda'){
    if(room==='圆厅'){
      for(const r of [1.35,2.14,3.44])k.mesh(new T.TorusGeometry(r,.069,8,72).rotateX(Math.PI/2),new T.MeshLambertMaterial({color:0xdfb35e}),0,3.96,0)
      for(const s of sides)solid(oak,3.81*s,.56,.67,2.78,.455)
    }
    return
  }
  if(roomType==='tower'){
    if(room==='校史陈列室'){
      for(const s of sides)for(const z of [-3.21,.84,4.61]){
        const x=s*4.1
        solid(oak,x,z,2.39,1.01,.958)
        for(let i=-2;i<=2;i++)box(hues[i+2],x+i*.421,1.01,z,.352,.104,.52,[0,i*.032,0])
        box(ink,x,1.19,z-.41,2.39,.46,.066)
        sign(z<0?'校史文献':z<2?'校刊选读':'校园影集',x,1.23,z-.364,1.81,.31,0,true)
      }
    }else if(room==='塔下展厅'){
      solid(ink,0,-1.86,3.18,2.71,.79)
      for(let i=0;i<7;i++){
        const r=.84-i*.069,y=.794+i*.337
        cyl(0xa9533a,0,y+.141,-1.86,r*.77,.279);cyl(0x405b65,0,y+.311,-1.86,r,.059)
        for(let j=0;j<8;j++)cyl(cream,Math.sin(j*Math.PI/4)*r*.762,y+.132,-1.86+Math.cos(j*Math.PI/4)*r*.762,.021,.268)
      }
      sign('凌云塔',0,.43,-.495,1.67,.373)
    }
    return
  }
  if(roomType==='fitness'){
    for(let j=-2;j<=2;j++){
      wall(j*2.4,-4.76,1.42,.29,1.79)
      for(let i=-2;i<=2;i++)box(i===0?red:cream,j*2.4+i*.121,1.407,-4.706,.062,.031,.021)
    }
    lockers(k,ctx,-4.87,6.66,7);locations.push({kind:'fitness',label:'哑铃弯举',x:0,y:0,z:3.5,yaw:0})
    return
  }
  if(roomType==='kitchen'){
    guidePos.splice(0,2,-1.13,1.25)
    for(const s of sides){
      const x=s*6.62
      solid(cream,x,4.53,1.27,1.06,2.19);box(steel,x,1.41,5.067,1.267,.054,.045)
      box(ink,x+.46,1.04,5.107,.067,.499,.093)
    }
    return
  }
  for(const s of sides)windowPane(7.701*s,2.34,0,11.65,2.38,-s*Math.PI/2)
  if(room==='心理咨询室'&&site.id===19){
    // An offset privacy screen shields the conversation area from the entrance.
    guidePos.splice(0,2,1.31,1.52)
    lounge(k,ctx,4.15,3.94)
    solid(oak,-4.31,.13,4.66,.16,2.13)
    for(let i=-10;i<=10;i++)box(i%2?0x9db3a5:0xb6c6b9,-4.31+i*.213,1.14,.13,.2,1.84,.212)
    for(const a of sides){
      const x=-4.23+a*1.31
      chair(x,-3.53,green,-a*Math.PI/2)
      for(const b of sides)box(0x89a7a1,x,.66,-3.53+b*.29,.59,.23,.093)
    }
    solid(oak,-4.23,-3.53,1.04,.75,.47)
    box(cream,-4.23,.564,-3.53,.31,.188,.16);box(cream,-4.23,.69,-3.53,.15,.084,.018)
    stacks(4.45,-7.28);table(4.03,-3.78,2.61);chair(4.13,-2.86);pc(4.5,-3.84)
    ctx.plant(-6.54,-6.34);ctx.plant(6.52,5.87)
  }else if(/会前|咨询|职涯/.test(room)){
    for(const s of sides)lounge(k,ctx,3.61*s,1.57)
    if(room==='会前休息区'){
      solid(green,0,-5.62,5.2,.86,1.01);placard(k,'会议签到',0,.61,-5.17,2.4,.425,green)
    }else{table(0,-5.04,3.61);pc(-.86,-5.04);chair(-.81,-4.12);stacks(4.89,-6.93)}
  }else if(roomType==='library'){
    for(let i=-2;i<=2;i++)stacks(2.77*i,-7.41)
    for(const s of sides)for(let j=0;j<3;j++){
      const x=(room.includes('阅览')?4.62:3.2)*s,z=-3.97+j*3
      table(x,z,3.62,1.01)
      for(const a of sides){
        const u=x+a*.93
        chair(u,z+.856);box(cream,u,.935,z,.43,.049,.309)
        ctx.seats.push({x:u,z:z+.856,id:`${s<0?'A':'B'}${j*2+(a===1?2:1)}`})
      }
    }
  }else if((roomType==='office'&&!room.includes('会议'))||/维修室/.test(room)){
    guidePos.splice(0,2,-.78,1.21)
    const network=/网络|维修/.test(room),counter=/财务|学生|保卫/.test(room)
    if(network)for(let i=-3;i<=3;i++){
      const x=i*1.44
      solid(ink,x,-6.64,1.16,.91,2.45)
      for(let j=0;j<11;j++){
        box(0x677479,x,.235+j*.187,-6.167,1.017,.161,.041)
        for(let l=0;l<5;l++)box(l%3?0x7ed9aa:0xf0cb88,x-.38+l*.068,.24+j*.187,-6.14,.039,.04,.028)
      }
    }else{
      for(const s of sides)lockers(k,ctx,s*4.01,-6.94,9)
      const departments={'综合办':'校园导览','教学办':'教学安排','学生办':'学生事务','总务办':'后勤服务','保卫办':'校园安全','财务办':'业务办理'}
      display(k,ctx,0,-7.146,room==='教学办'?'spring':room==='保卫办'?'gate':'aerial',departments[room]??'校园风貌')
    }
    if(counter){solid(green,0,-.66,8.77,.97,1.04);placard(k,room+' · 办事窗口',0,.61,-.159,3.24,.43,green)}
    for(const s of sides)for(const z of counter?[-3.76]:[-3.62,1.65]){
      const x=s*(2.92+(seed%3)*.572)
      table(x,z,3.48,1.21);pc(x-.74,z);chair(x-.74,z+.98,hues[seed%6])
      for(let j=0;j<5;j++)box(hues[(seed+j)%6],x+.67+j*.123,1.104,z-.138,.113,.381,.324)
    }
  }else{
    const meeting=/会议|研讨|讨论|交流/.test(room)
    if(room==='活动室')piano(k,ctx,0,-6.56)
    else{
      box(ink,0,2.37,-7.63,6.61,2.93,.172);box(0xd4e7e7,0,2.37,-7.521,6.4,2.74,.067)
      placard(k,room,0,2.46,-7.468,4.4,.789,hues[seed%6])
    }
    if(meeting){
      const n=room.includes('会议')?6:4
      table(0,-1.23,n*1.25,1.86)
      for(const s of sides)for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*1.18
        chair(x,-1.23+s*1.36,ctx.trim,s===1?0:Math.PI)
        box(cream,x,.932,-1.23+s*.49,.246,.041,.3);cyl(ink,x+.32,1.02,-1.23+s*.49,.062,.218)
      }
      guidePos.splice(0,2,-1.45,2.12)
    }else for(const s of sides)for(const z of [-2.85,1.46]){
      table(s*3.88,z,3.52,1.37)
      for(const u of sides){chair(s*3.88+u*.86,z+1.066);pc(s*3.88+u*.86,z)}
    }
    if(room==='教学技能培训室'){
      solid(oak,-2.32,-5.73,1.43,.76,1.09)
      for(const s of sides)k.beam(ink,[-2.32+s*.411,1.09,-5.71],[-2.32+s*.284,1.421,-5.82],.022)
    }
  }
}

export function sportRoom(k,ctx){
  const {box,cyl,orb,wall,sign}=k,{room,site,solid,windowPane,locations,width,depth,guidePos}=ctx
  if(room==='主球场'){
    for(const s of sides){
      for(let j=-3;j<=3;j++)wall(s*(width-.38),j*(depth-2)/3,.49,.55,9.06)
      for(const a of sides)for(let j=-2;j<=2;j++)locations.push({kind:'seat',label:'场边长凳',x:s*6.7+j,y:.51,z:a*9.75,yaw:a>0?0:Math.PI})
      locations.push({kind:'basketball',label:'罚球练习',x:s*7.9,y:0,z:0,yaw:s*Math.PI/2})
    }
    return
  }
  for(const s of sides)windowPane(s*(width-.2),2.51,0,11.74,2.31,-s*Math.PI/2)
  if(room==='社团活动室'){
    piano(k,ctx,0, -5.93)
    for(const s of sides)for(const z of [-2,1.5])for(const a of sides){
      const x=s*width*.5+a*.63
      locations.push({kind:'seat',label:'社团座位',x,y:.56,z:z+.96,yaw:0})
      box(hues[site.id===7?1:2],x,.85,z,.27,.03,.37);box(cream,x,.869,z,.245,.015,.352)
      for(let j=0;j<4;j++)box(ink,x,.88,z-.12+j*.06,.181,.01,.009)
    }
  }else if(room==='羽毛球室'){
    guidePos.splice(0,2,0,2.58)
    for(const s of sides){
      const x=s*4.22
      box(0x297464,x,.008,0,6.54,.016,13.97,null,false)
      for(const a of sides){
        for(const n of [2.59,3.05])box(cream,x+a*n,.019,0,.041,.006,13.4,null,false)
        for(const n of [1.98,5.94,6.7])box(cream,x,.019,a*n,6.141,.006,.041,null,false)
        box(cream,x,.019,a*4.34,.042,.006,4.72,null,false)
        cyl(ink,x+a*3.09,.78,0,.044,1.56);cyl(ink,x+a*3.09,.064,0,.155,.128)
      }
      wall(x,0,6.42,.119,1.56)
      for(let j=-64;j<=64;j++)box(ink,x+j*.048,1.16,0,.006,.77,.007,null,false)
      for(let j=0;j<=15;j++)box(ink,x,.78+j*.05,0,6.15,.006,.006,null,false)
      box(cream,x,1.54,0,6.23,.055,.035)
      placard(k,s<0?'01':'02',x,2.71,-9.813,.91,.71,green)
      locations.push({kind:'badminton',label:`羽毛球 · ${s<0?1:2} 号场`,x,y:0,z:4.65,yaw:0})
      solid(ink,s*8.71,3.46,.62,4.65,.419)
      for(let j=-2;j<=2;j++){
        box(oak,s*8.71,.459,3.46+j*.911,.648,.083,.897)
        locations.push({kind:'seat',label:'场边长凳',x:s*8.71,y:.5,z:3.46+j*.911,yaw:-s*Math.PI/2})
      }
      for(let j=-3;j<=3;j++){
        const z=j*2.817
        box(ink,s*4.22,7.415,z,6.841,.147,.14)
        for(const a of sides){
          const u=s*4.22+a*2.36
          cyl(steel,u,7.656,z,.023,.551);box(cream,u,7.26,z,1.68,.116,.29)
        }
      }
    }
  }else if(room==='器材室'){
    for(const s of sides)for(const z of [-5,-1,3]){
      const x=s*4.25
      wall(x,z,4.49,.88,1.83)
      for(const a of sides)for(const b of sides)box(ink,x+a*2.16,.913,z+b*.354,.057,1.826,.057)
      for(let j=0;j<3;j++){
        box(steel,x,.227+j*.56,z,4.46,.063,.815)
        for(let i=-6;i<=6;i++)orb([0xcf692b,cream,0x448a92][j],x+i*.31,.402+j*.56,z,.144,.144,.144)
      }
    }
  }else{
    const service=room==='服务台'
    for(const s of sides){
      lockers(k,ctx,s*3.5,-6.92,10)
      for(const z of service?[3.3]:[-2.91,.35,3.61]){
        solid(oak,s*4.7,z,3.61,.63,.462)
        for(const u of [-1,0,1])locations.push({kind:'seat',label:'休息',x:s*4.7+u,y:.462,z,yaw:0})
      }
      if(site.id===38){
        const ring=k.mesh(new T.TorusGeometry(.37,.092,12,36),new T.MeshStandardMaterial({color:0xed602f}),s*6.78,1.46,-6.77)
        ring.name='Pool rescue buoy'
        for(const a of sides)box(cream,s*6.78+a*.37,1.46,-6.77,.192,.122,.192)
      }
    }
    if(service){solid(green,0,-3.81,5,.96,1.032);placard(k,'泳池服务台',0,.64,-3.31,2.62,.43,green);ctx.pc(-1.25,-3.87)}
    if(room==='更衣室')for(const x of [-4.7,4.7])lockers(k,ctx,x,6.82,8)
  }
}
