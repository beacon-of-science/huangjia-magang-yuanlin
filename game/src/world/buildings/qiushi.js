import * as T from 'three'
import {footprints,segmentDistance} from '../map/layout.js'
import {labAlternates} from '../interiors/teaching-access.js'
import {doorPlaque,teachingFrame,teachingRoof,wallFrame} from '../interiors/teaching-orientation.js'
import {archTrim,teachingWindow} from '../interiors/teaching-gallery.js'
import {buildingPalette} from './building-palette.js'
import {brickSurface} from '../../shared/materials/photo-surfaces.js'

const {wall:brick,roofColor:slate,trim:stone}=buildingPalette(3)
const clay=0x9f4b3e,soffit=0x5d3731,base=0xb2afa7
const frame=0x413b37,glass=0x344f59,rail=0x63534a
const pi=Math.PI
const joints=footprints.filter(b=>b.link).flatMap(({ring})=>ring.map((p,i)=>[p,ring[(i+1)%ring.length]]))
const same=([x,z],[u,v])=>Math.hypot(x-u,z-v)<.05
const fan=new T.CircleGeometry(1,16,0,pi)
const gable=new T.ExtrudeGeometry(new T.Shape([
  new T.Vector2(-1,0),new T.Vector2(1,0),new T.Vector2(0,1)
]),{depth:1,bevelEnabled:false})

function crown(k,roof,w,d,h){
  const y=h+.72,span=Math.min(w,d),half=w*.25,run=d*.19,rise=half*.55
  k.box(soffit,0,h+.47,0,w+2.43,.34,d+2.43)
  roof(0,y,0,w+3.8,d+3.8,span*.29,false,true,true)
  for(const side of [-1,1]){
    const z=side*(d/2+1.48)
    k.instance(gable,stone,0,y-.05,z-(side>0?run:0),half,rise,run)
    k.box(stone,0,y-.11,z,half*2+.56,.28,.54)
    for(const s of [-1,1]){
      k.box(slate,s*half/2,y+rise/2,z-side*run/2,Math.hypot(half,rise)+.39,.19,run+.42,[0,0,-s*Math.atan2(rise,half)])
      k.beam(soffit,[0,y+rise*.76,z+side*.04],[s*half*.64,y+.25,z+side*.04],.1,true)
    }
  }
}

function dormer(k,x,y,z){
  const {box}=k
  box(brick,x,y+.57,z-1.65,4.36,1.14,3.3)
  k.instance(gable,brick,x,y+1.14,z-3.3,2.18,1.19,3.3)
  for(const s of [-1,1]){
    const rot=[0,0,-s*Math.atan(1.19/2.18)]
    box(slate,x+s*1.16,y+1.78,z-1.71,2.83,.2,4.12,rot)
    box(0xf3e6bf,x+s*1.16,y+1.64,z+.37,2.8,.19,.18,rot)
  }
  box(frame,x,y+.84,z+.04,2.65,1.13,.13)
  for(let j=-2;j<=2;j++)box(glass,x+j*.51,y+.84,z+.13,.44,.99,.07)
  box(stone,x,y+.26,z+.13,2.96,.13,.41)
}

function archedWindow(k,x,bottom,top,r,z){
  const spring=top-r,span=spring-bottom
  k.box(glass,x,bottom+span/2,z,1.75*r,span,.11)
  k.instance(fan,glass,x,spring,z+.056,.88*r,.88*r,1)
  k.instance(archTrim,stone,x,spring,z-.1,r,r,.31)
  for(const s of [-1,1]){
    k.box(stone,x+s*r*.94,bottom+span/2,z+.055,.12*r,span,.31)
    k.beam(frame,[x,spring,z+.1],[x+s*r*.61,spring+r*.61,z+.1],.061,true)
  }
  k.box(frame,x,spring,z+.1,1.74*r,.085,.09)
  k.box(frame,x,(bottom+top)/2,z+.1,.087,top-bottom,.08)
  k.box(stone,x,bottom,z+.06,2*r+.26,.16,.52)
}

