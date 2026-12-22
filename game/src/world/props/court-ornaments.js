import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {photoFace} from '../../shared/materials/photo-surfaces.js'

const pi=Math.PI,offset=10.9,apothem=1.18,granite=0x626b6d,rim=0x939b99

// Bounds in towerBase axes: [left,right,near,far]. At the hall v is measured
// from the tower. At the square v is relative to the camera in 720yun 07.
// Trim the ends at the Hongqiao approach and the diagonal exit.
const hallBeds=[[-11.15,-8.15,15.62,16.45],[-8.15,-4.25,15.62,19.32],[4.25,11.6,15.62,19.32]]
const borders=[
  [-14.8,-4.45,-19.4,-16.9],[4.45,19.4,-19.4,-16.9],
  [-22.6,-20.4,-16.9,-4.6],[-19.4,-16.9,4.6,9.5],
  [16.9,19.4,-16.9,-4.6],[16.9,19.4,4.6,16.9],
  [-14.4,-7.45,16.9,19.4],[11.36,19.4,16.9,19.4]
]

// Pass towerBase.local(x,z) and the tower-to-culture distance from civicObstacle.
export function courtObstacle(u,v,centre,pad=0){
  const z=v-centre
  if(Math.abs(u)>23+pad||v<15-pad||z>20+pad)return false
  const xGap=Math.abs(Math.abs(u)-offset),zGap=Math.abs(Math.abs(z)-offset)
  if(Math.max(xGap,zGap,(xGap+zGap)/Math.SQRT2)<apothem+pad)return true
  const inside=([l,r,a,b],d)=>u>l-pad&&u<r+pad&&d>a-pad&&d<b+pad
  return hallBeds.some(b=>inside(b,v))||borders.some(b=>inside(b,z))
}

export function courtLantern(k,x,y,z){
  const frame=0x342e28
  k.box(rim,x,y-.045,z,.61,.09,.61)
  k.box(0xffe7a4,x,y+.24,z,.46,.43,.46)
  for(const h of [.026,.458])k.box(frame,x,y+h,z,.52,.052,.52)
  for(const s of [-1,1])for(const t of [-1,1]){
    k.box(frame,x+s*.236,y+.24,z+t*.236,.04,.45,.04)
    for(const h of [.116,.366]){
      k.box(frame,x+s*.177,y+h,z+t*.237,.15,.028,.027)
      k.box(frame,x+s*.237,y+h,z+t*.177,.027,.028,.15)
    }
    k.box(frame,x+s*.116,y+.24,z+t*.237,.028,.42,.027)
    k.box(frame,x+s*.237,y+.24,z+t*.116,.027,.42,.028)
  }
}

function bed(k,[l,r,a,b],centre){
  const x=(l+r)/2,z=centre+(a+b)/2,w=r-l,d=b-a,alongX=w>d
  const length=Math.max(w,d),depth=Math.min(w,d),count=Math.ceil(length/.49)
  const inward=centre===0?1:-Math.sign(alongX?a+b:x)
  const lit=centre&&(!alongX||a>0),setback=lit?.72:0
  k.wall(x,z,w,d,1.05)
  k.box(granite,x,.18,z,w,.46,d)
  k.box(rim,x,.423,z,w+.025,.065,d+.025)
  k.box(0x48382b,x,.465,z,w-.26,.05,d-.26)
  const slabs=Math.ceil(length/1.28)
  for(let i=1;i<slabs;i++){
    const u=length*(i/slabs-.5)
    k.box(0x454e50,x+(alongX?u:0),.214,z+(alongX?0:u),alongX?.014:w+.004,.37,alongX?d+.004:.014,null,false)
  }
  // 07 f/r/b/l: a low burgundy edge, chartreuse planting and a taller back row.
  const colours=[[0x4d3034,0x59373c,0x472a32],[0x94af30,0xadc138,0x779e32],[0x35632f,0x4b782d,0x537b3e]]
  for(let row=0;row<3;row++)for(let i=0;i<count;i++){
    const phase=i*5.27+x+row*7.6,patch=Math.sin(i*.48+x)
    // Leave both stone end posts exposed at each of the three exits.
    const u=((i+.5)/count-.5)*(length-setback)+Math.sign(alongX?x:a)*setback/2
    const v=((1-row)*.29+.044*Math.cos(phase))*depth*inward
    const h=.24+row*.077+.044*Math.sin(phase)+(row===1?.108*patch:0)
    const px=x+(alongX?u:v),pz=z+(alongX?v:u),radius=depth*.234
    const leaf=colours[row===1&&patch<-.38?2:row][i%3]
    k.blob(leaf,px,.45+h*.73,pz,alongX?.427:radius,h,alongX?radius:.427,[.06,.12*Math.sin(phase),.08])
    if(row===1&&patch>.42&&i%3===1)for(let j=0;j<3;j++){
      k.blob(j===1?0xefb55b:0xcb5c5a,px+.12*Math.sin(phase+j*2),.45+1.57*h,pz+.12*Math.cos(phase+j*2),.068,.055,.073)
    }
  }
  if(!lit)return
  for(const side of [-1,1]){
    const u=alongX?(x<0?r-.33:l+.33):x+side*(w/2-.33)
    const v=alongX?(a+b)/2+side*(d/2-.33):b<0?b-.33:a+.33
    k.box(granite,u,.32,centre+v,.64,.65,.64)
    courtLantern(k,u,.7,centre+v)
  }
  if(!alongX){
    const pz=centre+Math.sign(a)*Math.min(10.1,Math.max(Math.abs(a),Math.abs(b))-.68)
    k.cyl(0x979f9c,x,2.9,pz,.069,5.8)
    k.wall(x,pz,.16,.16,5.8)
    k.box(0x46504e,x,5.73,pz,.09,.068,1.35)
    for(const side of [-1,1]){
      const lampZ=pz+side*.51
      k.box(0x384341,x,5.9,lampZ,.18,.23,.31,[0,side*.35,-inward*.36])
      k.box(0xd3d7bf,x+inward*.088,5.868,lampZ,.024,.17,.24,[0,side*.35,-inward*.36])
    }
  }
}

