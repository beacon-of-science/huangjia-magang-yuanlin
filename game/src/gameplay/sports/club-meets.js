import * as T from 'three'
import {student,gaitPhase,swimRootDepth} from '../../actors/player/people.js'
import {trackPoint,waterLevel} from '../../world/map/layout.js'
import {dancer} from './dance-session.js'
import {dragonCourse} from './outdoor-sports.js'

const {clamp,damp,smoothstep}=T.MathUtils
const tau=Math.PI*2
const finish=(won,score,summary)=>({result:{won,score,summary}})

// Targets are absolute simulation times, so a tempo change or dropped frame
// cannot move a previously scheduled cue. One input consumes at most one cue.
function countMusic(sequence,tempo,windowSize,chime){
  const times=[tempo[0]*3]
  for(let i=0;i<sequence.length;i++)times.push(times[i]+tempo[Math.floor(i/4)])
  let elapsed=0,next=0,heard=-1,hits=0,combo=0,best=0,perfect=0,last=-1,feedback='',accent=-1
  function mark(hit,exact,label){
    if(hit){hits++;combo++;best=Math.max(best,combo);accent=elapsed;if(exact)perfect++}
    else combo=0
    last=elapsed;feedback=label;next++
    chime(hit?exact?880:587:196,.1,.054,hit?988:98)
  }
  function press(dir){
    if(next===sequence.length)return
    const gap=Math.abs(elapsed-times[next])
    if(gap>windowSize){feedback='稍等一拍';last=elapsed;return}
    const hit=dir===sequence[next],exact=gap<windowSize*.44
    mark(hit,exact,hit?exact?'精准':'合拍':'方向反了')
  }
  function advance(dt){
    elapsed+=dt
    while(next<sequence.length&&elapsed>times[next]+windowSize)mark(false,false,'漏拍')
    let beat=0
    while(beat<sequence.length&&elapsed>=times[beat+1])beat++
    const interval=tempo[Math.min(tempo.length-1,Math.floor(beat/4))]
    const phase=beat+(elapsed-times[beat])/interval
    if(Math.floor(phase)!==heard){
      heard=Math.floor(phase);chime(heard%4?220:147,.14,.08,66)
    }
    const focus=sequence[next],meter=.5+(elapsed-times[next])/(interval*1.5),half=windowSize/(interval*1.5)
    return {phase,elapsed,hits,perfect,best,combo,next,focus,meter,zone:[.5-half,.5+half],
      feedback:elapsed-last<.25?feedback:'',accent:Math.max(0,1-(elapsed-accent)/.28),done:elapsed>=times.at(-1)}
  }
  return {press,advance}
}

export function danceMeet({kind,hero,host,camera,chime,activity:{npcName}}){
  const battle=kind==='clubBattle',pair=[dancer(hero,-1),dancer(host,1)]
  const buttons=['左踏','定格','右踏']
  const pattern=[5,4,5,0,5,4,4,5,0,5,4,5,5,4,5,4]
  let music,sequence,rival
  function reset(round){
    sequence=(battle?[-1,1,0,1,1,-1,1,0,-1,0,-1,1,0,1,-1,0]:[-1,1,-1,0,1,-1,1,0,-1,-1,1,0,1,1,-1,0])
      .map(v=>round%2?-v:v)
    music=countMusic(sequence,battle?[.62,.55,.49,.43]:[.68,.68,.68,.68],battle?.138:.195,chime)
    rival=pattern.map((_,i)=>pattern[(i+round)%pattern.length])
  }
  function update(t,dt){
    const s=music.advance(dt),beat=clamp(s.phase,-1,16),round=Math.min(4,Math.floor(Math.max(0,beat)/4)+1)
    const span=Math.max(3.9/camera.aspect,innerHeight<510?4.6:3.36)
    camera.fov=49;camera.updateProjectionMatrix()
    camera.position.set(0,1.27,-6.35+span*1.1);camera.lookAt(0,.86,-6.35)
    pair.forEach((person,i)=>person.pose(t,beat,i?Math.max(s.accent,1-3*Math.abs(beat-Math.round(beat))):s.accent))
    const value=s.hits*4+s.perfect+s.best
    const opponent=rival.slice(0,Math.max(0,Math.floor(s.phase)+1)).reduce((sum,v)=>sum+v,0)
    if(s.done)return finish(battle?value>opponent:s.hits>=10,value,
      `${battle?`对舞 ${value} 比 ${opponent}`:`合拍 ${s.hits} / 16`} · 精准 ${s.perfect} · 连击 ${s.best}`)
    const phrase=sequence.slice(s.next,s.next+3).map(dir=>buttons[dir+1]).join('  ·  ')
    return {...s,phase:'dance',score:battle?`${value} : ${opponent}`:`合拍 ${s.hits} / 16`,
      stat:`${battle?`第 ${round} 轮`:beat<8?npcName+'领舞':'你领舞'} · 连击 ${s.combo}`,
      cue:s.feedback||phrase||'收势',buttons}
  }
  return {reset,press:dir=>music.press(dir),update,dispose(){pair.forEach(p=>p.reset())}}
}

