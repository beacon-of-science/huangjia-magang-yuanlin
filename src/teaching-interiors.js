import * as T from 'three'
import {paint} from './draw.js'

const steel=0x424e52,ink=0x212d33,ivory=0xeceae1,aluminium=0xb6c0bf,teal=0x266862
const walnut=0x803d2d,veneer=0xa2563f,oak=0xdca571,brass=0xcbab76,sides=[-1,1]

// The caller owns the shell, door triggers, lights and floor height.
export function teachingInterior(k,{room,width,depth,ceiling,windowPane,solid,plant,portal,doors}){
  if(!room||/办公|管理中心|教室管理|管理室/.test(room))return false
  const type=/舞蹈|舞房/.test(room)?'dance':/计算机|机房|数字语音/.test(room)?'computer':
    /局解|系解|解剖/.test(room)?'anatomy':/实验室|示教室/.test(room)?'lab':/教室/.test(room)?'lecture':null
  if(!type)return false

  const lecture=type==='lecture',dance=type==='dance'
  const cloth=lecture?[0xa5b499,0xc0c9a9]:dance?[0xcb9394,0xe1b1af]:[0x85a7b5,0xa5c3c9]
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
  if(dance)studio(k,width,depth,solid)
  else{
    if(type==='anatomy')gallery(k,depth,solid)
    else teachingWall(k,depth,ceiling,lecture,solid)
    if(lecture)lectureRows(k,width,depth,ceiling)
    else if(type==='computer')computerRows(k,width,/数字语音/.test(room))
    else islands(k,width,type==='anatomy',/物理|电工|电子/.test(room))
  }
  for(const s of sides)plant(s*(width-1.01),depth-1.14)
  return true
}

// Front and rear views of Chunhua 4102: https://www.smu.edu.cn/info/1140/55829.htm
function teachingWall(k,depth,ceiling,lecture,solid){
  const {box,cyl,beam}=k,z=-depth+.24,w=lecture?6.42:4.96,h=lecture?2.88:2.52,y=lecture?2.025:2.23
  box(steel,0,y,z,w*2+.24,h+.17,.13)
  box(0xf6f5ec,0,y,z+.08,w,h,.05)
  for(const s of sides){
    const x=s*(w*.75+.055)
    box(brass,x,y,z+.096,w/2+.08,h+.11,.08)
    for(const j of sides)box(0x214e42,x,y+j*h/4,z+.15,w/2-.025,h/2-.042,.04)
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
  k.mesh(new T.PlaneGeometry(w-.22,(w-.22)*420/1024),new T.MeshBasicMaterial({map}),0,y,z+.112,false).name='Teaching screen'
  const mount=ceiling-.95
  cyl(steel,0,ceiling-.45,-3.5,.044,.77);box(ivory,0,mount,-3.5,.81,.23,.59)
  cyl(ink,.21,mount,-3.81,.088,.06,[Math.PI/2,0,0]);box(steel,-.19,mount,-3.8,.32,.095,.02)

  const x=-3.82,p=z+2.24,b=lecture?3.74:2.73
  solid(0xc7c7b9,x,p,b,1.16,1.07)
  box(steel,x,.08,p,b+.08,.16,1.2);box(0xf2eedf,x,1.1,p,b+.15,.09,1.27)
  box(0x9b9f96,x,.68,p+.584,b-.15,.038,.025)
  for(let i=-10;i<=10;i++)box(steel,x+i*.048,.36,p+.585,.019,.15,.024)
  box(aluminium,x-.48,1.315,p+.05,.85,.43,.092,[-.21,0,0]);box(steel,x-.48,1.2,p+.05,.16,.2,.14)
  cyl(steel,x+.63,1.18,p,.108,.07);beam(ink,[x+.63,1.2,p],[x+.63,1.61,p-.12],.015)
  k.orb(0x923d37,x+.63,1.61,p-.12,.034,.044,.04)
}

function lectureRows(k,width,depth,ceiling){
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

function computerRows(k,width,voice){
  const {box,wall,cyl,orb,beam}=k,span=width-3.7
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
  for(const s of sides)for(const z of [-6.58,-3.92,-1.26,2.42,5.08,7.74]){
    const x=s*(1.6+span/2)
    box(ivory,x,.759,z,span,.071,.91);box(0x538198,x,.48,z-.36,span,.48,.063)
    wall(x,z,span,.91,1.46)
    for(let j=0;j<=5;j++){
      const u=x+(j-2.5)*span/5
      box(0xbec8c7,u,.36,z,.063,.72,.8)
      if(voice)box(0x78a6b7,u,1.16,z-.05,.049,.73,.8)
      if(j===5)break
      const p=u+span/10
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
      cyl(steel,p,.231,chair,.043,.433);cyl(steel,p,.052,chair,.232,.074)
      box(0x315c7b,p,.463,chair,.528,.093,.46);box(steel,p,.69,chair+.19,.085,.408,.04)
      box(0x386887,p,.817,chair+.218,.504,.357,.067,[.09,0,0]);wall(p,chair,.53,.548,1)
    }
  }
}

function islands(k,width,anatomy,electronics){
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
      if(electronics){
        box(ivory,u,1.169,p,.694,.47,.372);box(steel,u-.081,1.172,p+.19,.416,.344,.031)
        box(0x5e9c9a,u-.081,1.172,p+.21,.373,.302,.017)
        for(let i=0;i<3;i++)cyl(steel,u+.23,1.046+i*.122,p+.221,.043,.063,[Math.PI/2,0,0])
      }else{
        box(ivory,u,.973,p,.365,.088,.433)
        beam(ivory,[u,1.004,p-.113],[u,1.37,p-.195],.064)
        beam(ivory,[u,1.37,p-.195],[u,1.412,p+.034],.053)
        box(ink,u,1.167,p,.314,.035,.261);cyl(steel,u,1.332,p+.042,.058,.124)
        cyl(ink,u,1.493,p+.113,.045,.213,[.757,0,0]);cyl(ink,u,1.146,p-.125,.056,.18,[0,0,Math.PI/2])
      }
      wall(u,p,.7,.46,1.6)
    }
    box(top,x,1.682,z,span-.28,.064,.324)
    wall(x,z,span-.28,.324,1.71)
  }
}

