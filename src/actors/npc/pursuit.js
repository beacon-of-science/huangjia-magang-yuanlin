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

// Approach from behind, the two forward corners, then the flanks. All officers
// sample the same twelve rays so they can also queue along a narrow walkway.
const sectors=[0,5,-5,2,-2],spacing=.88

// Keep the original root available at boot. The other residents and their rigs
// are allocated on demand and stay out of the population and contact queues.
export function createPursuit(scene,world){
  const probe=new Capsule(new Vector3(),new Vector3(),.32)
  const next=new Vector3(),previous=new Vector3()
  const guards=[]
  let searched=false
  function recruit(){
    const index=guards.length
    const guard=ambientPerson(scene,'NightPatrolPursuit'+(index||''),index,0x214d73,true)
    guard.profile.appearance.lower=1
    guard.floor=ground
    guard.nav={sector:sectors[index],goal:new Vector3(),path:[],equipped:false}
    hide(guard)
    guards.push(guard)
  }
  function hide(guard){
    guard.root.visible=false;guard.speed=guard.phase=0
    guard.nav.path.length=0;guard.nav.cellSize=.8;guard.nav.retry=0
  }
  function reset(){for(const guard of guards)hide(guard)}
  recruit()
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
  function neighbour(guard,point){
    for(const other of guards){
      if(other!==guard&&other.root.visible&&gap(point,other.root.position)<spacing)return other.root.position
    }
  }
  function dispatch(guard,target,heading){
    const {root,nav}=guard,pos=root.position
    for(const radius of [12,8,5,3])for(let i=0;i<12;i++){
      const offset=i%2?(i+1)/2:-i/2
      const angle=heading+(nav.sector+offset)*Math.PI/6
      next.set(target.x-radius*Math.sin(angle),0,target.z+radius*Math.cos(angle))
      if(neighbour(guard,next)||!clear(target,next))continue
      pos.set(next.x,ground(next.x,next.z),next.z)
      root.rotation.y=yaw(pos,target);root.visible=true
      guard.phase=MathUtils.euclideanModulo(nav.sector,12)*Math.PI/6
      return true
    }
    return false
  }
  // Moving teammates are temporary obstacles. Slide past on the open side or
  // wait in line, without invalidating the route around permanent walls.
  function sidestep(guard,other,dx,dz){
    const pos=guard.root.position
    const side=dx*(other.z-pos.z)-dz*(other.x-pos.x)>0?-1:1
    for(const s of [side,-side]){
      next.set(pos.x-s*dz,0,pos.z+s*dx)
      if(!neighbour(guard,next)&&clear(pos,next))return true
    }
    return false
  }
  function advance(guard,t,dt,target,reach){
    const {root,nav}=guard,pos=root.position
    previous.copy(pos)
    const speed=Math.min(gaitSpeeds.sprint,guard.speed+12*dt,gaitSpeeds.brisk+2.4*Math.max(0,gap(pos,target)-reach))
    let budget=speed*dt
    if(!nav.retry&&gap(nav.goal,target)>2){nav.path.length=0;nav.cellSize=.8}
    while(budget>1e-6){
      // A player within arm's reach may still be on the far side of a fence.
      if(gap(pos,target)<=reach&&clear(pos,target)){nav.path.length=0;break}
      const aim=nav.path[0]??target,d=gap(pos,aim)
      const step=Math.min(budget,d,.2)
      if(step<=1e-6){
        if(!nav.path.length)break
        nav.path.shift();continue
      }
      const dx=(aim.x-pos.x)*step/d,dz=(aim.z-pos.z)*step/d
      next.set(pos.x+dx,0,pos.z+dz)
      if(!clear(pos,next)){
        // Spread expensive searches over successive frames at a shared bottleneck.
        if(nav.retry||searched)break
        searched=true;nav.goal.copy(target);nav.retry=.6
        // A long facade may extend past the first search window. Widen it on
        // retry without increasing the number of cells or skipping the sweep.
        nav.path=detour(pos,target,clear,nav.cellSize)
        if(!nav.path.length){
          nav.retry=nav.cellSize;nav.cellSize=Math.min(3.2,nav.cellSize*2)
          break
        }
        nav.cellSize=.8
        continue
      }
      const other=neighbour(guard,next)
      if(other&&!sidestep(guard,other,dx,dz))break
      pos.set(next.x,ground(next.x,next.z),next.z)
      budget-=step
      if(other)break
      if(nav.path.length&&d-step<1e-6)nav.path.shift()
    }
    const distance=gap(pos,target),travel=gap(previous,pos)
    const angle=yaw(pos,nav.path[0]??target)-root.rotation.y
    root.rotation.y+=MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-10*dt,10*dt)
    guard.speed=dt>0?travel/dt:0
    guard.phase+=gaitPhase(travel,guard.speed)
    guard.pose(t,travel?'chase':'guard',distance)
    if(guard.model&&!nav.equipped){uniform(guard.model.skin);nav.equipped=true}
    return distance
  }
  function update(t,dt,state,count=1){
    if(state.inside||state.swim||state.boat||state.aerial||state.deck||state.lookout){
      reset();return {caught:false,distance:Infinity,officer:null}
    }
    count=MathUtils.clamp(Math.trunc(count)||1,1,sectors.length)
    while(guards.length<count)recruit()
    for(let i=count;i<guards.length;i++)hide(guards[i])
    dt=MathUtils.clamp(dt,0,.12);searched=false
    const target=state.pos,reach=state.mode==='car'?1.8:1.05
    let distance=Infinity,catchDistance=Infinity,officer=null
    for(let i=0;i<count;i++){
      const guard=guards[i],{root,nav}=guard
      nav.retry=Math.max(0,nav.retry-dt)
      if(!root.visible){
        if(nav.retry)continue
        if(!dispatch(guard,target,state.yaw??0)){nav.retry=.5;continue}
      }
      const d=advance(guard,t,dt,target,reach)
      distance=Math.min(distance,d)
      if(d<=reach&&d<catchDistance&&Math.abs(root.position.y-target.y)<.65&&clear(root.position,target)){
        catchDistance=d;officer=guard
      }
    }
    return {caught:!!officer,distance,officer}
  }
  return {root:guards[0].root,guards,update,reset}
}
