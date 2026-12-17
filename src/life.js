import {student} from './people.js'
import {ground,hong,mixPoint} from './layout.js'
import {crankAngle} from './cycling.js'

// Pedestrian routes are game staging, expressed in the same coordinates as the campus.
const walks=[
  [[-4,16],[-4,35]],[[8,28],[8,12]],[[27,-83],[27,-70],[13.6,-63],[13.6,-48],[3,-37],[3,0]],
  [[-19,-37],[26,-37]],[[28.5,-53],[27.8,-237]],[[43,-416],[71,-416]],hong.points,
  [[408,-329],[547,-330]],[[-194,-237],[-26,-237]],
  [[1,-343],[66,-343],[67,-412],[32,-414],[32,-464],[5,-464]],
  [[-26,-464],[-6,-464],[-6,-502],[-40,-505]],
  [[4,-240],[72,-238],[154,-239],[195,-239]],
  [[-3,-305],[-3,-320],[-3,-352],[-3,-370]],
  [[3,-504],[3,-464],[32,-464],[32,-418]],
  [[137,-381],[126,-353],[68,-353]],
  [[203,-530],[201,-515],[176,-466]],
  [[20,-506],[61,-507],[60,-580]],
  [[-69,-350],[-69,-409],[-38,-414],[-38,-464]],
  [[-15,-359],[15,-359],[15,-331],[-15,-331]],
  [[409,-460],[409,-431],[460,-431],[460,-480]],
  [[304,-431],[369,-431],[409,-431]],
  [[555,-551],[474,-551],[370,-551]],
  [[399,-86],[411,-85],[411,1],[482,1]],
  [[-24,-45],[-26,-226]],[[26,-49],[25,-224]],
  [[-30,-236],[-242,-236]],[[272,-390],[275,-431],[282,-451],[278,-487]],
  [[395,-329],[546,-330]],[[412,-359],[412,-328]],
  [[-61,-237],[-44,-237],[-25,-237],[21,-238],[60,-238]],
  [[-56,-507],[-58,-600]],[[201,-533],[209,-552],[218,-566]],
  [[-34,-464],[32,-464]],[[560,-369],[557,-493]]
]
const shirts=[0xfad073,0x73b7cc,0xe58b71,0xffffef,0x97c1b1,0xffffee,0x89a6dc,0xfba5a4,0xf7e7ca]
const roles=[0,1,2,3,4,5,6,7,8,0,2,4,0,2,1,6,2,8,3,9,10,9,7,4,1,8,10,7,9,4,2,6,3,9]
export function campusLife(scene){
  const people=walks.map((points,i)=>{
    const riding=i>=23&&i<=27
    const person=student(scene,shirts[i%shirts.length],[0x553c34,0x283449,0x395553,0x6e4251][i%4],false,i+1,riding)
    person.root.scale.setScalar(.89+(i%4)*.043);person.root.visible=false
    let total=0
    const sections=points.slice(1).map((b,j)=>{
      const a=points[j],length=Math.hypot(b[0]-a[0],b[1]-a[1]),start=total
      total+=length
      return {a,b,length,start,end:total}
    })
    return {...person,riding,role:roles[i],sections,total,speed:riding?4.55+i%3:1.05+(i%6)*.12}
  })
  function update(t,state){
    people.forEach((s,i)=>{
      const u=(t*s.speed/s.total+.31*i+.2)%2,progress=(u<1?u:2-u)*s.total
      const section=s.sections.find(q=>progress<=q.end)||s.sections.at(-1)
      const {a,b,start,length}=section,[x,z]=mixPoint(a,b,(progress-start)/length)
      s.root.visible=(state.night<.8||i%3===0)&&Math.hypot(state.pos.x-x,state.pos.z-z)<76
      if(!s.root.visible)return
      s.root.position.set(x,ground(x,z),z)
      s.root.rotation.y=Math.atan2(a[0]-b[0],a[1]-b[1])+(u<1?0:Math.PI)
      const phase=s.riding?crankAngle(t*s.speed/s.root.scale.x):t*s.speed*3.16
      s.animate(t,phase+i,s.speed,s.riding,0,false,state.weather===2)
    })
  }
  return {people,update}
}
