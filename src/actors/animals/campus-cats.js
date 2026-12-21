import * as T from 'three'
import {catsReady,felineRig} from './feline-runtime.js'
import {wander,perform,leap} from './feline-behavior.js'
export {prepareCats} from './feline-runtime.js'
import {joint,part,tint} from '../avatar/avatar-mesh.js'

const {sin,cos,PI,abs}=Math
const {smoothstep}=T.MathUtils
const cream=0xfff5e1,ink=0x271d27,ginger=0xf49943,coal=0x393642
const sides=[-1,1],duration={pet:3.6,play:4.2,call:2.8,feed:5.2,paw:3.2}
const restingTail=[-2.5,.12,.29,.52]

// Flat aprons beside the paths. Heights match the rendered paving, including
// the small offset below the logical walking plane. Yaw follows the player.
export const homes=[
  {name:'蛋挞',place:'春草园东门',x:381,y:-.029,z:-500.8,yaw:1.24,coat:'橘猫',trait:'亲人',range:2.1,
    fur:ginger,mark:0xb45228,iris:0x71cea1,band:0x168f87,size:1.09},
  {name:'墨墨',place:'图书馆广场',x:17,y:-.006,z:-485,yaw:2.1,coat:'黑猫',trait:'慢热',range:2.7,
    fur:coal,mark:0x252330,iris:0xffc155,band:0xda4240,size:1.04},
  {name:'糯米',place:'如意坊南门',x:453.6,y:-.029,z:-424,yaw:-2.82,coat:'奶牛猫',trait:'贪玩',range:2.2,
    fur:cream,mark:0x554448,iris:0x67c4ee,band:0x557ac1,size:.94},
  {name:'桂花',place:'怡园',x:391.6,y:-.075,z:-444.05,yaw:-2.67,coat:'三花猫',trait:'安静',range:1.3,
    fur:cream,mark:coal,iris:0xa9d66b,band:0xcf4771,size:.98},
  {name:'松子',place:'南方大道长椅',x:13.45,y:-.075,z:-141,yaw:PI/2,coat:'狸花猫',trait:'好奇',range:1.9,
    fur:0x98735b,mark:0x3c302b,iris:0xbdc858,band:0x3a839b,size:1.02},
  {name:'雪团',place:'升旗广场',x:32,y:-.014,z:-336,yaw:-.35,coat:'白猫',trait:'爱跟人',range:2.9,
    fur:0xfffdf8,mark:0xf7f2ea,iris:0x7baaff,band:0x96476c,size:.91},
  {name:'栗子',place:'陶然轩南侧',x:353,y:-.029,z:-346,yaw:2.75,coat:'玳瑁猫',trait:'警觉',range:2.45,
    fur:0x473532,mark:0xdb853d,iris:0xff9845,band:0x578c51,size:.96},
  {name:'小满',place:'湿地公园',x:132,y:-.075,z:-694,yaw:-1.2,coat:'灰猫',trait:'活泼',range:1.8,
    fur:0x94959e,mark:0x585769,iris:0x52bcb8,band:0xea724a,size:.74}
]

// Names also reach the journal's HTML templates, including after a storage edit.
const validName=value=>typeof value==='string'&&/^[\p{Script=Han}a-zA-Z0-9]{1,8}$/u.test(value)
const nameKey=id=>'smu:cat:name:'+id
function nickname(id){
  try{
    const value=window.localStorage.getItem(nameKey(id))
    if(validName(value))return value
  }catch{}
  return homes[id].name
}
export function nameCat(cat,value){
  const name=value.trim()||cat.home.name
  if(!validName(name))return '请填写 1 至 8 个汉字、字母或数字'
  cat.name=cat.root.name=name
  try{
    if(name===cat.home.name)localStorage.removeItem(nameKey(cat.id))
    else localStorage.setItem(nameKey(cat.id),name)
  }catch{return '本地存储不可用，名字仅在本次漫游生效'}
  return ''
}

function tortoise(x,y,z){
  return smoothstep(sin(6*x+2*cos(4*y))+sin(9*z+3*y)+.52*sin(16*y-3*x),.31,.65)
}

