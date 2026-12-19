import {Group,Vector3,TorusGeometry,MathUtils} from 'three'
import {npcStudent} from '../animation/npc-motion.js'
import {part} from '../avatar/avatar-mesh.js'
import {accessories} from '../wardrobe/avatar-gear.js'
import {bank,market,seven} from '../../gameplay/shopping/commerce-catalog.js'

const {sin,cos,PI}=Math
const props={
  notes({block}){
    block(0x376c73,.083,.09,.045,.187,.247,.038,.005)
    block(0xfff6db,.092,.09,.045,.176,.238,.032)
    block(0xf6e4b3,.087,.135,.025,.124,.048,.004)
    block(0xeca850,.137,-.033,.03,.017,.038,.003)
  },
  tea({line}){
    line(0xad7443,[0,.086,.072],[0,.083,-.068],.039,.031,16)
    line(0xfaf3de,[0,.085,.036],[0,.084,-.014],.039,.035,16)
    line(0x284350,[0,.083,-.068],[0,.083,-.079],.042,.042,16)
    line(0xefddc9,[0,.083,-.079],[.018,.083,-.151],.004)
  },
  camera({block,line}){
    block(0x243642,.038,.073,0,.145,.063,.094,.009)
    block(0xc9c6bf,.038,.073,-.04,.141,.059,.017,.003)
    line(0x172229,[.045,.095,.006],[.045,.169,.006],.041,.039,16)
    line(0x4f7883,[.045,.169,.006],[.045,.171,.006],.033,.033,16)
  },
  dribble({egg,add}){
    egg(0xd77535,0,0,0,.115,.115,.115)
    for(const rot of [[0,0,0],[PI/2,0,0],[0,PI/2,0]])add(0x563222,new TorusGeometry(.115,.003,5,32),new Vector3(),rot)
  },
  repair({line,block}){
    line(0x707f87,[0,.09,.078],[0,.09,-.15],.012)
    block(0xa5b2b7,0,.09,-.153,.067,.019,.025,.006)
    for(const s of [-1,1])block(0x9eaaaf,s*.027,.09,-.175,.015,.02,.041,.005)
  }
}
const held={notes:'notes',read:'notes',brief:'notes',check:'notes',tea:'tea',camera:'camera',repair:'repair',dribble:'dribble'}

