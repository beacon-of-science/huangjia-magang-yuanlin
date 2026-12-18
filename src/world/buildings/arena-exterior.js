import * as T from 'three'
import {buildingPalette} from './building-palette.js'
import {brickSurface} from '../../shared/materials/photo-surfaces.js'
import {porticoPlaque,profile} from './campus-porticos.js'

const timber=0x69382e,red=0x9e412f,base=0xa6a098,glass=0x314852
const sides=[-1,1]
let arcadeBrick

// The long elevations in arena.jpg have a continuous sill and tall, closely
// spaced lights. Each wall follows its own surveyed edge, including the skew.
function sideWindows(k,width,h,trim){
  const {box}=k,pitch=width/7
  box(timber,0,h-.55,.42,width,.49,.91)
  box(trim,0,12.08,.48,width,.33,1.09)
  box(base,0,2.06,.32,width,.29,.82)
  for(let i=-3;i<=3;i++){
    const u=i*pitch
    box(glass,u,7.05,.32,pitch-.52,9.76,.21)
    for(const j of [-1,0,1])box(timber,u+j*(pitch-.52)/4,7.05,.47,.088,9.76,.12)
    for(const y of [4.15,8.84,10.97])box(timber,u,y,.47,pitch-.52,.11,.15)
    box(0x425c67,u,14.05,.32,pitch-.52,2.65,.21)
    box(red,u,14.06,.47,.18,2.72,.14)
  }
  for(let i=0;i<=7;i++){
    const u=(i-3.5)*pitch
    box(trim,u,7.01,.49,.63,9.78,.57)
    box(red,u,14.3,.43,.69,4.13,.59)
    box(timber,u,h-.92,.65,1.01,.36,.93)
  }
}

function wingWindows(k,width,h,wall,trim,fan,arch){
  const {box,instance}=k,r=width*.345,spring=10.42,sill=4.81
  // 8719294 shows a fanlight above three separate windows on each storey.
  box(wall,0,h/2,.19,width,h,.37)
  box(base,0,sill/2,.45,width,sill,.26)
  box(trim,0,sill,.53,width,.31,.66)
  instance(fan,0x58727d,0,spring,.46,r,r,1)
  instance(arch,trim,0,spring,.44,r,r,.31)
  for(let i=-3;i<=3;i++){
    const y=r*Math.sqrt(1-(i/4)**2)
    box(timber,i*r/4,spring+y/2,.54,.083,y,.12)
  }
  for(const t of [0,.29,.59,.83])box(t?timber:trim,0,spring+t*r,.58,2*r*Math.sqrt(1-t*t),t?.085:.23,t?.1:.38)
  for(const s of sides){
    const u=s*(width/2-.52)
    box(red,u,h/2,.49,.88,h,.61)
    box(wall,u,10.27,.8,.5,9.29,.12)
    box(trim,s*r*1.075,(spring+sill)/2,.6,r*.15,spring-sill,.31)
    box(base,u,sill/2,.66,1.14,sill,.79)
    for(const y of [sill,15.11,h-.7])box(trim,u,y,.69,1.33,.27,1.03)
  }
  for(const i of [-1,0,1])for(const y of [2.75,7.7]){
    const x=i*r*.745,w=r*(i?.27:.625),dy=y<sill?2.84:3.36
    box(trim,x,y,.633,w+.32,dy+.32,.21)
    box(glass,x,y,.764,w,dy,.1)
    box(timber,x,y+dy*.19,.846,w,.083,.09)
    if(!i)for(const s of sides)box(timber,x+s*w/6,y,.845,.092,dy,.089)
    box(trim,x,y-dy/2-.08,.747,w+.46,.15,.4)
  }
  box(trim,0,15.11,.48,width,.24,.73)
  box(timber,0,h-.47,.39,width,.46,.82)
}

function arc(r,rise,offset=0){
  return Array.from({length:25},(_,i)=>{
    const a=i*Math.PI/24
    return [-(r+offset)*Math.cos(a),(rise+offset)*Math.sin(a)]
  })
}

