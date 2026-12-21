import * as T from 'three'
import {paint} from '../../shared/utils/draw.js'

const steel=0x424e52,ink=0x212d33,ivory=0xeceae1,aluminium=0xb6c0bf,teal=0x266862
const walnut=0x803d2d,veneer=0xa2563f,oak=0xdca571,brass=0xcbab76,sides=[-1,1]

// Keep interactive objects out of GLB userData. The shell disposes them with the scene.
const rooms=new WeakMap()
export const classroomState=inside=>rooms.get(inside?.scene)

// Teaching-sources.md documents the room names. Except for the 4102 photo, furniture,
// seat counts, room variants, fixtures and equipment positions are reconstructions.
export function teachingInterior(k,ctx){
  const {site,room,floor,width,depth,ceiling,windowPane,solid,plant,seats=[],locations=[],controls=[],updates=[]}=ctx
  if(!room||/办公/.test(room))return false
  if(site&&/舞房/.test(room)&&(site.id!==3||floor!==1))return false
  const qiushi=site?.type==='lab'
  const staff=site&&/教室管理中心|教师休息室/.test(room)
  const study=site&&/自习室|讨论室/.test(room)
  if(!staff&&/管理中心|教室管理|管理室/.test(room))return false
  const type=/舞蹈|舞房|形体室/.test(room)?'dance':staff?'staff':
    qiushi&&/展室|资料室|工坊|维修室|电子项目室/.test(room)?'project':
    study?'lecture':/计算机|机房|数字语音|分析室|多媒体制作/.test(room)?'computer':
    /局解|系解|解剖/.test(room)?'anatomy':/实验室|示教室/.test(room)?'lab':/教室/.test(room)?'lecture':null
  if(!type)return false

  const lecture=type==='lecture',dance=type==='dance'
  const cloth=lecture?[0xa5b499,0xc0c9a9]:dance?[0xcb9394,0xe1b1af]:[0x85a7b5,0xa5c3c9]
  const state=fixtures(k,width,depth,ceiling,controls,updates)
  state.seats=seats
  for(const s of sides){
    const high=lecture&&s>0,span=(depth-2.1)/2
    for(let i=0;i<4;i++){
      const z=(i-1.5)*span,x=s*(width-.21)
      windowPane(x,high?3.64:2.45,z,span-.42,high?.99:2.7,-s*Math.PI/2)
      k.box(high?walnut:ivory,s*(width-.27),high?3.1:1.055,z,.32,.085,span-.28)
      if(!high){
        k.box(aluminium,s*(width-.35),3.98,z,.07,.07,span)
        for(const end of sides)for(let j=0;j<6;j++){
          k.box(cloth[j%2],s*(width-.35-.058*(j%2)),2.42,z+end*(span/2-.07-j*.115),.09,3.06,.123)
        }
      }
    }
  }
  if(dance){
    // Let the shared room menu expose the existing free dance action.
    studio(k,width,depth,solid)
  }
  else if(staff)staffRoom(k,room,depth,solid,qiushi?ctx:null)
  else if(type==='project')projectRoom(k,ctx,state)
  else{
    if(type==='anatomy')gallery(k,depth,solid)
    else teachingWall(k,depth,ceiling,lecture,solid,state,qiushi?room.replace(/^\dF /,''):'')
    if(lecture){
      if(qiushi&&study)studyGroups(k,ctx)
      else if(study||/^(1203|2202|4101|5202) /.test(room))flatRows(k,seats,room)
      else lectureRows(k,width,depth,ceiling,seats)
    }else if(type==='computer')computerRows(k,width,/数字语音/.test(room),seats,qiushi&&/3F 计算机|项目室|分析室/.test(room))
    else{
      const anatomy=type==='anatomy'
      if(/中医|临床/.test(room))wards(k,/中医/.test(room))
      else islands(k,width,anatomy,room,locations)
      labStorage(k,room,depth,solid)
      if(anatomy||/临床|中医|机能|形态/.test(room)){
        if(!anatomy)skeleton(k,-3.03,depth-1.52)
        for(const s of (anatomy?sides:[-1])){
          state.actions.push({x:s*3.03,z:anatomy?7.24:depth-1.52,radius:2.4,label:'观察骨骼模型',tab:'model'})
          if(anatomy)state.actions.push({x:s*3.03,z:1.54-depth,radius:2.4,label:'观察骨骼模型',tab:'model'})
        }
      }
    }
  }
  if(!dance)rooms.set(state.clock.parent,state)
  if(seats.length){
    seats.sort((a,b)=>a.z-b.z||a.x-b.x)
    state.actions.push({x:-2.65,z:depth-.65,radius:2.1,label:'教室选座',tab:'seats'})
    k.sign('自助选座',-2.65,1.7,depth-.25,1.48,.45,Math.PI,true)
  }
  for(const s of sides)plant(s*(width-1.01),depth-1.14)
  return true
}

function addSeat(seats,row,column,x,y,z){
  const id=String.fromCharCode(65+row)+String(column+1).padStart(2,'0')
  seats.push({id,x,y,z,exitX:Math.sign(x)*.86,exitZ:z})
}

function control(controls,id,label,apply){
  const item={id,label,active:true,get value(){return item.active},set(value){
    item.active=!!value;apply?.(item.active)
    return label+(item.active?'已开启':'已关闭')
  },toggle(){return item.set(!item.active)}}
  controls.push(item)
  return item
}

