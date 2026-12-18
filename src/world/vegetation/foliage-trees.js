import * as T from 'three'
import {vec} from '../../shared/utils/draw.js'
import {plantRandom,barkTexture,leafMaterial} from './foliage-textures.js'

const tau=Math.PI*2,turn=2.39996
const barkHighlight=new T.Color(0xc3ac87)
const bedTones=[0x427544,0x69963e,0x518839,0x719e45,0x88b344]
const banyan={reach:.31,depth:.16,rise:.71,bark:0x95836b,leaf:0,tones:[0x295d48,0x488148,0x79a640,0xa6c951]}
const camphor={reach:.25,depth:.21,rise:.74,bark:0x896c52,leaf:0,tones:[0x326549,0x518f47,0x87b743,0xb8d459]}
const magnolia={reach:.17,depth:.25,rise:.76,bark:0x938573,leaf:1,tones:[0x235543,0x357552,0x629b47,0x93bc58]}
const bauhinia={reach:.27,depth:.18,rise:.71,bark:0x805f4f,leaf:0,tones:[0x3a6646,0x67914a,0x8eac4e,0xb6c964],flowers:[0xe75a88,0xff89ac,0xffbbce]}
const trumpet={reach:.24,depth:.19,rise:.75,bark:0x896e5c,leaf:1,tones:[0x406540,0x66883f,0x9cb74a,0xbcc755],flowers:[0xffab24,0xffce31,0xffe878]}
// Guide-evidence.md: yellow trumpet and kapok plantings are documented. The
// individual trees and scattered summer flame trees are landscape estimates.
const kapok={reach:.21,depth:.15,rise:.78,bark:0x817263,leaf:0,tones:camphor.tones,flowers:[0xed442a,0xf9653f,0xff8157]}
const flame={reach:.34,depth:.13,rise:.69,bark:0x84715b,leaf:1,tones:banyan.tones,flowers:[0xec2715,0xff3418,0xff401a]}

function species(x,z,bloom,random){
  if(bloom)return bloom==='gold'?trumpet:random()<.24?kapok:bauhinia
  if(Math.abs(x)===12)return banyan
  if(Math.abs(x)===36)return camphor
  // Local stands share a dominant species, with occasional different neighbours.
  const stand=plantRandom(Math.floor(x/43),Math.floor(z/43))()
  const sample=random()<.68?stand:random()
  return sample<.29?banyan:sample<.65?camphor:sample<.76?flame:magnolia
}

export class PlantBatch {
  positions=[]
  normals=[]
  colors=[]
  uv=[]
  indices=[]
  color=new T.Color()

  vertex(x,y,z,nx,ny,nz,u,v,tone,light){
    this.positions.push(x,y,z);this.normals.push(nx,ny,nz);this.uv.push(u,v)
    const c=this.color.set(tone).multiplyScalar(255*light)
    this.colors.push(Math.min(255,Math.round(c.r)),Math.min(255,Math.round(c.g)),Math.min(255,Math.round(c.b)))
  }

  draw(k,mat,name,nearOnly=false){
    if(!this.indices.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('color',new T.Uint8BufferAttribute(this.colors,3,true))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.indices)
    const mesh=k.mesh(g,mat,0,0,0)
    mesh.name=name
    if(!nearOnly||!mesh.parent)return
    // Only fine detail drops out. The exporter sees one complete, visible mesh,
    // with no duplicate low-poly model and no dependency on a camera or shader.
    g.computeBoundingSphere()
    const {center,radius}=g.boundingSphere,lod=new T.LOD(),empty=new T.Group()
    mesh.parent.add(lod);lod.position.copy(center);mesh.position.sub(center)
    empty.visible=false
    lod.addLevel(mesh,0).addLevel(empty,radius+68,.08)
  }
}

// Sweep joined rings along the branch. The cross section follows each bend without
// spinning, and the last ring meets the next fork inside the parent limb.
function limb(batch,points,radii,sides,bark,angle){
  const tangent=vec(0,0,0),u=vec(Math.cos(angle),0,Math.sin(angle)),v=vec(0,0,0),n=vec(0,0,0)
  const tint=new T.Color(bark).lerp(barkHighlight,.08+.08*Math.sin(angle*3))
  const phase=.5+.5*Math.sin(angle*7)
  let length=0
  for(let j=0;j<points.length;j++){
    const p=points[j],prev=points[j-1]||p,next=points[j+1]||p
    tangent.subVectors(next,prev).normalize()
    v.crossVectors(tangent,u).normalize();u.crossVectors(v,tangent)
    length+=p.distanceTo(prev)
    // Fine ends taper to one point. Keep per-face UVs at the tip for bark.
    const base=batch.positions.length/3,tip=radii[j]===0
    for(let i=0;i<(tip?sides:sides+1);i++){
      const t=(i+(tip?.5:0))/sides,a=t*tau,r=radii[j]*(1+.062*Math.cos(3*a+angle))
      n.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
      const value=(p.y<.25?.56:.87+.25*j/(points.length-1))*(.96+.14*Math.sin(a*2+angle))
      batch.vertex(p.x+n.x*r,p.y+n.y*r,p.z+n.z*r,n.x,n.y,n.z,t+phase,length*.49+phase,tint,value)
      if(j&&i<sides){
        const b=base+i,a=b-sides-1
        batch.indices.push(a,a+1,b)
        if(!tip)batch.indices.push(b,a+1,b+1)
      }
    }
  }
}