function mask(id,x,y,z){
  const {fur,mark}=homes[id],u=abs(x)
  if(id===1||id===5)return fur
  if(id===2)return tint(fur,mark,smoothstep(u+.16*y+.12*sin(5*x)+.32*y,.3,.36))
  if(id===6)return tint(fur,mark,tortoise(x,y,z))
  let color=id===3?tint(ginger,coal,smoothstep(x-.14*sin(y*5),.04,.14)):fur
  if(!id||id===4||id===7){
    const stripe=Math.min(abs(u-.32+.13*y)-.106*(y-.26),u-.145*(y-.39))
    const cheek=abs(y-.39*u+.41)-.061
    color=tint(fur,mark,1-smoothstep(Math.min(stripe,u>.59?cheek:1),-.024,.026))
  }
  const bib=Math.min(y+.24+.18*u,z>0?u-.08+.9*y:1)
  return tint(cream,color,smoothstep(bib,-.044,.044))
}

function faceOf(body,id){
  const {fur,mark,iris}=homes[id],head=joint(body,'Head'),ears=[]
  part(head,`cat-face-${id}`,({surface,loft,egg,strand,line})=>{
    surface(fur,96,52,(u,v)=>{
      const a=2*PI*u,b=(v-.5)*PI,y=sin(b),x=cos(a)*cos(b),z=sin(a)*cos(b)
      return [.152*x*(1-.105*y),.139*y,.143*z,mask(id,x,y,z)]
    },true)
    for(const s of sides){
      egg(id===1||id===6?tint(fur,cream,.09):cream,s*.028,-.038,.133,.044,.031,.025)
      strand(ink,[[0,-.039,.158,.002],[s*.009,-.049,.158,.0029],
        [s*.022,-.052,.157,.0027],[s*.034,-.046,.158,.001]],6)
      for(let i=-1;i<=1;i++){
        const y=-.044+i*.01
        egg(0xa37667,s*(i===0?.047:.055),y,.154,.002,.002,.002)
        strand(0xfdf0d8,[[s*.057,y,.15,.0017],[s*.123,y+i*.009,.152,.0014],
          [s*.222,y-.013+i*.028,.133,.00045]],5)
      }
    }
    line(ink,[0,-.032,.16],[0,-.042,.158],.002)
    loft(0x773e45,[[-.037,.004,.003,.16],[-.023,.018,.008,.158],[-.018,.013,.006,.157]])
    egg(0xff9c92,0,-.023,.163,.014,.006,.005)
  })
  const eyes=joint(head,'Eyes',0,.01,0),lids=joint(head,'Smile',0,.01,0)
  for(const s of sides){
    const ear=joint(head,'Ear',s*.101,.078,-.014)
    ears.push(ear)
    const outer=id===3?s>0?coal:ginger:id===2?mark:fur
    part(ear,`cat-ear-${outer}-${s}`,({loft,strand})=>{
      loft(outer,[[-.036,.064,.048],[.014,.065,.042],[.061,.045,.031,-.004,s*.015],
        [.114,.014,.013,-.009,s*.032],[.12,.004,.005,-.01,s*.034]],18)
      loft(0xf3938b,[[.002,.041,.009,.038],[.035,.043,.009,.035,s*.007],
        [.092,.004,.006,.015,s*.028]],14)
      for(const d of [-1,1])strand(cream,[[.035*d,.012,.04,.009],[.013*d,.03,.043,.0005]])
    })
    const eye=joint(eyes,'Eye',s*.064,0,.123),lid=joint(lids,'Lid',s*.064,0,.132)
    eye.rotation.y=lid.rotation.y=s*.355
    part(eye,`cat-eye-${iris}`,({add,egg})=>{
      const lens=new T.SphereGeometry(1,20,14)
      const oval=(color,y,z,w,h,d)=>add(color,lens,new T.Vector3(0,y,z),null,new T.Vector3(w,h,d))
      oval(ink,0,0,.036,.033,.017)
      oval(iris,-.002,.005,.032,.029,.016)
      oval(0x171724,.002,.011,.014,.027,.015)
      egg(0xffffff,-.01,.015,.024,.008,.009,.004)
      egg(0xe3faff,.012,-.012,.024,.0035,.0035,.002)
    })
    part(lid,'cat-lid',({strand})=>strand(ink,[[-.037,-.005,0,.001],[-.022,.006,.009,.004],
      [0,.011,.012,.0045],[.022,.006,.009,.004],[.037,-.005,0,.001]]))
  }
  const mouth=joint(head,'Meow',0,-.05,.142)
  part(mouth,'cat-mouth',({egg})=>{
    egg(0x542533,0,-.016,0,.022,.024,.012)
    egg(0xff8087,0,-.028,.008,.015,.012,.007)
  })
  return {head,eyes,lids,ears,mouth}
}

