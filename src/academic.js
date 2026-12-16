import * as T from 'three'
import {paint} from './draw.js'
import {terraces} from './layout.js'
import {libraryMasonry} from './library-exterior.js'
export {libraryBuilding} from './library-exterior.js'

const limestone=0xe2d9c6,granite=0xadaea5,umber=0x543934,red=0x913b2b,bronze=0x725438,green=0x2b5352

export function academicGlazing(library){
  if(library)return libraryMasonry()
  const map=paint(512,512,c=>{
    c.fillStyle='#ab513a';c.fillRect(0,0,512,512)
    for(let y=0;y<512;y+=12){
      c.fillStyle='#e6bd9366';c.fillRect(0,y,512,1)
      for(let x=y%24?0:18;x<512;x+=36)c.fillRect(x,y,1,12)
    }
    const left=57,top=70,h=305,n=4,w=(512-left*2)/n
    c.fillStyle='#622e22';c.fillRect(left-10,top-10,w*n+20,h+20)
    const sky=c.createLinearGradient(0,top,0,top+h)
    sky.addColorStop(0,'#263f4a');sky.addColorStop(.34,'#709298');sky.addColorStop(.66,'#405b60');sky.addColorStop(1,'#213f41')
    for(let i=0;i<n;i++){
      c.fillStyle=sky;c.fillRect(left+i*w+3,top,w-6,h)
      c.fillStyle='#c8e1eb88';c.fillRect(left+i*w+3,top,3,h)
      c.fillStyle='#342925';c.fillRect(left+i*w,top+h*.26,w,7)
    }
    c.fillStyle='#9d9384';c.fillRect(left-15,top+h+9,w*n+30,13)
    const shade=c.createLinearGradient(0,0,0,108);shade.addColorStop(0,'#27131098');shade.addColorStop(1,'#27131000')
    c.fillStyle=shade;c.fillRect(0,0,512,108)
  })
  const lit=paint(512,512,c=>{
    c.fillStyle='#000';c.fillRect(0,0,512,512)
    for(let j=0;j<8;j++)for(let i=0;i<8;i++)if((7*i+5*j*i+j)%13<5){
      c.fillStyle=(i+j)%3?'#f6d798':'#c5dadc'
      c.fillRect(i*64+8,j*64+9,48,39)
    }
  })
  for(const m of [map,lit])m.wrapS=m.wrapT=T.RepeatWrapping
  lit.repeat.set(.125,.125)
  const mat=new T.MeshStandardMaterial({map,emissiveMap:lit,emissive:0xffffff,emissiveIntensity:0,side:T.DoubleSide,roughness:.51})
  mat.name='CampusWindows';return mat
}

function bays(k,block,height,zone){
  const floors=4,step=height/floors
  for(const ring of [block.ring,...block.holes])ring.forEach(([x,z],i)=>{
    const [a,b]=ring[(i+1)%ring.length],length=Math.hypot(a-x,b-z)
    if(length<2)return
    const n=Math.max(1,Math.round(length/3.98)),pitch=length/n
    const porch=ring===block.ring&&i===4
    k.local((a+x)/2,(b+z)/2,1,1,1,()=>{
      const {box}=k
      for(let j=0;j<=n;j++){
        const u=j*pitch-length/2
        if(porch&&j>0&&j<n)continue
        box(red,u,height/2,.24,.45,height,.58)
        box(granite,u,.5,.28,.66,1,.72)
        box(umber,u,height-.42,.48,.78,.47,1.14)
        if(j===n||porch)continue
        for(let f=0;f<floors;f++){
          box(limestone,u+pitch/2,f*step+.61,.19,pitch-.18,.14,.49)
          box(red,u+pitch/2,(f+1)*step-.26,.31,pitch-.22,.105,.69)
        }
      }
      for(let f=1;f<=floors;f++){
        if(porch&&f<4)continue
        const loggia=length>13&&(f===1||f===3)
        box(limestone,0,f*step,.42,length+.24,.27,loggia?2.13:1.16)
        if(!loggia)continue
        box(granite,0,f*step+.45,1.39,length,.73,.16)
        box(limestone,0,f*step+.89,1.39,length,.12,.25)
        for(let j=0;j<=n*2;j++)box(limestone,j*pitch/2-length/2,f*step+.56,1.43,.17,1.02,.23)
      }
      box(umber,0,height+.29,.55,length+.24,.4,1.72)
    },Math.atan2(z-b,x-a),zone)
  })
}

function doors(k,centre,level,z,count,span){
  const pitch=span/count
  for(let i=0;i<count;i++){
    const u=centre+(i-(count-1)/2)*pitch
    k.box(bronze,u,level+2.1,z,pitch,4.2,.18)
    k.box(i%2?0x32505b:0x3d6569,u,level+1.57,z+.112,pitch-.103,3.02,.056)
    k.box(green,u,level+3.63,z+.112,pitch-.103,.96,.056)
    k.cyl(0xc9b795,u+(i%2?-1:1)*pitch*.37,level+1.24,z+.21,.024,.75)
  }
}

function bracket(k,x,y,z,w){
  for(const [i,col] of [umber,green,red,limestone].entries()){
    k.box(col,x,y+.2*i,z,w*(1+i*.38),.19,w*(1+i*.31))
  }
}

