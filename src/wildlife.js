import * as T from 'three'
import {geometry} from './avatar-mesh.js'
import {waterLevel,wet,onLakeSteps,ground,lakeSteps} from './layout.js'

const {sin,cos,PI}=Math,{damp,smoothstep}=T.MathUtils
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
    line(0x945a35,[.022*s,.05,0],[.028*s,0,.023],.004)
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
    line(ink,[s*.047,.315,-.036],[s*.052,.165,-.065],.011,.013)
    line(ink,[s*.052,.165,-.065],[s*.054,-.035,-.035],.009,.011)
  }
}

function wing({egg},s,pale){
  egg(pale?white:0x79523c,s*.094,0,0,.128,.028,.08)
  for(let j=0;j<6;j++){
    const tint=pale?(j%2?0xe0e7e6:white):(j%2?0x453939:0x615040)
    egg(tint,s*(.15+j*.016),0,-.069+j*.019,.114-j*.006,.012,.019,[0,s*(.54-j*.065),0])
  }
}

function fish({egg,line}){
  egg(0xf58739,0,0,0,.069,.064,.208)
  egg(white,0,.022,.055,.072,.051,.069)
  egg(0xd9592c,0,.031,-.064,.046,.042,.074)
  for(const s of sides){
    egg(ink,s*.041,.032,.138,.011,.012,.011)
    line(0xf7b769,[s*.045,0,.022],[s*.112,0,-.066],.009,.031)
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
  const body=new T.Object3D(),part=new T.Object3D(),matrix=new T.Matrix4()
  function batch(name,draw,n){
    const mesh=new T.InstancedMesh(geometry('wildlife:'+name,draw),material,n)
    mesh.name=name;mesh.count=0;mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batches.push(mesh);group.add(mesh)
    return mesh
  }
  function populate(name,draw,centers,count,range){
    const n=centers.length*count,main=batch(name,draw,n),aquatic=draw===fish
    const parts=aquatic?[batch('FishTail',({egg})=>{
      for(const j of sides)egg(0xffbb69,0,j*.03,-.04,.012,.028,.065,[j*.48,0,0])
    },n)]:sides.map(s=>batch(name+'Wing'+s,m=>draw===butterfly?scales(m,s):wing(m,s,draw===egret),n))
    for(const [cx,cz] of centers){
      const members=[]
      for(let i=0;i<count;i++){
        const seed=i*2.4+cx*.13+cz*.27
        members.push({seed,x:cx,z:cz,angle:seed,alert:0,lift:0,dx:0,dz:0,scale:.87+.22*sin(seed)**2})
      }
      flocks.push({cx,cz,main,parts,draw,range,members,active:false})
    }
  }
  populate('Sparrow',bird,[[8,-34],[-9,-62],[12,-146],[-15,-237],[36,-467],[-39,-451],[510,-224]],5,48)
  populate('Egret',egret,lakeSteps.map(s=>s.at(s.length+2.6,1.7)),2,85)
  populate('Fish',fish,[[54,-453],[-55,-456],[54,-467],[-57,-470],[69,-439],[92,-480]],9,35)
  populate('Butterfly',butterfly,[[6,-34],[-8,-53],[1,-96],[-1,-149],[38,-469],[-40,-452],[10,-237]],6,24)

  function put(mesh,transform){mesh.setMatrixAt(mesh.count++,transform)}
  function update(t,dt,state){
    if(state.paused)return
    const pos=state.pos,quality=state.quality??2,night=state.night??0,rain=state.rain??0
    const step=Math.min(dt,.1)
    for(const mesh of batches)mesh.count=0
    for(const flock of flocks){
      const {cx,cz,draw,main,parts,range,members}=flock
      const aquatic=draw===fish,insect=draw===butterfly,whiteBird=draw===egret
      const radius=range*(.62+.19*quality)
      if(state.inside||(cx-pos.x)**2+(cz-pos.z)**2>radius*radius||
          (insect&&(rain>.32||night>.5))||(draw===bird&&night>.8)){
        flock.active=false;continue
      }
      const count=Math.ceil(members.length*Math.min(1,.52+.24*quality))
      for(let i=0;i<count;i++){
        const m=members[i],seed=m.seed,a=seed+t*(aquatic?.54:insect?.85:.42)
        const dx=m.x-pos.x,dz=m.z-pos.z,d=Math.hypot(dx,dz)
        const trigger=whiteBird?5:insect?1.6:aquatic?3.3:3
        // Retain the escape direction until the animal has cleared the player.
        if(d<trigger&&m.alert<.5){
          m.alert=aquatic?1.45:insect?1.2:3.6
          const away=(d>.001?Math.atan2(dx,dz):seed)+.47*sin(seed)
          m.dx=sin(away);m.dz=cos(away)
        }
        m.alert=Math.max(0,m.alert-step)
        const panic=smoothstep(m.alert,0,insect?.56:1.1)
        const flight=aquatic||insect?0:Math.max(panic,smoothstep(sin(.23*t+seed),.48,.92))
        m.lift=damp(m.lift,flight,flight>m.lift?5:1.7,step)
        const reach=aquatic?2.1:insect?1.8:whiteBird?1.34:1.47
        const flee=panic*trigger*1.55
        const x=cx+reach*sin(a)+m.dx*flee+m.lift*3*sin(a*1.6)
        const z=cz+reach*cos(a*.83)+m.dz*flee+m.lift*2*cos(a*1.6)
        const rate=panic?4.1:insect?3:1.76
        const nx=flock.active?damp(m.x,x,rate,step):x,nz=flock.active?damp(m.z,z,rate,step):z
        const heading=Math.atan2(nx-m.x,nz-m.z)
        if(Math.hypot(nx-m.x,nz-m.z)>.0001)m.angle+=Math.atan2(sin(heading-m.angle),cos(heading-m.angle))*Math.min(1,step*9)
        if(!aquatic||wet(nx,nz)&&!onLakeSteps(nx,nz,.2)){m.x=nx;m.z=nz}
        let y,pitch=0
        if(aquatic)y=waterLevel-.032+.017*sin(3*a)-.105*panic
        else if(insect)y=ground(m.x,m.z)+.91+.29*sin(2.4*a)+.12*sin(7*a)+.52*panic
        else{
          const peck=smoothstep(cos(t*3.1+seed),.7,1)*(1-m.lift)
          pitch=.35*peck-.13*m.lift
          y=(whiteBird?waterLevel:ground(m.x,m.z)-.035)+m.lift*(3.3+.53*sin(a*3))
          if(!whiteBird)y+=.04*Math.max(0,sin(t*9+seed))*(1-m.lift)
        }
        body.position.set(m.x,y,m.z);body.scale.setScalar(m.scale)
        body.rotation.set(pitch,m.angle,.13*sin(a*2)*m.lift,'YXZ');body.updateMatrix()
        put(main,body.matrix)
        if(aquatic){
          part.position.set(0,0,-.165);part.rotation.set(0,.53*sin(t*(10+panic*5)+seed),0)
          part.scale.setScalar(1);part.updateMatrix();put(parts[0],matrix.multiplyMatrices(body.matrix,part.matrix))
        }else for(let j=0;j<2;j++){
          const s=sides[j],beat=sin(t*(insect?26:whiteBird?10:18)+seed)
          part.position.set(s*(insect?.005:whiteBird?.071:.038),insect?0:whiteBird?.407:.115,0)
          part.rotation.set(0,insect?0:s*1.38*(1-m.lift),s*(insect?.61+.72*beat:.76*m.lift*beat))
          part.scale.setScalar(insect?1:whiteBird?1.4+.85*m.lift:.64+.43*m.lift)
          part.updateMatrix();put(parts[j],matrix.multiplyMatrices(body.matrix,part.matrix))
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