function fixtures(k,width,depth,ceiling,controls,updates){
  const {box,cyl,mesh}=k
  const actions=[{x:2.17,z:depth-.5,radius:1.75,label:'室内设备',tab:'room'}]
  const state={actions,boards:[],controls}
  box(ivory,2.17,1.36,depth-.22,.47,.58,.09)
  for(let i=0;i<3;i++)box(steel,2.17,1.22+i*.14,depth-.28,.34,.086,.035)
  for(const s of sides)for(let i=-2;i<=2;i++){
    box(ivory,s*(width-.18),.48,i*4,.06,.18,.31)
    for(const j of sides)box(steel,s*(width-.22),.48,i*4+j*.05,.01,.061,.017)
  }
  const clock=paint(256,256,c=>{
    c.fillStyle='#fffbed';c.fillRect(0,0,256,256);c.translate(128,128)
    c.fillStyle='#203538';c.textAlign='center';c.font='bold 32px sans-serif'
    for(let i=1;i<=12;i++)c.fillText(i,98*Math.sin(i*Math.PI/6),10-98*Math.cos(i*Math.PI/6))
  })
  const z=.34-depth,x=7.97,y=ceiling-.78
  cyl(steel,x,y,z,.389,.094,[Math.PI/2,0,0])
  const face=mesh(new T.CircleGeometry(.35,40),new T.MeshBasicMaterial({map:clock}),x,y,z+.05,false)
  face.name='Classroom clock';state.clock=face
  const hands=[.177,.263].map((h,i)=>mesh(new T.BoxGeometry(.018,h,.01).translate(0,h/2,0),new T.MeshBasicMaterial({color:i?walnut:ink}),x,y,z+.064+.012*i,false))
  const fans=[]
  const blade=new T.BoxGeometry(.97,.05,.132),material=new T.MeshLambertMaterial({color:0x768989})
  for(const s of sides)for(const p of [-5.7,5.7]){
    const u=s*3.48,h=ceiling-.69
    cyl(steel,u,ceiling-.35,p,.033,.61);cyl(ivory,u,h,p,.155,.21)
    const rotor=mesh(blade,material,u,h,p,false)
    rotor.name='Ceiling fan';rotor.scale.x=2
    const cross=mesh(blade,material,u,h,p,false)
    cross.scale.x=2;cross.rotation.y=Math.PI/2
    fans.push(rotor,cross)
  }
  const fan=control(controls,'fan','吊扇')
  let speed=4
  updates.push((t,dt,{hour=12})=>{
    hands[0].rotation.z=-hour*Math.PI/6;hands[1].rotation.z=-hour*2*Math.PI
    speed=T.MathUtils.damp(speed,fan.active?4:0,3,dt)
    for(const blade of fans)blade.rotation.y+=speed*dt
  })
  return state
}

// Front and rear views of Chunhua 4102: https://www.smu.edu.cn/info/1140/55829.htm
function teachingWall(k,depth,ceiling,lecture,solid,state,subject){
  const {box,cyl,beam}=k,z=-depth+.24,w=lecture?6.42:4.96,h=lecture?2.88:2.52,y=lecture?2.025:2.23
  box(steel,0,y,z,w*2+.24,h+.17,.13)
  box(0x204a40,0,y,z+.08,w,h,.05)
  box(ivory,0,y+h/2+.075,z+.17,w+.13,.14,.2)
  state.screen=k.mesh(new T.BoxGeometry(w,h,.035),new T.MeshLambertMaterial({color:0xf6f5ec}),0,y,z+.132,false)
  state.screen.name='Projection canvas'
  for(const s of sides){
    const x=s*(w*.75+.055)
    box(brass,x,y,z+.096,w/2+.08,h+.11,.08)
    const map=paint(768,704,(c,W,H)=>{
      c.fillStyle='#214e42';c.fillRect(0,0,W,H)
      if(s>0)return
      c.fillStyle='#ffffff68';c.font='44px KaiTi,serif'
      c.fillText(subject||'人体解剖学   /   运动系统',58,90,648)
      c.font='36px KaiTi,serif';c.fillText(subject?'本周课题    /    小组记录':'骨   +   骨连结   +   骨骼肌',68,180)
      c.strokeStyle='#ffdb8380';c.lineWidth=4;c.beginPath();c.moveTo(58,109);c.lineTo(505,103);c.stroke()
    },true)
    const board=k.mesh(new T.PlaneGeometry(w/2-.025,h-.042),new T.MeshLambertMaterial({map}),x,y,z+.17,false)
    board.name=s<0?'Left chalkboard':'Right chalkboard';state.boards.push(map)
    state.actions.push({x,z:z+.75,radius:1.7,label:s<0?'左侧黑板':'右侧黑板',tab:'board',side:s<0?0:1})
    box(aluminium,x,y-.05-h/2,z+.21,w/2+.1,.065,.23)
    box(0x9f704c,x+.62,y+.02-h/2,z+.22,.26,.08,.12)
    for(let j=0;j<4;j++)cyl([0xf1c74b,0xd16a4b,0x65a395,ivory][j],x-.85+j*.117,y+.13-h/2,z+.184,.049,.032,[Math.PI/2,0,0])
    box(0xd2d3c8,s*(w+.63),3.5,z+.13,.45,.74,.36)
    box(steel,s*(w+.63),3.5,z+.32,.36,.62,.025)
  }
  const map=paint(1024,420,(c,W,H)=>{
    c.fillStyle='#daeff1';c.fillRect(0,0,W,H)
    for(let i=0;i<3;i++){
      c.fillStyle=['#b1d9db','#86c1be','#479692'][i];c.beginPath();c.moveTo(0,H)
      c.bezierCurveTo(0,215+i*63,510,500-i*56,W,245+i*62);c.lineTo(W,H);c.fill()
    }
    c.textAlign='center';c.fillStyle='#1b5556';c.font='bold 88px KaiTi,serif'
    c.fillText('南方医科大学',W/2,186);c.font='26px Georgia,serif';c.fillText('SOUTHERN MEDICAL UNIVERSITY',W/2,242)
  })
  state.slide=k.mesh(new T.PlaneGeometry(w-.22,(w-.22)*420/1024),new T.MeshBasicMaterial({map}),0,y,z+.156,false)
  state.slide.name='Teaching screen'
  const mount=ceiling-.95
  const lamp=k.mesh(new T.CircleGeometry(.069,18),new T.MeshBasicMaterial({color:0xfff4c3}),.21,mount,-3.845,false)
  lamp.rotation.y=Math.PI;lamp.name='Projector lamp'
  const projector=control(state.controls,'projector','投影仪',on=>{
    lamp.visible=on;state.slide.visible=on&&state.screen.visible
  })
  control(state.controls,'screen','投影幕布',down=>{
    state.screen.visible=down;state.slide.visible=down&&projector.active
  })
  cyl(steel,0,ceiling-.45,-3.5,.044,.77);box(ivory,0,mount,-3.5,.81,.23,.59)
  cyl(ink,.21,mount,-3.81,.088,.06,[Math.PI/2,0,0]);box(steel,-.19,mount,-3.8,.32,.095,.02)

  const x=-3.82,p=z+2.24,b=lecture?3.74:2.73
  state.actions.push({x,z:p+.6,radius:2.25,label:'多媒体讲台',tab:'room'})
  solid(0xc7c7b9,x,p,b,1.16,1.07)
  box(steel,x,.08,p,b+.08,.16,1.2);box(0xf2eedf,x,1.1,p,b+.15,.09,1.27)
  box(0x9b9f96,x,.68,p+.584,b-.15,.038,.025)
  for(let i=-10;i<=10;i++)box(steel,x+i*.048,.36,p+.585,.019,.15,.024)
  box(aluminium,x-.48,1.315,p+.05,.85,.43,.092,[-.21,0,0]);box(steel,x-.48,1.2,p+.05,.16,.2,.14)
  cyl(steel,x+.63,1.18,p,.108,.07);beam(ink,[x+.63,1.2,p],[x+.63,1.61,p-.12],.015)
  k.orb(0x923d37,x+.63,1.61,p-.12,.034,.044,.04)
}