function contactShadow(){
  const disc=new T.RingGeometry(0,1,28,8).rotateX(-PI/2),p=disc.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const r=Math.hypot(p.getX(i),p.getZ(i))
    colors.push(1,1,1,1-smoothstep(r,.19,1))
  }
  disc.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  return new T.Mesh(disc,new T.MeshBasicMaterial({color:0x302431,vertexColors:true,transparent:true,depthWrite:false}))
}

// Compatibility for synchronous scene exporters without an asset preloader.
function legacyRig(root,body,id){
  const {fur,mark,band}=homes[id],tail=[],legs=[],face=faceOf(body,id)
  if(id===7)face.head.scale.setScalar(1.1)
  if(!id)body.scale.x=1.13
  part(body,`cat-body-${id}`,({loft,egg,line,strand,surface})=>{
    const rings=[[-.121,.047,.145],[-.097,.1,.217],[-.04,.128,.269],
      [.027,.128,.266],[.085,.11,.221],[.125,.061,.15],[.134,.018,.077]]
    if(id===2||id===6){
      surface(fur,48,36,(u,v)=>{
        const k=Math.min(5,Math.floor(v*6)),f=v*6-k
        const [y,r,d]=rings[k].map((a,n)=>T.MathUtils.lerp(a,rings[k+1][n],f))
        const x=r*cos(u*PI*2),z=d*sin(u*PI*2)
        const spot=id===6?tortoise(x*6,y*6,z*5):smoothstep(sin(19*z+5*x)+sin(28*y)+7*y,.28,.58)
        return [x,y,z,tint(fur,mark,spot)]
      },true)
    }else loft(fur,rings,24)
    egg(fur,0,.064,.128,.119,.137,.125)
    loft(id===1||id===6?fur:cream,[[-.106,.025,.028,.18],[-.071,.061,.078,.184],[-.02,.083,.095,.187],
      [.034,.086,.082,.186],[.076,.076,.06,.175]],24)
    if(!id||id===4)for(const s of sides)for(let i=0;i<3;i++){
      const v=.055-.078*i
      strand(mark,[[0,.129,v,.016],[s*.076,.111,v-.018,.021],
        [s*.114,.077,v-.024,.015],[s*.127,.017,v-.008,.001]])
    }
    if(id===3){
      egg(ginger,.058,.017,-.095,.073,.11,.106)
      egg(coal,-.05,.041,.044,.082,.09,.081)
    }
    loft(band,[[.038,.122,.137,.134],[.075,.123,.132,.134]],28)
    line(0x9f632e,[0,.052,.269],[0,.021,.285],.006)
    egg(0xffbd37,0,.009,.287,.024,.024,.024)
    egg(0xfff8b3,-.007,.018,.307,.007,.006,.004)
    egg(0x743d20,0,.001,.309,.005,.005,.003)
  })
  for(const s of sides)for(const front of [true,false]){
    const upper=joint(root,front?'Shoulder':'Haunch'),paw=joint(root,'Paw')
    const color=id===3&&!front?s>0?ginger:coal:fur
    part(upper,`cat-leg-${color}-${front}`,({loft})=>{
      const r=front?.048:.068
      loft(color,[[-.21,.031,.031],[-.163,.036,.039],[-.111,r*.81,r,-.015],
        [-.056,r,r*1.18],[.008,r,r*1.21],[.058,r*.75,r*.88],[.081,.01,.018]],14)
    })
    const sock=id===2?mark:id===1||id===6?fur:cream
    part(paw,`cat-paw-${sock}`,({egg})=>{
      egg(sock,0,.007,.01,.042,.037,.054)
      for(const d of [-1,0,1])egg(sock,d*.021,.001,.043-.006*abs(d),.02,.026,.025)
      egg(0xe9918a,0,-.025,.009,.02,.006,.021)
    })
    legs.push({s,front,upper,paw})
  }
  let parent=body
  for(let i=0;i<9;i++){
    const link=joint(parent,'Tail',0,i?.06:.043,i?0:-.215)
    const color=i===8&&![1,2,6].includes(id)?cream:id===2||i%3===1?mark:id===3?ginger:fur
    const r=.036-i*.0013
    part(link,`cat-tail-${color}-${i}`,({line,egg})=>{
      line(color,[0,0,0],[0,.06,0],r-.0013,r,12)
      egg(color,0,0,0,r,r,r)
      if(i===8)egg(color,0,.06,0,r,r,r)
    })
    tail.push(link);parent=link
  }
  return {...face,legs,tail}
}

