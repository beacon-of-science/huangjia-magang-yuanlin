import * as T from 'three'
import {geometry} from '../avatar/avatar-mesh.js'
import {waterLevel,wet,onLakeSteps,ground,lakeSteps} from '../../world/map/layout.js'

const {sin,cos,PI}=Math,{damp,smoothstep,lerp}=T.MathUtils
const ink=0x26333c,white=0xfffbee,amber=0xf4a229,teal=0x328c8c
const sides=[-1,1]

// Models face local +Z. Each species shares its body and moving parts.
function bird({egg,line}){
  egg(0x956549,0,.09,0,.068,.063,.115)
  egg(0xffdfad,0,.078,.047,.061,.052,.073)
  egg(0x76422b,0,.149,.083,.057,.055,.06)
  line(0x564138,[0,.112,-.073],[0,.135,-.19],.021,.039)
  line(amber,[0,.146,.124],[0,.14,.181],.002,.017)
  for(const s of sides){
    egg(white,.04*s,.134,.104,.015,.023,.03)
    egg(ink,.042*s,.159,.119,.008,.009,.008)
    egg(white,.045*s,.162,.124,.002,.002,.002)
  }
}

function egret({egg,line,strand}){
  egg(white,0,.375,0,.108,.116,.246,[-.17,0,0])
  strand(white,[[0,.37,.115,.086],[0,.45,.196,.056],[0,.52,.186,.041],
    [0,.611,.127,.034],[0,.712,.165,.033],[0,.74,.23,.039]],10,[1,0,0])
  egg(white,0,.741,.25,.046,.05,.085)
  line(amber,[0,.74,.298],[0,.727,.488],.001,.021)
  for(const s of sides){
    egg(ink,.039*s,.751,.281,.008,.008,.008)
  }
}

function feet({line},pale){
  for(const s of sides){
    if(pale){
      line(ink,[s*.047,0,0],[s*.052,-.15,-.029],.011,.013)
      line(ink,[s*.052,-.15,-.029],[s*.054,-.35,.001],.009,.011)
      for(const d of [-1,0,1])line(ink,[s*.054,-.35,.001],[s*.054+d*.028,-.354,.064-.019*Math.abs(d)],.002,.006)
    }else{
      line(0x945a35,[.022*s,0,0],[.028*s,-.05,.023],.004)
      for(const d of sides)line(0x945a35,[.028*s,-.05,.023],[.028*s+d*.009,-.05,.049],.001,.003)
    }
  }
}

function wing({egg},s,pale,outer){
  if(!outer)egg(pale?white:0x79523c,s*.081,0,0,.107,.026,.078)
  for(let j=outer?3:0;j<(outer?9:3);j++){
    const tint=pale?(j%2?0xe0e7e6:white):(j%2?0x453939:0x615040)
    egg(tint,s*(outer?.058+j*.009:.086+j*.017),0,-.081+j*.017,outer?.098:.074,.01,.018,[0,s*(.61-j*.066),0])
  }
}

function fish({egg,line,strand}){
  strand(0xf58739,[[0,0,-.055,.057,.056],[0,0,.01,.069,.064],[0,0,.113,.056,.05],
    [0,-.011,.181,.033,.025],[0,-.014,.201,0,0]],16,[0,1,0])
  egg(0xac4f32,0,-.02,.193,.019,.003,.006)
  egg(white,0,.019,.052,.069,.049,.065)
  egg(0xd9592c,0,.038,-.016,.047,.034,.047)
  for(const s of sides){
    egg(ink,s*.041,.021,.138,.011,.012,.011)
    egg(white,s*.045,.025,.146,.003,.003,.003)
    line(0xf7b769,[s*.045,0,.022],[s*.112,0,-.066],.009,.031)
  }
}

function dragonfly({egg,line}){
  line(teal,[0,0,-.072],[0,0,.022],.006,.0024)
  egg(0x276978,0,0,.022,.009,.009,.018)
  for(const s of sides)egg(0x209790,s*.006,.003,.039,.006,.007,.008)
}

function membrane({egg,line},s){
  for(const j of sides){
    egg(0xadced1,s*.041,0,j*.013,.044,.0011,.009,[0,-s*j*.22,0])
    line(teal,[0,.001,0],[s*.077,.001,j*.018],.0005,.001)
    egg(ink,s*.068,.001,j*.018,.006,.0013,.0018)
  }
}

