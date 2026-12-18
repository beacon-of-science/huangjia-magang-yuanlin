import * as T from 'three'
import {paint} from '../../shared/utils/draw.js'

const timber=0x95623e,oak=0xd6a776,iron=0x364442,green=0x28665d,ivory=0xeee9d9

export function studySeats(room){
  const seats=[]
  if(room==='单人学习舱'){
    for(let j=0;j<3;j++)for(let i=0;i<6;i++)seats.push({x:(i-2.5)*3.22,z:4.88-j*5.76,id:'P'+String(j*6+i+1).padStart(2,'0')})
  }else if(/^研讨室 [1-7]$/.test(room)){
    for(let i=0;i<4;i++)seats.push({x:(i-1.5)*1.34,z:1.28,id:`R${room.at(-1)}-${i+1}`})
  }else if(['自习室','二楼电子阅览区','医学书库','三楼中文社科书库','四楼赠书专区','典藏书库','环形阅览室'].includes(room)){
    for(let j=0;j<4;j++)for(let i=0;i<6;i++)seats.push({x:(i<3?-3.42:3.42)+(i%3-1)*1.36,z:5.028-j*3.35,id:String.fromCharCode(65+j)+String(i+1).padStart(2,'0')})
  }
  return seats
}

function openBook(k,x,z){
  k.box(0x36534c,x,.794,z,.47,.028,.32)
  for(const s of [-1,1]){
    k.box(ivory,x+s*.111,.819,z,.22,.029,.304,[0,0,s*.057])
    for(let l=0;l<8;l++)k.box(l?0x81786b:0x9c5236,x+s*.113,.836,z-.112+l*.028,l===7?.107:.17,.002,l?.0029:.006,[0,0,s*.057])
  }
}