function makeCat(scene,home,id){
  const {place,x,y,z,size}=home,name=nickname(id)
  const root=joint(scene,name,x,y,z),body=joint(root,'Body')
  root.scale.setScalar(size)
  const rig=catsReady()?felineRig(body,id):legacyRig(root,body,id)
  const shadow=contactShadow()
  shadow.scale.set(.262,1,.406);shadow.position.y=.004;root.add(shadow)
  let leaf
  if(id===2||id===7){
    leaf=part(scene,'cat-chase-leaf',({egg,line})=>{
      egg(0xef9c30,0,0,0,.032,.006,.064)
      line(0x976220,[0,.006,-.09],[0,.006,.054],.002)
    })
    leaf.visible=false
  }
  return {name,place,root,home,id,body,shadow,leaf,...rig,action:null,start:0,from:root.position.clone(),
    sleep:0,stretch:0,awakeUntil:-Infinity,anchor:root.position.clone(),stride:0,pace:0,heading:-home.yaw,
    behavior:'idle',lastTime:null,trust:0,followUntil:0,frightUntil:0,photoUntil:0}
}

function props(scene){
  const hand=joint(scene,'Pet'),toy=joint(scene,'Teaser'),ball=joint(toy,'Ball')
  const skin=0xffc397
  part(hand,'cat-hand',({egg,line})=>{
    egg(skin,.052,0,0,.036,.069,.065,[0,0,.35])
    for(let i=0;i<4;i++){
      const z=i*.024-.04,y=.016-.004*abs(1-i)
      line(skin,[.037,y,z],[.002,y-.068+i*.004,z],.012,.015)
      egg(skin,.002,y-.068+i*.004,z,.012,.015,.012)
    }
    egg(skin,.027,.029,.045,.019,.044,.019,[0,0,-.37])
    line(skin,[.059,.005,0],[.173,-.033,.074],.044,.042)
    line(0xfff8ef,[.134,-.022,.051],[.211,-.05,.104],.063,.058)
    line(0x367e87,[.167,-.034,.074],[.183,-.04,.084],.062,.062)
    line(0xfaf5ef,[.201,-.047,.097],[.76,-.181,.57],.1,.065)
  })
  const wand=part(toy,'cat-wand',({line})=>{
    line(0x1c7984,[0,0,0],[0,1,0],.008,.013)
  })
  const handle=part(toy,'cat-wand-grip',({line})=>{
    line(0xffc84c,[0,-.071,0],[0,.071,0],.016,.016,16)
    for(const side of sides)line(0x256667,[0,side*.058,0],[0,side*.069,0],.017,.017,16)
  })
  handle.name='Handle'
  const thread=part(toy,'cat-thread',({line})=>line(0x5f3943,[0,0,0],[0,1,0],.003))
  wand.name='Wand';thread.name='Thread'
  part(ball,'cat-ball',({egg,loft,strand})=>{
    egg(0xec385e,0,0,0,.057,.057,.057)
    loft(0xffd354,[[-.011,.057,.057],[0,.058,.058],[.011,.057,.057]],20)
    for(const s of sides)strand(s>0?0x32bfc6:0xffbe23,[[0,.036,0,.008],
      [s*.038,.082,0,.021],[s*.061,.129,0,.001]])
  })
  const bowl=joint(scene,'Bowl',0,0,.365)
  part(bowl,'cat-bowl',({loft,egg})=>{
    loft(0x24857d,[[.002,.086,.086],[.008,.092,.092],[.041,.109,.109],
      [.049,.111,.111,0,0,cream],[.055,.107,.107,0,0,cream],[.055,.098,.098,0,0,cream],
      [.048,.094,.094,0,0,cream],[.018,.077,.077,0,0,cream]],36)
    egg(cream,0,.023,.1,.012,.008,.003)
    for(const s of [-1,0,1])egg(cream,s*.011,.035-.004*abs(s),.105,.004,.005,.003)
  })
  const food=part(bowl,'cat-food',({egg})=>{
    for(let i=0;i<38;i++){
      const a=i*2.4,r=.0125*Math.sqrt(i)
      egg([0xaf5929,0xd89442,0x89462b][i%3],r*cos(a),.056-.023*i/38,r*sin(a),.012,.009,.011)
    }
  })
  function hide(){hand.visible=toy.visible=bowl.visible=false}
  function alignGrip(size,show=1){
    handle.position.copy(wand.position).lerp(thread.position,.115)
    handle.quaternion.copy(wand.quaternion);handle.scale.setScalar(1/size)
    toy.position.copy(handle.position).multiplyScalar(1-show)
  }
  hide()
  return {hand,toy,ball,wand,thread,bowl,food,alignGrip,hide}
}

