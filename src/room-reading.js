import * as T from 'three'
import {switchable} from './room-shell.js'

const oak=0xd4ab78,ink=0x314348,paper=0xf7efdc,green=0x286057
const spines=[0x985947,0x456075,0x39766c,0xccc19e,0x936f57,0x70878b,0xb4954a,0x513e46]
// Subject groupings are for wayfinding in the game. No shelf marks or floor
// assignments beyond Library-evidence.md are implied.
const subjects={
  '医学书库':['基础医学','临床医学','护理学','药学','医学史','公共卫生','中医学'],
  '三楼中文社科书库':['中国文学','哲学','社会学','历史','教育','经济','艺术'],
  '典藏书库':['地方志','校史文献','工具书','医学典籍','影印本','期刊合订本','年鉴'],
  '四楼赠书专区':['校友捐赠','教师荐读','毕业留念','人文社科','文学作品','医学读物','新入藏']
}

export function bookcase(k,ctx,x,z){
  const {box,wall,sign}=k,{room,seed,locations}=ctx
  if(room==='借阅服务台'&&x===0)return // door through the centre bay
  const idx=locations.filter(p=>p.kind==='book').length
  const label=(subjects[room]??['新书','期刊','医学人文','参考资料','外语','自然科学','岭南文化'])[idx%7]
  const tone=room==='典藏书库'?0x634630:room==='医学书库'?0x456866:0x986949
  box(tone,x,1.27,z-.17,2.6,2.54,.095)
  wall(x,z+.034,2.6,.51,2.54)
  for(const s of [-1,0,1])box(tone,x+s*1.267,1.27,z,.056,2.54,.47)
  for(let j=0;j<=5;j++){
    const y=.155+j*.47
    box(oak,x,y,z,2.61,.048,.49)
    if(j===5)break
    for(const half of [-1,0]){
      let u=.06+half*1.27
      for(let i=0;i<18;i++){
        const t=(i*37+j*29+idx*13+seed+half+1)%23
        const w=.044+(t%8)*.011,h=.252+(t%5)*.036
        if(u+w>(half+1)*1.27-.041)break
        const v=x+u+w/2
        box(spines[t%8],v,y+.024+h/2,z+.049,w,h,.285)
        box(paper,v,y+.099,z+.194,w*.85,.038,.009,null,false)
        if(t%3===0)box(0xe4be79,v,y+h-.026,z+.194,w*.81,.012,.008,null,false)
        u+=w+.006
      }
    }
  }
  if(room!=='四楼赠书专区'||z< -8)sign(label,x,2.52,z+.256,1.65,.286)
  locations.push({kind:'book',label,x,y:1.32,z:z+.29,yaw:0})
}