const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
// Bow the broadest sprays around an off-centre ridge. Small shoots only need
// a twist across the diagonal. Both use smooth, outward-facing foliage normals.
export function spray(batch,p,a,w,h,tilt,tile,tone,light,bow=0){
  const dx=Math.cos(a),dz=Math.sin(a),up=Math.sqrt(1-tilt*tilt),base=batch.positions.length/3
  const u0=tile%2*.5+.25,v0=tile<2?.75:.25,flip=dx*dz<0?-.248:.248
  const twist=(dx*.14+dz*.1)*Math.min(w,h),roll=.19*dz
  for(const [u,v] of corners){
    const depth=u*v*twist-bow*.48,side=(u+v*roll)*w,vertical=(v-roll*u)*h
    const r=depth*up-vertical*tilt
    const outward=.42+.31*up-v*tilt*.38
    const nx=dx*outward+dz*u*.64,nz=dz*outward-dx*u*.64,ny=.54+.35*tilt+v*.52
    const scale=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
    batch.vertex(p.x+side*dz+r*dx,p.y+vertical*up+depth*tilt,p.z-side*dx+r*dz,
      nx*scale,ny*scale,nz*scale,u0+u*flip,v0+v*.248,tone,light*(.94+v*.19+u*roll*.5))
  }
  if(bow){
    const r=bow*.52*up,peak=base+4
    batch.vertex(p.x+dx*r,p.y+bow*.52*tilt,p.z+dz*r,dx*up,tilt,dz*up,u0+roll*.11,v0+.023,tone,light*1.1)
    for(let i=0;i<4;i++)batch.indices.push(base+i,base+(i+1)%4,peak)
  }else{
    batch.indices.push(base,base+1,base+2,base,base+2,base+3)
  }
}

function offset(p,a,d,y){return vec(p.x+Math.cos(a)*d,p.y+y,p.z+Math.sin(a)*d)}

function crown(batch,p,a,w,h,plant,random,fine){
  const {leaf,tones,flowers}=plant
  const light=.94+random()*.21,skew=Math.sin(a*3)
  // Three overlapping lobes retain their volume after the small shoots drop out.
  spray(batch,offset(p,a,w*.28,-h*.06),a,w*1.09,h,.29+skew*.15,leaf,tones[1],light,w*.54)
  spray(batch,offset(p,a+2,w*.23,h*.04),a+1.97+skew*.32,w,h*1.08,.46,leaf,tones[2],light*.88,fine?w*.48:0)
  spray(batch,offset(p,a-1.7,w*.12,h*.29),a-1.58,w*1.07,Math.min(w*.94,h*1.26),.78+skew*.11,leaf,tones[2],light*.94,w*.53)
  if(fine)for(let i=0;i<6;i++){
    const dir=a+i*turn,level=random()-.39
    const tip=offset(p,dir,w*(.43+random()*.35),h*level)
    const tone=tones[level<-.18?0:level<.11?1:level<.46?2:3]
    spray(fine,tip,dir,w*(.36+random()*.25),h*(.62-level*.1),.23+random()*.55,i%3?leaf:2,tone,light*(1-.27*level))
  }
  if(flowers)for(let i=0;i<(fine?7:2);i++){
    const dir=a+i*turn,level=random(),tip=offset(p,dir,w*(.86-.34*level),h*(level-.18))
    const size=w*(i<2?.65:.29+.19*level)
    spray(i<2?batch:fine,tip,dir,size,size*.83,.24+random()*.64,3,flowers[Math.floor(level*3)],1.19)
  }
}

function dressBed(leaves,{x,y,z,a,petals}){
  const p=vec(x,y,z),random=plantRandom(x,z)
  // Wrap the existing hedge core at the sides as well as across the top.
  for(let j=0;j<4;j++){
    const dir=a+j*tau/4+(random()-.5)*.45,tip=offset(p,dir,.54+random()*.06,random()*.18-.04)
    spray(leaves,tip,dir,.49+random()*.11,.37,.25+random()*.34,j===1?2:0,bedTones[j],1)
  }
  spray(leaves,offset(p,a,.09,.31),a,.57,.52,.89,0,bedTones[4],1)
  for(const {dx,dz,color,height,yaw,size} of petals){
    spray(leaves,vec(x+dx,y+height+.07,z+dz),yaw,size*1.12,size,.32+random()*.57,3,color,1.18)
  }
}

