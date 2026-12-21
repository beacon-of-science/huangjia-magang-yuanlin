import {MathUtils} from 'three'
const {sin,cos,PI,hypot,atan2,abs}=Math
const {damp,clamp,smoothstep,lerp}=MathUtils
const quietPoses=['Sit','Listen','Groom','Wash','Scratch','Loaf','Yawn','Idle']
const toShade=[[.35,-.88],[-.95,.29],[.62,.73],[-.42,-.86],[.56,.04],[.45,-.63],[-.3,.92],[.74,.52]]
const turn=(a,b,dt)=>a+atan2(sin(b-a),cos(b-a))*(1-Math.exp(-dt*11))
const between=(a,b)=>lerp(a,b,Math.random())

function choose(cat,t,dusk){
  const {id,home:h}=cat
  const chance=Math.random(),first=!cat.plan
  const lazy=id===3,playful=id===2||id===7
  cat.next=t+between(3.5,dusk?7:11)
  cat.plan='rest';cat.idle='Idle'
  if(cat.sleep>.6){
    cat.idle='Stretch';cat.next=t+between(1.6,2.6)
  }else if(id===4&&(first||chance<.28)){
    cat.plan='bench';cat.next=t+between(8,16)
  }else if(playful&&(first||chance<(dusk?.57:.32))){
    cat.plan='chase';cat.next=t+between(3.1,5.4)
  }else if(chance<(lazy?.42:dusk?.16:.23)){
    cat.plan='nap';cat.idle=Math.random()<.6?'Curl':'Side';cat.next=t+between(7,lazy?23:15)
  }else if(chance<(dusk?.81:.62)||first){
    cat.plan='walk';cat.next=t+between(3,6)
  }else cat.idle=quietPoses[Math.floor(Math.random()*quietPoses.length)]
  const bearing=between(-PI,PI),radius=between(.41,.93)*h.range
  cat.goalX=h.x+sin(bearing)*radius;cat.goalZ=h.z+cos(bearing)*radius
}

// The south avenue bench has a 0.5445 m seat and a rail on the east edge.
export function leap(cat,t,dt,perch){
  const {home:h,anchor:a}=cat
  if(!cat.flight){
    if(perch&&cat.jump===1){cat.behavior='sun';cat.idle='Sit';cat.heading=turn(cat.heading,-PI/2,dt);return}
    cat.flight=perch?1:-1;cat.airStart=t
  }
  const u=clamp((t-cat.airStart)/.9,0,1),up=cat.flight===1
  cat.jumpPhase=u;cat.behavior='jump';cat.pace=0
  const travel=smoothstep(u,.22,.82),p=up?travel:1-travel
  const arc=sin(PI*travel)
  cat.heading=turn(cat.heading,cat.flight*PI/2,dt)
  a.set(h.x+1.02*p,lerp(h.y,.5445,p)+.37*arc,h.z)
  if(u>=1){
    a.set(up?h.x+1.02:h.x,up?.5445:h.y,h.z)
    cat.jump=up?1:0;cat.flight=0;cat.behavior=up?'sun':'idle'
  }
}

