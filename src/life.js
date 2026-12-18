import {student} from './people.js'
import {knockdown} from './knockdown.js'
import {ground,hong,mixPoint,yiCourt} from './layout.js'
import {crankAngle} from './cycling.js'

// Pedestrian routes are game staging, expressed in the same coordinates as the campus.
const walks=[
  [[-4,16],[-4,35]],[[8,28],[8,12]],[[27,-83],[27,-70],[13.6,-63],[13.6,-48],[3,-37],[3,0]],
  [[-19,-37],[26,-37]],[[28.5,-53],[27.8,-237]],[[43,-416],[71,-416]],hong.points,
  [[408,-329],[547,-330]],[[-194,-237],[-26,-237]],
  [[1,-343],[66,-343],[71,-354],[71,-399],[69.8,-405],[65,-410],[58,-412],[33.5,-412],[33.5,-464],[5,-464]],
  [[-26,-468],[-6,-468],[-6,-502],[-40,-505]],
  [[4,-240],[72,-238],[154,-239],[195,-239]],
  [[-3,-305],[-3,-320],[-3,-352],[-3,-370]],
  [[3,-504],[3,-464],[32,-464],[32,-418]],
  [[137,-381],[126,-353],[68,-353]],
  [[203,-530],[201,-515],hong.points[1]],
  [[20,-506],[61,-507],[60,-580]],
  [[-69,-350],[-69,-409],[-38,-414],[-38,-464]],
  [[-15,-359],[15,-359],[15,-331],[-15,-331]],
  [[yiCourt.x,-462],[yiCourt.x,-431],[460,-431],[460,-480]],
  [[304,-431],[369,-431],[409,-431]],
  [[555,-551],[474,-551],[370,-551]],
  [[399,-86],[411,-85],[411,1],[482,1]],
  [[-24,-45],[-26,-226]],[[26,-49],[25,-224]],
  [[-30,-236],[-242,-236]],[[272,-390],[275,-431],[282,-451],[278,-487]],
  [[395,-329],[546,-330]],[[412,-359],[412,-328]],
  [[-61,-237],[-44,-237],[-25,-237],[21,-238],[60,-238]],
  [[-56,-507],[-58,-600]],[[201,-533],[209,-552],[218,-566]],
  [[-34,-468],[32,-468]],[[560,-369],[557,-493]]
]
const shirts=[0xfad073,0x73b7cc,0xe58b71,0xffffef,0x97c1b1,0xffffee,0x89a6dc,0xfba5a4,0xf7e7ca]
const visitors=new Map([[1,0],[6,1],[10,2],[12,3],[19,4]])
const roles=[0,1,2,3,4,5,6,7,8,0,2,4,0,2,1,6,2,8,3,9,10,9,7,4,1,8,10,7,9,4,2,6,3,9]
// Sweep the relative movement of both bodies. A fast rider can cross a
// pedestrian's entire diameter in one frame at a busy intersection.
export function impact(a,b,c,d,dt,bike,rider,car=false){
  if(dt<=0||dt>.13||Math.abs(b.y-d.y)>.66)return null
  const x=c.x-a.x,z=c.z-a.z,dx=b.x-a.x-(d.x-c.x),dz=b.z-a.z-(d.z-c.z)
  const travel2=dx*dx+dz*dz,dot=x*dx+z*dz
  if(dot<=0||travel2<((bike||rider?1.15:3.75)*dt)**2)return null
  const radius=car?1.46:bike||rider?.79:.527,u=Math.min(1,dot/travel2)
  if((x-u*dx)**2+(z-u*dz)**2>radius*radius)return null
  const direct=dot/(dt*Math.max(.01,Math.hypot(x,z)))
  const playerSpeed=Math.hypot(b.x-a.x,b.z-a.z)/dt
  if(direct<(bike||rider?.94:3.6)||!bike&&!rider&&playerSpeed<5.1)return null
  const force=Math.min(17,(Math.sqrt(travel2)/dt*.32+direct*.68)*(car?1.23:rider?1.14:1))
  return {side:x*dz-z*dx<0?-1:1,player:rider||!car&&force>3,other:bike||playerSpeed>5.1,
    force,dx:dx/dt,dz:dz/dt}
}

export function campusLife(scene,world){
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
    const visitor=visitors.get(i)
    if(visitor!=null)person.root.name='CampusVisitor'+visitor
    return {...person,riding,role:roles[i],visitor,sections,total,speed:riding?4.55+i%3:1.05+(i%6)*.12,
      previous:person.root.position.clone(),delay:0,fallAt:-Infinity,protectedUntil:0}
  })
  function update(t,state,previous,dt){
    let playerHit=null
    people.forEach((s,i)=>{
      const density=(s.riding?state.trafficDensity:state.crowdDensity)??1
      if(state.quiet||state.crowdDensity===0||((i*17+3)%37)/37>=density){s.root.visible=false;return}
      if(!s.root.visible&&t<s.nextCheck)return
      if(s.reaction){
        if(s.reaction.update(t,dt)){
          s.reaction=null;s.down=false;s.returnFrom=s.root.position.clone();s.recovered=t
        }
        return
      }
      const time=t-s.delay
      const u=(time*s.speed/s.total+.31*i+.2)%2,progress=(u<1?u:2-u)*s.total
      const section=s.sections.find(q=>progress<=q.end)||s.sections.at(-1)
      const {a,b,start,length}=section,[x,z]=mixPoint(a,b,(progress-start)/length)
      const active=s.root.visible
      const distance=Math.hypot(state.pos.x-x,state.pos.z-z)
      const late=state.hour<5.5||state.hour>22.5
      s.root.visible=(!late||i%7===0)&&(state.night<.8||i%3===0)&&distance<([38,55,76,98][state.quality]??76)
      s.nextCheck=t+Math.min(.64,distance/240)
      if(!s.root.visible)return
      s.previous.copy(s.root.position)
      s.root.position.set(x,ground(x,z),z)
      if(s.returnFrom){
        const u=Math.min(1,(t-s.recovered)/2.6)
        s.root.position.lerp(s.returnFrom,1-u)
        if(u===1)s.returnFrom=null
      }
      s.root.rotation.y=Math.atan2(a[0]-b[0],a[1]-b[1])+(u<1?0:Math.PI)
      s.down=false
      if(active&&previous&&!playerHit&&t>s.protectedUntil&&s.previous.distanceToSquared(s.root.position)<1){
        const hit=impact(previous,state.pos,s.previous,s.root.position,dt,state.mode!=='walk',s.riding,state.mode==='car')
        if(hit){
          s.protectedUntil=t+4.6
          if(hit.player||state.mode==='car')playerHit=hit
          if(hit.other){
            state.memory?.set('incident')
            s.down=true
            s.root.rotation.y=Math.atan2(state.pos.x-previous.x,previous.z-state.pos.z)
            s.reaction=knockdown(s,world,{x:hit.dx,z:hit.dz},hit.force,-hit.side)
            s.delay+=s.reaction.duration;return
          }
        }
      }
      const phase=s.riding?crankAngle(time*s.speed/s.root.scale.x):time*s.speed*3.16
      if(!active||distance<21||t>=s.nextPose){
        s.animate(t,phase+i,s.speed,s.riding,0,false,state.raining??[2,4,5,7].includes(state.weather))
        s.nextPose=t+(distance>40?.125:.065)
      }
      s.detail(t,distance,false,s.riding,s.riding?phase+i:undefined)
    })
    return playerHit
  }
  return {people,update}
}
