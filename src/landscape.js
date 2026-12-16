import * as T from 'three'
import {paint,rand,pick} from './draw.js'
import {gateway,tower,water,bridges,nearPath,wet,lanes,altar,clearVista} from './layout.js'

const pi=Math.PI
function leafTexture(){
  const map=paint(512,512,(ctx,w,h)=>{
    const clumps=[]
    for(let i=0;i<130;i++){
      const theta=i*2.39996,d=105*Math.sqrt(rand())+70*rand()
      const cx=w/2+Math.sin(theta)*d,cy=h*.51+Math.cos(theta)*d*.91
      clumps.push([cx,cy,rand()*pi])
    }
    for(const [x,y] of clumps){
      ctx.strokeStyle='#534c34';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(256,380)
      ctx.quadraticCurveTo(256+(x-256)*.32,y+16,x,y);ctx.stroke()
    }
    clumps.sort((a,b)=>b[1]-a[1])
    for(const [x,y,a] of clumps){
      const brightness=164+(256-y)*.24+rand()*30
      for(let j=0;j<49;j++){
        const phi=j*2.39996+a,t=Math.pow(rand(),.6)*61
        const v=brightness+36*rand()+.73*t*Math.sin(phi)
        ctx.fillStyle=`rgb(${v},${v},${v*.91})`
        ctx.beginPath();ctx.ellipse(x+t*Math.cos(phi),y-t*Math.sin(phi),6+rand()*7,2.5+rand()*4,a+Math.cos(phi)*2,0,2*pi);ctx.fill()
      }
    }
  })
  map.name='Broadleaf canopy';return map
}

// Crossed canopy layers are binned by position for frustum culling and portable GLB export.
export function foliage(k,trees){
  const material=new T.MeshLambertMaterial({map:leafTexture(),vertexColors:true,side:T.DoubleSide,alphaTest:.45,alphaToCoverage:true})
  const batches=new Map(),col=new T.Color()
  for(const [x,z,h,bloom,close] of trees){
    const id=`${Math.round(x/180)}_${Math.round(z/180)}`
    if(!batches.has(id))batches.set(id,{indices:[],pos:[],uv:[],color:[],normals:[]})
    const {indices,pos,uv,color,normals}=batches.get(id)
    const hue=bloom==='gold'?0xffd957:bloom?0xf594a9:pick([0x6cad54,0x4c9954,0x7cba53,0x82ac4b,0x52965a,0x609940])
    const size=close?.82:.75
    for(let n=0;n<(close?12:5);n++){
      const a=2.4*n+x,dx=Math.cos(a),dz=Math.sin(a),r=h*(n===0?.02:rand()*.22)
      const cx=x+r*dx,cy=h*(n===0?.98:.64+rand()*.26),cz=z+r*dz
      const half=h*size*(.48+rand()*.18),tilt=.18+rand()*.66,start=pos.length/3
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        pos.push(cx+half*(u*dz+v*dx*tilt),cy+half*v*(1-tilt*.45),cz+half*(-u*dx+v*dz*tilt))
        normals.push(dx*.26,.93,dz*.26);uv.push((u+1)/2,(v+1)/2)
        col.set(hue).multiplyScalar((v<0?.64:1.18)*(n%2?.91:1.09));color.push(col.r,col.g,col.b)
      }
      indices.push(start,start+1,start+2,start,start+2,start+3)
    }
  }
  for(const [key,b] of batches){
    const geo=new T.BufferGeometry()
    for(const [attribute,values] of [['position',b.pos],['uv',b.uv],['normal',b.normals],['color',b.color]])geo.setAttribute(attribute,new T.Float32BufferAttribute(values,attribute==='uv'?2:3))
    geo.setIndex(b.indices)
    k.mesh(geo,material,0,0,0).name='Canopy_'+key
  }
}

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

function hedge(k,x,z,w,d,h,flowers){
  k.box(0x476834,x,h*.46,z,w,h*.91,d)
  k.wall(x,z,w,d,h)
  const n=Math.ceil(Math.max(w,d)*1.7)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n-.5,dx=w>d?t*w:0,dz=w>d?0:t*d
    k.blob(pick([0x689343,0x729740,0x548640,0x437b3f]),x+dx,h*.86,z+dz,.68,.35,.64,[0,rand()*pi,.2])
    if(flowers)for(let j=0;j<6;j++)k.blob(pick([0xf26f8a,0xc52e5b,0xffacaf,0xe4426c]),x+dx+rand()-.5,h+.105+rand()*.18,z+dz+rand()-.5,.12,.115,.12,[rand(),rand(),0],false)
  }
}

export function gardens(k,tree){
  const stone=0xc4c0ad
  for(const s of [-1,1]){
    for(let j=0;j<8;j++){
      const z=-57-j*22
      hedge(k,16.7*s+gateway.x*(238+z)/200,z,.93,16,.61,j%3===1)
      if(j%2===0)bench(k,14.5*s,z+4,-s*pi/2)
    }
    for(let j=0;j<4;j++){
      const z=-320-j*14
      if(j!==2)hedge(k,s*37,z,1.23,11,.66,true)
      tree(s*44,z,7.4+rand(),false)
    }
    for(let j=0;j<5;j++){
      const z=-426-j*16
      if(j!==2)hedge(k,s*26,z,1.22,11,.79,true)
      tree(s*(j%2?21:30),z+2,6.1+rand()*2,j%2===0)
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