const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0),delta=new T.Vector3()
function towards(mesh,x,y,z){
  delta.set(x,y,z).sub(mesh.position)
  mesh.scale.y=delta.length()
  mesh.quaternion.setFromUnitVectors(up,delta.normalize())
}

function pulse(t,a,b,c,d){return smoothstep(t,a,b)*(1-smoothstep(t,c,d))}

// Anchor movement stays separate from a petting animation's local approach.
function roam(cat,t,state,dt,cycle){
  const {home:h,anchor:a,id}=cat,{pos,hour}=state
  const dx=pos.x-a.x,dz=pos.z-a.z,d=Math.hypot(dx,dz)||.001
  const wet=state.raining??([2,4,5].includes(state.weather)&&state.rain!==0)
  const quiet=hour>=11.5&&hour<14||hour>=23||hour<5
  const sun=hour>=14&&hour<16.5,shy=id===1||id===6
  if(d<2.9&&state.speed>3.5&&t>cat.frightUntil){
    cat.frightUntil=t+1.2;cat.awakeUntil=t+3
    cat.escape=Math.atan2(-dx,-dz)
  }
  let x=h.x,z=h.z,speed=.56,behavior='idle'
  const wander=cat.trust>0&&t<cat.followUntil||id===5
  const perch=cycle>5&&cycle<19&&!wet&&t>=cat.frightUntil&&!quiet
  const approach=id===4&&perch&&d>2.7
  const onBench=id===4&&(cat.jump>0||approach&&Math.hypot(a.x-h.x,a.z-h.z)<.045)
  if(onBench){
    const progress=cat.jump=T.MathUtils.clamp((cat.jump||0)+(perch?1:-1)*dt*1.8,0,1)
    const u=smoothstep(progress,0,1)
    a.set(h.x+1.05*u,T.MathUtils.lerp(h.y,.5445,u)+.35*sin(PI*progress),h.z)
    cat.heading=progress===1||!perch?-PI/2:PI/2
    cat.behavior=progress===1?'sun':'jump';cat.pace=0;return
  }
  if(t<cat.frightUntil){
    behavior='flee';speed=2.9;x+=sin(cat.escape)*h.range;z+=cos(cat.escape)*h.range
  }else if(wet){
    behavior='shelter';speed=1.18;x+=.66*sin(h.yaw);z-=.66*cos(h.yaw)
  }else if(approach){
    behavior='walk';speed=1.1
  }else if(quiet){
    behavior='nap'
  }else if(shy&&d<1.4&&cat.trust<2){
    behavior='retreat';x=a.x-.52*dx/d;z=a.z-.52*dz/d
  }else if(wander&&d<4.2&&t>cat.awakeUntil){
    behavior='follow';speed=1.28;x=pos.x-.84*dx/d;z=pos.z-.84*dz/d
  }else if(d<2.8){
    const gap=id===0?.48:shy?1.5:1.14
    if(id===0&&d<.7)behavior='rub'
    x=pos.x-dx*gap/d;z=pos.z-dz*gap/d
  }else if(sun){behavior='sun'}
  else if(cycle<8||cycle>30){
    const chase=(id===2||id===7)&&cycle>34,phase=t*(chase?1.45:.38)+id
    behavior=chase?'chase':'walk';speed=chase?1.73:hour>=17&&hour<=20?.94:.58
    x+=h.range*.77*cos(phase);z+=h.range*.65*sin(phase*1.4)
    if(chase){
      cat.leaf.visible=true
      cat.leaf.position.set(x,h.y+.055+.1*abs(sin(t*3)),z)
      cat.leaf.rotation.set(.4*sin(t*7),phase*2,.5*cos(t*5))
    }
  }else if(cycle>8&&cycle<24){behavior='nap'}
  const radius=Math.min(1,h.range/Math.max(.001,Math.hypot(x-h.x,z-h.z)))
  x=h.x+(x-h.x)*radius;z=h.z+(z-h.z)*radius
  if(id===4)x=Math.min(x,h.x)
  const gap=Math.hypot(x-a.x,z-a.z),pace=Math.min(speed,gap*3.5)
  const yaw=pace>.09?Math.atan2(x-a.x,z-a.z):d<4?Math.atan2(dx,dz):-h.yaw
  const turn=yaw-cat.heading
  cat.heading+=Math.atan2(sin(turn),cos(turn))*(1-Math.exp(-dt*9))
  cat.pace=T.MathUtils.damp(cat.pace,pace,12,dt)
  const step=Math.min(gap,dt*cat.pace)
  if(gap>.001){a.x+=(x-a.x)*step/gap;a.z+=(z-a.z)*step/gap}
  cat.stride+=step*PI/Math.min(.31,.14+.07*cat.pace)
  cat.behavior=behavior
}