function flatRows(k,seats,room){
  const {box,wall}=k,discussion=room.includes('讨论'),quiet=room.includes('自习')
  const count=discussion?3:quiet?4:6,rows=discussion?[-5.8,-1.8,3.3,7.3]:[-6,-3.6,-1.2,2.6,5,7.4]
  const stride=discussion?1.19:quiet?1.42:.96
  for(const [row,z] of rows.entries())for(const s of sides){
    const center=s*(discussion?4.14:4.62)
    if(discussion){
      box(0x63968b,center,.77,z-.51,count*stride,.09,1.77)
      wall(center,z-.51,count*stride,1.77,.81)
      box(ivory,center,.827,z-.77,1.17,.018,.56)
      for(let i=0;i<4;i++)box(teal,center,.84,z-.9+i*.08,.73,.005,.016)
    }
    for(let j=0;j<count;j++){
      const u=center+(j-(count-1)/2)*stride,p=z+.72
      addSeat(seats,row,j+(s>0?count:0),u,0,p)
      if(!discussion)box(quiet?oak:0xc9926c,u,.764,z,stride-.025,.078,.72)
      for(const a of sides){
        box(steel,u+a*stride*.42,.37,z,.047,.74,.52)
        box(steel,u+a*.21,.24,p,.045,.47,.404)
      }
      if(quiet){
        box(teal,u,1.04,z-.34,stride,.55,.04);box(teal,u-stride*.49,1.04,z,.04,.55,.71)
        box(ivory,u,1.19,z-.303,.72,.038,.049)
      }
      box(teal,u,.464,p,.52,.07,.433);box(teal,u,.703,p+.23,.52,.486,.054,[.11,0,0])
      wall(u,z+.32,stride-.025,1.39,quiet?1.32:.98)
    }
  }
}

function lectureRows(k,width,depth,ceiling,seats){
  const {box,wall}=k,span=width-3.6
  // Ceiling cassettes between the shell's light fixtures.
  for(const x of [-6.74,0,6.74])for(const z of [-7.8,0,7.8]){
    box(ivory,x,ceiling-.21,z,1.36,.27,1.36)
    box(steel,x,ceiling-.35,z,1.17,.035,1.17);box(0xcdd0c9,x,ceiling-.38,z,1.02,.043,1.02)
    for(let j=-4;j<=4;j++)box(0x9fa9a6,x,ceiling-.406,z+j*.094,.87,.017,.024)
  }
  for(const s of sides){
    const x=s*(1.55+span/2)
    box(walnut,s*1.43,.004,0,.057,.008,2*depth-.6,null,false)
    for(let row=0;row<10;row++){
      const z=(row<5?-7.25:2.42)+row%5*1.52,y=.085*row+.024
      // Only furniture sits on the risers. Both aisles and the transverse gap stay at y=0.
      box(0xb8aba1,x,y/2,z+.36,span+.06,y,1.49)
      box(brass,x,y-.009,z+1.103,span+.06,.018,.024)
      wall(x,z+.36,span+.06,1.49,y+1)
      box(walnut,x,y+.56,z-.18,span,.39,.052)
      box(steel,x,y+.36,z+.54,span-.14,.081,.08)
      for(let j=0;j<8;j++){
        const u=x+(j-3.5)*span/8
        addSeat(seats,row,j+(s>0?8:0),u,y,z+.565)
        box(j%2?0x914e38:0x994f3c,u,y+.777,z,span/8-.009,.062,.485)
        box(steel,u,y+.215,z+.21,.075,.43,.55)
        box(steel,u,y+.52,z,.064,.46,.084)
        box(steel,u,y+.598,z+.75,.061,.489,.067,[.12,0,0])
        box(veneer,u,y+.461,z+.565,.576,.068,.414)
        box(walnut,u,y+.789,z+.798,.584,.38,.064,[.12,0,0])
        box(veneer,u,y+.957,z+.82,.584,.055,.086,[.12,0,0])
        if((row*3+j+(s>0?2:0))%11===0){
          box(teal,u,y+.824,z,.37,.033,.288,[0,.14,0]);box(ivory,u,y+.848,z,.35,.018,.27,[0,.14,0])
        }
      }
    }
  }
}

