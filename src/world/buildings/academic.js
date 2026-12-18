import * as T from 'three'
import {paint} from '../../shared/utils/draw.js'
import {terraces} from '../map/layout.js'
import {libraryMasonry} from './library-exterior.js'
import {arenaExterior} from './arena-exterior.js'
import {patina,reflectedTrees} from '../../shared/materials/photo-surfaces.js'
import {buildingPalette} from './building-palette.js'
import {profile,porticoPlaque} from './campus-porticos.js'
export {libraryBuilding} from './library-exterior.js'

const limestone=0xe2d9c6,granite=0xadaea5,umber=0x543934,red=0x913b2b,bronze=0x725438,green=0x2b5352
const rose=0xc47770,clay=0xac5341,brass=0xc59a55,sides=[-1,1]

export function academicGlazing(library){
  if(library)return libraryMasonry()
  const map=paint(512,512,c=>{
    c.fillStyle='#'+buildingPalette(0).wall.toString(16);c.fillRect(0,0,512,512)
    for(let y=0;y<512;y+=12){
      c.fillStyle='#e6bd9366';c.fillRect(0,y,512,1)
      for(let x=y%24?0:18;x<512;x+=36)c.fillRect(x,y,1,12)
    }
    patina(c,'brick',6)
    const left=57,top=70,h=305,n=4,w=(512-left*2)/n
    c.fillStyle='#622e22';c.fillRect(left-10,top-10,w*n+20,h+20)
    const sky=c.createLinearGradient(0,top,0,top+h)
    sky.addColorStop(0,'#263f4a');sky.addColorStop(.34,'#709298');sky.addColorStop(.66,'#405b60');sky.addColorStop(1,'#213f41')
    for(let i=0;i<n;i++){
      c.fillStyle=sky;c.fillRect(left+i*w+3,top,w-6,h)
      reflectedTrees(c,left+i*w+3,top,w-6,h,i,.27)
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
    k.local((a+x)/2,(b+z)/2,1,1,1,()=>{
      if(ring===block.ring){
        if(i===4)return
        if([0,2,6,8].includes(i))return hallWing(k,length,height,i===0||i===8)
      }
      const {box}=k
      for(let j=0;j<=n;j++){
        const u=j*pitch-length/2
        box(red,u,height/2,.24,.45,height,.58)
        box(granite,u,.5,.28,.66,1,.72)
        box(umber,u,height-.42,.48,.78,.47,1.14)
        if(j===n)continue
        for(let f=0;f<floors;f++){
          box(limestone,u+pitch/2,f*step+.61,.19,pitch-.18,.14,.49)
          box(red,u+pitch/2,(f+1)*step-.26,.31,pitch-.22,.105,.69)
        }
      }
      for(let f=1;f<=floors;f++){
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

const arms=profile([[-.46,0],[-.46,-.15],[-.29,-.15],[-.29,-.3],[-.14,-.3],[-.14,-.44],
  [.14,-.44],[.14,-.3],[.29,-.3],[.29,-.15],[.46,-.15],[.46,0]])

function bracketRow(k,width,y,z,count){
  k.box(umber,0,y+.05,z,width+.5,.21,.86)
  for(let i=0;i<count;i++){
    const u=width*((i+.5)/count-.5)
    k.instance(arms,0x63312a,u,y,z+.08,1,1,.51)
    k.box(0x833527,u,y-.16,z+.19,.18,.19,1.07)
    k.box(umber,u,y-.42,z+.28,.34,.14,.43)
  }
}

function hallWindow(k,x,y,z,w,h){
  const {box}=k
  box(umber,x,y,z,w,h,.18)
  box(0x415961,x,y,z+.113,w-.19,h-.18,.075)
  box(0x687e84,x,y+h*.34,z+.161,w-.17,h*.22,.046)
  box(umber,x,y+h*.203,z+.186,w,.082,.096)
  box(0x743d36,x,y,z+.183,.08,h,.104)
  box(0xc2a18c,x,y-h/2,z+.04,w+.19,.093,.46)
}

// The plaza side in 720yun 8719298 has a stone basement and two recessed
// rows of windows. Follow each of the four offsets in the surveyed outline.
function hallWing(k,width,h,end){
  const {box,cyl}=k,n=end?4:7,pitch=width/n,base=terraces[0].h,z=end?1.23:2.56
  box(clay,0,h/2,.15,width,h,.32)
  box(granite,0,base/2,.35,width,base,.44)
  box(limestone,0,base-.15,z/2,width,.38,z+.97)
  box(umber,0,h-.16,z/2,width,.35,z+.89)
  box(rose,0,h-1.11,z,width,1.17,.61)
  box(limestone,0,h-1.69,z,width,.14,.77)
  bracketRow(k,width,h-.44,z,n*3)
  for(let i=0;i<=n;i++){
    const x=i*pitch-width/2,u=x+pitch/2
    cyl(rose,x,(h+base-1)/2,z,.41,h-base-1)
    cyl(limestone,x,base+.26,z,.49,.54)
    box(0x834134,x,h-1.11,z,1.02,.23,1.03)
    if(i===n)continue
    const w=pitch*.64
    hallWindow(k,u,1.52,.59,w,.97)
    for(const y of [base+2.32,h-3.77])hallWindow(k,u,y,.35,w,2.31)
    const sill=h-5.1
    box(limestone,u,sill,.48,pitch,.19,.87)
    if(end)continue
    box(umber,u,sill-.55,.53,w,.81,.39)
    for(let j=-1;j<=1;j++)box(0xcd9586,u,sill-.55+j*.235,.78,w+.05,.097,.24,[.18,0,0])
    for(const s of sides)box(rose,u+s*w*.34,sill-.56,.82,.074,.82,.12)
  }
}

function hallEntrance(k,t,h){
  const {box,wall,cyl}=k,lintel=h-2.21
  const corner=profile([[0,0],[1.36,0],[1.36,-.18],[1.14,-.18],[.94,-.36],[.63,-.33],[.43,-.59],[0,-.69]])
  // Preserve the landing, four column axes and collision volumes. The square
  // returns at the sides flank two storeys of glass set back behind the posts.
  box(0x984938,0,h/2,.41,29.24,h,.73)
  wall(0,.56,26.84,1.12,12)
  doors(k,0,t.h,1.04,4,4.76)
  box(0x9b602d,0,6.69,1.25,4.88,1.17,.29)
  box(brass,0,7.32,1.23,5.14,.11,.43)
  box(umber,0,7.47,.86,21.31,.11,.28)
  porticoPlaque(k,'行政楼',8.14,1.44,6.58,.97,0x391e21)
  for(const s of sides){
    box(brass,s*2.39,5.19,1.24,.16,4.18,.36)
    box(0x75411d,s*1.22,4.6,1.24,.11,3.01,.26)
    for(const x of [1.86,5.32,8.85]){
      if(x>2)hallWindow(k,s*x,5.15,.86,1.95,2.28)
      hallWindow(k,s*x,10.87,.86,2.07,2.41)
    }
    const u=s*12.81
    box(clay,u,lintel/2,1.96,3.62,lintel,3.52)
    box(0x793921,u,8.02,3.731,2.79,9.16,.07)
    box(0xb9624c,u,8,3.804,2.61,8.95,.11)
    box(granite,u,t.h/2,2.01,3.69,t.h,3.73)
    box(limestone,u,t.h,2.17,3.81,.24,3.74)
    // The side landings turn outward behind the planted square returns.
    box(granite,s*15.63,t.h/2,4.29,8.03,t.h,5.62)
    box(limestone,s*15.63,t.h-.053,4.29,8.18,.106,5.82)
    for(let i=0;i<t.steps;i++){
      const top=t.h-i*t.rise,x=s*(19.63+(i+.5)*.386)
      box(granite,x,top/2,4.29,.387,top,4.38)
      box(limestone,x,top-.021,4.29,.394,.046,4.43)
    }
    for(const edge of [2.12,6.46]){
      k.beam(granite,[s*19.54,t.h+.34,edge],[s*27.35,.34,edge],.41,true)
      k.beam(limestone,[s*19.54,t.h+.61,edge],[s*27.35,.61,edge],.108,true)
      for(let j=0;j<=4;j++){
        const x=s*(19.54+j*1.95),h=t.h*(1-j/4)
        box(granite,x,h+.41,edge,.28,.88,.28);box(limestone,x,h+.9,edge,.37,.128,.37)
      }
    }
    const bed=s*16.39
    box(granite,bed,.194,10.49,8.72,.444,5.31);box(limestone,bed,.43,10.49,8.83,.121,5.38)
    box(0x476f36,bed,.588,10.49,8.36,.201,4.91)
    for(let j=-8;j<=8;j++)for(let row=0;row<3;row++){
      const x=bed+j*.47,z=11.69+row*.492
      k.blob(row===2?0x39572e:0x698735,x,.705,z,.39,.31,.33,[.05,j,.13])
      for(let i=0;i<3;i++)k.blob([0xbd2736,0xd9353c,0xf36054][(i+j+9)%3],x+.16*Math.sin(i+j),.96+.057*Math.cos(5*i+j),z+.19*Math.cos(2*i+j),.143,.104,.145)
    }
    wall(bed,10.49,8.72,5.35,.94)
    for(const x of [3.55,10.65]){
      const post=s*x
      wall(post,3.34,1.08,1.08,11.94)
      cyl(rose,post,(t.h+lintel)/2,3.34,.51,lintel-t.h+.25)
      box(limestone,post,t.h+.34,3.34,1.2,.68,1.2)
      for(const [y,r] of [[t.h+.71,.59],[t.h+.82,.55],[lintel-.13,.56],[lintel,.65]])cyl(0xdfafa0,post,y,3.34,r,.13)
      for(const direction of sides){
        if(x>4&&direction===s)continue
        k.instance(corner,brass,post+direction*.36,lintel,3.34,1,1,.32,[0,direction<0?Math.PI:0,0])
      }
    }
  }
  box(0xd18a7b,0,lintel+.74,3.21,29.4,1.5,1.21)
  box(0x753128,0,lintel+.63,3.84,29.54,.091,.24)
  box(umber,0,lintel+.05,3.39,29.53,.14,1.19)
  bracketRow(k,29.38,h-.38,3.83,25)
  box(limestone,0,h+.02,2.47,32.66,.52,5.52)
  for(let i=-32;i<=32;i++)box(0x784030,i*.49,h+.26,4.92,.143,.24,1.81)
}

export function arenaBuilding(k,b,h,roof,site){
  arenaExterior(k,b,h,roof,site)
}

export function administrationBuilding(k,b,h,roof){
  const t=terraces[0],zone='Administration_Hall'
  bays(k,b,h,zone)
  k.local(t.x,t.z,1,1,1,()=>{
    const {box,cyl}=k
    for(const s of sides){
      roof(s*52.27,h+.7,-11.16,22.44,22.64,3.32)
      roof(s*28.47,h+.58,-10.73,29.7,23.51,2.87)
    }
    hallEntrance(k,t,h)
    roof(0,h+.69,2.25,36.74,7.48,1.79,true)
    box(clay,0,h+2.98,-11.08,28.98,5.31,21.76)
    for(const x of [-10.65,-3.55,3.55,10.65])cyl(rose,x,h+3.41,.14,.45,3.71)
    for(const bay of [-1,0,1]){
      const count=bay?2:3
      for(let j=0;j<count;j++)hallWindow(k,7.1*bay+(j-(count-1)/2)*1.96,h+3.32,-.12,1.88,2.14)
    }
    box(rose,0,h+4.9,.034,29.09,.86,.62)
    bracketRow(k,28.86,h+5.32,.28,23)
    box(umber,0,h+5.62,-11.08,32.54,.49,24.43)
    roof(0,h+5.97,-11.16,33.05,25.24,3.42,true)
  },t.yaw,zone)
}