export function dragonMeet({scene,hero,camera,chime}){
  const course=dragonCourse(scene,hero,camera)
  let music,distance,lastHits
  function reset(round){
    distance=lastHits=0
    const calls=[-1,1,-1,1,-1,-1,1,0,1,-1,1,0,-1,1,-1,1,0,0,-1,0]
    music=countMusic(calls.map(v=>round%2?-v:v),[.8,.76,.72,.65,.59],.18,chime)
  }
  function update(t,dt){
    const s=music.advance(dt),phase=clamp(s.phase,0,20)
    // The crew carries a missed stroke, but only synchronized strokes close the gap.
    lastHits=damp(lastHits,s.hits,6,dt)
    distance=Math.min(41,1.42*phase+lastHits*.91)
    camera.fov=clamp(48+(.8-camera.aspect)*18,48,68);camera.updateProjectionMatrix()
    course.draw(t,distance/41,phase*tau)
    if(s.done)return finish(distance>=41,s.hits*4+s.perfect,`${distance.toFixed(1)} 米 · 合桨 ${s.hits} / 20 · 最长连击 ${s.best}`)
    const call=['左舷','齐桨','右舷'][s.focus+1]||'收桨'
    return {...s,phase:'rowing',score:`${distance.toFixed(1)} / 41 米`,stat:`合桨 ${s.hits} · ${phase>=16?'冲刺':'鼓手领拍'}`,
      cue:s.feedback||`鼓手 · ${call}`,buttons:['左舷','齐桨','右舷']}
  }
  return {reset,press:dir=>music.press(dir),update,dispose:course.dispose}
}

// Only event props are owned by the meet. The students share the game's
// cached meshes and materials, which must survive the next race.
function courseProps(scene,name){
  const group=new T.Group(),resources=new Set()
  group.name=name;scene.add(group)
  function prop(geometry,color,x,y,z){
    const material=new T.MeshStandardMaterial({color,roughness:.7})
    resources.add(geometry);resources.add(material)
    const mesh=new T.Mesh(geometry,material)
    mesh.position.set(x,y,z);group.add(mesh)
    return mesh
  }
  return {group,prop,dispose(){group.removeFromParent();for(const r of resources)r.dispose()}}
}

