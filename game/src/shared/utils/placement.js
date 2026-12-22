import {Vector3} from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {ground,walkable,wet,footprints,insideBlock} from '../../world/map/layout.js'

export function footprint(x,z,w,d,yaw=0,grade=.09){
  const c=Math.cos(yaw),s=Math.sin(yaw),y=ground(x,z)
  const nx=Math.max(2,Math.ceil(w/.36)),nz=Math.max(2,Math.ceil(d/.36))
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const u=(i/nx-.5)*w,v=(j/nz-.5)*d,a=x+c*u-s*v,b=z+s*u+c*v
    if(wet(a,b))return 'water'
    if(!walkable(a,b))return 'boundary'
    if(Math.abs(ground(a,b)-y)>grade)return 'slope'
    if(footprints.some(block=>Math.abs(block.box.x-a)<block.box.w/2+.1&&Math.abs(block.box.z-b)<block.box.d/2+.1&&insideBlock(block,a,b)))return 'footprint'
  }
  return null
}

export function standable(world,x,z,r=.335){
  if(!walkable(x,z))return false
  const y=ground(x,z)
  return !world.capsuleIntersect(new Capsule(new Vector3(x,y+r+.015,z),new Vector3(x,y+1.42,z),r))
}

export function survey(records,world){
  const counts={},issues=[]
  for(const {kind,x,z,w=.25,d=.25,yaw=0,person=false,grade=.16} of records){
    counts[kind]=(counts[kind]||0)+1
    const reason=person?(standable(world,x,z)?null:'blocked'):footprint(x,z,w,d,yaw,grade)
    if(reason)issues.push({kind,x,z,reason})
  }
  return {counts,issues}
}