const bone=0xefe3c6
function skeleton(k,x,z){
  const {box,cyl,orb,beam,wall}=k
  cyl(steel,x,.084,z,.438,.168);cyl(aluminium,x,1.086,z-.13,.022,1.89)
  wall(x,z,.88,.88,2.17)
  beam(aluminium,[x,2.018,z-.13],[x,2.018,z],.017)
  cyl(bone,x,1.465,z-.053,.033,.734)
  for(let i=0;i<15;i++)cyl(0xdacbaa,x,1.154+i*.044,z-.053,.047,.026)
  orb(bone,x,1.948,z,.115,.137,.105);orb(bone,x,1.857,z+.036,.083,.064,.073)
  orb(0x807a68,x,1.9,z+.099,.014,.02,.009)
  beam(bone,[x,1.674,z+.094],[x,1.468,z+.118],.022)
  for(const s of sides){
    const X=dx=>x+s*dx
    orb(0x766c5b,X(.044),1.948,z+.093,.029,.032,.014)
    beam(bone,[x,1.674,z+.094],[X(.211),1.68,z],.019)
    for(let i=0;i<10;i++){
      const y=1.644-i*.031,r=.109+.054*Math.sin(i*.31)
      const a=[X(r*.85),y,z-.083],b=[X(r),y-.025,z+.026],c=[X(r*.72),y-.038,z+.107]
      beam(bone,[x,y,z-.053],a,.011);beam(bone,a,b,.011);beam(bone,b,c,.011)
      if(i<7)beam(bone,c,[x,y-.013,z+.109],.011)
    }
    orb(bone,X(.083),1.151,z,.084,.104,.052,[0,0,-s*.49])
    beam(bone,[X(.141),1.142,z],[x,1.048,z+.052],.026)
    const shoulder=[X(.219),1.668,z],elbow=[X(.262),1.358,z-.028],wrist=[X(.295),1.075,z+.051]
    const hip=[X(.132),1.068,z],knee=[X(.096),.639,z+.023],ankle=[X(.105),.246,z]
    for(const p of [shoulder,elbow,wrist,hip,knee,ankle])orb(bone,...p,.04,.039,.036)
    beam(bone,shoulder,elbow,.022);beam(bone,hip,knee,.03)
    for(const t of sides){
      beam(bone,[elbow[0]+t*.015,elbow[1],elbow[2]],[wrist[0]+t*.016,wrist[1],wrist[2]],.012)
      beam(bone,[knee[0]+t*.026,knee[1],knee[2]],[ankle[0]+t*.018,ankle[1],ankle[2]],t===s?.012:.022)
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