export function modelFor(person){
  const skin=npcStudent()
  if(!skin)return
  const {root,profile,seed}=person,{appearance}=profile
  const style=appearance.face*12+appearance.hair*2+Number(appearance.female)
  const actor={id:profile.id,style,appearance,look:0,posePhase:0,speed:0,carry:-1}
  root.add(skin.root)
  const at=name=>skin.root.getObjectByName(name)
  const chest=at('Chest'),head=at('Skull'),left=at('LForearm'),right=at('RForearm'),upper=at('RArm'),lArm=at('LArm'),palm=at('LPalm')
  let item,umbrella,detail=1,greeting=-10,talking=-10
  const cache=new Map()
  function update(t,activity,wet){
    const {range,speed}=person,k=t+seed,beat=sin(k*2.7),pulse=sin(k*1.24)
    actor.down=!!person.down;actor.fell=person.fell;actor.flight=person.down?person.flight:null
    if(actor.down){wet=false;activity='impact';greeting=talking=-10}
    if(person.greet){greeting=t;person.greet=false}
    if(person.talking){talking=t;person.talking=false}
    actor.speed=speed;actor.range=range;actor.posePhase=person.phase;actor.seat=!!person.seated
    actor.sitting=person.sitting
    actor.umbrella=wet;actor.chat=t-talking<2&&!wet&&activity!=='portrait'&&t-greeting>=1.6
    const elapsed=t-greeting<1.6?t-greeting:activity==='welcome'?k%8:Infinity
    actor.wave=!wet&&!actor.down&&!actor.seat&&activity!=='portrait'&&elapsed>=0&&elapsed<1.6?elapsed/1.6:null
    actor.look=activity==='portrait'?0:range<2.75?.035*pulse:(activity==='guard'||activity==='patrol'?.39:.17)*sin(k*.91)
    const prop=actor.seat?null:held[activity]
    actor.carry=prop&&prop!=='dribble'?1:-1
    detail=range<(detail===0?9:8)?0:1
    const close=!detail
    skin.update(actor,t,profile.tint,detail,root,person.floor)
    actor.flight=null
    if(wet&&!umbrella){
      const rain=accessories(root,false,appearance.face)
      rain.shade.removeFromParent();umbrella=rain.umbrella;umbrella.position.set(.29,2.07,-.28)
    }
    if(umbrella)umbrella.visible=wet
    if(item)item.visible=false
    if(prop&&range<24){
      if(!cache.has(prop)){
        const mesh=part(prop==='dribble'?root:palm,'resident-'+prop,props[prop])
        mesh.name='ResidentProp_'+prop;cache.set(prop,mesh)
      }
      item=cache.get(prop);item.visible=true
      if(prop==='dribble'){
        const bounce=Math.abs(sin(k*5.1))
        item.position.set(-.36,.121+.63*bounce,-.19);item.rotation.x=k*2.1
        if(close){left.rotateX(.14+.42*bounce);lArm.rotateX(.24)}
      }
    }
    if(!close||actor.down)return
    gesture(t,activity,wet,k,beat,pulse,speed)
    skin.root.userData.correctClothing?.()
  }
  function gesture(t,activity,wet,k,beat,pulse,speed){
    const idle=1-MathUtils.smoothstep(speed,.02,.85)
    if(actor.seat){
      const bite=activity==='dining'?Math.max(0,sin(k*1.53))**3:0
      const study=activity==='class'?.26*Math.max(0,sin(k*.76)):0
      head.rotateX(-.16+.04*beat+study-.14*bite)
      head.rotateY((activity==='roommate'?.28:.065)*pulse)
      right.rotateX(.06*beat+1.12*bite)
    }
    else if(activity==='read'||activity==='check'||activity==='notes'){
      left.rotateX((activity==='read'?.54:.28)+.05*pulse);head.rotateX(-.13*idle);head.rotateY(.12)
    }else if(activity==='camera'||activity==='tea'){
      const lift=Math.max(0,cos(k*1.23))**2*idle
      left.rotateX(.36+.57*lift);lArm.rotateX(.24+lift*.45)
    }else if(activity==='watch'){chest.rotateX(-.17*idle);head.rotateX(-.24+.08*beat)}
    else if(activity==='listen'){head.rotateZ(.06);head.rotateX(.09*Math.max(0,beat))}
    else if(activity==='timer'||activity==='repair'){left.rotateX(.59+.08*beat);head.rotateX(-.17)}
    if(wet||activity==='portrait')return
    if(actor.wave!=null||actor.chat&&actor.carry<0)return
    if(t-greeting<1.6||activity==='welcome'&&k%8<1.6){
      const u=t-greeting<1.6?t-greeting:k%8,up=Math.min(1,u*3,(1.6-u)*3)
      upper.rotateZ(-up*.67);upper.rotateX(up*.75);right.rotateX(up*1.58);right.rotateZ(up*.17*sin(11*u))
    }else if(activity==='dance'||activity==='beat'){
      const q=activity==='dance'?1:.32
      chest.rotateY(q*.24*beat);upper.rotateZ(-q*(.88+.62*beat));right.rotateX(q*(.66+.32*cos(k*2.7)))
      lArm.rotateZ(q*(.88-.62*beat));left.rotateX(q*(.66-.32*cos(k*2.7)))
    }else if(activity==='teach'||activity==='brief'||activity==='serve'){
      upper.rotateX(.29+.23*pulse);right.rotateX(.79+.22*beat);upper.rotateZ(activity==='teach'?-.33:-.16)
    }else if(activity==='stock'||activity==='scan'||activity==='repair'){
      head.rotateX(-.19);upper.rotateX(.29+.16*beat);right.rotateX(.6+.22*pulse)
    }else if(activity==='stretch'){
      upper.rotateZ(-.64-.46*pulse);lArm.rotateZ(.64+.46*pulse)
    }else if(activity==='guard'){right.rotateX(.32);head.rotateX(.06*pulse)}
  }
  return {update,skin:skin.root}
}