function lattice(k,oct,x,z){
  const brass=0xc4ad58,radius=apothem/Math.cos(pi/8),span=2*apothem*Math.tan(pi/8)
  k.instance(oct,0x513e30,x,.19,z,radius-.11,.38,radius-.11)
  for(let j=0;j<8;j++){
    const a=j*pi/4,s=Math.sin(a),c=Math.cos(a)
    const at=(u,y,r=apothem)=>[x+c*u+s*r,y,z-s*u+c*r]
    const [px,,pz]=at(0,0,apothem-.045)
    k.wall(px,pz,span,.09,.67,0,a)
    for(const h of [.055,.505])k.box(brass,...at(0,h),span+.018,.046,.049,[0,a,0])
    k.box(brass,...at(-span/2,.28),.055,.51,.055,[0,a,0])
    for(let i=0;i<3;i++){
      const u=(i-1)*span/3
      for(const dir of [-1,1])for(const h of [.055,.28]){
        k.beam(brass,at(u-dir*span/6,h),at(u+dir*span/6,h+.225),.019,true)
      }
      const [bx,,bz]=at(u,0,apothem-.23),n=i+3*j
      k.blob(n%2?0x4f752b:0x78962f,bx,.51,bz,.29,.23+.07*Math.cos(8*n),.29,[0,n,0])
      if(n%3===1)k.blob(n%2?0xcc5b42:0xf2b556,bx,.72,bz,.088,.068,.082)
    }
  }
}

export function courtOrnaments(k,photo,centre){
  for(const bounds of hallBeds)bed(k,bounds,0)
  for(const bounds of borders)bed(k,bounds,centre)
  // Each f/r, r/b, b/l and l/f seam cuts ONE pier in half. Five relief blocks
  // per pier. Keep the still's height/spacing ratio and clear the diagonal path.
  const oct=new T.CylinderGeometry(1,1,1,8,1,false,pi/8)
  // The fourth block on the right in towerFront has a clear seal. Sample just
  // the inset, with the outward lean of its jambs, and raise the stone rim.
  const relief=photoFace(k,photo,'Lingyun_Relief',[0,0,0,.952,.952],[1778,886,1854,966,4,4])
  // The door and plaque share the source photograph but not the sunlit stone finish.
  relief.material=relief.material.clone()
  relief.material.color.set(0xe0ccaf)
  relief.material.emissiveIntensity=.08
  const moulding=new T.LatheGeometry([[.46,0],[.449,.028],[.411,.028],[.399,0]].map(p=>new T.Vector2(...p)),36).rotateX(pi/2)
  const faces=[]
  for(const x of [-offset,offset])for(const z of [centre-offset,centre+offset]){
    lattice(k,oct,x,z)
    k.wall(x,z,1.2,1.2,7.1)
    k.box(0xb09980,x,3.54,z,1.04,7.08,1.04)
    for(let i=0;i<5;i++){
      const y=.94+i*1.39
      k.box(0xc2a68a,x,y,z,1.2,1.2,1.2)
      k.box(0x947862,x,y-.615,z,1.09,.031,1.09)
      for(let j=0;j<4;j++){
        const a=j*pi/2,s=Math.sin(a),c=Math.cos(a),rot=[0,a,0]
        k.box(0x806551,x+.601*s,y,z+.601*c,.988,.988,.004,rot)
        k.instance(moulding,0xd8bea1,x+.606*s,y,z+.606*c,1,1,1,rot)
        faces.push(relief.geometry.clone().rotateY(a).translate(x+.606*s,y,z+.606*c))
      }
    }
  }
  relief.geometry.dispose()
  relief.geometry=mergeGeometries(faces)
}
