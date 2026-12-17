import * as T from 'three'
import {buildingPalette} from './building-palette.js'

const timber=0x69382e,red=0x9e412f,base=0xa6a098,glass=0x314852
const sides=[-1,1]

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
  const {box,instance,beam}=k,r=width*.321,spring=10.16,low=2.13
  // Clear the floor bands of the common shell while staying behind the portico.
  box(wall,0,h/2,.19,width,h,.37)
  box(base,0,low/2,.39,width,low,.16)
  box(trim,0,low,.46,width,.23,.28)
  box(glass,0,(spring+low)/2,.42,r*2,spring-low,.13)
  instance(fan,glass,0,spring,.485,r,r,1)
  instance(arch,trim,0,spring,.57,r,r,1)
  for(const s of sides){
    box(red,s*(width/2-.45),h/2,.42,.77,h,.44)
    box(trim,s*r*1.075,(spring+low)/2,.49,r*.15,spring-low,.22)
    box(trim,s*r*1.075,spring,.53,r*.26,.27,.28)
    box(base,s*(width/2-.45),.78,.5,.95,1.56,.43)
  }
  for(let i=-2;i<=2;i++){
    const angle=i*Math.PI/6
    box(timber,i*r/3,(spring+low)/2,.53,.112,spring-low,.085)
    beam(timber,[0,spring,.53],[r*Math.sin(angle),spring+r*Math.cos(angle),.53],.105,true)
  }
  for(const y of [4.48,7.32,spring])box(timber,0,y,.55,r*2,.18,.13)
  box(trim,0,14.35,.48,width,.24,.73)
  box(timber,0,h-.47,.39,width,.46,.82)
}

// The two lower blue-grey eaves in the school photo sit over the projecting
// wings and the entrance canopy. blocks.js owns the plaque, doors and posts.
function portico(k,roof,h,front,trim){
  const {box}=k
  roof(0,9.28,2.46,31.34,7.52,2.15,false,true)
  roof(0,14.78,front+.34,42.48,6.56,2.48,false,true)
  box(timber,0,14.34,front+.94,39.84,.57,1.97)
  box(trim,0,14.05,front+1.69,39.95,.14,.57)
  box(glass,0,11.59,.34,17.06,5.01,.18)
  for(let i=-5;i<=5;i++)box(timber,i*1.54,11.59,.51,.125,5.01,.18)
  box(timber,0,12.75,.51,17.1,.17,.18)
  for(const s of sides){
    for(const u of [7.695,12.54]){
      box(red,s*u,7.44,3.19,1.03,.42,1.03)
      box(timber,s*u,7.81,3.19,1.42,.34,1.46)
      box(trim,s*u,1.01,3.19,1.15,.14,1.15)
    }
    box(red,s*8.18,(h+9)/2,.54,.67,h-9,.63)
    box(base,s*4.15,.43,2.5,.71,.86,.71)
    box(timber,s*4.15,4.34,2.5,.94,.32,.94)
  }
  box(0xbeb9ac,0,-.034,6.81,32,.036,9.12,null,false)
  for(const s of sides)box(0x827c72,s*5.27,-.014,6.81,.16,.01,9.12,null,false)
}

export function arenaExterior(k,b,h,roof,site){
  const {yaw,point:[x,z]}=site,c=Math.cos(yaw),s=Math.sin(yaw),zone='Arena_'+b.id
  const {wall,trim}=buildingPalette(7)
  const profile=b.ring.map(([a,d])=>[c*(a-x)+s*(d-z),c*(d-z)-s*(a-x)])
  const us=profile.map(p=>p[0]),left=Math.min(...us),right=Math.max(...us),mid=(left+right)/2
  // SMU 2019 profile 1234356429. Stop at the main rear wall before the short
  // connector to the annex. The ridge direction and rise are photo estimates.
  const front=profile[9][1],eave=front+1.96,rear=profile[0][1]-.43
  const span=right-left+3.92,rise=9.08,y=h+.68
  k.local(x,z,1,1,1,()=>{
    roof((eave+rear)/2,y,-mid,eave-rear,span,rise,false,true,false,true)
  },yaw+Math.PI/2,zone)
  k.local(x,z,1,1,1,()=>{
    // The timber uprights terminate just below the shared roof's curved verge.
    k.box(timber,mid,y-.21,front+1.13,span-.44,.44,2.01)
    for(let i=-5;i<=5;i++){
      const t=Math.abs(i)/6,height=rise*((1-t)*(.99-.38*t)+.06*t*t)-.32
      const u=mid+i*span/12
      k.box(red,u,y+height/2,eave-.22,.45,height,.37)
      k.box(timber,u,y+height-.18,eave-.17,.93,.31,.48)
    }
    portico(k,roof,h,front,trim)
  },yaw,zone)

  const fan=new T.CircleGeometry(1,24,0,Math.PI),arch=new T.RingGeometry(1,1.15,24,1,0,Math.PI)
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