function computerRows(k,width,voice,seats,grouped){
  const {box,wall,cyl,orb,beam}=k,span=grouped?(width-4.8)/2:width-3.7
  const columns=grouped?2:5
  const screen=paint(384,216,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,w,h)
    sky.addColorStop(0,'#105588');sky.addColorStop(1,'#48acb7');c.fillStyle=sky;c.fillRect(0,0,w,h)
    for(let i=0;i<3;i++){
      c.strokeStyle=['#5ec8d1','#a7edda','#78dbd5'][i];c.lineWidth=18-i*4;c.beginPath()
      c.moveTo(0,175-i*7);c.bezierCurveTo(192,200,205,52-i*23,w,89-i*21);c.stroke()
    }
    c.fillStyle='#163a52';c.fillRect(0,h-14,w,14);c.fillStyle='#e9f6ff'
    for(let i=0;i<4;i++)c.fillRect(12,14+i*29,13,13)
  })
  const panel=new T.PlaneGeometry(.639,.36),desktop=new T.MeshBasicMaterial({map:screen})
  for(const s of sides)for(const [row,z] of [-6.58,-3.92,-1.26,2.42,5.08,7.74].entries())for(const group of grouped?[0,1]:[0]){
    const x=s*(1.6+span/2+group*(span+1.1))
    box(ivory,x,.759,z,span,.071,.91);box(0x538198,x,.48,z-.36,span,.48,.063)
    wall(x,z,span,.91,1.46)
    for(let j=0;j<=columns;j++){
      const u=x+(j/columns-.5)*span
      box(0xbec8c7,u,.36,z,.063,.72,.8)
      if(voice)box(0x78a6b7,u,1.16,z-.05,.049,.73,.8)
      if(j===columns)break
      const p=u+span/(2*columns)
      box(ink,p,.818,z-.148,.33,.04,.22);box(steel,p,.975,z-.18,.085,.32,.062)
      box(ink,p,1.222,z-.16,.694,.418,.066)
      k.mesh(panel,desktop,p,1.225,z-.125,false).name='Workstation display'
      box(0x84daa4,p+.28,1.03,z-.124,.019,.008,.005)
      box(ink,p-.04,.814,z+.229,.506,.034,.186)
      for(let i=0;i<5;i++){
        box(0x596064,p-.089,.837,z+.159+i*.035,.377,.014,.026)
        box(0x596064,p+.156,.837,z+.159+i*.035,.079,.014,.026)
      }
      for(let i=-6;i<=6;i++)box(ink,p-.089+i*.027,.844,z+.229,.004,.003,.166)
      orb(ink,p+.326,.82,z+.22,.043,.032,.067)
      box(ink,p+.423,.497,z-.028,.192,.436,.433);box(steel,p+.423,.622,z+.192,.158,.046,.009)
      if(voice){
        for(const a of sides){
          orb(ink,p+.43+a*.088,.99,z-.12,.034,.069,.055)
          beam(ink,[p+.43+a*.09,.99,z-.12],[p+.43+a*.068,1.148,z-.12],.014)
        }
        box(ink,p+.43,1.146,z-.12,.143,.03,.031)
      }
      const chair=z+.84
      addSeat(seats,row,j+columns*(group+(s>0?(grouped?2:1):0)),p,0,chair)
      cyl(steel,p,.231,chair,.043,.433);cyl(steel,p,.052,chair,.232,.074)
      box(0x315c7b,p,.463,chair,.528,.093,.46);box(steel,p,.69,chair+.19,.085,.408,.04)
      box(0x386887,p,.817,chair+.218,.504,.357,.067,[.09,0,0]);wall(p,chair,.53,.548,1)
    }
  }
}

function notebook(k,x,z,color,angle=0){
  const rot=[0,angle,0]
  k.box(color,x,.929,z,.45,.034,.32,rot)
  k.box(ivory,x,.951,z,.43,.015,.3,rot)
  for(let i=-2;i<=2;i++)k.box(0x8da3aa,x,.96,z+i*.045,.26,.003,.008,rot)
  k.box(ink,x+.174,.967,z,.016,.016,.24,rot)
}

function studyGroups(k,ctx){
  const {room,seats,table,chair,seed}=ctx,{box,cyl}=k
  const quiet=room.includes('自习'),count=quiet?4:3
  // Window-side carrels and shared tables both leave the middle cross aisle open.
  for(const s of sides)for(const [row,z] of [-5.83,-2.23,3.22,6.82].entries()){
    const x=s*(quiet?5.17:4.36),w=quiet?5.72:4.1
    table(x,z,w,quiet?.85:1.38)
    if(quiet){
      box(teal,x,1.19,z-.4,w,.56,.05)
      for(let j=0;j<=count;j++)box(0x88aab1,x+w*(j/count-.5),1.19,z,.04,.56,.85)
    }else{
      box(0x446c77,x,.923,z-.32,1.94,.023,.46)
      for(let j=-2;j<=2;j++)box(j%2?oak:ivory,x+.35*j,.945,z-.32,.294,.017,.34,[0,j*.04,0])
      cyl(steel,x+1.64,1.024,z-.32,.083,.226)
    }
    for(let j=0;j<count;j++){
      const u=x+w*((j+.5)/count-.5),p=z+(quiet?.85:1.08)
      chair(u,p,quiet?0x51798b:teal)
      addSeat(seats,row,j+(s>0?count:0),u,0,p)
      if((row+j+seed+s)%3)notebook(k,u,z+.093,brass,(row-j)*.047)
      if(quiet){
        box(steel,u-.45,1.18,z-.29,.034,.54,.034)
        box(ivory,u-.25,1.445,z-.29,.42,.055,.065)
      }
    }
  }
}

