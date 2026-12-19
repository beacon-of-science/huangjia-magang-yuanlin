import * as T from 'three'
import {student} from '../../actors/player/people.js'
import {part} from '../../actors/avatar/avatar-mesh.js'
import {basketball,flight,shootingPose} from './basketball.js'
import {racketPlayer,shuttlecock} from './badminton.js'

const {clamp,damp,smoothstep}=T.MathUtils
const sideName=side=>['左侧','中路','右侧'][side+1]
function result([you,rival],bonus,name){
  return {result:{won:you>rival,score:you*10+bonus,summary:`你 ${you} 比 ${rival} ${name} · ${bonus} 分加成`}}
}

export function courtMatch({scene,hero,camera,chime,activity:{npcName}}){
  const opponent=student(scene,0xc45945,0x203a55,false,2)
  opponent.root.name='ClubDefender'
  const players=[hero,opponent],poses=players.map(shootingPose)
  const ball=basketball(),shot=flight(scene,ball,chime)
  scene.add(ball)
  let points,bonus,offense,phase,age,turn,lane,guard,attackZ,guardZ,jump,feedback,power,target,error,marked,made
  function possession(){
    phase=offense?'defend':'attack';age=0;jump=-10;feedback='';marked=made=false
    lane=0;attackZ=guardZ=0;power=0
    target=[.59,.72,.51,.66,.55][turn%5]
    guard=[1,-1,0,-1,1,0][turn%6]
    shot.swish(0)
  }
  function reset(round){points=[0,0];bonus=0;turn=round;offense=0;possession()}
  function release(miss){
    error=miss;phase='shoot';age=0
    feedback=marked?'封盖干扰':offense?npcName+'出手':'出手'
  }
  function press(dir){
    if(phase!=='attack'&&phase!=='defend')return
    if(dir){lane=clamp(lane+dir,-1,1);return}
    if(offense){
      if(age-jump>.76)jump=age
    }else{
      marked=Math.abs(attackZ-guardZ)<.85
      release(marked?.53:power-target)
    }
  }
  function update(t,dt){
    const old=age;age+=dt
    if(phase==='attack'||phase==='defend'){
      power=1-Math.abs(1-(age*(.83+.035*(turn%5)))%2)
      attackZ=damp(attackZ,(offense?guard:lane)*1.55,7,dt)
      guardZ=damp(guardZ,(offense?lane:guard)*1.55,8,dt)
      if(offense&&age>=1.9){
        marked=Math.abs(attackZ-guardZ)<.85&&jump>=1.48&&jump<=1.89
        if(marked)bonus+=3
        release(marked?.53:Math.sin(turn*3.4)*.038)
      }else if(!offense&&age>6)release(.55)
    }
    const attacker=players[offense],defender=players[1-offense]
    attacker.root.position.set(7.9,.024,attackZ);attacker.root.rotation.y=-Math.PI/2
    const windup=phase==='shoot'?age:phase==='point'?1.7:0
    poses[offense](t,windup,ball.position)
    const leap=phase==='defend'?Math.max(0,1-Math.abs(age-jump-.28)/.28):phase==='shoot'&&marked?Math.sin(Math.PI*clamp(age/.8,0,1)):0
    defender.root.position.set(9.38,.024+leap*.36,guardZ);defender.root.rotation.y=Math.PI/2
    defender.animate(t,0,0,false,leap*.36)
    for(const side of ['Left','Right'])defender.root.getObjectByName(side+'Shoulder').rotation.x=1.22+leap*1.61
    // Both shooters use the same release point, rim contacts and net as the
    // free throw challenge. Power and the defender affect launch, not the score.
    if(phase==='shoot'&&age>=.5){
      if(old<.5){poses[offense](t,.5,ball.position);shot.launch(error)}
      for(let left=age-Math.max(.5,old);left>0;){
        const step=Math.min(left,1/240),hit=shot.step(step)
        left-=step
        if(!hit)continue
        made=hit!=='未中'
        if(made){
          points[offense]+=2
          if(!offense&&hit==='空心命中')bonus+=2
          chime(660,.17,.08,960)
        }
        feedback=(offense?npcName:'你')+' · '+(marked&&hit==='未中'?'被封盖':hit)
        phase='point';age=0;break
      }
    }else if(phase==='point'){
      shot.step(dt);if(made)shot.swish(age)
      const finished=Math.max(...points)>=6
      if(!finished){
        // Exchange positions around each other, keeping the two players on
        // opposite sides of the crossing until the new possession begins.
        const swap=smoothstep(age,.08,.86),arc=.62*Math.sin(Math.PI*swap)*(attackZ>=guardZ?1:-1)
        attacker.root.position.set(7.9+1.48*swap,.024,attackZ*(1-swap)+arc)
        defender.root.position.set(9.38-1.48*swap,.024,guardZ*(1-swap)-arc)
        attacker.root.rotation.y+=Math.PI*swap;defender.root.rotation.y-=Math.PI*swap
        const pace=2.75*Math.sin(Math.PI*swap)
        for(const p of players)p.animate(t,swap*2*Math.PI,pace,false,0)
      }
      if(age>.86){
        if(finished)return result(points,bonus,npcName)
        offense=1-offense;turn++;possession()
      }
    }
    const portrait=camera.aspect<.85
    camera.position.set(portrait?2.15:5.35,2.46,portrait?2.48:6.35)
    camera.lookAt(9.8,innerHeight<500?1.58:1.84,0);camera.fov=portrait?66:51;camera.updateProjectionMatrix()
    const active=phase==='attack'||phase==='defend',free=Math.abs(attackZ-guardZ)>=.85
    const cue=feedback||(offense?`对手在${sideName(guard)} · ${age-jump<.7?'起跳':free?'贴防':'准备封盖'}`:
      `${free?'空位':'有人盯防'} · ${Math.ceil(6-age)} 秒 · 力度 ${Math.round(power*100)}%`)
    return {phase,score:`你 ${points[0]} : ${points[1]} ${npcName}`,stat:offense?'防守回合':'进攻回合',cue,
      meter:active?(offense?age/1.9:power):null,zone:offense?[.78,.99]:[target-.075,target+.075],
      focus:offense&&free?Math.sign(guard-lane):!offense&&!free?(lane===1?-1:1):0,
      buttons:active?['左移',offense?'封盖':'投篮','右移']:[]}
  }
  function dispose(){
    shot.swish(0);opponent.root.removeFromParent();ball.removeFromParent()
    ball.geometry.dispose();ball.material.map.dispose();ball.material.dispose()
  }
  return {reset,press,update,dispose}
}

