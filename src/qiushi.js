import * as T from 'three'
import {bounds,footprints} from './layout.js'
import {labSideDoors} from './teaching-access.js'

const brick=0xa44a38,clay=0xb85b44,soffit=0x64372e,stone=0xe2daca,base=0xa8a69d
const slate=0x303d51,frame=0x413b37,glass=0x344f59,rail=0x63534a
const pi=Math.PI
const joints=footprints.filter(b=>b.link).flatMap(({ring})=>ring.map((p,i)=>[p,ring[(i+1)%ring.length]]))
const same=([x,z],[u,v])=>Math.hypot(x-u,z-v)<.05
const arch=new T.RingGeometry(.86,1,16,1,0,pi)
const fan=new T.CircleGeometry(1,16,0,pi)
const gable=new T.ExtrudeGeometry(new T.Shape([
  new T.Vector2(-1,0),new T.Vector2(1,0),new T.Vector2(0,1)
]),{depth:1,bevelEnabled:false})

// Four lights and a transom share one thin, outward-facing insert per window.
const grille=new T.BufferGeometry(),vertices=[],indices=[]
for(const [x,y,w,h] of [[-.1875,.55,.014,.65],[0,.55,.022,.65],[.1875,.55,.014,.65],[0,.678,.77,.021]]){
  const i=vertices.length/3
  vertices.push(x-w/2,y-h/2,0,x+w/2,y-h/2,0,x+w/2,y+h/2,0,x-w/2,y+h/2,0)
  indices.push(i,i+1,i+2,i,i+2,i+3)
}
grille.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
grille.setIndex(indices);grille.computeVertexNormals()

function crown(k,roof,w,d,h,tower){
  const y=h+.72
  if(tower){
    k.box(soffit,0,h+.47,0,w+2.43,.34,d+2.43)
    roof(0,y,0,w+3.8,d+3.8,4.35,false,true,true)
    for(const side of [-1,1]){
      const z=side*(d/2+1.48)
      k.instance(gable,stone,0,y-.05,z-(side>0?2.9:0),3.8,2.07,2.9)
      k.box(stone,0,y-.11,z,8.27,.28,.54)
      for(const s of [-1,1]){
        k.box(slate,s*1.93,y+1.06,z-side*1.28,4.7,.19,3.32,[0,0,-s*.5])
        k.beam(soffit,[0,y+1.58,z+side*.04],[s*2.49,y+.25,z+side*.04],.1,true)
      }
    }
    return
  }
  const rise=d*.164
  roof(0,y,0,w+3.28,d+4.72,rise,false,true)
  // A light centre strip leaves the slate hips and ridge ends exposed.
  const width=w-d*.82,depth=d*.29
  k.box(base,0,y+rise*.84,0,width,rise*.4,depth)
  k.box(0xd0cec2,0,y+rise+.22,0,width+.28,.19,depth+.28)
}

function dormer(k,x,y,z){
  const {box}=k
  box(brick,x,y+.57,z-1.65,4.36,1.14,3.3)
  k.instance(gable,brick,x,y+1.14,z-3.3,2.18,1.19,3.3)
  for(const s of [-1,1]){
    const rot=[0,0,-s*Math.atan(1.19/2.18)]
    box(slate,x+s*1.16,y+1.78,z-1.71,2.83,.2,4.12,rot)
    box(stone,x+s*1.16,y+1.65,z+.28,2.76,.105,.19,rot)
  }
  box(frame,x,y+.84,z+.04,2.65,1.13,.13)
  for(let j=-2;j<=2;j++)box(glass,x+j*.51,y+.84,z+.13,.44,.99,.07)
  box(stone,x,y+.26,z+.13,2.96,.13,.41)
}