export function wander(cat,t,state,dt){
  const {pos,hour}=state,{anchor:a,home:h,id}=cat
  const dx=pos.x-a.x,dz=pos.z-a.z,d=hypot(dx,dz)||.001
  const wet=state.raining??([2,4,5].includes(state.weather)&&state.rain!==0)
  const noon=hour>=11.5&&hour<14,night=hour>=23||hour<5,dusk=hour>=17&&hour<20
  const shy=id===1||id===6,close=state.crouch||state.crouching||state.pose==='crouch'
  if(!cat.plan||t>=cat.next)choose(cat,t,dusk)
  if(d<(shy?3.4:2.68)&&state.speed>3.5&&(!cat.frightUntil||t>cat.frightUntil+2)&&!close){
    cat.frightUntil=t+1.24;cat.awakeUntil=t+3;cat.escape=atan2(-dx,-dz)
  }
  const fleeing=t<cat.frightUntil
  const bench=id===4&&cat.plan==='bench'&&!wet&&!noon&&!night&&!fleeing&&d>2.7
  if(cat.jump||cat.flight||bench&&hypot(a.x-h.x,a.z-h.z)<.012){leap(cat,t,dt,bench);return}
  let x=a.x,z=a.z,speed=.5,behavior='idle'
  if(fleeing){
    behavior='flee';speed=2.91;x=h.x+sin(cat.escape)*h.range;z=h.z+cos(cat.escape)*h.range
  }else if(wet||noon){
    behavior=wet?'shelter':'nap';speed=wet?1.17:.62
    x=h.x+toShade[id][0]*h.range;z=h.z+toShade[id][1]*h.range
  }else if(bench){
    behavior='walk';x=h.x;z=h.z;speed=.91
  }else if(shy&&d<(close?.84:1.53)&&cat.trust<2){
    behavior='retreat';x-=.43*dx/d;z-=.43*dz/d
  }else if(d<(close?4.2:3.25)&&(id===0||id===5||t<cat.followUntil||close&&!shy)){
    const gap=id===0||cat.trust>=2?.36:close?.56:.94
    behavior=d<.52?'rub':'follow';speed=.73
    x=pos.x-dx*gap/d;z=pos.z-dz*gap/d
  }else if(d<2.64){behavior='listen'}
  else if(night||cat.plan==='nap')behavior='nap'
  else if(hour>=14&&hour<16.5&&state.weather!==1)behavior='sun'
  else if(cat.plan==='chase'){
    behavior='chase';speed=1.84
    const f=t*1.56+id
    x=h.x+.77*h.range*cos(f);z=h.z+.64*h.range*sin(1.38*f)
    cat.leaf.visible=true
    cat.leaf.position.set(x,h.y+.062+.077*abs(sin(t*3)),z)
    cat.leaf.rotation.set(.4*sin(t*7),f*2,.5*cos(t*5))
  }else if(cat.plan==='walk'){
    behavior='walk';speed=dusk?.92:.54;x=cat.goalX;z=cat.goalZ
  }
  const r=Math.min(1,h.range/Math.max(.001,hypot(x-h.x,z-h.z)))
  x=h.x+(x-h.x)*r;z=h.z+(z-h.z)*r
  if(id===4)x=Math.min(x,h.x+.52)
  const dist=hypot(x-a.x,z-a.z)
  const angle=dist>.018?atan2(x-a.x,z-a.z):d<4?atan2(dx,dz):cat.heading
  cat.heading=turn(cat.heading,angle,dt)
  const pace=Math.min(speed,dist*4)*Math.max(0,cos(angle-cat.heading))
  const step=Math.min(dist,damp(cat.pace,pace,13,dt)*dt)
  cat.pace=dt?step/dt:0
  if(dist>.001){a.x+=(x-a.x)*step/dist;a.z+=(z-a.z)*step/dist}
  cat.behavior=behavior
}

