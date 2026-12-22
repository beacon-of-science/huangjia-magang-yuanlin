import {Group,MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import {part} from '../../actors/avatar/avatar-mesh.js'
import {upper,fore} from '../../actors/avatar/avatar-student.js'

const {clamp,smoothstep}=MathUtils
const porcelain=0xfff9ed,jade=0x277473,wood=0x863e24
const fillings={rice:0xfff0cc,noodles:0xeeb34b,soup:0xf6daa3,dessert:0xffedc1,
  pastry:0xe79436,greens:0x75a743,meat:0xb75c34,tea:0xcf7425,milk:0xffedcb}

function recipe(name){
  if(/凉茶|柠檬茶/.test(name))return 'tea'
  if(/豆浆|鲜奶|牛奶/.test(name))return 'milk'
  if(/双皮奶|姜撞奶|糖水/.test(name))return 'dessert'
  if(/粥|关东煮/.test(name))return 'soup'
  if(/包|挞|奶油卷|饼干/.test(name))return 'pastry'
  if(/粉|面/.test(name))return 'noodles'
  if(/时蔬/.test(name))return 'greens'
  if(/鸡|鱼蛋|牛杂|炸串|鱼饼/.test(name))return 'meat'
  return 'rice'
}

function serving({loft,egg,line,block},kind,drink){
  const color=fillings[kind]
  if(drink){
    loft(color,[[0,.034,.034],[.136,.048,.048],[.14,.05,.05,0,0,porcelain],[.15,.05,.05,0,0,porcelain]],20)
    line(jade,[0,.048,0],[0,.081,0],.043,.04,20)
    line(porcelain,[0,.15,0],[0,.222,.032],.005)
    return
  }
  loft(porcelain,[[0,.057,.057],[.01,.058,.058],[.04,.097,.097],[.073,.113,.113],
    [.078,.114,.114,0,0,jade],[.082,.113,.113,0,0,jade],[.082,.106,.106]],24)
  egg(color,0,.081,0,.105,.014,.105)
  if(kind==='noodles'){
    for(let i=0;i<6;i++){
      const z=(i-2.5)*.024
      line(0xffe6a1,[-.071,.093,z],[.071,.095,z+.008],.008)
    }
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=.066*Math.cos(a),z=.066*Math.sin(a)
    if(kind==='pastry'){
      if(i%2===0)egg(0xf1b04a,x,.106,z,.043,.034,.043)
    }else if(kind==='dessert'||kind==='soup'){
      egg(kind==='dessert'?0xa94336:0x689340,x,.095,z,.009,.006,.006)
    }else{
      const topping=kind==='greens'||i%3===0?0x55914a:i%2?0xad4928:0xf5a43b
      block(topping,x,.1,z,.036,.024,.027,.006,[0,a,.15])
    }
  }
}

// The utensil origin is the bite. Its handle extends along local +X through the palm.
function utensil({line,egg},spoon){
  if(spoon){
    egg(porcelain,0,0,0,.034,.009,.023)
    line(porcelain,[.02,0,0],[.185,0,0],.01,.008)
  }else for(const s of [-1,1]){
    line(wood,[0,0,s*.008],[.227,0,s*.014],.005,.0035)
    line(jade,[.188,0,s*.013],[.219,0,s*.014],.0056)
  }
}

const x=new Vector3(),y=new Vector3(),pole=new Vector3(),basis=new Matrix4(),inverse=new Quaternion(),base=new Quaternion()
const handle=new Vector3(1,0,0),acos=v=>Math.acos(clamp(v,-1,1))

// In the relaxed pose the palm is part of the forearm mesh, past the wrist pivot.
function reach(body,{arm,elbow,hand,side},target,weight){
  const length=hand.children[0].visible?fore:.304
  y.copy(target).sub(body.position).applyQuaternion(inverse.copy(body.quaternion).invert()).sub(arm.position).negate()
  pole.set(side*.76,-.76,1)
  x.crossVectors(y,pole).normalize()
  if(length!==fore){
    // Tilt the bend axis to account for the palm's lateral offset without
    // rotating the elbow off its hinge between animation frames.
    const d2=Math.max(.001,y.lengthSq())
    x.multiplyScalar(Math.sqrt(1-.028**2/d2)).addScaledVector(y,side*.028/d2)
    y.addScaledVector(x,-side*.028)
  }
  const d=Math.max(.001,y.length())
  y.multiplyScalar(1/d)
  pole.crossVectors(x,y)
  base.copy(arm.quaternion)
  arm.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,pole))
  arm.rotateX(-acos((d*d+upper*upper-length*length)/(2*d*upper)))
  arm.quaternion.slerp(base,1-weight)
  const bend=acos((d*d-upper*upper-length*length)/(2*upper*length))
  elbow.rotation.x+=(bend-elbow.rotation.x)*weight
}

