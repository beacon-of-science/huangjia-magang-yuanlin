import * as T from 'three'
import {bounds,contains,mixPoint} from '../map/layout.js'
import {buildingPalette} from '../buildings/building-palette.js'
import {glazedTile} from '../../shared/materials/photo-surfaces.js'

// k.local maps +Z to (-sin(yaw), cos(yaw)). The rings have mixed winding.
export function wallFrame(ring,edge){
  const a=ring[edge],b=ring[(edge+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1]
  const length=Math.hypot(dx,dz),[x,z]=mixPoint(a,b,.5)
  const sign=length&&contains(ring,x-.2*dz/length,z+.2*dx/length)?-1:1
  return {x,z,length,sign,yaw:Math.atan2(sign*dz,sign*dx)}
}

// Use the long wall for the roof and window bands even when the door is on a short end.
export function teachingFrame({ring,site}){
  const tower=site===33||site===34
  let span=0,yaw=0
  for(const [i,[x,z]] of ring.entries()){
    const [u,v]=ring[(i+1)%ring.length],dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
    if(tower&&Math.abs(dx)<Math.abs(dz))continue
    if(len>span){span=len;yaw=dx<0?Math.atan2(-dz,-dx):Math.atan2(dz,dx)}
  }
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const {x,z,w,d}=bounds(ring.map(([u,v])=>[u*c+v*s,v*c-u*s]))
  return {cx:x*c-z*s,cz:x*s+z*c,w,d,yaw}
}

export function doorPlaque(k,name,x,y,z,compact=false){
  const w=compact?3.64:4.8,h=compact?.72:.88
  k.box(0x513830,x,y,z-.13,w+.16,h+.1,.26)
  k.sign(name,x,y,z+.018,w,h)
}

let tiles
function slateTiles(){
  if(tiles)return tiles
  tiles=glazedTile(buildingPalette(2).roofColor,true)
  tiles.name='TeachingSlate'
  return tiles
}

// A level central deck and four tile skirts with matching lifted corners.
export function teachingRoof(k,w,d,y){
  const a=w/2+1.65,b=d/2+2.22,run=b*.48,rise=run*.44
  const positions=[],uv=[],indices=[]
  for(let side=0;side<4;side++){
    const end=side%2,half=end?b:a,sign=side<2?1:-1,n=end?16:32
    function point(u,t){
      const x=u*(half-t*run),z=(end?a:b)-t*run
      const h=y+rise*t*(.76+.24*t)+.81*Math.abs(u)**6*(1-t)**2
      return end?[sign*z,h,-sign*x]:[sign*x,h,sign*z]
    }
    for(let j=0;j<=6;j++)for(let i=0;i<=n;i++){
      const u=i*2/n-1,t=j/6,p=point(u,t),v=positions.length/3
      positions.push(...p);uv.push((end?p[2]:p[0])/1.65,t*run/1.65)
      if(i<n&&j<6)indices.push(v,v+1,v+n+1,v+1,v+n+2,v+n+1)
    }
    for(let i=0;i<12;i++){
      const p=point(i/6-1,0),q=point((i+1)/6-1,0)
      k.beam(0x34445a,p,q,.2,true)
      k.beam(0xeadcb9,[p[0],p[1]-.16,p[2]],[q[0],q[1]-.16,q[2]],.115,true)
    }
    for(let j=0;j<6;j++)k.beam(0x36445a,point(1,j/6),point(1,(j+1)/6),.13)
    k.beam(0x43536a,point(-1,1),point(1,1),.19,true)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  k.mesh(geo,slateTiles(),0,0,0).name='Teaching_SlateHips'
  k.box(0x674338,0,y-.12,0,2*a-.18,.21,2*b-.18)
  k.box(0xc3c0b6,0,y+rise-.11,0,2*(a-run)+.08,.2,2*(b-run)+.08)
}
