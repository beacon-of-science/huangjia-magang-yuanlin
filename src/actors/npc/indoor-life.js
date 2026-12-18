import {ambientPerson} from './named-actors.js'
import {Ray} from 'three'
import {contactImpact} from '../../physics/collision/life.js'
import {enableImpact,advanceImpact,clearImpact,clearSceneImpacts} from '../../physics/impact/resident-impact.js'

const sight=new Ray()
// Called before the indoor animation pass. A solid checkout or shelf between
// the player and a worker must not transfer an impact through the furniture.
export function indoorContacts(t,dt,state,previousPos,host,residents,named){
  const room=state.inside
  if(!room)return
  const walking=state.mode==='walk'&&!state.seat&&!state.rest&&!state.fall&&!state.activity&&
    !state.quiet&&state.crowdDensity!==0&&!state.crowdFocus&&!state.air&&!state.aerial
  let hit=false
  function contact(p,scheduled=false){
    if(!p||p.seated)return
    const {root}=p,pos=root.position
    if(scheduled){
      if(p.indoorRoom!==room||!p.placed)return
    }else{
      if(!p.knockDown)enableImpact(p)
      if(p.indoorRoom!==room){clearImpact(p);p.indoorRoom=room}
      p.previous.copy(pos)
      advanceImpact(p,dt)
    }
    if(!walking||!root.visible||p.flight||p.previous.distanceToSquared(pos)>1)return
    const strike=contactImpact(p,previousPos,state.pos,dt,'walk')
    if(!strike?.other)return
    sight.origin.copy(previousPos);sight.origin.y+=.68
    sight.direction.subVectors(pos,previousPos)
    const length=sight.direction.length()
    if(length<1e-6)return
    sight.direction.divideScalar(length)
    const wall=room.world?.rayIntersect(sight)
    if(wall&&wall.distance<length-.04)return
    if(p.knockDown(t,-strike.side,strike))hit=true
  }
  if(room.hasGuide){room.contactHost=host;contact(host)}
  for(const p of room.commercePeople??[])contact(p)
  for(const p of residents.people)if(p.root.parent===room.scene)contact(p)
  for(const p of named.people)contact(p,true)
  return hit
}

const shirts=[0x508891,0xe6ac60,0x758cb7,0xf4eade,0x985b69,0x68a782,0xd77d5d,0x426283]

export function occupancy(role,hour,weather=0){
  const storm=weather===4||weather===5
  if(role==='roommate'){
    if(hour<6||hour>=23)return .24
    if(hour>=18||storm)return 1
    return hour<8||hour>=12&&hour<14 ? 2/3 : 1/3
  }
  if(hour<6||hour>=23)return 0
  const rain=weather===2?.08:weather===7?.13:storm?.19:0
  if(role==='dining'){
    if(hour>=11.5&&hour<13||hour>=17&&hour<19.5)return 1
    return hour<9?.65+rain:hour>=20?.05:.19+rain
  }
  if(role==='class'){
    if(hour>=7.85&&hour<11.67||hour>=14&&hour<16.5)return 1
    return hour>=7&&hour<21?.21+rain:0
  }
  if(hour<7||hour>=22)return 0
  if(hour>=18.5&&hour<21.5)return 1
  return Math.min(1,(hour>=11.67&&hour<14?.42:hour<8||hour>=21.5?.3:.78)+rain)
}

function occupied(point,player){
  return player&&(point===player||point.id!=null&&point.id===player.id||
    Math.abs(point.x-player.x)<.05&&Math.abs(point.z-player.z)<.05)
}

export function indoorLife(){
  const people=[],spots=[]
  let scene,role,roomOwner

  function leave(){
    // Room disposal traverses the scene, including any shared avatar geometry.
    if(roomOwner){
      clearSceneImpacts(roomOwner.scene)
      if(roomOwner.contactHost)roomOwner.contactHost.indoorRoom=null
      roomOwner.contactHost=null
    }
    roomOwner?.namedGroup?.removeFromParent()
    roomOwner=null
    for(const person of people){
      person.root.removeFromParent()
      person.root.visible=false
      person.point=null
    }
    spots.length=0
    scene=null
  }

  function enter(h){
    leave()
    roomOwner=h
    const {room,site,seats=[],locations=[]}=h
    if(!room)return
    let points
    if(seats.length){
      // Reading rooms can also list the same chairs in locations.
      role=site.type==='library'||/自习|阅览|研讨|讨论/.test(room)?'study':'class'
      points=seats
    }else if(site.type==='dorm'&&locations.some(p=>p.kind==='desk')){
      role='roommate'
      points=locations.filter(p=>p.kind==='desk')
    }else if(site.type==='food'||locations.some(p=>p.kind==='food')||room.endsWith('报告厅')){
      role=room.endsWith('报告厅')?'class':'dining'
      points=locations.filter(p=>p.kind==='seat')
    }else return

    scene=h.scene
    const limit=role==='roommate'?3:shirts.length
    // Spread occupants across the rows, keeping the same places as density changes.
    const count=Math.min(limit,points.length)
    for(const i of [4,1,6,3,0,7,2,5]){
      if(i>=count)continue
      const point=points[Math.floor((i+.5)*points.length/count)]
      if(spots.some(s=>occupied(point,s.point)))continue
      // Match main's sit/rest distinction. Only study points specify floor height.
      const y=points===seats ? point.y??0 : 0
      spots.push({point,y})
    }
  }

  function update(t,state){
    if(!scene)return
    const density=state.quiet?0:Math.min(1,Math.max(0,state.crowdDensity??1))
    const budget=Math.min(spots.length,[3,5,7,8][state.quality]??8)
    const count=Math.round(budget*density*occupancy(role,state.hour??12,state.weather))
    for(let i=count;i<people.length;i++)people[i].root.visible=false
    for(let i=0;i<count;i++){
      let person=people[i]
      const {point,y}=spots[i]
      if(!person){
        person=ambientPerson(scene,'IndoorResident_'+i,i+1,shirts[i])
        person.seated=true
        person.lastPose=-Infinity
        people.push(person)
      }
      const {root}=person
      if(person.point!==point){
        if(root.parent!==scene)scene.add(root)
        person.point=point
        root.position.set(point.x,y,point.z)
        root.rotation.y=-(point.yaw??0)
      }
      const visible=!occupied(point,state.seat)&&!occupied(point,state.rest?.point)
      const range=state.pos?root.position.distanceTo(state.pos):0
      if(visible&&(!root.visible||t-person.lastPose>=(range>10?.16:range>8?.05:0)||t<person.lastPose)){
        person.pose(t,role,range)
        person.lastPose=t
      }
      root.visible=visible
    }
  }
  return {enter,leave,update,people}
}