function grow(wood,leaves,fineWood,fineLeaves,[x,z,h,bloom,detail]){
  const random=plantRandom(x,z),plant=species(x,z,bloom,random),a=random()*tau
  if(h<2){
    crown(leaves,vec(x,h*.33,z),a,h*.76,h*.47,plant,random,fineLeaves)
    return
  }
  const r=h*(detail?.022:.017)*(.91+random()*.17),foot=vec(x,-.11,z)
  const collar=vec(x,h*.072,z),fork=offset(collar,a,h*.024,Math.max(2.21,h*((plant===banyan?.31:plant===kapok?.48:.37)+random()*.075))-collar.y)
  const {bark,reach,rise,depth}=plant
  const width=h*reach*(.93+random()*.16),height=h*depth
  if(detail){
    const bend=offset(collar,a-.87,h*.016,h*.15)
    limb(wood,[foot,collar,bend,fork],[r*1.67,r*1.02,r*.88,r*.81],9,bark,a)
    for(let i=0;i<5;i++){
      const dir=a+i*turn,span=Math.min(1.12,r*(3.7+random()*1.5))
      const knee=offset(foot,dir,span*.44,.21),end=offset(foot,dir+.19,span,-.02)
      limb(fineWood,[collar,knee,end],[r*.71,r*.51,r*.08],5,bark,dir)
    }
  }else limb(wood,[foot,collar,fork],[r*1.49,r,r*.72],5,bark,a)

  const leaders=detail&&(plant===flame||plant===banyan)?4:3
  for(let j=0;j<leaders;j++){
    const dir=a+j*turn+random()*.41,top=j===0
    const y=Math.max(fork.y+.82,h*(top?(plant===flame?.79:.92):rise+random()*.1-.06))
    const end=offset(fork,dir,width*(top?.32:.82+random()*.23),y-fork.y)
    const w=h*(plant===magnolia?.172:.226)*(.91+random()*.18)
    if(!detail){
      limb(wood,[fork,end],[r*(top?.74:.6),0],4,bark,dir)
      crown(leaves,end,dir,w*1.32,height*1.2,plant,random)
      continue
    }
    const crotch=fork.clone().lerp(end,.41+random()*.17)
    const elbow=offset(crotch,dir+1.48,r*.82,-h*.032)
    limb(wood,[fork,elbow,end],[r*(top?.68:.58),r*.4,r*.09],6,bark,dir)
    if(plant===banyan&&!top&&h>6){
      for(let i=0;i<3;i++){
        const root=elbow.clone().lerp(end,.11+i*.076)
        const fall=Math.min(root.y-2.16,h*(.11+random()*.24))
        limb(fineWood,[root,offset(root,dir+.5,.045,-fall*.6),offset(root,dir,.025,-fall)],[.022,.013,0],3,bark,dir)
      }
    }
    crown(leaves,end,dir,w,height,plant,random,fineLeaves)
    for(const side of [-1,1]){
      const heading=dir+side*(.64+random()*.66)
      const tip=offset(elbow,heading,width*(.46+random()*.47),(end.y-elbow.y)*(.42+random()*.54))
      const joint=offset(elbow.clone().lerp(tip,.56),heading+.91,r*.49,-r*.66)
      limb(fineWood,[elbow,joint,tip],[r*.34,r*.2,0],4,bark,heading)
      const lateral=heading+side*1.2
      const spur=offset(joint,lateral,w*.46,w*.18)
      limb(fineWood,[joint,spur,offset(spur,lateral+.32,w*.31,w*.37)],[r*.16,r*.082,0],3,bark,lateral)
      spray(fineLeaves,spur,lateral,w*.52,height*.52,.31,2,plant.tones[1],.94)
      crown(leaves,tip,heading,w*.79,height*.82,plant,random,fineLeaves)
    }
  }
}

// Build one tile at a time so temporary JS arrays do not span the whole campus.
export function foliage(k,trees,beds=[]){
  const bark=new T.MeshLambertMaterial({map:barkTexture(),vertexColors:true})
  const leaf=leafMaterial(true)
  const cells=new Map()
  function cell(x,z){
    const key=`${Math.round(x/140)}_${Math.round(z/140)}`
    if(!cells.has(key))cells.set(key,{trees:[],beds:[]})
    return cells.get(key)
  }
  for(const tree of trees)cell(tree[0],tree[1]).trees.push(tree)
  for(const bed of beds)cell(bed.x,bed.z).beds.push(bed)
  for(const [key,items] of cells){
    const wood=new PlantBatch(),leaves=new PlantBatch(),fineWood=new PlantBatch(),fineLeaves=new PlantBatch()
    for(const tree of items.trees)grow(wood,leaves,fineWood,fineLeaves,tree)
    for(const bed of items.beds)dressBed(fineLeaves,bed)
    wood.draw(k,bark,'Canopy_Boughs_'+key)
    leaves.draw(k,leaf,'Canopy_'+key)
    fineWood.draw(k,bark,'Canopy_RootsAndTwigs_'+key,true)
    fineLeaves.draw(k,leaf,'Canopy_Sprays_'+key,true)
  }
}
