import * as T from 'three'
import {fromPlan} from '../map/official-plan.js'
import {wallFrame} from '../interiors/teaching-orientation.js'

// Centres of the roof runs in pixels on the registered drawing. Ridge height
// and pitch are estimates. Keep pool walkways and the U-shaped court open.
const runs={
  15:[[6088,3712,6333,3790,14.8,2.38],[6049,3824,6296,3903,14.8,2.38],[6098,3744,6074,3821,14.2,1.91]],
  24:[[2881,3371,3148,3371,28.8,3.58],[3197,3241,3197,3410,26,3.98],[3145,3426,3215,3426,10.3,1.51]],
  37:[[2749,1670,2749,1925,24.8,3.22],[2687,1688,2796,1688,10,1.66],[2687,1907,2796,1907,10,1.66]],
  38:[[2437,1589,2433,2012,6.15,1.15],[2259,1736,2436,1738,9.25,1.52],[2482,1698,2481,1877,19.85,2.94]]
}

export function wingRoofs(k,block,h,roof,slate){
  const {site}=block
  if(site===6){
    trainingEaves(k,block.ring,h+.61,slate)
    return true
  }
  if(!runs[site])return false
  for(const [index,[x1,z1,x2,z2,depth,rise]] of runs[site].entries()){
    const [x,z]=fromPlan([x1,z1]),[u,v]=fromPlan([x2,z2])
    const width=Math.hypot(u-x,v-z)+1.9,height=h+.68+.135*index
    k.local((x+u)/2,(z+v)/2,1,1,1,()=>{
      k.box(0x573831,0,height-.16,0,width-.41,.24,depth-.31)
      for(const sign of [-1,1])k.box(0xe0d8cb,0,height-.28,sign*(depth/2-.32),width-.62,.103,.24)
      roof(0,height,0,width,depth,rise,false,true)
    },Math.atan2(v-z,u-x),`WingRoof_${site}_${index}`)
  }
  return true
}

// A continuous hip skirt around the angled wings. Each pair of neighbouring
// faces shares the same mitre line, including the inside corner of the elbow.
function trainingEaves(k,ring,y,mat){
  const edges=ring.map((_,i)=>wallFrame(ring,i))
  const normals=edges.map(({yaw})=>new T.Vector2(-Math.sin(yaw),Math.cos(yaw)))
  const corners=ring.map(([x,z],i)=>{
    const a=normals.at(i-1),b=normals[i],d=a.clone().add(b).divideScalar(1+a.dot(b))
    return (offset,rise)=>[x+offset*d.x,y+rise,z+offset*d.y]
  })
  const vertices=[],uv=[],indices=[],deck=[],run=5.7,rise=2.64
  for(const [i,start] of corners.entries()){
    const end=corners[(i+1)%ring.length],{length}=edges[i]
    const base=vertices.length/3
    for(let j=0;j<=6;j++){
      const t=j/6,h=rise*(.64*t+.36*t*t),offset=1.23-run*t,n=base+j*2
      vertices.push(...start(offset,h),...end(offset,h));uv.push(0,t*4,length/1.48,t*4)
      if(j)indices.push(n-2,n-1,n,n,n-1,n+1)
      if(j)k.beam(0x344257,start(offset,h),start(offset+run/6,rise*(.64*(t-1/6)+.36*(t-1/6)**2)),.14,true)
    }
    const [u,,v]=start(1.23-run,rise);deck.push(new T.Vector2(u,-v))
    for(const [d,h,w,col] of [[1.22,0,.19,0x3b4253],[1.12,-.16,.16,0xeee4d4],[.66,-.34,.58,0x653f34],[1.23-run,rise,.25,0x344257]]){
      k.beam(col,start(d,h),end(d,h),w,true)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  k.mesh(g,mat,0,0,0).name='Training_Tile_Skirt'
  const top=new T.ShapeGeometry(new T.Shape(deck)).rotateX(-Math.PI/2)
  k.mesh(top,new T.MeshStandardMaterial({color:0x909493,roughness:.93,side:T.DoubleSide}),0,y+rise,0).name='Training_Recessed_Roof'
}
