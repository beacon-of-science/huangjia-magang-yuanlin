import {buildingPalette} from '../buildings/building-palette.js'
import {balconyScreen} from '../../actors/npc/life-entrances.js'

// Guide-evidence.md, markers 21, 34 and 36. The drawing suggests massing and
// colours only. Bays, doors and roof details are estimates fitted to guideBlocks.
const {wall:brick,trim:stone}=buildingPalette(43)
const diningBrick=buildingPalette(41).wall,red=0x944537,wood=0x54352e,bronze=0xc39860
const concrete=0xbcb6aa,base=0x867f77,metal=0x364944,glass=0x527579
const zones={41:'Guide_21_Canteen',43:'Guide_34_Students',42:'Guide_36_Staff'}

function doorway(k,site,span,depth,lintel){
  const {box,wall,sign}=k,food=site.id===41,staff=site.id===42
  const pairs=food?3:2,leaf=staff?1.23:1.39,width=2*pairs*leaf
  // Cover blockShell's 0.20 m pilasters without extending beyond the player's radius.
  const face=.22
  box(metal,0,lintel/2,face/2,width+.24,lintel,face)
  for(let i=0;i<2*pairs;i++){
    const x=(i+.5-pairs)*leaf
    box(glass,x,1.14,face+.017,leaf-.085,2.16,.038)
    box(0x729395,x,(lintel+2.27)/2,face+.017,leaf-.085,lintel-2.36,.038)
    box(0xacc3b9,x,1.025,face+.046,leaf-.1,.057,.025)
    box(0x40565a,x,1.61,face+.046,leaf-.12,.91,.018)
    box(bronze,x+(i%2?-1:1)*(leaf/2-.15),1.14,face+.065,.045,.63,.076)
    box(metal,x,.34,face+.048,leaf-.07,.13,.036)
  }
  for(const s of [-1,1]){
    const x=s*span/2,z=depth-.5,pier=staff?.76:.62
    box(staff?stone:food?diningBrick:brick,x,lintel/2,z,pier,lintel,.72)
    box(base,x,.23,z,pier+.14,.46,.86)
    box(concrete,x,.49,z,pier+.11,.085,.83)
    box(staff?metal:stone,x,lintel/2+.08,z+.379,.094,lintel-.86,.053)
    box(staff?bronze:stone,x,lintel-.16,z,pier+.2,.32,.92)
    wall(x,z,pier+.14,.86,lintel)
    box(wood,s*(width/2+.18),lintel/2,.16,.24,lintel,.38)
    box(bronze,s*(width/2+.18),1.65,.38,.12,.83,.09)
  }
  const canopy=span+1.68,board=food?6.3:staff?5.72:4.8
  box(metal,0,2.265,face+.068,width+.12,.091,.126)
  for(const s of [-1,1]){
    box(wood,s*span/2,lintel-.09,depth/2,.36,.18,depth+.23)
    box(0xffebc1,s*span*.246,lintel-.045,depth*.58,1.22,.09,.25)
  }
  box(staff?concrete:red,0,lintel+.28,depth/2,canopy,.56,depth)
  box(staff?metal:wood,0,lintel+.61,depth/2,canopy+.36,.14,depth+.28)
  box(stone,0,lintel+.74,depth/2,canopy+.62,.13,depth+.48)
  box(wood,0,lintel+.24,depth+.14,board+.22,.98,.32)
  sign(site.name,0,lintel+.24,depth+.31,board,.83,0,staff)
}

function diningGallery(k,site,h,span,depth){
  const {box,cyl,wall}=k,step=span/7
  doorway(k,site,3*step,depth,h/2-.68)
  // A double-height colonnade occupies the recess between the end pavilions.
  for(const s of [-1,1])for(const bay of [1.5,2.5]){
    const x=s*bay*step,z=depth-.5
    if(bay===2.5){
      cyl(diningBrick,x,h/4,z,.28,h/2)
      box(base,x,.25,z,.76,.5,.76)
      cyl(stone,x,.57,z,.37,.14)
      wall(x,z,.76,.76,h/2)
    }
    cyl(diningBrick,x,h*.75,z,.25,h/2)
    for(const y of [h/2,h]){
      cyl(stone,x,y-.49,z,.34,.17)
      box(wood,x,y-.32,z,.84,.2,.86)
      box(red,x,y-.16,z,1.28,.18,1.15)
      box(wood,x,y-.285,depth*.5,.255,.24,depth+.19)
    }
  }
  // Keep the stepped returns visible behind the full-width upper gallery.
  for(let i=-3;i<=3;i++){
    const x=i*step
    box(stone,x,h*.75+.93,.32,step-.42,.13,.73)
    box(wood,x,h*.75-.96,.27,step-.54,.12,.61)
    box(stone,x,h/2+.7,depth-.15,.18,.91,.27)
    box(0xffeaca,x,h-.49,depth*.55,1.09,.082,.29)
  }
  box(stone,0,h/2,depth/2,span-.06,.2,depth+.09)
  box(red,0,h/2+.23,depth-.15,span-.12,.32,.2)
  box(wood,0,h/2+1.02,depth-.15,span-.12,.1,.19)
  for(let i=-17;i<=17;i++)box(i%5?metal:bronze,i*step/5,h/2+.68,depth-.15,.062,.61,.08)
  box(red,0,h-.24,depth/2,span,.4,depth+.1)
  box(stone,0,h+.04,depth/2,span,.16,depth+.24)
  box(wood,0,h+.32,depth/2,span-.08,.42,depth+.04)
  for(let i=-18;i<=18;i++)box(wood,i*span/38,h-.42,depth-.25,.14,.16,1.35)
  box(buildingPalette(41).roofColor,0,h+.43,depth-.07,span+.28,.18,.94)
}