function projectRoom(k,ctx,state){
  const {room,depth,table,chair,solid,stacks,seed,pc,seats}=ctx,{box,cyl,sign}=k
  const archive=room.endsWith('资料室'),exhibit=room.endsWith('展室'),drawing=room.includes('绘图')
  const title=room.replace(/^\dF /,''),tone=[teal,0x426987,0x915340][seed%3]
  sign(title,0,2.91,.31-depth,4.76,.69,0,true)
  for(const s of sides){
    const x=s*4.88
    if(archive){
      for(const a of sides)stacks(x+a*1.42,-depth+.69)
      for(const [row,z] of [-5.7,-2.2,3.15,6.9].entries()){
        table(x,z,4.61,1.09)
        for(const a of sides){
          const u=x+a*1.12
          chair(u,z+.94,tone)
          addSeat(seats,row,(s>0?2:0)+(a>0?1:0),u,0,z+.94)
          if(row===0)pc(u,z-.08)
          else notebook(k,u,z,tone,a*.14)
        }
        for(let j=0;j<=row;j++)box(j%2?teal:veneer,x,.948+j*.074,z,.56,.074,.36,[0,.1*j,0])
      }
    }else if(exhibit){
      const bones=/解剖|骨骼/.test(room),engineering=/仪器|科创/.test(room)
      if(bones){
        skeleton(k,x,-8.82)
        state.actions.push({x,z:-8.82,radius:2.4,label:'观察骨骼模型',tab:'model'})
      }else{
        solid(tone,x,-9.56,4.1,.36,3.02)
        sign(engineering?'学生设计':'主题作品',x,2.64,-9.34,2.15,.39,0,true)
        for(let i=-2;i<=2;i++){
          box(ivory,x+i*.71,1.62,-9.36,.6,1.07,.042)
          for(let j=0;j<4;j++)box(j%2?brass:teal,x+i*.71,1.33+j*.18,-9.33,.36-.03*j,.09,.027,[0,0,i*.23])
        }
      }
      for(const [i,z] of [-5.13,-1.45,3.75].entries()){
        const u=x+s*(i%2?.88:-.66)
        solid(tone,u,z,3.16,1.15,.89);box(oak,u,.921,z,3.27,.062,1.21)
        for(const a of sides){
          const v=u+a*.78
          if(engineering){
            cyl(steel,v,1.04,z,.32,.17);cyl(aluminium,v,1.32,z,.047,.46)
            for(let j=-2;j<=2;j++)box(j%2?teal:brass,v,1.53+j*.084,z,.76,.049,.24,[0,.4*j+i,0])
          }else{
            box(ink,v,1.27,z,.94,.68,.048,[-.23,0,0]);box(ivory,v,1.27,z+.03,.83,.57,.029,[-.23,0,0])
            for(let j=-2;j<=2;j++)k.orb(j%2?tone:brass,v+j*.121,1.27,z+.075,.061,.113+.091*Math.cos(i+j),.026,[-.23,0,j*.19])
          }
          box(ivory,v,.978,z+.43,.48,.053,.15)
        }
        k.wall(u,z,3.16,1.15,1.76)
      }
      solid(oak,x,7.17,3.16,.64,.49)
      for(let j=-1;j<=1;j++)ctx.locations.push({kind:'seat',label:'观展长凳',x:x+j,y:.49,z:7.17,yaw:0})
    }else{
      solid(steel,x,-9.97,4.83,.77,2.61)
      for(let j=-3;j<=3;j++)for(let a=0;a<4;a++){
        box(a%2?aluminium:tone,x+j*.66,.37+a*.615,-9.56,.62,.56,.089)
        box(ivory,x+j*.66,.42+a*.615,-9.496,.23,.085,.042)
      }
      for(const z of [-5.61,-1.72,3.52,7.41]){
        table(x,z,4.72,1.34)
        for(const a of sides){
          const u=x+a*1.12
          chair(u,z+1.09,tone)
          if(drawing){
            box(oak,u,1.07,z,.98,.068,.79,[-.31,0,0]);box(ivory,u,1.117,z,.84,.029,.66,[-.31,0,0])
            cyl(tone,u+.68,1.005,z,.09,.19)
            for(let j=-2;j<=2;j++)cyl(j%2?brass:ink,u+.026*j+.68,1.17,z,.012,.27,[0,0,j*.09])
          }else{
            box(tone,u,.939,z,.92,.054,.63);box(ink,u,1.07,z-.15,.61,.2,.29)
            for(let j=-2;j<=2;j++)box(j%2?aluminium:brass,u+j*.099,1.05,z+.15,.053,.06,.24)
            box(steel,u-.72,1.25,z-.47,.053,.68,.053);box(ivory,u-.54,1.59,z-.47,.41,.08,.13)
          }
        }
        notebook(k,x,z+.24,tone,.07)
      }
    }
  }
}

function staffRoom(k,room,depth,solid,ctx){
  const lounge=room.includes('休息'),{box,cyl,sign}=k
  const z=1-depth
  sign(lounge?'教师休息室':'教室管理中心',0,2.81,z,4.5,.75,0,true)
  for(const s of sides){
    const x=s*4.68
    solid(walnut,x,z,4.38,.65,2.76)
    for(let i=-2;i<=2;i++){
      const u=x+i*.842
      box(oak,u,1.36,z+.34,.81,2.61,.046)
      box(brass,u+.29,1.33,z+.39,.042,.41,.058)
      box(ivory,u,2.21,z+.38,.42,.15,.035)
    }
    for(const p of [-4.9,3.7]){
      if(lounge){
        solid(0x457572,x,p,3.77,.96,.46);box(teal,x,.73,p-.42,3.77,.62,.21)
        for(let i=-1;i<=1;i++)box(0x94b2a4,x+i*1.21,.51,p,1.18,.14,.76)
        solid(veneer,x,p+1.68,2.65,.82,.44)
        cyl(ivory,x,.551,p+1.68,.094,.22)
        if(ctx)for(const a of sides)ctx.locations.push({kind:'seat',label:'沙发',x:x+a*1.21,y:.58,z:p,yaw:Math.PI})
      }else{
        solid(0xa97752,x,p,4.87,1.24,.91);box(oak,x,.95,p,5,.09,1.32)
        for(const a of sides){
          box(steel,x+a,1.27,p,.07,.55,.17);box(ink,x+a,1.57,p,1.03,.66,.079)
          box(0x80b3c0,x+a,1.57,p+.047,.94,.567,.023)
          box(ink,x+a,1.02,p+.37,.65,.045,.24)
          if(ctx)ctx.chair(x+a,p+1.07,teal)
        }
        for(let j=0;j<7;j++)box(j%2?teal:ivory,x-2+j*.084,1.24,p,.07,.49,.43)
      }
    }
  }
}