function tableTennis({block,line}){
  const blue=0x19748d,white=0xfff9e8
  block(blue,0,.735,0,1.525,.05,2.74)
  for(const side of [-1,1]){
    block(white,.75*side,.761,0,.017,.003,2.74)
    block(white,0,.761,1.36*side,1.525,.003,.017)
    for(const x of [-.61,.61])block(0x234054,x,.36,side*1.1,.065,.72,.065)
    line(0x1e4152,[side*.82,.7,0],[side*.82,.92,0],.012)
  }
  block(white,0,.761,0,.006,.003,2.74)
  block(0x204455,0,.836,0,1.64,.152,.01)
  block(white,0,.914,0,1.64,.011,.014)
}
const paddle={key:'club:paddle',reach:.178,draw({egg,block}){
  block(0xcc915c,.04,0,0,.161,.036,.028,.009)
  egg(0x501e26,.177,0,0,.092,.081,.013)
  egg(0xef4a35,.177,0,.006,.089,.078,.009)
}}

export function racketMatch({scene,hero,camera,chime,kind,activity:{npcName}}){
  const table=kind==='clubTable',x=table?0:4.22,z=table?1.95:4.65,span=table?.54:1.79
  const foe=student(scene,table?0xe8dfcf:0x53736a,0x133548,false,table?3:5)
  foe.root.name='ClubRival'
  const players=[hero,foe]
  const racks=players.map((player,i)=>{
    player.root.rotation.y=i?Math.PI:0
    player.root.position.set(x,table?0:.022,i?-z:z)
    const racket=racketPlayer(player,table?paddle:undefined)
    racket.bat.name=table?'ClubPaddle':'ClubRacket'
    return racket
  })
  const desk=table?part(scene,'club:table',tableTennis):null
  if(desk)desk.name='ClubTable'
  const ball=table?part(scene,'club:ping',({egg})=>egg(0xffaa27,0,0,0,.035,.035,.035)):part(scene,'badminton:shuttle',shuttlecock)
  ball.name=table?'ClubPingPong':'ClubShuttle'
  const start=new T.Vector3(),end=new T.Vector3(),up=new T.Vector3(0,1,0),tangent=new T.Vector3()
  const bounce=.73,late=table?.035:.055
  let score,phase,age,duration,rally,longest,round,aim,queued,clean,feedback,origin,travel,intercept
  const reach=()=>table?Math.min(.26,duration*(1-bounce)):.36
  function send(incoming){
    phase=incoming?'receive':'return';age=0
    if(incoming){
      aim=[-1,1,0,1,-1,0][(round+rally)%6];queued=null
      duration=(table?1.02:1.55)-Math.min(.32,.064*rally)
    }else duration=table?clean?.59:.84:clean?.94:1.32
    const src=incoming?1:0,dst=1-src
    start.copy(racks[src].contact);start.x=ball.position.x
    end.copy(racks[dst].contact);end.x=x+aim*span
    origin=players[dst].root.position.x
    const delta=end.x-racks[dst].contact.x+x-origin
    // The opponent can cover a limited distance before the ball arrives.
    const range=(clean?1.45:2.35)*span*Math.max(.18,1-.12*rally)
    intercept=incoming||(Math.abs(delta)<=range&&rally<8)
    travel=incoming?delta:clamp(delta,-range,range)
  }
  function serve(){
    rally=0;feedback='';clean=false
    players.forEach((p,i)=>{p.root.position.x=2*x-racks[i].contact.x})
    ball.visible=true;ball.position.x=x;send(true)
  }
  function reset(seed){round=seed;score=[0,0];longest=0;serve()}
  function press(dir){
    if(phase!=='receive'||queued!==null)return
    const remaining=duration-age,early=remaining>reach()
    if(early||remaining<late){queued=false;feedback=early?'过早挥拍':'慢了一步';return}
    clean=Math.abs(remaining-(reach()+late)*.5)<(table?.063:.087)
    queued=dir;feedback=clean?'压线快攻':'稳稳回球'
  }
  function point(winner){
    score[winner]++;phase='point';age=0
    feedback=winner?`${feedback||'漏接'} · 对手得分`:'调动成功 · 得分'
    chime(winner?185:740,.2,.07,winner?92:960)
  }
  function draw(t){
    const incoming=phase==='receive',dst=incoming?0:1,u=clamp(age/duration,0,1)
    if(phase==='point'){
      ball.visible=false
      for(const [i,r] of racks.entries()){
        const p=players[i].root.position
        p.x=T.MathUtils.lerp(p.x,2*x-r.contact.x,smoothstep(age,0,.84))
        r.pose(t,1,.25)
      }
      return
    }
    const progress=table?u:u*(1.34-.34*u)
    const shift=smoothstep(u,0,.93)
    players[dst].root.position.x=origin+travel*shift
    racks[1-dst].pose(t,age,.24)
    const swing=incoming?queued!==null&&queued!==false:intercept
    racks[dst].pose(t,swing?Math.min(0,age-duration):1,table?.26:.36)
    const p=ball.position.lerpVectors(start,end,progress)
    if(table){
      // A table return crosses the net before bouncing on the receiver's half.
      const q=u<bounce?u/bounce:(u-bounce)/(1-bounce)
      p.y=u<bounce?T.MathUtils.lerp(start.y,.799,q)+.78*q*(1-q):T.MathUtils.lerp(.799,end.y,q)+.28*q*(1-q)
    }else{
      const arc=duration*1.23
      p.y+=4*arc*u*(1-u)
      tangent.subVectors(end,start).multiplyScalar(1.34-.68*u);tangent.y+=4*arc*(1-2*u)
      ball.quaternion.setFromUnitVectors(up,tangent.normalize().negate())
    }
  }
  function update(t,dt){
    const old=age;age+=dt
    if(table&&phase!=='point'&&old<duration*bounce&&age>=duration*bounce)chime(490,.042,.067,310)
    draw(t)
    if(phase==='point'){
      if(age>=.86){
        if(Math.max(...score)>=5)return result(score,longest,npcName)
        round++;serve()
      }
    }else if(age>=duration){
      if(phase==='receive'){
        if(queued===null||queued===false)point(1)
        else{
          rally++;longest=Math.max(longest,rally);aim=queued
          chime(765,.08,.05,310);send(false)
        }
      }else if(!intercept)point(0)
      else{feedback='';chime(463,.09,.04,243);send(true)}
    }
    const narrow=camera.aspect<.9
    const follow=narrow?(hero.root.position.x-x)*.57:0
    camera.position.set(x+follow+(narrow?0:table?.69:.42),table?2.55:3.54,table?narrow?6.25:4.78:narrow?9.65:8.8)
    camera.lookAt(x+follow*.5,innerHeight<500?.49:table?.82:.67,0)
    camera.fov=table?narrow?55:44:narrow?69:56;camera.updateProjectionMatrix()
    const receiving=phase==='receive',ready=receiving&&queued===null&&duration-age<=reach()&&duration-age>=late
    const open=foe.root.position.x>=2*x-racks[1].contact.x?-1:1
    return {phase,score:`你 ${score[0]} : ${score[1]} ${npcName}`,stat:`回合 ${rally} · 最长 ${longest}`,
      cue:feedback||(ready?'回球！':table?'等球落台':`来球 · ${sideName(aim)}`),
      buttons:['攻左',table?'快推':'扣杀','攻右'],focus:ready?open:undefined,
      meter:receiving?age/duration:null,zone:[1-reach()/duration,1-late/duration]}
  }
  function dispose(){
    for(const r of racks)r.bat.removeFromParent()
    foe.root.removeFromParent();ball.removeFromParent();desk?.removeFromParent()
  }
  return {reset,press,update,dispose}
}