function animate(cat,t,state,items){
  const {root,home,body,head,eyes,lids,mouth,ears,legs,tail,id}=cat
  const pos=state?.pos,visiting=state?.pet===cat,focus=state?.crowdFocus||pos
  const dt=T.MathUtils.clamp(t-(cat.lastTime??t),0,.12)
  cat.lastTime=t
  if(cat.leaf)cat.leaf.visible=false
  const u=t-cat.start
  if(u>=duration[cat.action])cat.action=null
  root.visible=!focus||Math.hypot(focus.x-home.x,focus.z-home.z)<55||!!cat.action
  if(!root.visible){
    cat.anchor.set(home.x,home.y,home.z);root.position.copy(cat.anchor)
    cat.jump=cat.flight=cat.pace=cat.nextFrame=0;cat.frameTime=null
    return
  }
  if(cat.pose){
    if(pos&&Number.isFinite(state.hour)&&!visiting&&!cat.action&&t>=cat.photoUntil){
      wander(cat,t,state,dt)
    }else if(cat.flight||cat.jump&&visiting&&cat.playerStroke){
      leap(cat,t,dt,cat.flight>0)
    }
    perform(cat,t,state,dt,items,duration,towards)
    return
  }
  const cycle=(t+id*11)%44,free=pos&&Number.isFinite(state.hour)&&!visiting&&!cat.action&&t>=cat.photoUntil
  if(free)roam(cat,t,state,dt,cycle)
  const {x,y,z}=cat.anchor,{yaw}=home,dx=pos?pos.x-x:0,dz=pos?pos.z-z:0,d=pos?Math.hypot(dx,dz):Infinity

  const pet=cat.action==='pet'?pulse(u,0,.64,2.88,3.6):0
  const play=cat.action==='play'?pulse(u,0,.42,3.69,4.2):0
  const call=cat.action==='call'?pulse(u,0,.52,2.17,2.8):0
  const feed=cat.action==='feed'?pulse(u,.52,1.28,4.24,4.98):0
  const bite=feed*(.5+.5*sin(9*u))
  // Offset each nap and let an interaction wake the cat from its current pose.
  const rest=visiting?0:smoothstep(t,cat.awakeUntil,cat.awakeUntil+1.4)
  const wake=1-smoothstep(u,0,.45)
  const nap=cat.behavior==='nap'||cat.behavior==='shelter'||cat.behavior==='sun'
  const sleep=cat.sleep=cat.action?cat.fromSleep*wake:free?T.MathUtils.damp(cat.sleep,nap&&cat.pace<.12?rest:0,4,dt):rest*pulse(cycle,9,11,25,26.7)
  const still=free&&!nap&&cat.pace<.08&&cat.behavior!=='jump'
  const stretch=cat.stretch=cat.action?cat.fromStretch*wake:rest*pulse(cycle,26.25,27.55,28.4,29.75)*(!free||still?1:0)
  const groom=still?pulse(cycle,29.75,30.3,32.8,33.6):0,scratch=still?pulse(cycle,3,3.5,5,5.5):0
  const meow=call*(pulse(u,.35,.56,.73,1)+pulse(u,1.25,1.45,1.78,2.07))
  const rub=pet*sin((u-.6)*5.67)+(free&&cat.behavior==='rub'?.78*sin(t*4):0),swing=sin(5*u),chase=sin(5*u-.34)
  const clock=t+id*1.73,look=1-smoothstep(d,2.6,5.6),idle=(1-pet-play-call-feed)*(1-sleep)*(1-stretch)
  const turn=d>.05?Math.atan2(dx,dz)+yaw:0
  const angle=free?cat.heading:-yaw+(1-sleep)*look*Math.atan2(sin(turn),cos(turn))
  const forward=Math.min(Math.max(0,d-.83),.48*pet+.62*call+play*(.15+.09*chase**2))
  const across=play*.172*chase+pet*.04
  root.rotation.y=angle
  root.position.set(x+sin(angle)*forward+cos(angle)*across,y,z+cos(angle)*forward-sin(angle)*across)
  // A second tap can arrive halfway through the approach or the return.
  if(cat.action&&u<.42)root.position.lerp(cat.from,1-smoothstep(u,0,.42))

  const step=free?smoothstep(cat.pace,.02,.55):cat.action&&cat.action!=='feed'?pulse(u,0,.13,.37,.63)+pulse(duration[cat.action]-u,0,.13,.37,.63):0
  const phase=free?cat.stride:u*15
  const hop=play*smoothstep(abs(chase),.37,1),breath=T.MathUtils.lerp(sin(clock*2.63),sin(clock*1.63),sleep)
  const bob=.005*breath+.038*hop+.011*step*abs(sin(phase))+.021*meow
  body.position.set(.022*rub,.227+bob-.099*sleep-.022*stretch-.023*feed,.015*pet)
  body.rotation.set(-.17*hop-.076*meow+.39*stretch+.22*feed,.28*play*swing,-.049*play*chase)
  body.rotation.y+=.072*step*sin(phase)
  head.position.set(.034*pet+.018*rub+.057*sleep,
    .164+.014*rub+.014*meow-.034*play-.114*sleep-.075*stretch-.076*feed-.014*bite,
    .181+.022*pet+.068*sleep+.056*stretch+.092*feed)
  head.rotation.set(-.09-.16*look*(1-feed)+.025*breath-.16*pet-.16*meow+.44*play+.29*sleep+.76*feed+.082*bite,
    idle*(.2-.145*look)*sin(clock*1.6)-.28*pet+.41*play*swing-.48*sleep+.064*feed*sin(u*4),
    idle*.081*sin(clock*.93)-.25*pet-.21*rub+.2*call*cos(u*4)-.095*play*swing-.19*sleep)
  head.rotation.x+=groom*(.62+.14*sin(t*12));head.rotation.z+=scratch*.46
  eyes.rotation.y=.042*idle*sin(clock*1.7)
  const blink=pulse(clock%4.32,2.55,2.64,2.68,2.82)
  eyes.scale.y=Math.max(.018,1-Math.max(blink,pet,meow*.35,sleep,.92*stretch,.58*bite))
  eyes.visible=eyes.scale.y>.14;lids.visible=!eyes.visible
  mouth.scale.y=meow*1.16+.42*bite+.58*stretch;mouth.visible=mouth.scale.y>.01
  for(let i=0;i<2;i++){
    const twitch=pulse((clock+i*.19)%3.6,1.1,1.21,1.23,1.45)
    ears[i].rotation.set(.12*play-.27*pet,.19*sides[i],-sides[i]*(.07+.29*twitch+.24*pet-.09*call))
  }
  const curl=sin(clock*1.4)*.022
  for(let i=0;i<tail.length;i++){
    const wave=sin(clock*2.44-i*.39)
    const pitch=i?.21-.047*i:-1.07+.42*call+.57*stretch
    const roll=i?.123*wave+.056*play*sin(u*9-i*.48):-.64-.34*wave
    tail[i].rotation.set(T.MathUtils.lerp(pitch,restingTail[i]??0,sleep),0,
      T.MathUtils.lerp(roll,i===0?-.2:i<3?0:-.62+curl,sleep))
  }

  const {toy,ball,wand,thread,hand,bowl,food}=items
  if(cat.action==='feed'){
    const show=pulse(u,.33,.68,4.88,duration.feed)
    bowl.visible=show>0;bowl.scale.setScalar(show)
    const eaten=smoothstep(u,1.28,4.24)
    food.scale.set(1-.46*eaten,1-.85*eaten,1-.46*eaten)
    food.position.y=.016*eaten
  }
  if(play){
    toy.visible=true;toy.scale.setScalar(smoothstep(play,0,.75))
    ball.position.set(.331*swing-across,.132+.099*cos(5*u+.45)**2,.437-.096*abs(swing))
    ball.rotation.z=-swing*.55
    const b=ball.position
    wand.position.set(.78,.45,.61)
    thread.position.set(b.x+.145*swing,.72+.06*sin(10*u),b.z)
    towards(wand,...thread.position);towards(thread,...b)
    items.alignGrip(root.scale.x)
  }
  if(pet&&!cat.playerStroke){
    hand.visible=true;hand.scale.setScalar(smoothstep(pet,0,.72))
    hand.position.set(.19+.18*(1-pet)+rub*.024,.464+.03*rub,.237+.056*cos(u*5.67))
    hand.rotation.z=-.22+.2*rub
  }

  // Keep planted feet on the apron as the shoulders rise. A swat targets
  // the actual moving ball in root space and alternates with the leading paw.
  for(const {s,front,upper,paw} of legs){
    const stride=(front?s:-s)*sin(phase),lift=step*Math.max(0,(front?s:-s)*cos(phase))
    const hit=front?play*smoothstep(s*(.7*swing+.3*chase),.22,.94):0
    upper.position.set(s*.077,0,front?.137:-.147).applyQuaternion(body.quaternion).add(body.position)
    paw.position.set(s*.081+.043*play*chase,.03+.05*lift+.033*hop,(front?.158:-.143)+step*.065*stride)
    paw.position.z+=front?.064*sleep+.191*stretch:-.044*stretch
    paw.position.x-=s*.026*sleep
    if(front&&s>0)paw.position.lerp(delta.set(.065,.278,.304),groom)
    if(!front&&s<0)paw.position.lerp(delta.set(-.164,.354+.04*sin(t*24),.11),scratch)
    if(front&&s>0&&cat.action==='paw')paw.position.lerp(delta.set(.11,.184,.295),pulse(u,.35,1,2.3,2.88))
    if(hit){
      delta.copy(ball.position).addScaledVector(down,.052);delta.z-=.056
      paw.position.lerp(delta,hit)
    }
    paw.rotation.x=-hit*.83
    delta.subVectors(paw.position,upper.position)
    upper.scale.y=delta.length()/.21
    upper.quaternion.setFromUnitVectors(down,delta.normalize())
  }
  cat.shadow.material.opacity=.39-.16*hop
  cat.shadow.scale.z=.406+.097*stretch+.15*feed
}