function labStorage(k,room,depth,solid){
  const {box,cyl,mesh}=k,z=depth-.64
  const glass=new T.MeshStandardMaterial({color:0xa7dfe7,transparent:true,opacity:.21,roughness:.12,depthWrite:false})
  for(const s of sides){
    const x=s*6.22
    solid(0x53787d,x,z,3.45,.7,.85)
    box(0xe9f2ee,x,1.84,z+.33,3.45,2.04,.05)
    for(const p of [-1.7,0,1.7])box(steel,x+p,1.84,z,.045,2.04,.69)
    for(let i=0;i<4;i++){
      const y=.86+i*.66
      box(aluminium,x,y,z,3.45,.054,.69)
      if(i===3)continue
      for(let j=-3;j<=3;j++){
        if(!j)continue
        const u=x+j*.466
        cyl(i===1?0x95b7b3:0xdab27a,u,y+.224,z,.137,.39)
        cyl(steel,u,y+.443,z,.144,.059);box(ivory,u,y+.22,z-.134,.152,.119,.014)
      }
    }
    const panel=mesh(new T.PlaneGeometry(3.41,1.94),glass,x,1.85,z-.353,false)
    panel.rotation.y=Math.PI;panel.name='Lab display case'
    k.sign(/解|形态/.test(room)?'教学标本':'实验器材',x,3.11,z-.36,1.75,.38,Math.PI,true)
  }
  const x=3.44
  solid(ivory,x,z,1.63,.85,.93);box(steel,x,.94,z,1.43,.04,.72)
  box(aluminium,x,.96,z,1.27,.035,.57);cyl(steel,x,1.16,z+.33,.038,.45)
  cyl(steel,x,1.37,z+.16,.037,.39,[Math.PI/2,0,0]);cyl(steel,x,1.32,z-.01,.04,.14)
}

function wards(k,traditional){
  const {box,orb,cyl,wall}=k
  for(const s of sides)for(const z of [-5.5,-1.5,3.8,7.7]){
    const x=s*4.82
    wall(x,z,4.7,1.63,1.38)
    box(steel,x,.594,z,3.66,.1,1.41);box(traditional?0xadc6ae:0x84b9ca,x,.75,z,3.62,.24,1.38)
    for(const a of sides){
      box(ivory,x+a*1.78,.88,z,.082,.85,1.41)
      for(const b of sides){
        cyl(aluminium,x+a*1.56,.32,z+b*.55,.051,.61)
        cyl(ink,x+a*1.56,.091,z+b*.55,.083,.062,[Math.PI/2,0,0])
      }
    }
    box(ivory,x+s*1.21,.93,z,.68,.148,1.02)
    if(traditional){
      box(0x935548,x-s*.79,.977,z,.53,.21,.37)
      box(walnut,x+s*2.27,.57,z,.71,1.14,1.1)
      for(let i=0;i<4;i++)for(let j=-1;j<=1;j++){
        box(veneer,x+s*2.27+j*.22,.18+i*.26,z+.56,.21,.245,.032)
        cyl(brass,x+s*2.27+j*.22,.18+i*.26,z+.59,.034,.059,[Math.PI/2,0,0])
      }
    }else{
      orb(oak,x+s*1.18,1.15,z,.198,.168,.163)
      orb(0xece4d3,x+s*.49,1.053,z,.545,.217,.308)
      for(const a of sides){
        orb(oak,x+s*.49,.987,z+a*.375,.529,.09,.088)
        orb(ivory,x-s*.724,1.014,z+a*.146,.698,.14,.138)
      }
      cyl(steel,x+s*2.15,1.07,z,.033,2.14);cyl(steel,x+s*2.15,.07,z,.21,.09)
      box(ink,x+s*2.15,1.67,z,.68,.478,.138);box(0x237574,x+s*2.15,1.67,z+.074,.602,.39,.019)
      for(let i=-5;i<=5;i++)box(0x7ef4ae,x+s*2.15+i*.046,1.67,z+.09,.031,.04+.192*(i%4===0),.009)
    }
  }
}

function islands(k,width,anatomy,room,locations){
  const electronics=/物理|电工|电子|机能|光学/.test(room)
  const {box,cyl,wall,beam}=k,span=width-4.4,top=anatomy?0xa9c3c2:0x344e56
  for(const s of sides)for(const z of (anatomy?[-4.98,-.86,3.98]:[-6.11,-1.63,3.77,7.94])){
    const x=s*(1.98+span/2)
    box(top,x,.884,z,span,.09,1.54);wall(x,z,span,1.54,.93)
    box(0xbacbc9,x,.587,z,span-.18,.51,.08)
    for(const end of sides){
      const u=x+end*(span/2-.51)
      box(steel,u,.083,z,.77,.166,1.2);box(0x94abae,u,.482,z,.86,.714,1.32)
      for(const face of sides)for(let i=0;i<3;i++){
        box(ivory,u,.256+i*.231,z+face*.676,.815,.208,.039)
        box(steel,u,.304+i*.231,z+face*.71,.314,.03,.04)
      }
    }
    for(const face of sides)for(let j=-1;j<=1;j++){
      const u=x+j*1.19,p=z+face*1.105
      cyl(teal,u,.539,p,.224,.09);cyl(steel,u,.269,p,.041,.49);cyl(steel,u,.043,p,.195,.074)
      locations.push({kind:'seat',label:'实验凳',x:u,y:.584,z:p,yaw:face>0?0:Math.PI})
      wall(u,p,.436,.436,.59)
    }
    if(anatomy){
      for(const end of sides){
        const u=x+1.3*end
        box(teal,u,.961,z,.83,.063,.56);box(ivory,u,1.006,z,.775,.032,.522)
        box(0x758c96,u,1.026,z,.014,.009,.52)
        for(let i=0;i<6;i++)box(0x7e9397,u-.199,1.026,z-.155+.059*i,.251,.005,.012)
        for(let i=-2;i<=2;i++)box(brass,u+.196,1.028,z+.051*i,.216-.027*Math.abs(i),.008,.031)
      }
      continue
    }
    box(aluminium,x,1.045,z,span-.28,.23,.246)
    for(const side of sides){
      box(teal,x+side*(span/2-.22),1.308,z,.07,.763,.239)
      const u=x+side*1.26,p=z+.36
      if(/化学|生化/.test(room)){
        box(0xb97947,u,.97,p,.88,.072,.398)
        box(oak,u,1.17,p,.87,.044,.39)
        for(const a of sides)box(veneer,u+a*.402,1.065,p,.059,.208,.395)
        for(let j=-2;j<=2;j++){
          cyl(0x9fc9ce,u+j*.142,1.219,p,.057,.437)
          cyl(j%2?0x387979:brass,u+j*.142,1.442,p,.065,.043)
        }
        if(/生化/.test(room)){
          box(ivory,u,1.897,z,.66,.36,.306);box(teal,u,1.92,z+.16,.42,.11,.033)
        }
      }else if(electronics){
        box(ivory,u,1.169,p,.694,.47,.372);box(steel,u-.081,1.172,p+.19,.416,.344,.031)
        box(0x5e9c9a,u-.081,1.172,p+.21,.373,.302,.017)
        for(let i=0;i<3;i++)cyl(steel,u+.23,1.046+i*.122,p+.221,.043,.063,[Math.PI/2,0,0])
        if(/机能/.test(room))for(let i=-5;i<=5;i++)box(ivory,u-.081+.029*i,1.17,p+.223,.016,i%4===0?.158:.021,.009)
      }else{
        box(ivory,u,.973,p,.365,.088,.433)
        beam(ivory,[u,1.004,p-.113],[u,1.37,p-.195],.064)
        beam(ivory,[u,1.37,p-.195],[u,1.412,p+.034],.053)
        box(ink,u,1.167,p,.314,.035,.261);cyl(steel,u,1.332,p+.042,.058,.124)
        cyl(ink,u,1.493,p+.113,.045,.213,[.757,0,0]);cyl(ink,u,1.146,p-.125,.056,.18,[0,0,Math.PI/2])
        if(/形态/.test(room))for(let j=0;j<4;j++)box(j%2?0x9ab4ca:0xd194ac,u+.35+j*.081,.94,p,.065,.017,.206)
        if(/微生物/.test(room))for(let j=0;j<3;j++)cyl(j%2?ivory:aluminium,u+.48,.965+j*.067,p,.155,.064)
      }
      wall(u,p,.7,.46,1.6)
    }
    box(top,x,1.682,z,span-.28,.064,.324)
    wall(x,z,span-.28,.324,1.71)
  }
}

