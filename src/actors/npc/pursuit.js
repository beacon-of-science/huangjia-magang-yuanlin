import {MathUtils,Vector3} from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {aStar} from 'ngraph.path'
import {ground,canStep} from '../../world/map/layout.js'
import {gaitSpeeds} from '../../physics/movement/motion.js'
import {gaitPhase} from '../animation/avatar-gait.js'
import {part} from '../avatar/avatar-mesh.js'
import {ambientPerson} from './named-actors.js'

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const yaw=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z)

function uniform(skin){
  for(const side of ['L','R']){
    const band=part(skin.getObjectByName(side+'Arm'),'security-armband',({line})=>{
      line(0xd4e957,[0,.129,0],[0,.216,0],.066,.071,16)
      line(0xf4f8e8,[0,.157,0],[0,.183,0],.069,.071,16)
    })
    band.name='SecurityBand'+side
  }
}

// Build only the cells visited by A*. Each edge uses the same capsule sweep as
// actual movement, including diagonals around the end of a thin wall.
function detour(from,to,clear,size){
  const nodes=new Map(),limit=12
  function cell(i,j){
    const id=i*100+j
    if(!nodes.has(id))nodes.set(id,{id,i,j,x:from.x+i*size,z:from.z+j*size})
    return nodes.get(id)
  }
  const start=cell(0,0),scale=Math.min(1,(limit-1)*size/gap(from,to))
  const end={id:'goal',x:from.x+(to.x-from.x)*scale,z:from.z+(to.z-from.z)*scale}
  nodes.set(end.id,end)
  const search=aStar({
    getNode:id=>nodes.get(id),
    forEachLinkedNode(id,visit){
      const a=nodes.get(id)
      if(gap(a,end)<size*2&&clear(a,end)){visit(end);return}
      for(let i=a.i-1;i<=a.i+1;i++)for(let j=a.j-1;j<=a.j+1;j++){
        if(Math.abs(i)>limit||Math.abs(j)>limit||i===a.i&&j===a.j)continue
        const b=cell(i,j)
        if(!b.closed&&clear(a,b))visit(b)
      }
      a.closed=true
    }
  },{distance:gap,heuristic:gap})
  return search.find(start.id,end.id).reverse().slice(1)
}

// The caller owns the pursuit lifetime. The same resident and rig are reused
// across incidents and do not join the normal population or contact queues.
export function createPursuit(scene,world){
  const guard=ambientPerson(scene,'NightPatrolPursuit',0,0x214d73,true)
  const {root}=guard,pos=root.position,probe=new Capsule(new Vector3(),new Vector3(),.32)
  guard.profile.appearance.lower=1
  guard.floor=ground
  const next=new Vector3(),previous=new Vector3(),goal=new Vector3()
  let path=[],retry=0,cellSize=.8,equipped=false
  function reset(){
    root.visible=false;guard.speed=guard.phase=retry=0;path.length=0;cellSize=.8
  }
  reset()
  function clear(a,b){
    let x=a.x,z=a.z,y=ground(x,z)
    const n=Math.max(1,Math.ceil(gap(a,b)/.2))
    for(let i=1;i<=n;i++){
      const u=a.x+(b.x-a.x)*i/n,v=a.z+(b.z-a.z)*i/n,h=ground(u,v)
      if(Math.abs(h-y)>.25||!canStep(x,z,u,v))return false
      probe.start.set(u,h+.355,v);probe.end.set(u,h+1.42,v)
      if(world?.capsuleIntersect(probe))return false
      x=u;z=v;y=h
    }
    return true
  }
  function dispatch(target,heading){
    for(const radius of [12,8,5,3])for(let i=0;i<12;i++){
      const angle=heading+i*Math.PI/6
      next.set(target.x-radius*Math.sin(angle),0,target.z+radius*Math.cos(angle))
      if(!clear(target,next))continue
      pos.set(next.x,ground(next.x,next.z),next.z)
      root.rotation.y=yaw(pos,target);root.visible=true
      return true
    }
    return false
  }
  function update(t,dt,state){
    const target=state.pos
    if(state.inside||state.swim||state.boat||state.aerial||state.deck||state.lookout){
      reset();return {caught:false,distance:Infinity}
    }
    if(!root.visible&&(t<retry||!dispatch(target,state.yaw??0))){
      if(t>=retry)retry=t+.5
      return {caught:false,distance:Infinity}
    }
    dt=MathUtils.clamp(dt,0,.12)
    previous.copy(pos)
    const reach=state.mode==='car'?1.8:1.05
    const speed=Math.min(gaitSpeeds.sprint,guard.speed+12*dt)
    let budget=speed*dt
    if(gap(goal,target)>2&&t>=retry){path.length=0;cellSize=.8}
    while(budget>1e-6){
      const aim=path[0]??target,d=gap(pos,aim)
      // A player within arm's reach may still be on the far side of a fence.
      if(d<=reach&&!path.length&&clear(pos,target))break
      const step=Math.min(budget,d)
      if(step<=1e-6){
        if(!path.length)break
        path.shift();continue
      }
      next.set(pos.x+(aim.x-pos.x)*step/d,0,pos.z+(aim.z-pos.z)*step/d)
      if(!clear(pos,next)){
        if(t<retry)break
        goal.copy(target);retry=t+.6
        // A long facade may extend past the first search window. Widen it on
        // retry without increasing the number of cells or skipping the sweep.
        path=detour(pos,target,clear,cellSize)
        if(!path.length){
          retry=t+cellSize;cellSize=Math.min(3.2,cellSize*2)
          break
        }
        cellSize=.8
        continue
      }
      pos.set(next.x,ground(next.x,next.z),next.z)
      budget-=step
      if(path.length&&d-step<1e-6)path.shift()
    }
    const distance=gap(pos,target),travel=gap(previous,pos)
    const angle=yaw(pos,path[0]??target)-root.rotation.y
    root.rotation.y+=MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-10*dt,10*dt)
    guard.speed=dt>0?travel/dt:0
    guard.phase+=gaitPhase(travel,guard.speed)
    guard.pose(t,travel?'chase':'guard',distance)
    if(guard.model&&!equipped){uniform(guard.model.skin);equipped=true}
    const caught=distance<=reach&&Math.abs(pos.y-target.y)<.65&&clear(pos,target)
    return {caught,distance}
  }
  return {root,update,reset}
}