export function catView({x,z,yaw}){
  return {x:x-1.75*sin(yaw),z:z+1.75*cos(yaw),yaw,pitch:.62}
}

export function campusCats(scene){
  const cats=homes.map((home,i)=>makeCat(scene,home,i)),items=props(scene)
  const contact=new T.Vector3()
  let active
  function focus(cat){return catView(cat.home)}
  function interact(cat,action,t){
    if(!cats.includes(cat)||!Object.hasOwn(duration,action))return 0
    if(active)active.action=null
    cat.from.copy(cat.root.position)
    cat.fromSleep=cat.sleep;cat.fromStretch=cat.stretch
    cat.awakeUntil=t+duration[action]+5
    cat.trust=Math.min(5,cat.trust+(action==='feed'?2:1));cat.followUntil=t+duration[action]+14
    active=cat;cat.action=action;cat.start=t
    items.hand.rotation.set(0,0,0)
    cat.root.add(items.hand,items.toy,items.bowl)
    items.hide()
    return duration[action]
  }
  function cancel(cat){
    if(active!==cat)return
    cat.action=null;active=null
    items.hide()
  }
  function update(t,state){
    items.hide()
    for(const cat of cats)animate(cat,t,state,items)
    if(active?.action==='paw'&&!active.flight){
      // Follow the actual animated paw, including each cat's size and the bench height.
      const u=t-active.start,reach=pulse(u,.1,.67,2.5,3.15),{hand}=items
      const leg=active.legs.find(l=>l.front&&l.s>0)
      active.root.worldToLocal(leg.paw.getWorldPosition(contact))
      hand.visible=!active.playerStroke&&reach>.001;hand.scale.setScalar(.8*reach)
      hand.rotation.set(.05,0,-1.32+.1*sin(6*u))
      hand.position.copy(contact);hand.position.y+=.014
      hand.position.z+=.02+.26*(1-reach)
    }
  }
  update(0)
  return {cats,update,interact,focus,cancel}
}