const bone=0xefe3c6
export function skeleton(k,x,z,part){
  const {box,cyl,orb,beam,wall}=k
  if(!part){
    part={}
    cyl(steel,x,.084,z,.438,.168);cyl(aluminium,x,1.086,z-.13,.022,1.89)
    wall(x,z,.88,.88,2.17)
    beam(aluminium,[x,2.018,z-.13],[x,2.018,z],.017)
  }
  cyl(part.spine??bone,x,1.465,z-.053,.033,.734)
  for(let i=0;i<15;i++)cyl(part.spine??0xdacbaa,x,1.154+i*.044,z-.053,.047,.026)
  orb(part.skull??bone,x,1.948,z,.115,.137,.105);orb(part.skull??bone,x,1.857,z+.036,.083,.064,.073)
  orb(0x807a68,x,1.9,z+.099,.014,.02,.009)
  beam(bone,[x,1.674,z+.094],[x,1.468,z+.118],.022)
  for(const s of sides){
    const X=dx=>x+s*dx
    orb(0x766c5b,X(.044),1.948,z+.093,.029,.032,.014)
    beam(bone,[x,1.674,z+.094],[X(.211),1.68,z],.019)
    for(let i=0;i<12;i++){
      const y=1.644-i*.029,r=.109+.054*Math.sin(i*.31),rib=part.ribs??bone
      const a=[X(r*.85),y,z-.083],b=[X(r),y-.025,z+.026],c=[X(r*.72),y-.038,z+.107]
      beam(rib,[x,y,z-.053],a,.011);beam(rib,a,b,.011)
      if(i<10)beam(rib,b,c,.011)
      if(i<7)beam(rib,c,[x,y-.013,z+.109],.011)
    }
    orb(bone,X(.083),1.151,z,.084,.104,.052,[0,0,-s*.49])
    beam(bone,[X(.141),1.142,z],[x,1.048,z+.052],.026)
    const shoulder=[X(.219),1.668,z],elbow=[X(.262),1.358,z-.028],wrist=[X(.295),1.075,z+.051]
    const hip=[X(.132),1.068,z],knee=[X(.096),.639,z+.023],ankle=[X(.105),.246,z]
    for(const p of [shoulder,elbow,wrist,hip,knee,ankle])orb(bone,...p,.04,.039,.036)
    beam(part.humerus??bone,shoulder,elbow,.022);beam(part.femur??bone,hip,knee,.03)
    for(const t of sides){
      beam(bone,[elbow[0]+t*.015,elbow[1],elbow[2]],[wrist[0]+t*.016,wrist[1],wrist[2]],.012)
      beam(t===s?bone:part.tibia??bone,[knee[0]+t*.026,knee[1],knee[2]],[ankle[0]+t*.018,ankle[1],ankle[2]],t===s?.012:.022)
    }
    orb(bone,X(.296),1.014,z+.051,.039,.05,.019)
    for(let j=-2;j<=2;j++){
      const u=X(.295+j*.016)
      beam(bone,[u,.999,z+.052],[u,.907+.02*Math.abs(j),z+.072],.006)
    }
    orb(bone,X(.108),.206,z+.047,.053,.037,.102)
    for(let j=-2;j<=2;j++)box(bone,X(.11+j*.019),.192,z+.148,.016,.021,.063)
  }
}