function arcade(k,wall,trim){
  const {box,instance}=k,spring=5.49,face=5.61
  const key=profile([[-.32,.42],[.32,.42],[.22,-.43],[-.22,-.43]])
  const shield=profile([[-.82,.28],[-.45,.39],[0,.43],[.45,.39],[.82,.28],[.23,-.4],[-.23,-.4]])
  // Use the same curve for the soffit and the three stone courses around it.
  function opening(r,rise){
    const courses=[[0,.57,.13,trim],[.103,.196,.235,0xf3ebd8],[.48,.57,.204,0xf3ebd8]]
    const mouldings=courses.map(([inner,outer,depth,col])=>({
      geometry:profile([...arc(r,rise,outer),...arc(r,rise,inner).reverse()]),depth,col
    }))
    return {points:arc(r,rise),rise,mouldings}
  }
  const side=opening(1.715,1.09),centre=opening(3.69,1.98),contour=[[-13.06,0]]
  for(const [x,{points,rise,mouldings}] of [[-8.385,side],[0,centre],[8.385,side]]){
    contour.push(...points.map(([u,y])=>[x+u,y]))
    for(const {geometry,depth,col} of mouldings)instance(geometry,col,x,spring,face-.025,1,1,depth)
    instance(key,trim,x,spring+rise+.27,face+.08,1,1,.31)
    instance(key,0xf6efdf,x,spring+rise+.29,face+.36,.7,.73,.09)
  }
  contour.push([13.06,0],[13.06,2.96],[-13.06,2.96])
  arcadeBrick??=brickSurface(0xb65e47)
  k.mesh(profile(contour).scale(1,1,1.28),arcadeBrick,0,spring,face-1.28).name='Arena_Triple_Arcade'
  for(const s of sides){
    instance(shield,trim,s*5.19,7.45,face,1,1,.125)
    instance(shield,0xf0e8d4,s*5.19,7.45,face+.1,.79,.79,.061)
    for(const [a,b] of [[4.15,6.21],[10.56,12.54]]){
      const mid=s*(a+b)/2,w=b-a+1.36
      for(const u of [a,b]){
        box(0xac503a,s*u,2.99,4.94,.92,4.55,1.15)
        for(const dx of [-.39,.39])box(wall,s*u+dx,2.98,5.51,.092,4.41,.086)
      }
      box(base,mid,.41,4.31,w,.82,2.61)
      box(trim,mid,.9,4.31,w+.23,.18,2.82)
      box(timber,mid,5.16,4.79,w,.16,1.75)
      box(wall,mid,5.33,4.79,w+.19,.21,1.91)
      box(red,mid,5.48,4.79,w+.29,.095,2.06)
    }
  }
  // The shared doorway and rear supports in blocks.js stay on their original axes.
  box(0x595048,0,6.54,.58,17.12,5.25,.29)
  box(0xafa596,0,7.79,2.5,17.12,.49,4.02)
  for(let j=-8;j<=8;j++)box(0x665d54,j,7.53,2.5,.033,.043,4.02)
  for(let j=1;j<=5;j++)box(0x665d54,0,7.53,.51+j*.73,17.12,.043,.033)
  for(const s of sides)box(0x948577,s*10.79,6.96,3.64,4.55,.35,1.55)
  for(let j=-4;j<=4;j++)box(0x252e32,j*1.62,6.41,.75,1.53,1.64,.12)
  box(0x635248,0,4.84,4.265,6.98,1.29,.14)
  porticoPlaque(k,'体育馆',4.84,4.51,3.44,1.19,0x342328)
  for(let i=-3;i<=3;i++)box(timber,i*.97,1.96,.548,.077,3.89,.062)
  for(const y of [1.31,2.59,3.36])box(0xaf8170,0,y,.538,6.82,.069,.071)
  for(const s of sides)for(const u of [4.09,5.53,6.97]){
    box(glass,s*u,2.15,.47,1.37,4.27,.18)
    for(const y of [1.31,2.59,3.36])box(timber,s*u,y,.61,1.42,.083,.12)
  }
}

function portico(k,roof,h,wall,trim){
  const {box,beam}=k
  arcade(k,wall,trim)
  roof(0,9.28,2.46,31.34,7.52,2.15,false,true)
  box(timber,0,8.57,5.1,26.65,.25,1.28)
  for(let i=-6;i<=6;i++){
    const lift=.97*Math.abs(i/6)**5
    beam(0x9e5b37,[i*2.06,8.57,5.3],[i*2.48,9.03+lift,6.19],.205,true)
  }
  for(let i=-60;i<=60;i++){
    const u=i*.258
    k.cyl(0x344363,u,9.327+.968*Math.abs(u/15.67)**5,6.22,.093,.28,[Math.PI/2,0,0])
  }
  box(0x66352b,0,13.02,.52,17.09,8.12,.31)
  box(0x3c4547,0,12.11,.72,16.37,4.98,.14)
  for(let i=-5;i<=5;i++)box(timber,i*1.54,12.11,.85,.125,5.01,.18)
  box(timber,0,12.75,.85,17.1,.17,.18)
  box(trim,0,15.11,1.64,17.17,.24,2.92)
  for(let i=-2;i<=2;i++)box(0x352d29,i*3.31,15.59,.709,.93,.59,.16)
  for(const s of sides){
    for(const u of [7.695,12.54]){
      box(red,s*u,7.44,3.19,1.03,.42,1.03)
      box(timber,s*u,7.81,3.19,1.42,.34,1.46)
      box(trim,s*u,1.01,3.19,1.15,.14,1.15)
    }
    box(red,s*8.18,(h+9)/2,.54,.67,h-9,.63)
    box(base,s*4.15,.43,2.5,.84,.86,.84)
    box(timber,s*4.15,4.34,2.5,.94,.32,.94)
  }
  box(0xbeb9ac,0,.004,4.36,28.32,.059,3.94,null,false)
  for(let i=0;i<4;i++)box(i%2?base:trim,0,.016-.011*i,6.5+i*.35,28.88+i*.74,.044,.35,null,false)
}

