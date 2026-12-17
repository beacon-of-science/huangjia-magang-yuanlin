import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {ground,walkable} from './layout.js'
import {crowdModel} from './crowds-model.js'
import {population,limits,nearRoutes,routes,demand,district} from './crowds-routes.js'

const {smoothstep,clamp,damp}=T.MathUtils
const dist2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const cell=(x,z)=>Math.floor(x/3)*10000+Math.floor(z/3)

function collisionProxy(){
  const root=new T.Group()
  root.visible=false
  return {root,previous:new T.Vector3(),riding:false,down:false,speed:0,protectedUntil:0,
    knockDown(t,side=1){
      if(!root.visible||this.down||t<this.protectedUntil)return false
      this.down=true;this.fell=t;this.side=Math.sign(side)||1;this.protectedUntil=t+3.4
      return true
    }}
}

// people are world-space collision proxies. Hide group for photographs. Sweep
// previous -> root.position only when visible && !down, then call knockDown(t,side).
export function crowds(scene,world){
  const group=new T.Group(),people=Array.from({length:limits[3]},collisionProxy)
  group.name='CampusCrowds';group.walkers=people;scene.add(group)
  const render=crowdModel(group),cap=new Capsule(new T.Vector3(),new T.Vector3(),.31)
  const stats={simulated:0,target:0,nearby:0,visible:0,umbrellas:0,sheltering:0,groups:0}
  let seed=92317
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const students=Array.from({length:population[3]},(_,id)=>{
    const path=routes[Math.floor(random()*routes.length)]
    return {id,style:Math.floor(random()*20000),height:.91+random()*.16,width:.85+random()*.32,
      pace:1.08+random()*.59,path,distance:random()*path.length,updated:0,local:false,x:path.x,z:path.z}
  })
  // Off-screen timetables use elapsed time and one road coordinate per student.
  let nextRemote=0
  function remote(t,count,hour,rain){
    if(t<nextRemote&&stats.simulated===count)return
    stats.simulated=count;nextRemote=t+.75
    for(let i=0;i<count;i++){
      const s=students[i]
      if(s.local)continue
      const p=s.path,awake=hour>=6&&hour<22||s.id%12===0
      if(awake)s.distance=(s.distance+Math.max(0,t-s.updated)*s.pace*(rain?1.2:1))%(2*p.length)
      const u=p.length-Math.abs(s.distance-p.length)
      s.x=p.x+p.dx*u;s.z=p.z+p.dz*u;s.updated=t
    }
  }
  const grid=new Map(),buckets=[],actors=[],anchor=new T.Vector3(Infinity,0,0)
  let used=0,local=[],nextScan=0,childCount=-1,sequence=0,nextSpawn=0
  function index(p){
    const {x,z}=p.root.position,k=cell(x,z)
    let list=grid.get(k)
    if(!list){list=buckets[used]??=[];used++;list.length=0;grid.set(k,list)}
    list.push(p)
  }
  function scan(t,state){
    if(t>=nextScan||scene.children.length!==childCount){
      nextScan=t+1;childCount=scene.children.length;actors.length=0
      for(const obj of scene.children){
        const car=obj.name==='Parked_car',ride=obj.name.startsWith('Parked_')||obj.name.startsWith('Traffic_')
        if(ride||obj.children[0]?.name==='RiderFrame')actors.push({root:obj,radius:car?2.55:ride?1.34:.82})
      }
    }
    used=0;grid.clear()
    for(const a of actors)if(a.root.visible&&a.root.position!==state.pos)index(a)
    for(const p of people)if(p.root.visible)index(p)
  }
  function clear(x,z,y,state,self,radius){
    const player=state.pos,k=cell(x,z)
    if(player&&Math.abs(player.y-y)<1.6&&(player.x-x)**2+(player.z-z)**2<(state.mode==='car'?6.25:.85))return false
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const list=grid.get(k+i*10000+j)
      if(!list)continue
      for(const q of list){
        if(self===q||!q.root.visible)continue
        const pos=q.root.position
        if(Math.abs(pos.y-y)>1.4)continue
        const gap=Math.max(radius,q.radius??.68)
        if((x-pos.x)**2+(z-pos.z)**2<gap*gap)return false
      }
    }
    if(!walkable(x,z))return false
    cap.start.set(x,y+.36,z);cap.end.set(x,y+1.39,z)
    return !world?.capsuleIntersect(cap)
  }
  function release(p,t){
    p.student.local=false;p.student.updated=t;p.root.visible=false
  }
  function assign(p,path,state,t,focus,instant,leader,indexInGroup,chat,queue,heavy){
    const sign=leader?.sign??(random()<.5?-1:1)
    const radius=path.width*.5-.48
    const offset=leader?leader.offset+(queue?0:(indexInGroup%2?1:-1)*1.04):
      path.foot?(random()-.5)*radius:sign*(radius-.21-random()*.6)
    if(Math.abs(offset)>radius)return false
    const u=leader?leader.u+(queue?-sign*indexInGroup*1.26:(random()-.5)*.63):1+random()*(path.length-2)
    if(u<.4||u>path.length-.4)return false
    const x=path.x+u*path.dx-offset*path.dz,z=path.z+u*path.dz+offset*path.dx
    const range=Math.hypot(x-focus.x,z-focus.z)
    if(range>55||range<(instant?3:9))return false
    const y=ground(x,z)
    if(!clear(x,z,y,state,null,heavy?1.4:.97))return false
    // Prefer a nearby simulated identity and retain its appearance for this visit.
    let student,best=Infinity
    const start=Math.floor(random()*stats.simulated)
    for(let i=0;i<stats.simulated;i++){
      const candidate=students[(i+start)%stats.simulated]
      if(candidate.local)continue
      const d=(candidate.x-x)**2+(candidate.z-z)**2
      if(d<best){best=d;student=candidate}
      if(best<64)break
    }
    if(!student)return false
    student.local=true
    const {id,style,height,width}=student,kind=path.kind
    const jog=kind==='sport'||(!leader&&state.hour>=7.5&&state.hour<8.25&&id%7===0)
    const pace=leader?.pace??student.pace*(jog?1.84:1)
    const carry=jog?-1:kind==='dorm'&&id%3===0?3:kind==='class'||kind==='library'||kind==='lab'?1:
      kind==='shop'||kind==='meal'?2:style%4===0?0:-1
    const yaw=chat?Math.atan2(-sign*path.dz,sign*path.dx)+(leader?Math.PI:0):Math.atan2(-sign*path.dx,-sign*path.dz)
    Object.assign(p,{student,id,style,height,width,kind,path,carry,chat,queue,pace,sign,u,offset,range,
      squad:leader?.squad??++sequence,leader,wait:leader?.wait??(chat||queue?t+7+random()*13:0),
      lean:0,look:0,alpha:instant?1:0,leaving:false,down:false,protectedUntil:0,phase:random()*6.28,
      speed:chat||queue?0:pace,poseTime:t,nextPose:t,stuck:0,radius:.69,entering:true,seeking:false})
    p.root.name='CampusStudent_'+id;p.root.position.set(x,y,z);p.previous.copy(p.root.position)
    p.root.rotation.y=yaw;p.root.visible=true;index(p)
    return true
  }
  function populate(count,state,t,focus,instant,heavy){
    if((!instant&&t<nextSpawn)||!local.length||count<=0)return
    let left=instant?count:Math.min(count,6),cursor=0
    for(let attempt=0;left&&attempt<Math.max(32,count*9);attempt++){
      const path=local[Math.floor(random()*local.length)]
      const hot=state.hour>=11&&state.hour<15&&state.weather===0
      if(!path.cover&&random()<(heavy?.62:hot?.24:0))continue
      if(!path.foot&&random()<.38)continue
      const queue=path.kind==='meal'&&path.cover&&!heavy
      const chat=!queue&&!heavy&&path.foot&&random()<.19
      const size=queue?4:heavy?1:chat?2:random()<.45?1:random()<.66?2:3
      let leader=null
      for(let j=0;j<size&&left;j++){
        while(cursor<people.length&&people[cursor].root.visible)cursor++
        if(cursor>=people.length)return
        const p=people[cursor]
        if(!assign(p,path,state,t,focus,instant,leader,j,chat,queue,heavy))break
        leader??=p;left--
      }
    }
    nextSpawn=t+.12
  }
  function move(p,t,dt,state,rain,heavy,quality){
    const {root,path,student}=p,pos=root.position
    p.previous.copy(pos)
    const covered=path.cover==='entry'?p.u<3.2:path.cover
    p.sheltering=rain&&covered
    p.umbrella=rain&&!covered&&(heavy||p.style%3!==0)
    p.radius=p.umbrella?1.15:.69
    if(p.down){
      const elapsed=t-p.fell
      p.speed=0;p.lean=p.side*1.48*smoothstep(elapsed,0,.37)*(1-smoothstep(elapsed,1.4,2.35))
      if(elapsed>=2.35)p.down=false
      return
    }
    if(heavy&&!p.seeking){
      // Head toward the nearest covered end rather than crossing through buildings.
      if(path.cover==='entry')p.sign=-1
      else if(!path.cover){
        let nearest=32**2
        for(const shelter of local){
          if(!shelter.cover)continue
          const dx=shelter.x-pos.x,dz=shelter.z-pos.z,d=dx*dx+dz*dz
          if(d<nearest){nearest=d;p.sign=dx*path.dx+dz*path.dz>0?1:-1}
        }
      }
    }
    p.seeking=heavy
    const waiting=!p.leaving&&((p.wait>t&&!heavy)||(heavy&&covered))
    if(!waiting)p.chat=p.queue=false
    const leader=p.leader?.root.visible&&p.squad===p.leader.squad?p.leader:null
    const catchUp=leader?clamp((leader.u-p.u)*p.sign*.45,-.35,.45):0
    const desired=waiting?0:p.pace*(heavy?1.49:rain?1.18:1)+catchUp
    p.speed=damp(p.speed,desired,6,dt)
    const targetYaw=Math.atan2(-path.dx*p.sign,-path.dz*p.sign)
    if(!p.chat)root.rotation.y+=wrap(targetYaw-root.rotation.y)*Math.min(1,dt*6)
    if(t>=p.nextPose){
      p.look=leader?-.27*Math.sign(p.offset-leader.offset):p.chat?.24:0
      p.posePhase=p.phase
      p.poseTime=t;p.nextPose=t+(p.range<16?0:p.range<35?.055:.14)*(quality===0?1.6:1)
    }
    if(p.speed<.05)return
    const u=p.u+p.speed*p.sign*dt
    if(u<.25||u>path.length-.25){
      p.sign*=-1;p.speed=0
      if(!rain&&p.style%4===1)p.wait=t+1.6
      return
    }
    const drift=.18*Math.sin(t*.63+p.squad)
    const edge=path.width*.5-.36
    const aim=clamp(p.offset+drift+(!path.foot&&state.hour>=11&&state.hour<15?.28*Math.sign(p.offset):0),-edge,edge)
    const current=(pos.z-path.z)*path.dx-(pos.x-path.x)*path.dz
    const steer=clamp((aim-current)*1.5,-.68,.68)
    for(let attempt=0;attempt<3;attempt++){
      const side=attempt===0?steer:attempt===1?p.sign:-p.sign
      const v=current+dt*side
      if(Math.abs(v)>edge)continue
      const d=attempt===0?u:p.u+(u-p.u)*.26
      const x=path.x+d*path.dx-v*path.dz,z=path.z+d*path.dz+v*path.dx,y=ground(x,z)
      if(Math.abs(y-pos.y)>.29||!clear(x,z,y,state,p,p.radius))continue
      pos.set(x,y,z);p.u=d;p.stuck=0
      p.phase+=pos.distanceTo(p.previous)*Math.PI/(clamp(.45+.171*p.speed,.56,1.19)*p.height)
      student.x=x;student.z=z
      return
    }
    p.speed*=.52;p.stuck+=dt
    if(p.stuck>.86){p.sign*=-1;p.stuck=0}
  }
  function update(t,dt,state){
    const {hour=10.5,quality=2,weather=0,crowdDensity=1}=state,focus=state.crowdFocus??state.pos
    const heavy=weather===4||weather===5,rain=heavy||weather===2||weather===7
    const silent=state.quiet||state.inside||!focus||crowdDensity<=0
    dt=clamp(dt,0,.1)
    if(silent){
      for(const p of people)if(p.root.visible)release(p,t)
      group.visible=false;anchor.x=Infinity;nextSpawn=0
      for(const key of Object.keys(stats))stats[key]=0
      return
    }
    const instant=dist2(anchor,focus)>90**2
    if(dist2(anchor,focus)>9**2){local=nearRoutes(focus);anchor.copy(focus)}
    group.visible=true
    remote(t,population[quality],hour,rain)
    const area=district(focus.x,focus.z)
    stats.target=demand(area,hour,quality,weather,crowdDensity)
    let live=0
    for(const p of people){
      if(!p.root.visible)continue
      p.range=Math.sqrt(dist2(focus,p.root.position))
      if(p.range>69||p.student.id>=stats.simulated){release(p,t);continue}
      if(!p.leaving)live++
    }
    if(live>stats.target){
      const excess=people.filter(p=>p.root.visible&&!p.leaving&&!p.down)
      excess.sort((a,b)=>(b.range+(b.path.cover&&heavy?-55:0))-(a.range+(a.path.cover&&heavy?-55:0)))
      for(let i=0;i<live-stats.target&&i<excess.length;i++){
        const p=excess[i];p.leaving=true;p.until=t+.35+random()*1.8
        p.sign=p.u<p.path.length/2?-1:1
      }
    }
    scan(t,state)
    populate(stats.target-live,state,t,focus,instant,heavy)
    stats.visible=stats.nearby=stats.umbrellas=stats.sheltering=stats.groups=0
    for(const p of people){
      if(!p.root.visible)continue
      if(p.leaving&&t>=p.until)p.alpha=Math.max(0,p.alpha-dt*1.2)
      else p.alpha=Math.min(1,p.alpha+dt*1.3)
      if(!p.alpha&&p.leaving){release(p,t);continue}
      move(p,t,dt,state,rain,heavy,quality)
      if(p.entering){p.previous.copy(p.root.position);p.entering=false}
      p.range=Math.sqrt(dist2(focus,p.root.position))
      stats.visible++
      if(p.range<=60)stats.nearby++
      if(p.umbrella)stats.umbrellas++
      if(p.sheltering)stats.sheltering++
      if(p.leader&&p.leader.squad===p.squad)stats.groups++
    }
    render(people,quality)
  }
  return {people,group,stats,update}
}