function entrance(k,x,step,main,linked,name,space){
  const compact=linked||!main||space<6
  const {box}=k,n=compact?4:6,width=n*1.02,depth=compact?1.32:2.44,height=step*.81
  const face=linked?.09:.46
  box(frame,x,height/2,face,width+.18,height,.18)
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)/2)*1.02
    box(glass,u,.37*height,face+.12,.94,.69*height,.08)
    box(0x527480,u,.864*height,face+.12,.94,.22*height,.08)
    box(0xc5b28c,u+(i%2?-1:1)*.38,1.16,face+.2,.043,.71,.073)
  }
  if(linked){
    doorPlaque(k,name,x,height+.22,.38,true)
    return
  }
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
  doorPlaque(k,name,x,height+.22,depth+.56,compact)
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
  k.box(rail,x,1.66,.56,2.28,1.62,.16)
  k.mesh(new T.PlaneGeometry(2.16,1.488),new T.MeshLambertMaterial({map:directoryMap}),x,1.66,.66,false).name='Qiushi_Directory'
}

// Repeat the shell's UV subdivisions on each edge, including split elevations.
function wingFace(k,len,h,levels,front,door,linked){
  const {box}=k,step=h/levels,n=Math.max(1,Math.round(len/3.65)),pitch=len/n
  const start=linked?Math.min(3,levels):0,low=start*step
  const gallery=front&&(linked||len>10),depth=gallery?1.66:.32
  for(let j=0;j<=n;j++){
    const x=j*pitch-len/2,atDoor=door!==null&&Math.abs(x-door)<4.45
    const foot=atDoor?step:low
    const pier=j%2===0||j===n
    if(foot<h)box(pier?clay:brick,x,(h+foot)/2,depth,pier?.57:.38,h-foot,pier?.66:.46)
    if(!foot){
      box(base,x,.39,depth,pier?.73:.56,.78,pier?.79:.62)
      if(gallery)k.wall(x,depth,.44,.48,h)
    }
    box(soffit,x,h-.26,depth+.09,pier?.94:.63,.38,pier?1.13:.91)
    if(pier)box(clay,x,h-.55,depth,.73,.23,.79)
    if(j===n)continue
    const mid=x+pitch/2
    for(let f=linked?start-1:start;f<levels;f++){
      if(!f&&door!==null&&Math.abs(mid-door)<3.3)continue
      k.instance(teachingWindow,frame,mid,f*step,.006,pitch,step,1,undefined,false)
    }
  }
  for(let i=Math.max(1,start);i<levels;i++){
    const y=i*step
    box(i===levels-1||i===1?stone:clay,0,y,depth/2,len,.26,depth+.51)
    if(gallery){
      box(brick,0,y+.43,depth,len,.67,.16)
      box(stone,0,y+.79,depth,len,.105,.27)
      box(rail,0,y+1.03,depth,len,.073,.084)
    }else{
      box(stone,0,y+step*.21,.21,len,.118,.57)
      box(soffit,0,y-.21,.21,len,.15,.49)
    }
  }
}

function endBase(k,len,step,floors,door,linked){
  const n=Math.max(1,Math.round(len/3.65)),pitch=len/n
  if(len<=2.5)return
  for(let j=0;j<n;j++){
    const x=(j+.5)*pitch-len/2
    for(let f=linked?floors-1:0;f<floors;f++){
      if(!f&&door!==null&&Math.abs(x-door)<4.4+pitch*.4)continue
      k.instance(teachingWindow,frame,x,f*step,.006,pitch,step,1,undefined,false)
      k.box(stone,x,(f+.204)*step,.16,.86*pitch,.12,.42)
    }
  }
}

