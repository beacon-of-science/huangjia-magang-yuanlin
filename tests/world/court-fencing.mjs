import assert from 'node:assert/strict'
import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {kit} from '../../src/shared/utils/draw.js'
import {fields,bounds,lanes,nearPath} from '../../src/world/map/layout.js'
import {courtBarrier,courtFencing,courtOffset} from '../../src/world/props/court-fencing.js'

// The navigator can query barriers before any renderer or DOM exists.
assert(courtBarrier(420,-222.2))
assert(!courtBarrier(451,-222.2,.59))
const scene=new T.Scene(),k=kit(scene),walls=[]
courtFencing({...k,wall(...args){walls.push(args);k.wall(...args)}})
const world=k.finish(),capsule=new Capsule(new T.Vector3(),new T.Vector3(),.335)
function solid(x,z){
  capsule.start.set(x,.35,z);capsule.end.set(x,1.52,z)
  return !!world.capsuleIntersect(capsule)
}

const grids=scene.children.filter(m=>m.name.startsWith('Athletics_Fence_'))
assert.equal(grids.length,6)
assert.equal(grids.reduce((n,m)=>n+m.geometry.index.count/6,0),walls.length)
const gates=new Map()
for(const grid of grids){
  assert(grid.material.map.isDataTexture&&grid.material.transparent)
  const p=grid.geometry.attributes.position
  for(let i=0;i<p.count;i+=4){
    assert(p.getY(i+2)>3.5)
    const vertical=p.getX(i)===p.getX(i+1),at=vertical?p.getX(i):p.getZ(i)
    const start=vertical?p.getZ(i):p.getX(i),end=vertical?p.getZ(i+1):p.getX(i+1)
    const key=`${grid.name}/${vertical}/${at}`
    if(!gates.has(key))gates.set(key,[])
    gates.get(key).push({start,end,at,vertical})
  }
}

let openings=0
for(const side of gates.values()){
  side.sort((a,b)=>a.start-b.start)
  for(let i=1;i<side.length;i++){
    const {start,vertical,at}=side[i],prev=side[i-1].end
    assert(start-prev>2.3)
    openings++
    for(const offset of [-.46,0,.46])for(let j=-5;j<=5;j++){
      const mid=(prev+start)/2+offset,across=at+j*.16
      const point=vertical?[across,mid]:[mid,across]
      assert(!courtBarrier(...point,.59)&&!solid(...point),`Blocked gate at ${point}`)
    }
  }
}
assert(openings>=30)

for(const [x,z,w,d] of walls){
  assert(courtBarrier(x,z))
  // The octree tests outward faces. Approach both sides in 20 cm movement steps.
  for(const sign of [-1,1])for(const offset of [.54,.34,.14]){
    const point=w>d?[x,z+sign*offset]:[x+sign*offset,z]
    assert.equal(solid(...point),offset<.415,`Unexpected collision at ${point}`)
    assert.equal(courtBarrier(...point,.335),solid(...point),`Route mismatch at ${point}`)
  }
  const nearby=lanes.filter(l=>nearPath(l,x,z,Math.max(w,d)/2+1))
  for(const side of [-.5,.5])for(const vertical of [true,false]){
    const steps=Math.ceil((vertical?d:w)/.04)
    for(let i=0;i<=steps;i++){
      const t=i/steps-.5,u=x+w*(vertical?side:t),v=z+d*(vertical?t:side)
      assert(!nearby.some(l=>nearPath(l,u,v,capsule.radius+.02)),`Path too close at ${u},${v}`)
    }
  }
}
for(const field of fields){
  const b=bounds(field.ring),dx=courtOffset(field)
  for(const x of [b.left,b.x,b.right])for(const z of [b.top,b.z,b.bottom]){
    assert(!courtBarrier(x+dx,z),`Fence over ${field.id}`)
  }
}
for(const p of [[451,-223],[452,-126],[-262,-532],[-310,-530],[460,-245],[461,-190],[454,-122]]){
  assert(!courtBarrier(...p,.59)&&!solid(...p),`Blocked destination ${p}`)
}
console.log(`Court fences: ${grids.length} enclosures, ${walls.length} collision walls, ${openings} clear gates`)