export function trailRun({hero,scene,camera,chime}){
  const {group,prop,dispose}=courseProps(scene,'ClubTrail')
  const mate=student(group,0x248a85,0x214568,false,7)
  mate.root.name='ClubPacer'
  // Leave the infield through the v=-32 opening and narrow the lanes near
  // the posts before turning onto the connecting road alongside the courts.
  const points=[15,-25,-44,-51,-55].map(u=>trackPoint(u,-32))
  points.push([502,-244],[500,-237],[500.8,-151],[500.95,-113])
  const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)))
  const length=path.getLength(),end=Math.floor(length)-1
  const route=[['绿茵场',23,-1],['跑道',55,1],['交棒区',100,0],['网球场',148,-1],['冲线',end,1]]
  function at(d,offset){
    const u=clamp(d/length,0,1),p=path.getPointAt(u),v=path.getTangentAt(u)
    const width=.18+.82*smoothstep(Math.abs(p.x-points[3][0]),1,6)
    return {x:p.x-v.z*offset*width,z:p.z+v.x*offset*width,yaw:Math.atan2(-v.x,-v.z)}
  }
  const gates=route.map(([name,d,lane])=>{
    const {x,z,yaw}=at(d,lane*2.15)
    for(const side of [-1,1]){
      const post=at(d,lane*2.15+side*1.04)
      prop(new T.CylinderGeometry(.045,.045,2.9,10),0xf7ecdc,post.x,1.45,post.z)
    }
    const flag=prop(new T.BoxGeometry(2.15,.38,.09),0xfc9c38,x,2.74,z)
    flag.name='ClubGate_'+name;flag.rotation.y=yaw
    prop(new T.BoxGeometry(2.12,.015,.32),0xffd17c,x,.018,z).rotation.y=yaw
    return flag
  })
  const relay=student(group,0x2fb5a2,0x123740,false,4)
  const exchange=at(route[2][1],1.26)
  relay.root.position.set(exchange.x,0,exchange.z);relay.root.rotation.y=exchange.yaw+Math.PI
  const giver=relay.root.getObjectByName('RightHand')
  const receiver=hero.root.getObjectByName('RPalm')??hero.root.getObjectByName('RightHand')
  const baton=prop(new T.CylinderGeometry(.025,.025,.32,12),0xffb422,0,0,0)
  baton.name='ClubBaton';baton.rotation.x=Math.PI/2
  let lane,offset,distance,elapsed,boost,energy,marks,index,cue,delay,stride
  function reset(){
    lane=offset=distance=elapsed=boost=marks=index=delay=stride=0;energy=100;cue=''
    gates.forEach(g=>g.material.color.setHex(0xfc9c38))
    giver.add(baton);baton.position.set(0,-.064,0)
  }
  function press(dir){
    if(dir)lane=clamp(lane+dir,-1,1)
    else if(energy>=22&&boost<=0){boost=2;energy-=22;chime(395,.15,.06,659)}
  }
  function update(t,dt){
    elapsed+=dt;delay-=dt;boost=Math.max(0,boost-dt)
    offset=damp(offset,lane*2.15,5.4,dt)
    const speed=boost>0?7.7:5.1
    distance=Math.min(end,distance+speed*dt);stride+=gaitPhase(speed*dt,speed)
    if(boost===0)energy=Math.min(100,energy+3.2*dt)
    const [name,station,gate]=route[index]??route.at(-1)
    if(index<route.length&&distance>=station){
      const hit=Math.abs(gate*2.15-offset)<.98
      gates[index].material.color.setHex(hit?0x19ca8c:0xd94e42)
      if(hit){
        marks++;energy=Math.min(100,energy+(index===2?42:14))
        if(index===2){receiver.add(baton);baton.position.set(0,.049,0)}
      }
      cue=hit?`${name} · ${index===2?'接棒补给 +42':'打卡成功'}`:`错过${name}`
      chime(hit?710:185,.19,.07,hit?970:98);delay=1.1;index++
    }
    const {x,z,yaw}=at(distance,offset)
    hero.root.position.set(x,0,z);hero.root.rotation.y=yaw
    hero.animate(t,stride,speed,false,0,false,false,false,null,{forward:1})
    const other=Math.min(elapsed*5.95,end),pace=at(other,-3.48)
    relay.animate(t,0,0,false,0)
    relay.root.getObjectByName('RightShoulder').rotation.set(.93,0,1.19+.17*Math.sin(5*t))
    mate.root.position.set(pace.x,0,pace.z);mate.root.rotation.y=pace.yaw
    mate.animate(t,gaitPhase(other,5.95),other===end?0:5.95,false,0)
    const behind=at(distance-5.2,offset*.5),ahead=at(distance+3,offset*.56)
    const extra=Math.max(0,5.2-distance)
    camera.position.set(behind.x+Math.sin(yaw)*extra,2.4,behind.z+Math.cos(yaw)*extra)
    camera.lookAt(ahead.x,1.18,ahead.z)
    camera.fov=camera.aspect<.8?68:55;camera.updateProjectionMatrix()
    if(index===route.length)return finish(marks===5,marks*15+Math.max(0,Math.round(56-elapsed)),
      `${marks} / 5 站 · ${elapsed.toFixed(1)} 秒 · ${other<end?'率先冲线':'队友先到'}`)
    const target=gate-lane
    return {phase:'trail',score:`${marks} / 5 站`,stat:`${Math.floor(distance)} 米 · ${elapsed.toFixed(1)} 秒`,
      cue:delay>0?cue:`${name} ${Math.ceil(station-distance)} 米 · ${target<0?'向左':target>0?'向右':'直行'}`,
      focus:target?Math.sign(target):undefined,buttons:['左移',boost>0?'冲刺中':energy<22?'恢复中':'冲刺','右移'],meter:energy/100,zone:[.22,1]}
  }
  return {reset,press,update,dispose(){baton.removeFromParent();dispose()}}
}

