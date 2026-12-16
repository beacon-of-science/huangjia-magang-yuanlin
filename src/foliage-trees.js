import * as T from 'three'
import {vec} from './draw.js'
import {plantRandom,barkTexture,leafTexture} from './foliage-textures.js'

const tau=Math.PI*2,turn=2.39996
const banyan={reach:.31,depth:.16,rise:.71,bark:0x95836b,leaf:0,tones:[0x295d48,0x488148,0x79a640,0xa6c951]}
const camphor={reach:.25,depth:.21,rise:.74,bark:0x896c52,leaf:0,tones:[0x326549,0x518f47,0x87b743,0xb8d459]}
const magnolia={reach:.17,depth:.25,rise:.76,bark:0x938573,leaf:1,tones:[0x235543,0x357552,0x629b47,0x93bc58]}
const bauhinia={reach:.27,depth:.18,rise:.71,bark:0x805f4f,leaf:0,tones:[0x3a6646,0x67914a,0x8eac4e,0xb6c964],flowers:[0xe75a88,0xff89ac,0xffbbce]}
const trumpet={reach:.24,depth:.19,rise:.75,bark:0x896e5c,leaf:1,tones:[0x406540,0x66883f,0x9cb74a,0xbcc755],flowers:[0xffab24,0xffce31,0xffe878]}

function species(x,z,bloom,random){
  if(bloom)return bloom==='gold'?trumpet:bauhinia
  if(Math.abs(x)===12)return banyan
  if(Math.abs(x)===36)return camphor
  // Local stands share a dominant species, with occasional different neighbours.
  const stand=plantRandom(Math.floor(x/43),Math.floor(z/43))()
  const sample=random()<.68?stand:random()
  return sample<.29?banyan:sample<.76?camphor:magnolia
}

class Batch {
  positions=[]
  normals=[]
  colors=[]
  uv=[]
  indices=[]
  color=new T.Color()