function butterfly({egg,line}){
  egg(ink,0,0,0,.009,.009,.047)
  for(const s of sides)line(ink,[0,0,.034],[s*.016,.02,.066],.001,.002)
}

function scales({egg},s){
  for(const j of sides){
    const z=j*.026,w=j>0?.041:.031
    egg(ink,s*.04,0,z,w,.003,.03,[0,-s*j*.48,0])
    egg(j>0?amber:0xe36c29,s*.036,0,z,w*.82,.004,.023,[0,-s*j*.48,0])
    egg(white,s*.064,0,z,.004,.0045,.005)
  }
}

export function wildlife(scene){
  const group=new T.Group(),batches=[],flocks=[]
  group.name='CampusWildlife';scene.add(group)
  const material=new T.MeshLambertMaterial({vertexColors:true})
  const body=new T.Object3D(),part=new T.Bone(),tip=new T.Bone()
  // Reuse the same two-bone chain when writing each wing or tail into its batch.
  body.add(part);part.add(tip)
  function batch(name,draw,n){
    const mesh=new T.InstancedMesh(geometry('wildlife:'+name,draw),material,n)
    mesh.name=name;mesh.count=0;mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batches.push(mesh);group.add(mesh)
    return mesh
  }
  function populate(name,draw,centers,count,range){
    const n=centers.length*count,main=batch(name,draw,n),aquatic=draw===fish
    const insect=draw===butterfly||draw===dragonfly
    const parts=aquatic?[batch('FishPeduncle',({strand})=>{
      strand(0xef772b,[[0,0,-.143,.018,.023],[0,0,-.074,.042,.046],[0,0,-.018,.058,.057],[0,0,.015,.057,.057]],12,[0,1,0])
    },n),batch('FishTail',({egg})=>{
      for(const j of sides)egg(0xffbb69,0,j*.028,-.046,.009,.027,.068,[j*.48,0,0])
    },n)]:sides.map(s=>batch(name+'Wing'+s,m=>insect?(draw===butterfly?scales:membrane)(m,s):wing(m,s,draw===egret,false),n))
    if(!insect&&!aquatic){
      for(const s of sides)parts.push(batch(name+'Primaries'+s,m=>wing(m,s,draw===egret,true),n))
      parts.push(batch(name+'Legs',m=>feet(m,draw===egret),n))
    }
    for(const [cx,cz] of centers){
      const members=[],perches=[]
      if(draw===bird){
        for(const bank of lakeSteps)for(const u of bank.posts){
          if(Math.hypot(bank.postX-cx,bank.z+u-cz)<5)perches.push([bank.postX,.466,bank.z+u])
        }
        const bough=scene.getObjectByName(`Canopy_Boughs_${Math.round(cx/140)}_${Math.round(cz/140)}`)
        const p=bough?.geometry?.attributes.position,normal=bough?.geometry?.attributes.normal
        for(let i=0;p&&normal&&i<p.count&&perches.length<7;i+=3){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
          if(y>2.1&&y<4.7&&normal.getY(i)>.48&&(x-cx)**2+(z-cz)**2<36&&
             !perches.some(q=>Math.hypot(q[0]-x,q[2]-z)<.9))perches.push([x,y,z])
        }
      }
      for(let i=0;i<count;i++){
        const seed=i*2.4+cx*.13+cz*.27
        const x=aquatic?cx:cx+1.38*sin(seed),z=aquatic?cz:cz+1.38*cos(seed),y=draw===egret?waterLevel:ground(x,z)-.035
        members.push({seed,x,y,z,angle:seed,alert:0,lift:0,dx:0,dz:0,scale:.87+.22*sin(seed)**2,
          age:0,duration:.6+3.5*sin(seed)**2,mode:'wait',tx:x,tz:z,ty:y,perched:false,beat:seed})
      }
      flocks.push({cx,cz,main,parts,draw,range,members,perches,active:false})
    }
  }
  populate('Sparrow',bird,[[8,-34],[-9,-62],[12,-146],[-15,-237],[36,-467],[-39,-451],[510,-224]],5,48)
  populate('Egret',egret,lakeSteps.map(s=>s.at(s.length+2.6,1.7)),2,85)
  populate('Fish',fish,[[54,-453],[-55,-456],[54,-467],[-57,-470],[69,-439],[92,-480]],9,35)
  populate('Butterfly',butterfly,[[6,-34],[-8,-53],[1,-96],[-1,-149],[38,-469],[-40,-452],[10,-237]],6,24)
  populate('Dragonfly',dragonfly,[[51,-455],[-55,-463],[68,-440],[-198,-649]],4,27)

  function landOrFly(m,flock,d,trigger,step){
    const {cx,cz,perches}=flock,pale=flock.draw===egret
    m.age+=step
    const startle=d<trigger&&m.alert<.5&&m.mode!=='fly'&&m.y<2
    if(startle||m.age>=m.duration){
      const wasFlying=m.mode==='fly',hop=m.mode==='hop'
      m.age=0
      if(startle||(!wasFlying&&!hop&&(m.perched||Math.random()<.32))){
        m.mode='fly';m.x0=m.x;m.z0=m.z;m.y0=m.y
        const perch=perches.length&&Math.random()<.42?perches[Math.floor(Math.random()*perches.length)]:null
        const a=Math.random()*2*PI
        m.tx=perch?perch[0]:cx+1.47*sin(a)
        m.tz=perch?perch[2]:cz+1.47*cos(a)
        m.ty=perch?perch[1]:pale?waterLevel:ground(m.tx,m.tz)-.035
        m.perched=!!perch
        m.duration=2.7+Math.random()*1.65
        m.height=1.4+Math.random()*1.55
        if(!startle){m.dx=sin(a+1.1);m.dz=cos(a+1.1)}
        m.reach=startle?trigger*1.52:2.7
      }else if(!pale&&!m.perched&&!wasFlying&&Math.random()<.54){
        m.mode='hop';m.x0=m.x;m.z0=m.z;m.duration=.28+Math.random()*.12
        const a=Math.hypot(m.x-cx,m.z-cz)>1.75?Math.atan2(cx-m.x,cz-m.z):m.angle+Math.random()*2-1
        m.tx=m.x+.21*sin(a);m.tz=m.z+.21*cos(a)
      }else{
        if(wasFlying||hop){m.x=m.tx;m.y=m.ty;m.z=m.tz}
        m.mode='wait';m.duration=.92+Math.random()*3.7
      }
    }
    const u=m.age/m.duration,s=smoothstep(u,0,1),arc=sin(PI*u)
    if(m.mode==='fly'){
      const bend=1.65*arc*sin(2*PI*u)
      const x=lerp(m.x0,m.tx,s)+m.dx*m.reach*arc+m.dz*bend
      const z=lerp(m.z0,m.tz,s)+m.dz*m.reach*arc-m.dx*bend
      steer(m,x,z,step)
      m.lift=smoothstep(arc,0,.34)
      m.y=lerp(m.y0,m.ty,s)+arc*m.height
    }else{
      m.lift=0
      if(m.mode==='hop'){
        steer(m,lerp(m.x0,m.tx,s),lerp(m.z0,m.tz,s),step)
        m.y=m.ty+arc*.078
      }
    }
  }
  function steer(m,x,z,dt){
    if(Math.abs(x-m.x)+Math.abs(z-m.z)>.00001){
      const delta=Math.atan2(x-m.x,z-m.z)-m.angle
      m.angle+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*11))
    }
    m.x=x;m.z=z
  }
  function put(mesh,transform){mesh.setMatrixAt(mesh.count++,transform)}
  function update(t,dt,state){
    if(state.paused)return
    const pos=state.pos,eye=state.crowdFocus||pos,quality=state.quality??2,night=state.night??0,rain=state.rain??0
    const step=Math.min(dt,.1)
    for(const mesh of batches)mesh.count=0
    for(const flock of flocks){
      const {cx,cz,draw,main,parts,range,members}=flock
      const aquatic=draw===fish,dragon=draw===dragonfly,insect=draw===butterfly||dragon,whiteBird=draw===egret
      const radius=range*(.62+.19*quality)
      if(state.inside||(cx-eye.x)**2+(cz-eye.z)**2>radius*radius||
          (insect&&(rain>.32||night>.5))||(draw===bird&&night>.8)){
        flock.active=false;continue
      }
      const count=Math.ceil(members.length*Math.min(1,.52+.24*quality))
      for(let i=0;i<count;i++){
        const m=members[i],seed=m.seed,a=seed+t*(aquatic?.54:insect?.85:.42)
        const dx=m.x-pos.x,dz=m.z-pos.z,d=Math.hypot(dx,dz)
        const trigger=whiteBird?5:insect?1.6:aquatic?3.3:3
        // Retain the escape direction until the animal has cleared the player.
        if(d<trigger&&m.alert<.5&&(aquatic||insect||m.mode!=='fly')){
          if(aquatic||insect)m.alert=aquatic?1.45:1.2
          const away=(d>.001?Math.atan2(dx,dz):seed)+.47*sin(seed)
          m.dx=sin(away);m.dz=cos(away)
        }
        m.alert=Math.max(0,m.alert-step)
        const panic=smoothstep(m.alert,0,insect?.56:1.1)
        let y,pitch=0,flap=1
        if(aquatic||insect){
          const reach=aquatic?2.1:1.8,flee=panic*trigger*1.55
          const flutter=insect?.32:0
          const x=cx+reach*sin(a)+m.dx*flee+flutter*sin(a*3.71+seed)
          const z=cz+reach*cos(a*.83)+m.dz*flee+flutter*cos(a*2.87)
          const hover=dragon&&!panic&&sin(a*2.72+seed)>.43
          const rate=panic?4.1:dragon?5:insect?3:1.76
          const nx=flock.active?damp(m.x,x,rate,step):x,nz=flock.active?damp(m.z,z,rate,step):z
          if(!hover&&(!aquatic||wet(nx,nz)&&!onLakeSteps(nx,nz,.2)))steer(m,nx,nz,step)
          if(aquatic)y=waterLevel-.045+.015*sin(3*a)-.105*panic
          else{
            const floor=wet(m.x,m.z)?waterLevel:ground(m.x,m.z)
            const target=floor+.91+.29*sin(2.4*a)+.12*sin(7*a)+.52*panic
            if(!hover||!flock.active)m.y=flock.active?damp(m.y,target,6,step):target
            y=m.y+.012*sin(t*7+seed)
          }
        }else{
          landOrFly(m,flock,d,trigger,step)
          const peck=m.mode==='wait'&&!m.perched?smoothstep(cos(t*4.7+seed),.71,1):0
          const u=m.age/m.duration
          flap=1-.96*smoothstep(u,.22,.42)*(1-smoothstep(u,.65,.84))
          pitch=(whiteBird?.92:.69)*peck+m.lift*(-.14+.29*smoothstep(u,.72,1))
          y=m.y
        }
        m.beat+=step*(aquatic?9+panic*7:dragon?51:insect?26:whiteBird?10:18)*(1+.1*sin(seed))
        const beat=sin(m.beat)
        body.position.set(m.x,y,m.z);body.scale.setScalar(m.scale)
        body.rotation.set(pitch,m.angle+(aquatic?.092*beat:0),.13*sin(a*2)*m.lift,'YXZ')
        body.updateMatrix();body.matrixWorld.copy(body.matrix);put(main,body.matrixWorld)
        if(aquatic){
          part.position.set(0,0,-.042);part.rotation.set(0,.32*sin(m.beat-1.06),0)
          tip.position.set(0,0,-.125);tip.rotation.set(0,.56*sin(m.beat-1.89),0)
          part.scale.setScalar(1);part.updateMatrixWorld(true)
          put(parts[0],part.matrixWorld);put(parts[1],tip.matrixWorld)
        }else for(let j=0;j<2;j++){
          const s=sides[j]
          part.position.set(s*(insect?.005:whiteBird?.071:.038),insect?0:whiteBird?.407:.115,0)
          part.rotation.set(0,insect?0:s*1.38*(1-m.lift),s*(dragon?.12+.34*beat:insect?.61+.72*beat:m.lift*(.12+.71*flap*beat)),'YXZ')
          part.scale.setScalar(insect?1:whiteBird?1.4+.85*m.lift:.64+.43*m.lift)
          tip.position.set(.14*s,0,0);tip.rotation.set(0,s*.22*(1-m.lift),s*m.lift*.39*flap*sin(m.beat-.94))
          part.updateMatrixWorld(true);put(parts[j],part.matrixWorld)
          if(!insect)put(parts[j+2],tip.matrixWorld)
        }
        if(!aquatic&&!insect){
          part.position.set(0,whiteBird?.315:.05,whiteBird?-.036:0)
          part.scale.setScalar(1)
          part.rotation.set(m.lift*(whiteBird?1.54:1.22)-pitch,0,0)
          part.updateMatrix();part.matrixWorld.multiplyMatrices(body.matrixWorld,part.matrix)
          put(parts[4],part.matrixWorld)
        }
      }
      flock.active=true
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
  }
  return update
}