let endBrick
function endFace(k,width,h,levels,tower,start){
  const {box}=k,step=h/levels,low=start*step,span=h-low,mid=(low+h)/2
  const r=Math.min(tower?1.65:1.48,step*.43),bay=2*r+1.48
  // Bridge the slight offsets between the surveyed edges above the gallery roof.
  box(brick,0,mid,-.33,width,span,.92)
  const face=new T.PlaneGeometry(width,span),uv=face.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width/4.48,uv.getY(i)*span/3.36)
  endBrick??=brickSurface(brick)
  k.mesh(face,endBrick,0,mid,.145,false).name='Qiushi_Brickwork'

  box(clay,0,mid,.31,bay,span,.45)
  for(const s of [-1,1]){
    const x=s*(width/2-.39)
    box(clay,x,mid,.24,.72,span,.59)
    box(soffit,x,h-.36,.34,.97,.39,.96)
    box(brick,s*(bay/2-.22),mid,.52,.5,span,.53)
    if(!tower)archedWindow(k,s*width*.28,h-step*.82,h-.38,r,.235)
  }
  archedWindow(k,0,h-step*.82,h-.38,r,.62)
  for(let f=start;f<levels-1;f++){
    const y=f*step,pitch=2*r/.8
    box(glass,0,y+step*.55,.56,r*1.85,step*.64,.09)
    k.instance(teachingWindow,frame,0,y,.61,pitch,step,1,undefined,false)
    box(stone,0,y+.205*step,.69,2*r+.36,.15,.46)
  }
  box(stone,0,low,.36,width+.21,.24,.92)
  if(start<levels-1)box(stone,0,h-step,.25,width+.21,.24,.67)
  box(stone,0,h-step,.62,bay+.32,.25,.66)
  box(soffit,0,h-.27,.62,bay+.45,.29,1.02)
}

export function qiushiBuilding(k,b,site,h,roof){
  const {ring,levels}=b,zone='Qiushi_'+b.site,tower=site.id===34
  const {cx,cz,w,d,yaw}=teachingFrame(b)
  k.local(cx,cz,1,1,1,()=>{
    if(tower)crown(k,roof,w,d,h)
    else teachingRoof(k,w,d,h+.72)
  },yaw,zone)
  if(!tower)for(let i=0;i<4;i++)k.local(cx,cz,1,1,1,()=>{
    if(i%2)return dormer(k,0,h+.86,w/2+1.06)
    const count=w>54?3:2
    for(let j=0;j<count;j++)dormer(k,(j-(count-1)/2)*w*.26,h+.95,d/2+1.45)
  },yaw+i*pi/2,zone)

  const alternatives=labAlternates(site.id,{block:b,point:site.point})
  const walls=ring.map((p,i)=>{
    const q=ring[(i+1)%ring.length]
    const linked=joints.some(([v,w])=>same(p,v)&&same(q,w)||same(p,w)&&same(q,v))
    return {...wallFrame(ring,i),linked}
  })
  // The doorway stays on its mapped segment. The upper elevation spans the whole end.
  const startAt=angle=>walls.some(w=>w.linked&&Math.cos(w.yaw-angle)>.9)?3:1
  for(let i=0;i<4;i++){
    if(!tower&&i%2===0)continue
    const angle=yaw+i*pi/2,depth=(i%2?w:d)/2
    k.local(cx-depth*Math.sin(angle),cz+depth*Math.cos(angle),1,1,1,()=>{
      endFace(k,i%2?d:w,h,levels,tower,startAt(angle))
    },angle,zone)
  }
  walls.forEach(({x:mx,z:mz,length:len,yaw:angle,linked},i)=>{
    const p=ring[i],q=ring[(i+1)%ring.length]
    if(len<.5)return
    const cos=Math.cos(angle),sin=Math.sin(angle),facing=Math.cos(angle-yaw)
    const main=segmentDistance(...site.point,p,q)<.05
    const point=main?site.point:alternatives.find(door=>door.edge===i)?.point
    const door=point?(point[0]-mx)*cos+(point[1]-mz)*sin:null
    k.local(mx,mz,1,1,1,()=>{
      if(tower||Math.abs(facing)<.7){
        endBase(k,len,h/levels,startAt(angle),door,linked)
      }else wingFace(k,len,h,levels,facing>0,door,linked)
      if(!linked&&door===null)k.box(base,0,.23,.13,len,.46,.38)
      k.box(stone,0,h-.04,.52,len+.14,.23,1.28)
      k.box(soffit,0,h+.24,.67,len+.25,.36,1.62)
      k.box(stone,0,h+.48,.78,len+.28,.13,1.84)
      if(door!==null){
        entrance(k,door,h/levels,main,linked,site.name,len/2-Math.abs(door))
        if(main&&site.id===3)directory(k,door+(door>0?-5.58:5.58))
      }
    },angle,zone)
  })
}
