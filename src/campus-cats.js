import * as T from 'three'
import {joint,part,tint} from './avatar-mesh.js'

const {sin,cos,PI,abs}=Math
const {smoothstep}=T.MathUtils
const cream=0xfff5e1,ink=0x271d27,ginger=0xf49943,coal=0x393642
const sides=[-1,1],duration={pet:3.6,play:4.2,call:2.8}

// Flat aprons beside the paths. Heights match the rendered paving, including
// the small offset below the logical walking plane. Yaw follows the player.
export const homes=[
  {name:'蛋撻',place:'春草园东门',x:381,y:-.029,z:-500.8,yaw:1.24,
    fur:ginger,mark:0xb45228,iris:0x71cea1,band:0x168f87,size:1},
  {name:'墨墨',place:'图书馆广场',x:17,y:-.006,z:-485,yaw:-.37,
    fur:coal,mark:0x252330,iris:0xffc155,band:0xda4240,size:1.04},
  {name:'糯米',place:'如意坊南门',x:453.6,y:-.029,z:-424,yaw:-2.82,
    fur:cream,mark:0x554448,iris:0x67c4ee,band:0x557ac1,size:.94},
  {name:'桂花',place:'怡园',x:391.6,y:-.075,z:-444.05,yaw:-2.67,
    fur:cream,mark:coal,iris:0xa9d66b,band:0xcf4771,size:.98}
]