export function perform(cat,t,state,dt,items,duration,towards){
  const {root,home:h,anchor:a,action,behavior,shadow}=cat
  const u=t-cat.start,focus=state?.crowdFocus||state?.pos
  const range=focus?hypot(focus.x-a.x,focus.z-a.z):0
  const visiting=(state?.pet===cat||!!action)&&!cat.flight
  const sleeping=!visiting&&t>=cat.awakeUntil&&cat.pace<.09&&['nap','sun','shelter'].includes(behavior)&&!cat.jump
  cat.sleep=damp(cat.sleep,sleeping?1:0,7,dt)
  if(cat.sleep<.001)cat.sleep=0
  if(visiting){cat.pace=0;cat.behavior='idle';cat.idle='Idle'}
  const angle=cat.heading
  root.rotation.y=angle
  root.position.copy(a)
  const speed=cat.pace/h.size
  let name=cat.idle||'Idle',progress
  if(visiting)name='Idle'
  else if(behavior==='jump'){name=cat.flight>0?'JumpUp':'JumpDown';progress=cat.jumpPhase}
  else if(behavior==='flee'&&cat.frightUntil-t>1.08)name='Startle'
  else if(speed>.035)name=speed<.94?'Walk':speed<1.95?'Trot':'Run'
  else if(sleeping)name=behavior==='sun'?'Side':behavior==='shelter'?'Loaf':cat.idle==='Side'?'Side':'Curl'
  else if(behavior==='rub')name='Rub'
  else if(behavior==='listen')name='Listen'
  else if(behavior==='retreat')name='Crouch'
  else if(cat.jump)name='Sit'
  const active=action?smoothstep(u,0,.38)*smoothstep(duration[action]-u,0,.38):0
  const paired=cat.playerStroke&&!cat.flight
  // Keep the feet on the apron and let the visitor follow the posed bones.
  const turnToPlayer=action==='call'?.48+.085*sin(5*u):action==='pet'?.21:action==='paw'?.12:0
  cat.body.rotation.y=paired?damp(cat.body.rotation.y,active*turnToPlayer,17,dt):0
  if(action&&!cat.flight&&u<duration[action]-.26){
    if(action==='feed')name=u>(paired?.83:.44)?'Feed':'Listen'
    if(action==='pet')name='Pet'
    if(action==='play'){
      name='Play'
      if(paired)progress=u/1.4%1
    }
    if(action==='paw'){
      name='Play'
      // The first quarter of Play reaches with the right forepaw. Hold it for the visitor.
      progress=.25*smoothstep(u,.3,1.03)*(1-smoothstep(u,2.22,2.92))
      if(paired)progress*=.94+.06*cos(7*u)
    }
    if(action==='call')name='Call'
  }
  cat.stretch=name==='Stretch'?1:0
  const closed=Math.max(cat.sleep,name==='Pet'?active:name==='Stretch'?.81:0)
  const light=state?.hour<6||state?.hour>18||name==='Play'?1.45:.81
  cat.motion=name
  if(range<17||visiting||t>=cat.nextFrame){
    const elapsed=clamp(t-(cat.frameTime??t),0,.18)
    cat.pose(name,elapsed,t,cat.pace,h.size,closed,light,progress,range>16&&!visiting)
    cat.frameTime=t;cat.nextFrame=t+(range>30?.115:.055)
  }
  shadow.visible=behavior!=='jump'
  shadow.scale.z=.37+.045*cat.stretch
  if(!action||cat.flight)return
  const {bowl,food,hand,toy,ball,thread,wand}=items
  if(action==='feed'){
    const lower=paired?1-smoothstep(u,.19,.88):0
    const show=paired?active*smoothstep(u,.24,.36):active
    bowl.visible=show>.001;bowl.scale.setScalar(show)
    bowl.position.set(.135*lower,.24*lower,.32+.105*lower)
    const eaten=smoothstep(u,1.28,4.24)
    food.scale.set(1-.46*eaten,1-.85*eaten,1-.46*eaten);food.position.y=.016*eaten
  }else if(action==='pet'){
    hand.visible=active>.001&&!paired;hand.scale.setScalar(active*.79)
    hand.position.set(.057+.19*(1-active),.454+.008*sin(5*u),.22+.041*cos(5*u))
    hand.rotation.z=-.17+.12*sin(5*u)
  }else if(action==='play'){
    const swing=sin((paired?u:t+cat.id*.37)*2*PI/1.4)
    const show=paired?smoothstep(u,.34,.48)*smoothstep(duration.play-u,.35,.48):active
    toy.visible=show>.001;toy.scale.setScalar(show)
    ball.position.set((paired?.13:.175)*swing,.21-.045*abs(swing),.374-.018*abs(swing))
    ball.rotation.z=-swing*.55
    const b=ball.position
    if(paired)wand.position.set(.32+.035*swing,.5+.055*cos(9*u),.425+.035*sin(5*u))
    else wand.position.set(.78,.45,.61)
    thread.position.set(b.x+.145*swing,.72+.06*sin(10*u),b.z)
    towards(wand,...thread.position);towards(thread,...b)
    // Keep a hand-sized grip as the wand pivots over either front paw.
    items.alignGrip(root.scale.x,paired?show:1)
  }
}