function balconies(k,span,h,levels,staff,front){
  const {box}=k
  // Match blockShell's window repeat so partitions land on the masonry strips.
  const count=Math.round(span/3.65),pitch=span/count,rise=h/levels
  const depth=front?1.28:1.56,rail=depth-.08
  const lobby=front?(staff?1:3):0
  if(front)for(let j=0;j<=lobby;j++){
    box(staff?brick:red,(j-lobby/2)*pitch,(h+rise)/2,.32,.31,h-rise,.68)
  }
  for(let i=0;i<count;i++){
    const x=(i+.5-count/2)*pitch
    const balcony=Math.abs(x)>=pitch*lobby/2&&(!staff||i%2===1)
    if(!balcony){
      for(let n=1;n<levels;n++){
        box(staff?stone:brick,x,(n+.86)*rise,.31,pitch-.13,.15,.7)
        box(staff?concrete:stone,x,n*rise+.68,.19,pitch-.57,.14,.46)
        if(front&&Math.abs(x)<pitch*lobby/2){
          for(const u of [-.26,0,.26])box(staff?metal:stone,x+u*pitch,n*rise+1.77,.43,.096,2.09,.31)
        }
      }
      continue
    }
    for(let n=1;n<levels;n++){
      const y=n*rise
      if(staff){
        box(stone,x,y,depth/2,pitch-.17,.19,depth)
        box(0x708887,x,y+.59,rail,pitch-.37,.79,.08)
        box(0xb8ccc2,x,y+.89,rail+.048,pitch-.39,.066,.024)
        box(metal,x,y+.18,rail,pitch-.27,.07,.12)
        box(metal,x,y+1.03,rail,pitch-.23,.083,.15)
        box(metal,x,y+.57,rail+.05,.052,.89,.06)
      }else{
        box(red,x,y+.225,rail,pitch-.08,.27,.16)
        balconyScreen(k,x,y+.637,rail,pitch-.29,.57)
        box(stone,x,y+.975,rail,pitch,.12,.215)
        if((n*3+i)%5===0){
          box(concrete,x+.86,y+2.49,.405,.89,.57,.46)
          box(metal,x+.86,y+2.49,.65,.68,.36,.046)
          for(const a of [-.09,.045])box(0xc2c9c2,x+.86,y+2.49+a,.68,.67,.032,.035)
        }
      }
    }
    if(staff){
      for(const s of [-1,1])box(brick,x+s*(pitch/2-.13),(h+rise)/2,depth/2,.17,h-rise,depth)
    }else{
      box(stone,x-pitch/2+.09,(h+rise)/2,rail/2,.145,h-rise,rail)
      box(brick,x-pitch/2+.09,(h+rise)/2,rail,.18,h-rise,.22)
      if(front&&Math.abs(x)<pitch*(lobby/2+1)){
        const end=x-Math.sign(x)*(pitch/2-.09)
        if(x<0)box(brick,end,(h+rise)/2,rail,.18,h-rise,.22)
        for(let n=1;n<levels;n++){
          box(stone,end,n*rise+.34,rail/2,.15,.52,rail)
          box(red,end,n*rise+1.03,rail/2,.15,.1,rail)
        }
      }
    }
  }
  if(!staff){
    box(brick,span/2-.09,(h+rise)/2,rail,.18,h-rise,.22)
    for(let n=1;n<=levels;n++)box(stone,0,n*rise,depth/2,span-.04,.18,depth+.08)
  }
}