function mask(id,x,y,z){
  const {fur,mark}=homes[id],u=abs(x)
  if(id===2)return z>0?tint(mark,fur,smoothstep(u*u+1.3*(y+.14)**2,.69,.85)):fur
  let color=id===3?tint(ginger,coal,smoothstep(x-.14*sin(y*5),.04,.14)):fur
  if(!id){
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
      return [.173*x*(1-.105*y),.142*y,.145*z,mask(id,x,y,z)]
    },true)
    for(const s of sides){
      egg(cream,s*.028,-.038,.133,.044,.031,.025)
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
    const eye=joint(eyes,'Eye',s*.069,0,.132),lid=joint(lids,'Lid',s*.069,0,.132)
    eye.rotation.y=lid.rotation.y=s*.355
    part(eye,`cat-eye-${iris}`,({add,egg})=>{
      const lens=new T.SphereGeometry(1,20,14)
      const oval=(color,y,z,w,h,d)=>add(color,lens,new T.Vector3(0,y,z),null,new T.Vector3(w,h,d))
      oval(ink,0,0,.039,.041,.017)
      oval(iris,-.002,.005,.035,.036,.016)
      oval(0x171724,.002,.011,.024,.031,.015)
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

function makeCat(scene,home,id){
  const {name,place,x,y,z,fur,mark,band,size}=home
  const root=joint(scene,name,x,y,z),body=joint(root,'Body'),tail=[],legs=[]
  root.scale.setScalar(size)
  const face=faceOf(body,id)
  part(body,`cat-body-${id}`,({loft,egg,line,strand})=>{
    loft(fur,[[-.121,.047,.145],[-.097,.1,.217],[-.04,.128,.269],
      [.027,.128,.266],[.085,.11,.221],[.125,.061,.15],[.134,.018,.077]],24)
    egg(fur,0,.064,.128,.119,.137,.125)
    loft(cream,[[-.106,.025,.028,.18],[-.071,.061,.078,.184],[-.02,.083,.095,.187],
      [.034,.086,.082,.186],[.076,.076,.06,.175]],24)
    if(!id)for(const s of sides)for(let i=0;i<3;i++){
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
    part(paw,`cat-paw-${id===2}`,({egg})=>{
      const sock=id===2?mark:cream
      egg(sock,0,.007,.01,.042,.037,.054)
      for(const d of [-1,0,1])egg(sock,d*.021,.001,.043-.006*abs(d),.02,.026,.025)
      egg(0xe9918a,0,-.025,.009,.02,.006,.021)
    })
    legs.push({s,front,upper,paw})
  }
  let parent=body
  for(let i=0;i<9;i++){
    const link=joint(parent,'Tail',0,i?.06:.043,i?0:-.215)
    const color=i===8&&id!==2?cream:id===2||i%3===1?mark:id===3?ginger:fur
    const r=.036-i*.0013
    part(link,`cat-tail-${color}-${i}`,({line,egg})=>{
      line(color,[0,0,0],[0,.06,0],r-.0013,r,12)
      egg(color,0,0,0,r,r,r)
      if(i===8)egg(color,0,.06,0,r,r,r)
    })
    tail.push(link);parent=link
  }
  const shadow=contactShadow()
  shadow.scale.set(.262,1,.406);shadow.position.y=.004;root.add(shadow)
  return {name,place,root,home,id,body,tail,legs,shadow,...face,action:null,start:0,from:root.position.clone()}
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
    line(0xffc84c,[0,0,0],[0,.23,0],.021,.021)
  })
  const thread=part(toy,'cat-thread',({line})=>line(0x5f3943,[0,0,0],[0,1,0],.003))
  part(ball,'cat-ball',({egg,loft,strand})=>{
    egg(0xec385e,0,0,0,.057,.057,.057)
    loft(0xffd354,[[-.011,.057,.057],[0,.058,.058],[.011,.057,.057]],20)
    for(const s of sides)strand(s>0?0x32bfc6:0xffbe23,[[0,.036,0,.008],
      [s*.038,.082,0,.021],[s*.061,.129,0,.001]])
  })
  hand.visible=toy.visible=false
  return {hand,toy,ball,wand,thread}
}

const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0),delta=new T.Vector3()
function towards(mesh,x,y,z){
  delta.set(x,y,z).sub(mesh.position)
  mesh.scale.y=delta.length()
  mesh.quaternion.setFromUnitVectors(up,delta.normalize())
}

function pulse(t,a,b,c,d){return smoothstep(t,a,b)*(1-smoothstep(t,c,d))}

function animate(cat,t,pos,items){
  const {root,home,body,head,eyes,lids,mouth,ears,legs,tail,id}=cat
  const {x,y,z,yaw}=home,dx=pos?pos.x-x:0,dz=pos?pos.z-z:0,d=pos?Math.hypot(dx,dz):Infinity
  const u=t-cat.start
  if(u>=duration[cat.action])cat.action=null
  root.visible=!pos||d<55||!!cat.action
  if(!root.visible){root.position.set(x,y,z);return}

  const pet=cat.action==='pet'?pulse(u,0,.64,2.88,3.6):0
  const play=cat.action==='play'?pulse(u,0,.42,3.69,4.2):0
  const call=cat.action==='call'?pulse(u,0,.52,2.17,2.8):0
  const meow=call*(pulse(u,.35,.56,.73,1)+pulse(u,1.25,1.45,1.78,2.07))
  const rub=pet*sin((u-.6)*5.67),swing=sin(5*u),chase=sin(5*u-.34)
  const clock=t+id*1.73,look=1-smoothstep(d,2.6,5.6),idle=1-pet-play-call
  const turn=d>.05?Math.atan2(dx,dz)+yaw:0
  const angle=-yaw+look*Math.atan2(sin(turn),cos(turn))
  const forward=Math.min(Math.max(0,d-.83),.48*pet+.62*call+play*(.15+.09*chase**2))
  const across=play*.172*chase+pet*.04
  root.rotation.y=angle
  root.position.set(x+sin(angle)*forward+cos(angle)*across,y,z+cos(angle)*forward-sin(angle)*across)
  // A second tap can arrive halfway through the approach or the return.
  if(cat.action&&u<.42)root.position.lerp(cat.from,1-smoothstep(u,0,.42))

  const step=cat.action?pulse(u,0,.13,.37,.63)+pulse(duration[cat.action]-u,0,.13,.37,.63):0
  const hop=play*smoothstep(abs(chase),.37,1),breath=sin(clock*2.63)
  const bob=.005*breath+.038*hop+.011*step*abs(sin(u*15))+.021*meow
  body.position.set(.022*rub,.227+bob,.015*pet)
  body.rotation.set(-.17*hop-.076*meow,.28*play*swing,-.049*play*chase)
  head.position.set(.034*pet+.018*rub,.164+.014*rub+.014*meow-.034*play,.181+.022*pet)
  head.rotation.set(-.09-.16*look+.025*breath-.16*pet-.16*meow+.44*play,
    idle*(.2-.145*look)*sin(clock*1.6)-.28*pet+.41*play*swing,
    idle*.081*sin(clock*.93)-.25*pet-.21*rub+.2*call*cos(u*4)-.095*play*swing)
  const blink=pulse(clock%4.32,2.55,2.64,2.68,2.82)
  eyes.scale.y=Math.max(.018,1-Math.max(blink,pet,meow*.35))
  eyes.visible=eyes.scale.y>.14;lids.visible=!eyes.visible
  mouth.visible=meow>.01;mouth.scale.y=meow*1.16
  for(let i=0;i<2;i++){
    const twitch=pulse((clock+i*.19)%3.6,1.1,1.21,1.23,1.45)
    ears[i].rotation.set(.12*play-.27*pet,.19*sides[i],-sides[i]*(.07+.29*twitch+.24*pet-.09*call))
  }
  for(let i=0;i<tail.length;i++){
    const wave=sin(clock*2.44-i*.39)
    tail[i].rotation.set(i?.21-.047*i:-1.07+.42*call,0,
      i?.123*wave+.056*play*sin(u*9-i*.48):-.64-.34*wave)
  }

  const {toy,ball,wand,thread,hand}=items
  if(play){
    toy.visible=true;toy.scale.setScalar(smoothstep(play,0,.75))
    ball.position.set(.331*swing-across,.132+.099*cos(5*u+.45)**2,.437-.096*abs(swing))
    ball.rotation.z=-swing*.55
    const b=ball.position
    wand.position.set(.78,.45,.61)
    thread.position.set(b.x+.145*swing,.72+.06*sin(10*u),b.z)
    towards(wand,...thread.position);towards(thread,...b)
  }
  if(pet){
    hand.visible=true;hand.scale.setScalar(smoothstep(pet,0,.72))
    hand.position.set(.19+.18*(1-pet)+rub*.024,.464+.03*rub,.237+.056*cos(u*5.67))
    hand.rotation.z=-.22+.2*rub
  }

  // Keep planted feet on the apron as the shoulders rise. A swat targets
  // the actual moving ball in root space and alternates with the leading paw.
  for(const {s,front,upper,paw} of legs){
    const stride=(front?s:-s)*sin(15*u),lift=step*Math.max(0,stride)
    const hit=front?play*smoothstep(s*(.7*swing+.3*chase),.22,.94):0
    upper.position.set(s*.077,0,front?.137:-.147).applyQuaternion(body.quaternion).add(body.position)
    paw.position.set(s*.081+.043*play*chase,.03+.05*lift+.033*hop,(front?.158:-.143)+step*.065*stride)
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
}

export function catView({x,z,yaw}){
  return {x:x-1.75*sin(yaw),z:z+1.75*cos(yaw),yaw,pitch:.62}
}

export function campusCats(scene){
  const cats=homes.map((home,i)=>makeCat(scene,home,i)),items=props(scene)
  let active
  function focus(cat){return catView(cat.home)}
  function interact(cat,action,t){
    if(!cats.includes(cat)||!Object.hasOwn(duration,action))return 0
    if(active)active.action=null
    cat.from.copy(cat.root.position)
    active=cat;cat.action=action;cat.start=t
    cat.root.add(items.hand,items.toy)
    items.hand.visible=items.toy.visible=false
    return duration[action]
  }
  function cancel(cat){
    if(active!==cat)return
    cat.action=null;active=null
    items.hand.visible=items.toy.visible=false
  }
  function update(t,state){
    items.hand.visible=items.toy.visible=false
    for(const cat of cats)animate(cat,t,state?.pos,items)
  }
  update(0)
  return {cats,update,interact,focus,cancel}
}