function gallery(k,depth,solid){
  const z=-depth+.23
  for(const s of sides){
    const x=3.03*s
    solid(0x224e50,x,z+.44,2.9,.22,3.41)
    k.box(brass,x,3.32,z+.57,2.9,.066,.06)
    for(const a of sides)k.box(brass,x+a*1.35,1.69,z+.57,.044,3.33,.06)
    skeleton(k,x,z+1.31);skeleton(k,x,7.24)
  }
  for(const j of [-1,0,1]){
    const x=j*6.24
    const map=paint(640,896,(c,w,h)=>{
      const accent='#bd622f',muted='#477277',axial=j>0?muted:accent,limbs=j<0?muted:accent
      c.fillStyle='#fcf6e9';c.fillRect(0,0,w,h);c.fillStyle='#205755';c.fillRect(0,0,w,105)
      c.fillStyle='white';c.font='bold 50px sans-serif';c.textAlign='center'
      c.fillText(['中轴骨','人体骨骼','附肢骨'][j+1],320,72)
      c.lineCap='round';c.lineJoin='round'
      function line(col,size,...points){
        c.strokeStyle=col;c.lineWidth=size;c.beginPath()
        for(const [x,y] of points)c.lineTo(x,y)
        c.stroke()
      }
      c.fillStyle=axial;c.beginPath();c.ellipse(320,190,39,45,0,0,Math.PI*2);c.fill()
      line(axial,14,[320,223],[320,506]);line(axial,30,[310,231],[330,231])
      for(const s of sides){
        const u=dx=>320+s*dx
        line(limbs,11,[320,268],[u(76),261],[u(95),373],[u(126),479],[u(134),514])
        line(limbs,7,[u(104),373],[u(134),477])
        for(let i=0;i<9;i++){
          const y=287+11*i,r=43+20*Math.sin(i*.39)
          line(axial,6,[320,y],[u(r*.84),y-6],[u(r),y+5],[u(r*.79),y+17])
        }
        line(limbs,19,[320,507],[u(51),470],[u(41),518]);line(limbs,15,[u(41),518],[u(27),665],[u(43),803],[u(70),814])
        line(limbs,7,[u(41),669],[u(54),798])
        for(const [y,dx,label] of s<0?[[185,40,'颅骨'],[335,63,'肋骨'],[429,8,'脊柱']]:[[301,86,'肱骨'],[583,40,'股骨'],[736,44,'胫骨']]){
          line(muted,2,[u(dx),y],[u(180),y]);c.fillStyle='#2d5150';c.font='29px sans-serif';c.fillText(label,u(228),y+10)
        }
      }
    })
    k.box(teal,x,2.053,z,2.24,3.08,.095)
    k.mesh(new T.PlaneGeometry(2.14,2.996),new T.MeshStandardMaterial({map}),x,2.053,z+.051,false).name='Skeleton chart'
  }
}

function studio(k,width,depth,solid){
  const {box,cyl,wall}=k,w=width-.15,d=depth-.15,strip=2*d/92
  const maple=[0xdcb187,0xe0b88d,0xdeac79,0xe6bc8e,0xe4b886]
  box(0xa97c5b,0,.002,0,2*w,.004,2*d,null,false)
  for(let j=0;j<92;j++){
    const z=-d+(j+.5)*strip
    for(let a=-w,i=0;a<w-.001;i++){
      const b=Math.min(w,a+(i?3.24:.7+.76*(j%4)))
      box(maple[(j*7+i*3+Math.floor(j/3))%5],(a+b)/2,.007,z,b-a-.004,.009,strip-.004,null,false)
      a=b
    }
  }

  // A baked, silvered surface keeps the mirror visible in GLB without a render pass or camera.
  const map=paint(2048,384,(c,W,H)=>{
    const tint=c.createLinearGradient(0,0,0,H)
    for(const [p,col] of [[0,'#9eb3be'],[.28,'#e0e9e9'],[.57,'#becfd4'],[.58,'#a2b7b8'],[.8,'#c9c7bd'],[1,'#e8dbc9']])tint.addColorStop(p,col)
    c.fillStyle=tint;c.fillRect(0,0,W,H)
    for(const s of sides){
      c.save();c.translate(s<0?0:W,0);c.scale(-s,1)
      for(let j=0;j<5;j++){
        const x=j*119
        c.fillStyle='#e4f1f4';c.fillRect(x,31+j*16,98,196-j*24)
        c.fillStyle='#b5a4a5';c.fillRect(x+98,19+j*16,21,249-j*25)
        c.fillStyle='#a9bec6';c.fillRect(x+46,31+j*16,4,196-j*24)
      }
      c.restore()
    }
    c.fillStyle='#84999f';c.fillRect(W/2-53,103,106,155);c.fillStyle='#ccdee0';c.fillRect(W/2-39,127,78,57)
    c.transform(1,0,-.56,1,0,0);c.fillStyle='rgba(255,255,255,.23)'
    for(let x=68;x<W+230;x+=391){c.fillRect(x,0,86,H);c.fillRect(x+107,0,19,H)}
  })
  const z=-depth+.25,span=2*(width-1.13)
  box(steel,0,1.82,z,span+.12,3.36,.093)
  const mirror=new T.MeshStandardMaterial({map,metalness:.26,roughness:.09})
  k.mesh(new T.PlaneGeometry(span,3.24),mirror,0,1.82,z+.052,false).name='Studio mirror'
  for(let i=-4;i<=4;i++)box(aluminium,span*i/8,1.82,z+.068,.036,3.34,.036)
  for(const y of [.14,3.5])box(veneer,0,y,z+.072,span+.24,.119,.109)
  for(const s of sides){
    const x=s*(width-.86),length=depth*2-5
    for(const y of [.863,1.101])cyl(oak,x,y,0,.039,length,[Math.PI/2,0,0])
    for(let i=-4;i<=4;i++){
      const p=i*(length-.6)/8
      cyl(steel,x,.561,p,.028,1.085);cyl(steel,x,.053,p,.108,.083)
      for(const y of [.863,1.101])cyl(brass,x,y,p,.05,.085,[Math.PI/2,0,0])
    }
    wall(x,0,.17,length,1.16)
    const center=s*4.72,p=z+.51
    cyl(oak,center,1.053,p,.044,6.46,[0,0,Math.PI/2])
    for(const u of [-2.95,-1,1,2.95]){
      cyl(steel,center+u,.97,z+.29,.025,.47,[Math.PI/2,0,0]);cyl(steel,center+u,1,p,.027,.102)
    }
    wall(center,p,6.46,.101,1.1)
    solid(ink,s*(width-1.34),z+1.39,.64,.56,1.16)
    for(const y of [.371,.843])cyl(steel,s*(width-1.34),y,z+1.684,y<.5?.22:.132,.045,[Math.PI/2,0,0])
    solid(veneer,s*5.05,depth-.79,4.68,.66,.419)
    box(oak,s*5.05,.448,depth-.79,4.78,.078,.72)
    for(let i=0;i<6;i++)cyl([teal,0xac7280,0x758496][i%3],s*(5.15+i*.31),.623,depth-.79,.135,.63,[Math.PI/2,0,0])
  }
}