function diningRoof({box},roof,w,d,front,span,y){
  const wing=(w-span)/2,split=front-wing*.64
  roof(0,y+.16,(split-d/2)/2,w+.8,split+d/2+.66,2.35,false,true)
  roof(0,y+.16,(split+d/2)/2,span-.38,d/2-split+.58,1.41,false,true)
  for(const s of [-1,1]){
    const x=s*(span+wing)/2,z=(split+d/2)/2
    box(diningBrick,x,y+.79,z,wing-.94,1.58,wing-.98)
    box(stone,x,y+.36,z,wing-.68,.17,wing-.72)
    for(const face of [-1,1]){
      box(metal,x,y+.98,z+face*(wing-.94)/2,wing-1.64,.92,.1)
      for(let j=-3;j<=3;j++)box(bronze,x+j*.74,y+.98,z+face*(wing-.78)/2,.08,.94,.09)
    }
    box(red,x,y+1.58,z,wing-.44,.24,wing-.44)
    roof(x,y+1.85,z,wing+.22,wing+.22,1.66,false,true,true)
  }
}

function residentialRoof({box},roof,w,d,front,back,span,y,staff){
  const wing=(w-span)/2,mid=(front+back)/2
  if(staff)box(buildingPalette(42).roofColor,0,y+.036,mid,span,.08,front-back)
  else roof(0,y+.18,mid,w+1.64,front-back+2.12,3.18,false,true,false,true)
  for(const s of [-1,1]){
    box(concrete,s*(span+wing)/2,y+.036,0,wing,.08,d)
    const x=s*span*.33,z=mid-1.3
    box(staff?stone:brick,x,y+.94,z,6.25,1.82,4.48)
    for(const face of [-1,1]){
      box(metal,x,y+1.12,z+face*2.25,4.5,.86,.09)
      for(let i=-1;i<=1;i++)box(concrete,x,y+1.12+i*.22,z+face*2.34,4.62,.08,.16)
    }
    box(staff?red:stone,x,y+1.86,z,6.76,.19,4.96)
    if(!staff)roof(x,y+2.1,z,7.14,5.4,1.13,false,true)
  }
  if(staff){
    box(brick,0,y+.78,mid,10,1.46,5.2)
    box(stone,0,y+1.52,mid,10.62,.18,5.76)
    roof(0,y+1.77,mid,11.2,6.16,1.24,false,true)
  }
}

export function guideBuilding(k,b,site,h,roof){
  const {ring,box:{x,z,w,d},levels}=b,{box,local}=k
  const food=site.id===41,staff=site.id===42,zone=zones[site.id]
  const deck=h+.53,front=site.point[1]-z
  // The clockwise, axis-aligned guide rings have a central span and two returns.
  // kit.local holds one frame at a time, so the edges and roof use sibling frames.
  let span,back
  ring.forEach(([u,v],i)=>{
    const [a,c]=ring[(i+1)%ring.length],dx=a-u,dz=c-v,len=Math.hypot(dx,dz)
    const entrance=dx>0&&u<site.point[0]&&a>site.point[0],rear=dx<0&&a<x&&u>x
    if(entrance)span=len
    if(rear)back=v-z
    local((u+a)/2,(v+c)/2,1,1,1,()=>{
      box(food?red:brick,0,h+.24,.045,len,.5,.26)
      box(stone,0,deck-.04,.09,len+.08,.14,.45)
      if(!food){
        box(staff?stone:brick,0,deck+.34,-.08,len,.7,.22)
        box(staff?metal:stone,0,deck+.72,-.08,len+.08,.1,.38)
      }
      if(len<4)return
      if(entrance&&food){diningGallery(k,site,h,len,d/2-front);return}
      if(!entrance)box(base,0,.24,.07,len,.48,.32)
      for(let n=1;n<levels;n++)box(staff?concrete:stone,0,h*n/levels-.09,.1,len,.22,.53)
      if(!food&&(entrance||rear)){
        balconies(k,len,h,levels,staff,entrance)
        if(entrance)doorway(k,site,staff?6.9:8.1,staff?2.38:2.83,h/levels-.58)
      }else{
        const bays=Math.round(len/3.65)
        for(let j=0;j<=bays;j++){
          const edge=j===0||j===bays
          box(edge?red:food?diningBrick:brick,(j/bays-.5)*(len-.34),h/2,.14,edge?.45:.24,h,edge?.54:.4)
        }
        for(let n=0;n<levels;n++)box(staff?stone:concrete,0,(n+.85)*h/levels,.34,len-.34,.12,.76)
      }
    },Math.atan2(dz,dx),zone)
  })
  local(x,z,1,1,1,()=>{
    if(food)diningRoof(k,roof,w,d,front,span,deck)
    else residentialRoof(k,roof,w,d,front,back,span,deck,staff)
  },site.yaw,zone)
}