export function readingRoom(k,ctx){
  const {box,cyl,orb,wall,sign,mesh}=k,{room,seats,locations,controls,updates,guidePos}=ctx
  // The red frames, timber desks and light floor follow the Shunde study photos.
  for(const s of [-1,1])for(let j=-3;j<=3;j++)wall(s*10.98,j*2.54,.82,.26,4.53)
  if(!room||room==='借阅服务台'){
    const x=room?-2.5:-6.18
    locations.push({kind:'service',label:'借阅服务台',x,y:1.15,z:.19,yaw:0})
    for(let i=0;i<5;i++)box(spines[i],x+.36,1.157+i*.05,-.35,.41,.049,.29,[0,i*.08,0])
    if(room){guidePos.splice(0,2,-2.5,-1.67);return}
    // Central building has two directory entries. Keep both aligned to the doors.
    for(const s of [-1,1]){
      const x=5.8*s
      for(let i=0;i<10;i++){
        const z=-6.6-i*.294
        box(0xd8cebf,x,.078*(i+1),z,2.07,.156*(i+1),.295)
        box(ink,x,.156*(i+1),z+.134,2.07,.012,.028)
      }
      wall(x,-7.94,2.11,3.01,1.61)
      for(const side of [-1,1]){
        const u=x+side*.99
        for(let i=0;i<10;i+=3)cyl(ink,u,.59+.156*i,-6.6-i*.294,.023,.9)
        k.beam(oak,[u,1.035,-6.6],[u,2.439,-9.246],.05)
      }
      const name=ctx.letters[ctx.site.id===36?(s>0?1:0):(s>0?7:1)]
      if(name){sign(name,x,2.39,-8.84,1.87,.32);ctx.doors.push({x,z:-6.42,name})}
    }
    return
  }
  if(room==='研讨室'){
    for(const s of [-1,1])for(const z of [-3.4,2.45])for(const u of [-1,0,1])locations.push({kind:'seat',label:'等候',x:6.7*s+u,y:.47,z,yaw:0})
    return
  }
  if(room.startsWith('研讨室 ')){
    const n=Number(room.at(-1))
    for(let i=0;i<6;i++){
      const x=(i%3-1)*1.38,y=2.78-Math.floor(i/3)*.93
      box(spines[(n+i)%8],x,y,-5.45,.83,.56,.03)
      for(let j=0;j<3;j++)box(paper,x,y+.103-j*.092,-5.43,j===2?.29:.53,.022,.012)
      if(i%3)box(ink,x-.69,y,-5.44,.52,.022,.02)
    }
    sign(['病例研讨','循证阅读','文献分享','课程设计','读书交流','学术写作','小组汇报'][n-1],0,1.34,-5.39,2.16,.36)
    return
  }
  if(room==='单人学习舱'){
    for(const {x,z} of seats)wall(x,z,.5,.49,.92)
    return
  }
  if(room==='环形阅览室'){
    for(const r of [6.86,7.04,9.21]){
      mesh(new T.RingGeometry(r,r+.06,96).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:green}),0,.019,0,false)
      mesh(new T.TorusGeometry(r,.076,8,96).rotateX(Math.PI/2),new T.MeshLambertMaterial({color:oak}),0,4.012,0,false)
    }
    for(let i=0;i<24;i++){
      const a=Math.PI*i/12,x=7.04*Math.cos(a),z=7.04*Math.sin(a)
      cyl(ink,x,4.204,z,.025,.61)
      cyl(paper,x,3.895,z,.175,.19)
    }
  }
  const digital=room==='二楼电子阅览区'
  const glow=digital?null:new T.MeshBasicMaterial({color:0xffefb1})
  if(!digital){
    const task=switchable(controls,'reading','阅读灯',true)
    const warmth=new T.PointLight(0xffdb93,0,4)
    ctx.scene.add(warmth)
    updates.push((t,dt,state)=>{
      const pos=state.pos??{x:0,z:0}
      warmth.position.set(pos.x,1.92,pos.z-.64)
      warmth.intensity=task.active&&state.seat?1.5+(state.night||0):0
      glow.color.set(task.active?0xffefb1:0x66685c)
    })
  }
  for(const [i,{x,z}] of seats.entries()){
    if(!digital)mesh(new T.BoxGeometry(.376,.026,.057),glow,x-.32,1.213,z-1.128,false)
    if(i%3===1){
      cyl(spines[i%8],x+.43,.941,z-.71,.077,.31);cyl(ink,x+.43,1.111,z-.71,.083,.045)
      box(paper,x+.41,.802,z-.45,.32,.036,.206,[0,.11,0])
      box(ink,x+.42,.827,z-.463,.185,.012,.012,[0,.27,0])
    }
    if(i%5===0){
      orb(spines[(i+2)%8],x,.751,z+.405,.217,.276,.107)
      orb(ink,x,.668,z+.49,.185,.127,.04)
      for(const s of [-1,1])k.beam(ink,[x+s*.13,.91,z+.36],[x+s*.13,.97,z+.22],.018)
    }
  }
  if(room==='医学书库')sign('R · 医药卫生',0,3.02,-8.9,3.42,.44)
  if(room==='四楼赠书专区'){
    box(0xf5db97,8.25,1.49,3.63,.29,.24,.015,[0,0,.09])
    sign('愿你读到喜欢的一页',8.25,1.49,3.644,.28,.066,0,true)
  }
}