export function dining(hero){
  const {root}=hero,at=name=>root.getObjectByName(name)
  const body=at('Torso'),head=at('Head')
  const limb=(name,side)=>({side,arm:at(name+'Shoulder'),elbow:at(name+'Elbow'),hand:at(name+'Hand')})
  const left=limb('Left',-1),right=limb('Right',1)
  const joints=[body,head,left.arm,left.elbow,right.arm,right.elbow].map(node=>({node,base:new Quaternion(),posed:new Quaternion()}))
  const props=new Group(),mouth=new Vector3(),grip=new Vector3(),direction=new Vector3()
  props.name='Dining'
  let dish,tool,bite,kind,drink,start=null,posed=false

  function prepare(next){
    if(next===kind)return
    kind=next
    drink=kind==='tea'||kind==='milk'
    props.clear()
    dish=part(props,'Meal:'+kind,m=>serving(m,kind,drink))
    dish.name='Serving'
    if(drink)return
    const spoon=kind==='soup'||kind==='dessert'||kind==='rice'
    tool=part(props,spoon?'DiningSpoon':'DiningChopsticks',m=>utensil(m,spoon))
    tool.name=spoon?'Spoon':'Chopsticks'
    bite=part(props,'Bite:'+kind,({egg})=>egg(fillings[kind],0,0,0,.019,.014,.017))
    bite.name='Bite'
  }

  function restore(){
    if(!posed)return
    // hero.animate may already have supplied a fresh pose this frame.
    for(const {node,base,posed:last} of joints)if(node.quaternion.equals(last))node.quaternion.copy(base)
    posed=false
  }

  function clear(){
    restore()
    props.removeFromParent()
    props.visible=false
    start=null
  }

  function update(t,state){
    const seated=state.rest?.point?.kind==='seat'
    if(!root.parent||(!seated&&state.rest)||(!state.eating&&!(seated&&state.meal)))return clear()
    restore()
    prepare(state.meal?recipe(state.meal):start===null?'rice':kind)
    // A sibling remains visible when the camera hides the hero in first person.
    if(props.parent!==root.parent)root.parent.add(props)
    props.visible=true
    props.position.copy(root.position);props.quaternion.copy(root.quaternion)
    props.scale.copy(root.scale)
    // The tabletop starts 0.3255 m ahead. Existing trays start at 0.622 m.
    dish.position.set(drink ? .08 : -.045,.91,-.474)
    if(!drink)tool.visible=bite.visible=false
    if(!state.eating){start=null;return}
    if(start===null||t<start)start=t
    const u=t-start
    const weight=smoothstep(u,0,.44)*(1-smoothstep(u,2.48,3))
    const lift=smoothstep(u,.54,1.4)*(1-smoothstep(u,1.78,2.54))
    for(const j of joints)j.base.copy(j.node.quaternion)
    body.rotation.x-=(seated ? .15 : .065)*weight
    head.rotation.x-=weight*(.36-.24*lift+.028*Math.sin(u*15))
    // Lip centre from the portrait's eye-relative coordinates in millimetres.
    mouth.set(0,-.016,-.113).applyQuaternion(head.quaternion).add(head.position)
      .applyQuaternion(body.quaternion).add(body.position)
    if(!seated){
      dish.position.set(drink ? .17 : -.085,body.position.y+.22,-.397)
      dish.scale.setScalar(weight)
    }else dish.scale.setScalar(1)
    if(drink){
      dish.position.lerp(grip.copy(mouth).add(direction.set(0,-.222,-.032)),lift)
      grip.copy(dish.position).add(direction.set(.046,.074,0))
    }else{
      if(!seated){
        grip.copy(dish.position).add(direction.set(-.07,-.009,0))
        reach(body,left,grip,weight)
      }
      tool.visible=true;tool.scale.setScalar(weight)
      tool.position.copy(dish.position).add(direction.set(.035,.098,.023))
      tool.position.lerp(mouth,lift)
      tool.position.z-=.085*Math.sin(lift*Math.PI)
      direction.set(.82,.45-.62*lift,.32-1.03*lift).normalize()
      tool.quaternion.setFromUnitVectors(handle,direction)
      grip.copy(tool.position).addScaledVector(direction,.145)
      bite.visible=u>.48&&u<1.64
      bite.position.copy(tool.position);bite.position.y+=.012*(1-lift)
      bite.scale.setScalar(1-smoothstep(u,1.4,1.64))
    }
    reach(body,right,grip,weight)
    for(const j of joints)j.posed.copy(j.node.quaternion)
    posed=true
  }
  return {update,clear}
}