function archedWindow(k,x,bottom,top,r,z){
  const spring=top-r,span=spring-bottom
  k.box(glass,x,bottom+span/2,z,1.75*r,span,.11)
  k.instance(fan,glass,x,spring,z+.056,.88*r,.88*r,1)
  k.instance(arch,stone,x,spring,z+.09,r,r,1)
  for(const s of [-1,1]){
    k.box(stone,x+s*r*.93,bottom+span/2,z+.04,.14*r,span,.13)
    k.beam(frame,[x,spring,z+.1],[x+s*r*.61,spring+r*.61,z+.1],.061,true)
  }
  k.box(frame,x,spring,z+.1,1.74*r,.085,.09)
  k.box(frame,x,(bottom+top)/2,z+.1,.087,top-bottom,.08)
  k.box(stone,x,bottom,z+.06,2*r+.26,.16,.33)
}

function entrance(k,x,step,main,linked=false){
  const {box}=k,n=main?6:4,width=n*1.02,depth=main?2.75:1.32,height=step*.88
  const face=linked?.09:.46
  box(frame,x,height/2,face,width+.18,height,.18)
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)/2)*1.02
    box(glass,u,.37*height,face+.12,.94,.69*height,.08)
    box(0x527480,u,.864*height,face+.12,.94,.22*height,.08)
    box(0xc5b28c,u+(i%2?-1:1)*.38,1.16,face+.2,.043,.71,.073)
  }
  if(linked)return
  for(const s of [-1,1]){
    const u=x+s*(width/2+.53)
    box(brick,u,height/2,depth-.35,.57,height,.56)
    box(base,u,.36,depth-.35,.76,.72,.76)
    box(stone,u,height-.15,depth-.35,.85,.28,.88)
    k.wall(u,depth-.35,.61,.61,height)
  }
  box(soffit,x,height+.11,depth/2,width+2.47,.24,depth+.59)
  box(stone,x,height+.28,depth/2,width+2.67,.13,depth+.75)
  box(slate,x,height+.39,depth/2,width+2.72,.1,depth+.8)
}

let directoryMap
export function prepareQiushi(image){
  if(directoryMap?.image===image)return
  if(directoryMap)directoryMap.image=image
  else directoryMap=new T.Texture(image)
  directoryMap.colorSpace=T.SRGBColorSpace
  directoryMap.anisotropy=4
  directoryMap.needsUpdate=true
}

function directory(k,x){
  if(!directoryMap)return
  k.box(rail,x,1.66,.23,2.28,1.62,.16)
  k.mesh(new T.PlaneGeometry(2.16,1.488),new T.MeshLambertMaterial({map:directoryMap}),x,1.66,.32,false).name='Qiushi_Directory'
}

// Repeat the shell's UV subdivisions on each edge, including split elevations.
function wingFace(k,len,h,levels,front,door,linked){
  const {box}=k,step=h/levels,n=Math.max(1,Math.round(len/3.65)),pitch=len/n
  const start=linked?Math.min(3,levels):0,low=start*step
  const gallery=front&&!linked&&len>10,depth=gallery?1.66:.32
  for(let j=0;j<=n;j++){
    const x=j*pitch-len/2,atDoor=door!==null&&Math.abs(x-door)<4.45
    const foot=atDoor?step:low
    if(foot<h)box(j%2?brick:clay,x,(h+foot)/2,depth,.38,h-foot,.46)
    if(!foot){
      box(base,x,.39,depth,.56,.78,.62)
      if(gallery)k.wall(x,depth,.44,.48,h)
    }
    box(soffit,x,h-.24,depth+.13,.69,.4,.96)
    if(j===n)continue
    const mid=x+pitch/2
    for(let f=start;f<levels;f++){
      if(!f&&door!==null&&Math.abs(mid-door)<3.3)continue
      k.instance(grille,frame,mid,f*step,.048,pitch,step,1,undefined,false)
    }
  }
  for(let i=Math.max(1,start);i<levels;i++){
    const y=i*step
    box(i===levels-1||i===1?stone:clay,0,y,depth/2,len,.26,depth+.51)
    if(gallery){
      box(brick,0,y+.43,depth,len,.67,.16)
      box(stone,0,y+.79,depth,len,.105,.27)
      box(rail,0,y+1.03,depth,len,.073,.084)
    }else box(stone,0,y+step*.21,.21,len,.118,.57)
  }
}