function hallEntrance(k,t){
  const {box,wall}=k
  // In the north elevation the four columns frame three deep openings.
  // Keep mullions, recessed glass and the lintel in front of the masonry.
  box(0x833b31,0,7.32,.46,26.84,9.52,.63)
  wall(0,.56,26.84,1.12,12)
  doors(k,0,t.h,1.04,4,5.18)
  for(const bay of [-1,0,1]){
    const x=bay*7.1
    for(const [bottom,top] of [[t.h,7.3],[7.52,11.24]]){
      if(!bay&&bottom===t.h)continue
      const y=(top+bottom)/2,h=top-bottom
      box(0x432d28,x,y,.84,5.84,h,.1)
      for(let j=-2;j<=2;j++){
        const u=x+1.125*j
        box((bay+j)%2?0x35454a:0x344143,u,y,.919,1.056,h-.19,.058)
        box(umber,u+.56,y,.992,.086,h,.145)
        box(0x764133,u,top-.91,1.01,1.13,.091,.15)
      }
      for(const s of [-1,1])box(red,x+s*2.91,y,1,.19,h,.34)
      box(0x917f70,x,bottom+.05,1.02,5.94,.125,.47)
    }
  }
  for(const s of [-1,1]){
    box(0x682f25,s*3.55,7.24,1.04,.54,8.19,.59)
    box(0x772f25,s*10.68,7.24,1.04,.58,8.19,.59)
    box(granite,s*12.08,3.28,1.13,2.23,.4,.79)
    for(const i of [-1,0,1])box(0x9f5948,s*(12.08+i*.56),7.48,.91,.24,7.97,.28)
  }
  for(const [y,d] of [[7.39,.27],[11.23,.34],[11.71,.55]])box(umber,0,y,1.12,26.93,d,.59)
  for(let i=-2;i<=2;i++)box(0x83402e,i*7.1,11.67,2.63,.31,.47,5.12)
  box(0x582922,0,11.59,3.39,29.12,.56,.61)
  box(0x965736,0,11.29,3.59,28.85,.066,.24)
  k.sign('行政楼',0,7.65,1.46,4.28,.91)
}

export function arenaBuilding(k,b,h,roof){
  const {x,z,w,d}=b.box
  k.local(x,z,1,1,1,()=>{
    const {box}=k
    roof(0,h+.69,0,w+3.74,d+3.74,7.82,true,true)
    for(const side of [-1,1]){
      for(const u of [-1,1]){
        const px=u*(w/2-4.82),pz=side*(d/2-4.76)
        box(0x9b4434,px,h/2,pz,10.44,h+1.14,10.62)
        roof(px,h+1.28,pz,13.86,13.86,3.37,false,true,true)
        for(const off of [-4.79,4.79])box(limestone,px+off,h/2,pz+side*5.41,.69,h,.43)
        for(let t=-1;t<=1;t++)box(0x38535d,px+t*2.44,9.23,pz+side*5.36,1.73,9.37,.13)
      }
      for(let i=-3;i<=3;i++){
        const px=5.66*i,y=11.65,pz=side*(d/2+.59),radius=2.21
        box(0x354d56,px,y-2.58,pz,2*radius,5.21,.46)
        const pane=new T.CircleGeometry(radius,28,0,Math.PI)
        k.mesh(pane,new T.MeshLambertMaterial({color:0x354d56,side:T.DoubleSide}),px,y,pz+side*.24)
        k.mesh(new T.RingGeometry(radius,radius+.29,32,1,0,Math.PI),new T.MeshLambertMaterial({color:limestone,side:T.DoubleSide}),px,y,pz+side*.34)
        for(const s of [-1,1])box(limestone,px+2.35*s,y-2.59,pz+side*.25,.27,5.23,.34)
        for(let j=-2;j<=2;j++)box(umber,px+j*.79,y-1.85,pz+side*.28,.082,6.58,.11)
        box(umber,px,y,pz+side*.28,4.42,.14,.11)
      }
      box(limestone,0,6.35,side*(d/2+.66),41.64,.38,1.81)
    }
  },0,'Arena_'+b.id)
}

export function administrationBuilding(k,b,h,roof){
  const t=terraces[0],zone='Administration_Hall'
  bays(k,b,h,zone)
  k.local(t.x,t.z,1,1,1,()=>{
    const {box,wall,cyl}=k
    for(const s of [-1,1]){
      roof(s*52.27,h+.7,-11.16,22.44,22.64,3.32)
      roof(s*28.47,h+.58,-10.73,29.7,17.85,2.87)
      for(let i=0;i<=7;i++){
        const x=s*(14.83+i*3.92)
        box(red,x,7.79,-.2,.62,15.58,.75)
        box(granite,x,.51,-.2,.93,1.02,1.04)
        bracket(k,x,14.82,-.21,.84)
      }
      for(const x of [3.55,10.65]){
        cyl(0xbb6257,s*x,7.46,3.34,.51,8.76);wall(s*x,3.34,1.08,1.08,11.94)
        box(limestone,s*x,3.52,3.34,1.27,.84,1.27)
        for(const [y,r] of [[3.97,.57],[4.08,.52],[10.96,.5],[11.02,.61]])cyl(0xcdb58c,s*x,y,3.34,r,.11)
        bracket(k,s*x,11.12,3.34,1.31)
      }
    }
    hallEntrance(k,t)
    box(umber,0,12.06,2.42,31.34,.46,5.48)
    for(let i=-33;i<=33;i++)box(i%2?red:umber,i*.47,12.37,4.69,.26,.28,1.53)
    roof(0,12.61,2.25,34.64,7.48,2.2,true)
    box(0x954433,0,h+2.22,-11.08,28.98,3.8,21.76)
    for(let i=-7;i<=7;i++){
      box(0x38565f,i*1.81,h+2.23,-.07,1.56,2.48,.32)
      box(limestone,i*1.81-.9,h+2.26,.13,.22,3.5,.42)
    }
    box(umber,0,h+4.19,-11.08,32.54,.49,24.43)
    roof(0,h+4.57,-11.16,33.05,25.24,4.26,true)
  },t.yaw,zone)
}