export function lakeSwim({hero,scene,camera,chime}){
  const {group,prop,dispose}=courseProps(scene,'ClubSwim')
  const rival=student(group,0xf98141,0x214568,true,1)
  rival.root.name='ClubSwimmer'
  const start=65,z=-448,y=waterLevel
  for(const lane of [-2.2,1.8,5.8])for(let i=0;i<=40;i+=2){
    prop(new T.SphereGeometry(.121,12,8),i%10?0xffad40:0xff5938,start+i,y+.025,z+lane)
  }
  const swimmers=[hero,rival]
  const outfit=hero.root.getObjectByName('Portrait').userData,bag=outfit.bag
  for(const swimmer of swimmers)swimmer.root.getObjectByName('Portrait').userData.bag=4
  let distance,time,breath,velocity,strokes,side,cooldown,phase,cue,delay
  function reset(){
    distance=time=velocity=strokes=cooldown=phase=delay=0;breath=100;side=-1;cue=''
  }
  function press(dir){
    if(cooldown>0)return
    if(!dir){breath=Math.min(100,breath+58);velocity*=.72;cooldown=.48;cue='换气';delay=.34;return}
    if(dir!==side||breath<9){cue=breath<9?'需要换气':'换另一侧';delay=.24;return}
    strokes++;side=-side;breath-=9;velocity=Math.min(2.7,velocity+1.22);cooldown=.29
    chime(240+strokes%2*60,.095,.036,130)
  }
  function update(t,dt){
    time+=dt;cooldown=Math.max(0,cooldown-dt);delay-=dt
    velocity=damp(velocity,.21,1.13,dt);distance=Math.min(40,distance+dt*velocity);phase+=dt*(.56+velocity*1.06)
    const other=Math.min(40,time*1.32)
    swimmers.forEach((p,i)=>{
      p.root.position.set(start+(i?other:distance),y-swimRootDepth+.018*Math.sin(t*2.5),z+i*3.7)
      p.root.rotation.y=-Math.PI/2
      p.animate(t,i?time*1.96:phase,i?1.32:velocity,false,0,false,false,false,null,{swim:true})
    })
    const narrow=camera.aspect<.8
    camera.fov=narrow?65:52;camera.updateProjectionMatrix()
    camera.position.set(start+distance-(narrow?8:4.6),y+(narrow?3.5:2.1),z+(narrow?1.85:-1.75))
    camera.lookAt(start+distance+1.5,y-.07,z+(narrow?1.85:1.2))
    if(distance>=40||other>=40)return finish(distance>=40&&time<40/1.32,Math.round(distance*2+Math.max(0,40-time)),
      `${distance.toFixed(1)} 米 · ${time.toFixed(1)} 秒 · ${strokes} 次划水`)
    return {phase:'swim',score:`${distance.toFixed(1)} / 40 米`,stat:`对手 ${other.toFixed(1)} 米`,
      cue:delay>0?cue:`气息 ${breath}% · ${breath<18?'换气':side<0?'左划':'右划'}`,buttons:['左划','换气','右划'],
      focus:cooldown>0?undefined:breath<18?0:side,meter:breath/100,zone:[.18,1]}
  }
  return {reset,press,update,dispose(){
    if(bag===undefined)delete outfit.bag
    else outfit.bag=bag
    dispose()
  }}
}