// Room seats, shoppers and patrols share the resident rig without entering
// the named encounter log. Headless layout tests may run before the GLB loads.
export function ambientPerson(scene,name,index,tint,guard=false){
  const root=new Group(),face=index+23
  root.name=name;scene.add(root)
  const appearance={female:guard?index===1:!!(index%2),hair:(index*5+1)%6,face,
    age:guard?39+index*5:19+index%6,skin:[0xe8b391,0xdca586,0xf2c4a4,0xce9173][index%4],
    layer:guard?2:[1,2,6,3][index%4],lower:index%2,bag:null,
    accessories:guard?['cap','badge']:index%3?['watch']:['glasses']}
  const person={root,profile:{id:name+index,tint,appearance},phase:index,seed:face*.819,speed:0,range:0}
  function pose(t,activity,range,wet=false){
    person.range=range
    person.model??=modelFor(person)
    person.model?.update(t,activity,wet)
  }
  person.pose=pose
  return person
}

// Keep the original host object as the target of proximity, story and photo
// callbacks. Only replace its rendered body once the shared GLB is available.
const hosts=new WeakMap()
function assignment(h){
  if(h.room===market)return ['clerk',false,25,0x14827b,0,'scan']
  if(h.room===bank)return ['bank',true,31,0x435a7a,2,'brief']
  if(/舞房|社团|主球场|4102 教室|四楼赠书/.test(h.room))return ['club',true,21,0xe88b58,4,'listen']
  if(h.site.type==='food')return ['dining',false,44,0xc27f53,0,'serve']
  if(/教师|管理中心/.test(h.room)||['staff','office'].includes(h.site.type))return ['teacher',false,43,0x7896a5,2,'teach']
  if(h.site.type==='lab'||h.site.type==='clinic')return ['lab',true,36,0xf2f7f8,5,'brief']
  if(h.site.type==='library')return ['library',false,34,0x448176,2,'notes']
  return ['guide',true,21,0x74aaa6,1,'listen']
}
export function updateHost(host,state,t){
  const {root}=host,h=state.inside
  if(h.room===seven&&root.name==='Shopkeeper')return
  let data=hosts.get(root)
  if(!data||data.site!==h.site.id||data.room!==h.room){
    const [role,female,age,tint,layer,action]=assignment(h)
    if(!data||data.role!==role){
      const appearance={female,hair:age%6,layer,lower:1,bag:null,skin:0xe4b394,face:age%16,age,build:age>38?1.06:1,accessories:age>25?['badge']:[]}
      if(!data)data={original:root.children.slice(),roles:new Map()}
      if(!data.roles.has(role)){
        const actor={root,profile:{appearance,id:'host-'+role,tint},phase:0,seed:age,speed:0}
        const model=modelFor(actor)
        if(!model)return
        model.skin.name='RoomHost_'+role
        model.skin.scale.setScalar(female?.94:1)
        for(const child of data.original)child.visible=false
        data.roles.set(role,{actor,model})
      }
      data.model?.skin.removeFromParent()
      Object.assign(data,data.roles.get(role),{role,action});hosts.set(root,data)
      if(!data.model.skin.parent)root.add(data.model.skin)
    }
    data.site=h.site.id;data.room=h.room
  }
  data.actor.range=root.position.distanceTo(state.pos)
  data.actor.down=host.down;data.actor.flight=host.flight;data.actor.fell=host.fell
  data.model.update(t,data.action,false)
  data.actor.flight=null
}