function endFace(k,len,h,levels,tower,linked){
  const {box}=k,step=h/levels,low=linked?Math.min(3,levels)*step:0
  if(low>=h)return
  box(brick,0,(h+low)/2,.065,len,h-low,.22)
  for(const s of [-1,1]){
    const x=s*(len/2-.33)
    box(clay,x,(h+low)/2,.25,.57,h-low,.38)
    if(!low)box(base,x,.45,.25,.76,.9,.61)
  }
  if(len<4)return
  const count=len>14?3:1,pitch=len/(count+.6),r=Math.min(tower?1.65:1.48,pitch*.39,step*.43)
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*pitch
    for(let f=levels-1;f>=0&&f*step>=low;f--){
      const y=f*step
      if(f===levels-1){
        archedWindow(k,x,y+.18*step,h-.38,r,.255)
      }else if(tower||i===1||count===1){
        box(glass,x,y+step*.53,.24,r*1.64,step*.66,.13)
        box(frame,x,y+step*.53,.34,.093,step*.68,.09)
        box(frame,x,y+step*.68,.34,r*1.65,.085,.09)
        box(stone,x,y+step*.2,.34,r*1.91,.14,.4)
      }
    }
  }
  for(const y of [step,h-step])if(y>=low)box(stone,0,y,.26,len+.17,.24,.64)
}

export function qiushiBuilding(k,b,site,h,roof){
  const {ring,levels}=b,zone='Qiushi_'+b.site,tower=site.id===34
  const {point:[px,pz],yaw}=site,c=Math.cos(yaw),s=Math.sin(yaw)
  const {x:u,z:v,w,d}=bounds(ring.map(([x,z])=>[x*c+z*s,z*c-x*s]))
  const cx=u*c-v*s,cz=u*s+v*c
  k.local(cx,cz,1,1,1,()=>crown(k,roof,w,d,h,tower),yaw,zone)
  if(!tower)for(const angle of [yaw,yaw+pi])k.local(cx,cz,1,1,1,()=>{
    const count=w>54?3:2
    for(let i=0;i<count;i++)dormer(k,(i-(count-1)/2)*w*.26,h+.84,d/2+.62)
  },angle,zone)

  const reverse=T.ShapeUtils.area(ring.map(p=>new T.Vector2(...p)))>0
  ring.forEach(([x,z],i)=>{
    const [a,bz]=ring[(i+1)%ring.length],len=Math.hypot(a-x,bz-z)
    if(len<.5)return
    const angle=Math.atan2(bz-z,a-x)+(reverse?pi:0),mx=(x+a)/2,mz=(z+bz)/2
    const cos=Math.cos(angle),sin=Math.sin(angle),facing=Math.cos(angle-yaw)
    const along=(px-mx)*cos+(pz-mz)*sin,dist=(pz-mz)*cos-(px-mx)*sin
    const door=Math.abs(dist)<.05&&Math.abs(along)<len/2?along:null
    const p=ring[i],q=ring[(i+1)%ring.length]
    const linked=joints.some(([v,w])=>same(p,v)&&same(q,w)||same(p,w)&&same(q,v))
    const sideDoor=labSideDoors.some(door=>door.site===site.id&&door.edge===i)
    k.local(mx,mz,1,1,1,()=>{
      if(tower||Math.abs(facing)<.7)endFace(k,len,h,levels,tower,linked)
      else wingFace(k,len,h,levels,facing>0,door,linked)
      if(!linked)k.box(base,0,.23,.13,len,.46,.38)
      k.box(stone,0,h-.04,.52,len+.14,.23,1.28)
      k.box(soffit,0,h+.24,.67,len+.25,.36,1.62)
      k.box(stone,0,h+.48,.78,len+.28,.13,1.84)
      if(door!==null){
        entrance(k,door,h/levels,true)
        if(site.id===3)directory(k,door+5.58)
      }else if(sideDoor)entrance(k,0,h/levels,false,linked)
    },angle,zone)
  })
}