function clerestory(k,mid,y,eave,span,rise,wall){
  const {box,beam}=k,half=span/2,pitch=half/21
  // Match the seven segments of the shared gable, including its lifted ends.
  const height=t=>rise*((1-t)*(.99-.38*t)+.06*t*t)
  const outline=[]
  for(let i=-7;i<=7;i++)outline.push([i*half/7,height(Math.abs(i)/7)-.33])
  k.instance(profile([[-half,0],...outline,[half,0]]),0x54636d,mid,y,eave-.34,1,1,.18)
  for(const s of sides)for(let j=0;j<7;j++){
    const at=(n,dy)=>[mid+s*n*half/7,y+height(n/7)-dy,eave-.034]
    beam(0xb16e42,at(j,.23),at(j+1,.23),.39,true)
    beam(0xedd1a1,at(j,.056),at(j+1,.056),.096,true)
    if(j<5)beam(timber,at(j,.88),at(j+1,.88),.17,true)
  }
  for(let i=-19;i<=19;i++){
    const u=mid+i*pitch,h=height(Math.abs(i)/21)-.36,pier=Math.abs(i)===3||Math.abs(i)===10
    box(pier?wall:0x39302e,u,y+h/2,eave-.087,pier?.81:.088,h,pier?.31:.13)
    if(Math.abs(i)<13&&!pier&&i%2===0){
      for(const s of sides)beam(0xab9b81,[u,y+h-.74,eave-.04],[u+s*pitch*.49,y+h-1.89,eave-.04],.061,true)
    }
  }
  for(const row of [1.54,3.05,4.56,6.07]){
    const j=outline.findIndex(([,v])=>v>row)
    const [a,b]=outline[j-1],[c,d]=outline[j]
    box(0x3c3432,mid,y+row,eave-.051,-2*(a+(c-a)*(row-b)/(d-b)),.093,.092)
  }
  box(timber,mid,y-.21,eave-1.18,span-.44,.44,2.51)
  box(wall,mid,y+.02,eave+.051,span-.56,.29,.38)
  box(0x344359,mid,y+.23,eave+.062,span-.44,.16,.47)
  for(let i=-15;i<=15;i++)box(0x9b5838,mid+i*span/32,y-.51,eave-1.25,.21,.27,2.64)
}

export function arenaExterior(k,b,h,roof,site){
  const {yaw,point:[x,z]}=site,c=Math.cos(yaw),s=Math.sin(yaw),zone='Arena_'+b.id
  const {wall,trim}=buildingPalette(7)
  const localRing=b.ring.map(([a,d])=>[c*(a-x)+s*(d-z),c*(d-z)-s*(a-x)])
  const us=localRing.map(p=>p[0]),left=Math.min(...us),right=Math.max(...us),mid=(left+right)/2
  // SMU 2019 profile 1234356429. Stop at the main rear wall before the short
  // connector to the annex. The ridge direction and rise are photo estimates.
  const front=localRing[9][1],eave=front+1.96,rear=localRing[0][1]-.43
  const span=right-left+3.92,rise=9.08,y=h+.68
  k.local(x,z,1,1,1,()=>{
    roof((eave+rear)/2,y,-mid,eave-rear,span,rise,false,true,false,true)
  },yaw+Math.PI/2,zone)
  k.local(x,z,1,1,1,()=>{
    clerestory(k,mid,y,eave,span,rise,wall)
    portico(k,roof,h,wall,trim)
  },yaw,zone)

  const fan=new T.CircleGeometry(1,24,0,Math.PI),arch=profile([...arc(1.15,1.15),...arc(1,1).reverse()])
  // Edges 4 and 18 are the two 41.7 m flanks. The east face steps back
  // twice on each side of the entrance, at 7/9 and 13/15 on the plan.
  for(const i of [4,7,9,13,15,18]){
    const [a,d]=b.ring[i],[u,v]=b.ring[i+1],width=Math.hypot(a-u,d-v)
    k.local((a+u)/2,(d+v)/2,1,1,1,()=>{
      if(i===4||i===18)sideWindows(k,width,h,trim)
      else wingWindows(k,width,h,wall,trim,fan,arch)
    },Math.atan2(d-v,a-u),zone)
  }
}