export function libraryRoom(k,{room,letters,width,depth,doors,seats,windowPane,portal,plant,pc,stacks,solid}){
  const {box,cyl,wall,sign}=k
  const lobby=!room,help=room==='借阅服务台',digital=room==='二楼电子阅览区'
  seats.push(...studySeats(room))
  const signboard=paint(1024,172,(c,w,h)=>{
    c.fillStyle='#194e48';c.fillRect(0,0,w,h)
    c.fillStyle='#fff9de';c.textAlign='center';c.font='bold 81px KaiTi,serif'
    c.fillText(room||'顺德校区图书馆',w/2,96,w-90)
    c.fillStyle='#d7c698';c.font='24px Georgia,serif';c.fillText('SOUTHERN MEDICAL UNIVERSITY LIBRARY',w/2,142)
  })
  k.mesh(new T.PlaneGeometry(5.53,.93),new T.MeshLambertMaterial({map:signboard,emissiveMap:signboard,emissive:0xffffff,emissiveIntensity:.21}),0,3.94,-depth+.61,false).name='Library wayfinding'
  for(const s of [-1,1]){
    windowPane(s*(width-.21),2.44,0,15.8,2.65,-s*Math.PI/2)
    box(timber,s*(width-.32),1,0,.51,.115,16.18)
    for(let j=-3;j<=3;j++){
      box(0xe0d8c7,s*(width-.42),2.27,j*2.54,.64,4.55,.26)
      box(timber,s*(width-.76),2.31,j*2.54,.1,4.57,.21)
    }
    for(const z of [-8.53,8.57])plant(s*9.9,z)
    for(const x of [2.7,6.65,9.8]){
      box(timber,s*x,4.39,0,.108,.21,19.9)
      for(let j=-2;j<=2;j++){
        box(iron,s*x,4.16,j*3.92,.29,.078,2.87)
        box(0xffffed,s*x,4.1,j*3.92,.25,.033,2.82)
      }
    }
    box(green,s*1.18,.008,0,.076,.014,19.82,null,false)
    box(timber,s*1.31,.008,0,.04,.015,19.82,null,false)
  }
  if(lobby||help){
    const x=lobby?-6.18:-2.5
    solid(timber,x,-.56,6.54,1.21,1.05);box(ivory,x,1.08,-.56,6.68,.1,1.34)
    for(let i=-24;i<=24;i++)box(0xb47745,x+i*.128,.52,.06,.069,.97,.068)
    sign('借阅服务台',x,.66,.123,2.71,.57)
    for(const u of [-1.95,1.78]){box(iron,x+u,1.41,-.49,.68,.44,.076);box(iron,x+u,1.24,-.5,.09,.32,.09)}
    for(const u of [4.41,5.9]){
      solid(0xced6d0,u,-.22,.96,.83,1.21);box(iron,u,1.58,-.42,.94,.78,.21)
      box(0x80bab9,u,1.59,-.304,.83,.63,.043);box(green,u,.8,.208,.69,.11,.035)
      if(lobby){
        for(let i=0;i<6;i++)for(let j=0;j<4;j++)box((i*5+j*7)%3?0xdef0dc:0x267460,u+(i-2.5)*.109,1.45+j*.093,-.271,.079,.069,.012)
        box(0x184c54,u,1.83,-.27,.72,.064,.012)
      }else{
        for(let j=0;j<4;j++)box([0xb75c44,0x294c4e,0xf1d5a4,0x40768b][j],u-.077,1.227+.046*j,-.042,.34,.045,.27,[0,j*.09,0])
      }
      sign(lobby?'自助选座':'自助借还',u,2.16,-.28,1.37,.36,0,true)
      if(lobby)doors.push({x:u,z:.33,selectSeat:true})
    }
    if(lobby){
      for(let i=0;i<8;i++)for(let j=0;j<4;j++){
        const z=-.28+i*.497,y=.39+.462*j
        box(iron,10.21,y,z,.63,.464,.497);box((i+j)%2?0xe6e2d8:0xd3ddd7,9.875,y,z,.049,.431,.465)
        box(green,9.842,y+.073,z+.151,.033,.104,.051)
        box(0x5e6c70,9.841,y+.16,z-.105,.033,.045,.159)
      }
      wall(10.21,1.46,.79,4,2.13)
      sign('存包柜',9.81,2.41,1.45,2.44,.47,-Math.PI/2)
      letters.forEach((name,i)=>{
        const u=i<5?(i-2)*3.94:[-7.82,-3.88,6.27][i-5],z=i<5?-depth+.24:depth-.24
        portal(u,z,name,i<5?0:Math.PI);doors.push({name,x:u,z})
      })
      for(const s of [-1,1]){
        for(const x of (s<0?[.65,1.89,3.13,4.37]:[.65,1.89,3.13,4.37,5.61])){
          solid(0x869d99,s*x,3.48,.21,1.27,.93)
          box(0x224e4d,s*x,.96,3.48,.23,.1,1.32)
          box(0x75b0b1,s*x,.72,3.47,.059,1.26,.65)
          box(0x183a39,s*x,1.06,3.91,.21,.107,.28)
          box(0x83d99a,s*x,1.122,3.91,.135,.024,.175)
        }
        solid(0x364e4c,s*9.18,-3.12,1.68,1.59,2.44)
        box(0x658d93,s*9.18,1.14,-2.31,1.46,2.11,.045)
        box(timber,s*9.18,1.24,-2.268,.05,2.12,.051)
        sign('朗读亭',s*9.18,2.29,-2.238,1.46,.32,0,true)
        for(const z of [-5.74,4.15]){cyl(ivory,s*7.65,2.29,z,.42,4.58);cyl(timber,s*7.65,.51,z,.49,1.01);wall(s*7.65,z,.91,.91,4.6)}
        box(timber,s*1.73,3.92,1.57,.044,1.14,.044)
      }
      sign('自习室  ↑',0,3.39,1.57,3.72,.62)
      solid(0x617576,8.6,6.87,.85,.8,1.74)
      box(0xafe1e9,8.6,1.34,7.29,.62,.54,.064)
      sign('自助证明打印',8.6,1.95,7.31,1.81,.34,0,true)
    }else{
      for(let i=-3;i<=3;i++)stacks(i*2.72,-9.52)
      portal(0,-9.03,'自习室');doors.push({x:0,z:-9.03,name:'自习室'})
    }
    return
  }
  if(room==='单人学习舱'){
    const glazing=new T.MeshStandardMaterial({color:0x9bcacc,roughness:.27,transparent:true,opacity:.21,side:T.DoubleSide,depthWrite:false})
    const fabric=paint(768,512,(c,w,h)=>{
      const light=c.createLinearGradient(0,0,0,h)
      light.addColorStop(0,'#fff5dc');light.addColorStop(.45,'#b4b8ae');light.addColorStop(1,'#696d62')
      c.fillStyle=light;c.fillRect(0,0,w,h)
      c.fillStyle='#263c432d'
      for(let y=0;y<h;y+=6)for(let x=0;x<w;x+=6)c.fillRect(x+(y%12?0:3),y,1.86,1.86)
      c.fillStyle='#39463c80';for(let i=1;i<4;i++)c.fillRect(i*w/4,0,2,h)
    })
    const liner=new T.MeshStandardMaterial({map:fabric,roughness:.95})
    for(const {x,z,id} of seats){
      const shade=0xeab737
      box(shade,x,1.21,z-1.37,2.39,2.42,.12);wall(x,z-1.37,2.39,.12,2.42)
      k.mesh(new T.PlaneGeometry(2.16,1.58),liner,x,1.54,z-1.30,false)
      box(0x444c4b,x,1.049,z-1.28,1.89,.075,.056)
      box(ivory,x+.55,1.208,z-1.265,.17,.12,.05)
      for(const u of [.513,.587])box(iron,x+u,1.21,z-1.236,.012,.034,.009)
      box(iron,x-.73,1.19,z-1.24,.31,.15,.059)
      box(0x95d3cd,x-.73,1.19,z-1.203,.24,.085,.017)
      cyl(0xeeebdc,x+.51,.889,z-.93,.062,.207)
      for(let i=0;i<5;i++)cyl([0x694333,0x21394c,0xbd462d][i%3],x+.47+.018*i,1.008,z-.93,.008,.203,[0,0,(i-2)*-.082])
      for(let i=0;i<3;i++)box([0x487576,0xc89752,0x9e5546][i],x-.62,.825+i*.071,z-.88,.26,.068,.36,[0,i*.14,0])
      box(ivory,x,2.39,z-.26,2.42,.13,2.33);box(0xfff2ca,x,2.31,z-.63,1.56,.045,.18)
      for(const s of [-1,1]){
        box(shade,x+1.13*s,1.17,z-.26,.118,2.33,2.27);wall(x+1.13*s,z-.26,.118,2.33,2.27)
        box(shade,x+1.13*s,1.2,z+.86,.13,2.38,.09)
        box(iron,x+.55*s,1.2,z+.86,.053,2.39,.062)
        k.mesh(new T.PlaneGeometry(.57,2.17),glazing,x+s*.838,1.17,z+.87,false)
        wall(x+s*.838,z+.87,.57,.046,2.17)
      }
      box(oak,x,.735,z-.86,2.17,.092,.84);wall(x,z-.86,2.17,.84,.78);openBook(k,x,z-.69)
      box(iron,x,.446,z,.51,.068,.48);box(iron,x,.7,z+.21,.51,.53,.061);cyl(iron,x,.21,z,.064,.4)
      sign(id,x,2.22,z+.915,.66,.27,0,true)
    }
    return
  }
  if(room==='研讨室'){
    for(let i=0;i<7;i++){
      const x=(i-3)*3.01,z=-depth+.24,name=`研讨室 ${i+1}`
      portal(x,z,name);doors.push({x,z,name})
      box(timber,x,2.31,-8.91,2.98,.15,1.79)
      box(0xf4e8cf,x,2.21,-8.17,1.86,.039,.079)
    }
    for(const s of [-1,1])for(const z of [-3.4,2.45]){
      solid(green,6.7*s,z,4.1,1.09,.47);box(0x4c877d,6.7*s,.77,z+.48,4.1,.72,.19)
      plant(9.32*s,z)
    }
    return
  }
  if(room.startsWith('研讨室 ')){
    solid(0xf2ebdd,0,-5.8,16.8,.26,4.55)
    box(iron,0,2.31,-5.61,5.6,2.87,.16);box(0xf2f0df,0,2.31,-5.51,5.42,2.68,.08)
    sign(room,0,3.99,-5.48,3,.52)
    box(oak,0,.73,.28,5.88,.1,1.53);wall(0,.28,5.88,1.53,.78)
    for(const {x,z} of seats){
      box(green,x,.44,z,.51,.06,.48);box(green,x,.71,z+.23,.51,.52,.06);cyl(iron,x,.217,z,.061,.434)
      wall(x,z,.51,.48,.9);openBook(k,x,z-.62)
      box(timber,x,.37,.28,.14,.74,.94)
    }
    return
  }
  if(digital){
    // The 2025 library guide locates a multifunction printer on each side of the stairs.
    for(let i=0;i<12;i++)box(0xbcb7a9,0,.077*(i+1),-6.61-i*.281,2.76,.154*(i+1),.286)
    wall(0,-8.19,2.76,3.42,2.04);doors.push({x:0,z:-6.56,exit:true})
    sign('2F  电子阅览区',0,2.79,-9.47,4.38,.73)
    for(const s of [-1,1]){
      const x=s*2.54
      k.beam(iron,[s*1.35,1,-6.51],[s*1.35,2.79,-9.7],.041)
      for(let j=0;j<6;j++)cyl(iron,s*1.35,.56+.308*j,-6.61-.562*j,.029,.9)
      solid(0xe1e1db,x,-7.43,.89,.83,1.1)
      for(const y of [.17,.39,.61])box(0x9ba7a8,x,y,-7.008,.71,.038,.024)
      box(iron,x,.87,-7.008,.75,.19,.024);box(iron,x,1.14,-7.4,.97,.1,.92)
      box(ivory,x,1.25,-7.46,.96,.12,.76);box(0x246175,x+.18,1.22,-6.93,.27,.15,.11,[-.34,0,0])
      sign('打印 · 复印 · 扫描',x,1.74,-7.67,1.86,.32,0,true)
      stacks(s*6.93,-9.41)
    }
  }else for(let j=-3;j<=3;j++)stacks(j*2.74,-9.45)
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const z=4.18-3.35*j,x=s*3.42
      box(oak,x,.734,z,4.18,.092,1.15);wall(x,z,4.18,1.15,.783)
      for(const side of [-1,1]){
        box(timber,x+side*1.95,.35,z,.095,.7,1.022)
        box(iron,x+side*1.95,.043,z,.139,.086,1.097)
      }
      box(green,x,1.01,z-.49,4.14,.46,.048)
      for(let i=-1;i<=1;i++){
        const {x:u,z:v}=seats[j*6+(s<0?1:4)+i]
        box(0xf2ead6,u+.43,.917,z-.449,.237,.128,.048)
        for(const a of [-1,1])for(const b of [-1,1])box(iron,u+.43+a*.061+b*.018,.929,z-.419,.011,.039,.018)
        box(0x275e58,u,.439,v,.48,.066,.49);wall(u,v,.48,.49,.91)
        box(timber,u,.786,v+.253,.48,.282,.047,[.085,0,0])
        for(const q of [-1,1]){
          box(iron,u+q*.2,.228,v-.17,.032,.455,.032)
          box(iron,u+q*.2,.437,v+.212,.032,.866,.035,[.066,0,0])
        }
        if(digital){pc(u,z-.17);box(iron,u,.86,z-.16,.099,.21,.08)}
        else{
          openBook(k,u,z+.196)
          box(timber,u-.48,.821,z-.28,.168,.082,.135)
          cyl(iron,u-.48,1.04,z-.28,.016,.41)
          box(iron,u-.32,1.247,z-.28,.4,.041,.073)
          box(0xffefb6,u-.32,1.217,z-.28,.37,.018,.052)
        }
        if(i<1)box(0x93aea1,u+.68,.984,z-.061,.026,.414,.826)
      }
      if(room.includes('书库'))stacks(s*8.07,z-.8)
      else if(room==='四楼赠书专区'){
        stacks(s*8.07,z-.8)
        sign(['毕业生赠书','人文社科','文学作品','医学读物'][j],s*8.07,2.78,z-.54,2.57,.38,0,true)
      }
      else{
        solid(0x997149,s*8.48,z,2.5,.66,.75)
        for(let n=0;n<10;n++)box([0x59888b,0xaa6e4b,0x7d9169][n%3],s*8.48+(n-5)*.18,.927,z,.138,.35,.28)
      }
    }
  }
}
