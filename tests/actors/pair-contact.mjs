import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {Scene,Vector3} from 'three'
import {prepareAvatar} from '../../src/actors/avatar/avatar-runtime.js'
import {campusSocial} from '../../src/actors/npc/campus-social.js'
import {pavilionShift} from '../../src/actors/npc/study-friends.js'
import {ground} from '../../src/world/map/layout.js'

await prepareAvatar()
const dir='local/test-output/semester/friends',rows=[]
mkdirSync(dir,{recursive:true})
const v=()=>new Vector3(),loc=(o,p=v())=>o.getWorldPosition(p)
const sample=v()
const shifts=Array.from({length:1440},(_,minute)=>pavilionShift(minute/60))
for(const slot of [0,1,2,3])assert.equal(shifts.filter(x=>x===slot).length,45)
assert(shifts.filter(x=>x==null||x===-1).length>=720)
for(const fps of [30,60,120])for(const hour of [17,18,20]){
  const scene=new Scene(),pair=campusSocial(scene,null).walking
  const dt=1/fps,player=new Vector3(0,0,0),eye=new Vector3(91,0,-346),prev=[]
  const row={fps,hour,minRise:2,maxGap:0,maxStep:0,headStep:0,handStep:0,minBody:2,minElbow:2,minFoot:2,maxFoot:-2,frames:0,contacts:0}
  for(let frame=0;frame<fps*13;frame++){
    const t=6+frame*dt,raining=t>=15&&t<17.4
    pair.update(t,dt,eye,player,{hour,raining});scene.updateMatrixWorld(true)
    const [a,b]=pair.people
    // Cross both skeleton LOD and interpolation thresholds, including during the kiss.
    eye.copy(a.root.position);eye.x+=15+13*Math.sin(t*2.5)
    row.frames++
    for(const [i,p] of pair.people.entries()){
      const at=name=>p.root.getObjectByName(name),head=loc(p.head),hip=loc(at('Pelvis')),chest=loc(p.chest),hand=loc(p.palm)
      assert(Math.abs(p.root.position.y-ground(p.root.position.x,p.root.position.z))<1e-4)
      row.minRise=Math.min(row.minRise,head.y-hip.y)
      assert(chest.y-hip.y>.245&&head.y-chest.y>.287,`Folded spine ${hour}/${fps}/${t}`)
      const previous=prev[i]
      if(previous){
        row.maxStep=Math.max(row.maxStep,previous.root.distanceTo(p.root.position))
        row.headStep=Math.max(row.headStep,previous.head.distanceTo(head))
        row.handStep=Math.max(row.handStep,previous.hand.distanceTo(hand))
      }
      prev[i]={root:p.root.position.clone(),head,hand}
      const other=pair.people[1-i]
      row.minElbow=Math.min(row.minElbow,loc(p.fore).distanceTo(loc(other.chest)))
      row.minBody=Math.min(row.minBody,chest.distanceTo(loc(other.chest)))
      if(frame%(fps/10)===0&&pair.phase==='kiss'){
        const sole=at('Soles'+(p.female?'F':'M'))
        let low=Infinity
        for(let k=0;k<sole.geometry.attributes.position.count;k++){
          sole.getVertexPosition(k,sample).applyMatrix4(sole.matrixWorld)
          low=Math.min(low,sample.y-ground(sample.x,sample.z))
        }
        row.maxFoot=Math.max(row.maxFoot,low);row.minFoot=Math.min(row.minFoot,low)
      }
    }
    if(pair.phase==='walk'){
      const palm=p=>p.palm.localToWorld(v().set(0,.079,0))
      row.maxGap=Math.max(row.maxGap,palm(a).distanceTo(palm(b)))
      row.contacts++
    }
  }
  rows.push(row)
}
console.table(rows)
writeFileSync(dir+'/contacts.json',JSON.stringify(rows,null,2))
for(const r of rows){
  assert(r.minRise>.56&&r.minBody>.35&&r.maxGap<.036&&r.contacts>50)
  assert(r.maxStep<.08&&r.headStep<.13&&r.minElbow>.154&&r.handStep*r.fps<6)
  assert(r.minFoot>-.015&&r.maxFoot<.026)
}
