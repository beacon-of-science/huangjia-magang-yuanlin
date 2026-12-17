import {rand,pick} from './draw.js'
import {gateway,tower,water,bridges,nearPath,wet,lanes,altar,clearVista} from './layout.js'
export {foliage} from './foliage-trees.js'

const pi=Math.PI

function bench(k,x,z,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw),rot=[0,yaw,0]
  function bar(color,u,y,v,w,h,d){k.box(color,x+c*u+s*v,y,z-s*u+c*v,w,h,d,rot)}
  for(let i=0;i<5;i++)bar(0xa45e36,0,.51,i*.113-.24,2.19,.069,.097)
  for(let i=0;i<3;i++)bar(0xad6638,0,.72+i*.146,-.27,2.19,.119,.066)
  for(const u of [-.84,.84]){
    bar(0x354a48,u,.5,-.27,.082,1.06,.087);bar(0x354a48,u,.25,.18,.082,.5,.093)
    bar(0x354a48,u,.43,0,.09,.07,.57)
  }
  k.wall(x,z,2.19*Math.abs(c)+.52*Math.abs(s),2.19*Math.abs(s)+.52*Math.abs(c),1.02)
}

function fingerpost(k,x,z,names,yaw=0){
  k.cyl(0x30423e,x,1.88,z,.079,3.76);k.cyl(0x9b8a69,x,.33,z,.162,.66)
  k.orb(0xc49b57,x,3.85,z,.144,.17,.144);k.wall(x,z,.28,.28,3.85)
  for(let i=0;i<names.length;i++){
    const h=3.41-i*.52,c=Math.cos(yaw),s=Math.sin(yaw)
    k.box(0x433631,x,h,z,2.67,.48,.12,[0,yaw,0])
    for(const side of [-1,1]){
      const name=side===1?names[i]:names[i].replace(/[←→↑↓]/g,a=>({'←':'→','→':'←','↑':'↓','↓':'↑'})[a])
      k.sign(name,x+side*s*.091,h,z+side*c*.091,2.61,.448,yaw+(side<0?pi:0))
    }
  }
}

const hedgeGreens=[0x486e3b,0x567e38,0x447644,0x37643c]
const azaleas=[0xf26f8a,0xcf3860,0xffb3b0,0xe4426c]
const bedding=[0xffc533,0xfc7656,0xfff2d3,0xed4562,0xffbab5]
export function shrub(k,beds,x,y,z,flowers,raised=false){
  const tone=pick(hedgeGreens),a=rand()*pi,petals=[]
  k.blob(tone,x,y,z,raised?.62:.55,raised?.37:.31,.58,[0,a,.13])
  if(flowers)for(let j=0;j<(raised?4:6);j++){
    const dx=rand()-.5,color=pick(raised?bedding:azaleas),dz=rand()-.5
    const height=(raised?.34:.27)+rand()*.11,yaw=rand()*pi*2
    petals.push({dx,dz,color,height,yaw,size:(raised?.155:.12)+rand()*.07})
  }
  beds.push({x,y,z,a,petals})
}

function hedge(k,beds,x,z,w,d,h,flowers){
  k.box(0x395c35,x,h*.38,z,w*.94,h*.8,d*.99)
  k.wall(x,z,w,d,h)
  const n=Math.ceil(Math.max(w,d)*1.7)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n-.5,dx=w>d?t*w:0,dz=w>d?0:t*d
    shrub(k,beds,x+dx,h*.86,z+dz,flowers)
  }
}

export function gardens(k,tree,beds=[]){
  const stone=0xc4c0ad
  for(const s of [-1,1]){
    for(let j=0;j<8;j++){
      const z=-57-j*22
      hedge(k,beds,16.7*s+gateway.x*(238+z)/200,j===0?-68:z,.93,j===0?4:16,.61,j%3===1)
      if(j>0&&j%2===0)bench(k,14.5*s,z+4,-s*pi/2)
    }
    for(let j=0;j<4;j++){
      const z=-320-j*14
      if(j!==2)hedge(k,beds,s*37,z,1.23,11,.66,true)
      // Keep the crossing clear of trunks and the flared root collars.
      tree(s*44,j===2?-356:z,7.4+rand(),false)
    }
    for(let j=0;j<5;j++){
      const z=-426-j*16
      if(j!==2)hedge(k,beds,s*(j<2?30:26),z,1.22,11,.79,true)
      const offset=j<2?32:j%2?21:s===1&&j<4?28:30
      tree(s*offset,z+2,6.1+rand()*2,j%2===0)
      if(j%2)bench(k,s*40,z,-s*pi/2)
    }
    for(const d of [10,15,21]){
      const z=altar.z-36
      k.box(0x9f7461,altar.x+s*d,-.006,z,.24,.028,57,null,false)
    }
  }
  for(let i=0;i<9;i++){
    const a=i*.42+.4,x=tower[0]+21*Math.cos(a),z=tower[1]+23*Math.sin(a)
    if(wet(x,z)||clearVista(x,z)||lanes.some(l=>nearPath(l,x,z,2)))continue
    tree(x,z,7.9+rand()*.96,'gold')
  }
  // Stone edging follows surveyed points. Leave gaps at footbridges and along the landing.
  for(const region of water)region.ring.forEach(([x,z],i)=>{
    const [u,v]=region.ring[(i+1)%region.ring.length],len=Math.hypot(x-u,z-v),parts=Math.ceil(len/3.2)
    const angle=Math.atan2(z-v,u-x)
    for(let j=0;j<parts;j++){
      const a=x+(u-x)*(j+.5)/parts,b=z+(v-z)*(j+.5)/parts
      if(b>-358||b< -610||Math.abs(a)>244||bridges.some(r=>nearPath(r,a,b,1.85))||Math.hypot(a-62,b+422)<4)continue
      k.box(stone,a,.033,b,len/parts+.04,.21,.47,[0,angle,0])
      if(Math.abs(a)<58){
        k.box(0xe9deca,a,.6,b,.24,1.19,.24,[0,angle,0]);k.orb(0xe3d8bf,a,1.28,b,.15,.171,.15)
        for(const y of [.34,1.02])k.box(0xece4d1,a,y,b,len/parts+.1,.118,.11,[0,angle,0])
      }
    }
  })
  for(const [x,z,names,yaw] of [[10,-30,['南方大道 ↑','珠江大道 ↔']],[-9,-230,['秋实堂 ←','春华堂 →','行政楼 ↑']],
    [8,-303,['行政楼 ↑','虹桥 →']], [30,-458,['图书馆 ↑','紫荆坛 ↓']], [69.6,-356,['虹桥 →','行政楼 ←']],
    [133,-374,['牡丹亭 ↑','凌云塔 ↑']], [205,-530,['图书馆 ←','生活区 →'],pi], [393,-321,['综合馆 ↓','陶然轩 ↑']]])fingerpost(k,x,z,names,yaw)
  for(const z of [-37,-238,-308])for(let j=-5;j<=5;j++)k.box(0xe9e1cf,j*1.01,.006,z,.58,.012,8.5,null,false)
}