  vertex(x,y,z,nx,ny,nz,u,v,tone,light){
    this.positions.push(x,y,z);this.normals.push(nx,ny,nz);this.uv.push(u,v)
    const c=this.color.setHex(tone).multiplyScalar(255*light)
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
  let length=0
  for(let j=0;j<points.length;j++){
    const p=points[j],prev=points[j-1]||p,next=points[j+1]||p
    tangent.subVectors(next,prev).normalize()
    v.crossVectors(tangent,u).normalize();u.crossVectors(v,tangent)
    length+=p.distanceTo(prev)
    const base=batch.positions.length/3
    for(let i=0;i<=sides;i++){
      const a=i*tau/sides,r=radii[j]*(1+.062*Math.cos(3*a+angle))
      n.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
      const value=(p.y<.25?.65:.98)*(.92+.08*Math.sin(a*2+angle))
      batch.vertex(p.x+n.x*r,p.y+n.y*r,p.z+n.z*r,n.x,n.y,n.z,i/sides,length*.49,bark,value)
      if(j&&i<sides){
        const b=base+i,a=b-sides-1
        batch.indices.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
}

const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
function spray(batch,p,a,w,h,tilt,tile,tone,light){
  const dx=Math.cos(a),dz=Math.sin(a),up=Math.sqrt(1-tilt*tilt),base=batch.positions.length/3
  const u0=tile%2*.5+.25,v0=tile<2?.75:.25
  for(const [u,v] of corners){
    const r=-v*h*tilt
    const nx=dx*.53+dz*u*.39,nz=dz*.53-dx*u*.39,ny=.76+v*.27
    const scale=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
    batch.vertex(p.x+u*w*dz+r*dx,p.y+v*h*up,p.z-u*w*dx+r*dz,
      nx*scale,ny*scale,nz*scale,u0+u*.249,v0+v*.249,tone,light*(1+v*.22))
  }
  batch.indices.push(base,base+1,base+2,base,base+2,base+3)
}

function offset(p,a,d,y){return vec(p.x+Math.cos(a)*d,p.y+y,p.z+Math.sin(a)*d)}

function crown(batch,p,a,w,h,plant,random,fine){
  const {leaf,tones,flowers}=plant
  const light=.91+random()*.19
  // Side sprays break the silhouette. An oblique upper layer closes the aerial view.
  spray(batch,p,a,w,h,.23,leaf,tones[1],light)
  spray(batch,p,a+1.53,w*.89,h,.42,leaf,tones[2],light)
  spray(batch,offset(p,a,w*.09,h*.28),a+.7,w*.96,w*.89,.94,leaf,tones[2],light)
  if(fine)for(let i=0;i<6;i++){
    const dir=a+i*turn,level=random()-.36
    const tip=offset(p,dir,w*(.46+random()*.31),h*level)
    const tone=tones[level<-.18?0:level<.11?1:level<.46?2:3]
    spray(fine,tip,dir,w*(.34+random()*.26),h*.57,.19+random()*.64,i%3?leaf:2,tone,light)
  }
  if(flowers)for(let i=0;i<(fine?7:2);i++){
    const dir=a+i*turn,tip=offset(p,dir,w*.56,h*(random()*.96-.19)),size=w*(fine?.44:.68)
    spray(i<2?batch:fine,tip,dir,size,size*.83,.14+random()*.79,3,flowers[i%3],1.18)
  }
}

function dressBed(leaves,{x,y,z,a,petals}){
  const p=vec(x,y,z)
  for(let j=0;j<5;j++){
    const dir=a+j*turn,tip=offset(p,dir,.34,j%2?.14:.03)
    spray(leaves,tip,dir,.39,.33,.43+j*.1,j%2?2:0,j%2?0x9ac74d:0x609442,1)
  }
  for(const {dx,dz,color,height,yaw,size} of petals){
    spray(leaves,vec(x+dx,y+height,z+dz),yaw,size,size,.61,3,color,1.12)
  }
}

function grow(wood,leaves,fineWood,fineLeaves,[x,z,h,bloom,detail]){
  const random=plantRandom(x,z),plant=species(x,z,bloom,random),a=random()*tau
  if(h<2){
    crown(leaves,vec(x,h*.33,z),a,h*.76,h*.47,plant,random,fineLeaves)
    return
  }
  const r=h*(detail?.022:.017)*(.91+random()*.17),foot=vec(x,-.11,z)
  const collar=vec(x,h*.072,z),fork=offset(collar,a,h*.024,Math.max(2.21,h*(.37+random()*.075))-collar.y)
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

  // Three leaders meet the same trunk. Specimen trees fork again at unequal heights.
  for(let j=0;j<3;j++){
    const dir=a+j*turn+random()*.41,top=j===0
    const y=Math.max(fork.y+.82,h*(top?.92:rise+random()*.1-.06))
    const end=offset(fork,dir,width*(top?.32:.82+random()*.23),y-fork.y)
    const w=h*(plant===magnolia?.172:.226)*(.91+random()*.18)
    if(!detail){
      limb(wood,[fork,end],[r*(top?.69:.54),r*.12],4,bark,dir)
      crown(leaves,end,dir,w*1.32,height*1.2,plant,random)
      continue
    }
    const crotch=fork.clone().lerp(end,.41+random()*.17)
    const elbow=offset(crotch,dir+1.48,r*.82,-h*.032)
    limb(wood,[fork,elbow,end],[r*(top?.68:.58),r*.4,r*.09],6,bark,dir)
    crown(leaves,end,dir,w,height,plant,random,fineLeaves)
    for(const side of [-1,1]){
      const heading=dir+side*(.64+random()*.66)
      const tip=offset(elbow,heading,width*(.46+random()*.47),(end.y-elbow.y)*(.42+random()*.54))
      const joint=offset(elbow.clone().lerp(tip,.56),heading+.91,r*.49,-r*.66)
      limb(fineWood,[elbow,joint,tip],[r*.34,r*.19,r*.052],4,bark,heading)
      crown(leaves,tip,heading,w*.79,height*.82,plant,random,fineLeaves)
    }
  }
}

// Build one tile at a time so temporary JS arrays do not span the whole campus.
export function foliage(k,trees,beds=[]){
  const bark=new T.MeshLambertMaterial({map:barkTexture(),vertexColors:true})
  const leaf=new T.MeshLambertMaterial({map:leafTexture(),vertexColors:true,side:T.DoubleSide,alphaTest:.38,alphaToCoverage:true})
  const cells=new Map()
  function cell(x,z){
    const key=`${Math.round(x/140)}_${Math.round(z/140)}`
    if(!cells.has(key))cells.set(key,{trees:[],beds:[]})
    return cells.get(key)
  }
  for(const tree of trees)cell(tree[0],tree[1]).trees.push(tree)
  for(const bed of beds)cell(bed.x,bed.z).beds.push(bed)
  for(const [key,items] of cells){
    const wood=new Batch(),leaves=new Batch(),fineWood=new Batch(),fineLeaves=new Batch()
    for(const tree of items.trees)grow(wood,leaves,fineWood,fineLeaves,tree)
    for(const bed of items.beds)dressBed(fineLeaves,bed)
    wood.draw(k,bark,'Canopy_Boughs_'+key)
    leaves.draw(k,leaf,'Canopy_'+key)
    fineWood.draw(k,bark,'Canopy_RootsAndTwigs_'+key,true)
    fineLeaves.draw(k,leaf,'Canopy_Sprays_'+key,true)
  }
}
