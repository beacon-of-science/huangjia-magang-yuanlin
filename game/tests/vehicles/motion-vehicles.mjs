import * as T from 'three'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {student,prepareAvatar} from '../../src/actors/player/people.js'
import {playerCar} from '../../src/vehicles/car/player-car.js'
import {boardScooter} from '../../src/vehicles/scooter/board-scooter.js'
import {rowingBoat} from '../../src/vehicles/boat/boat.js'
import {waterLevel} from '../../src/world/map/layout.js'
import {speeds} from '../../src/physics/movement/motion.js'
import {crankAngle} from '../../src/vehicles/bicycle/cycling.js'
import {meshProbe} from '../actors/motion-mesh.mjs'

const out=process.env.MOTION_OUT||'local/test-output/motion-qa',rows=[],errors=[]
const hash=()=>createHash('sha256').update(readFileSync('src/actors/assets/hero-toon.glb')).digest('hex'),sha256=hash()
await prepareAvatar()
const origin=new T.Matrix4(),orient=new T.Matrix4()
for(const id of ['A','B']){
  const scene=new T.Scene(),actor=student(scene,0xfffbef,0x244357,true),{root}=actor
  const car=playerCar(actor),ride=boardScooter(actor),boat=rowingBoat(scene),at=n=>scene.getObjectByName(n)
  at('Portrait').userData.setGender(id==='B')
  at('Portrait').userData.layer=id==='A'?0:3
  for(const mode of ['bike','scooter','board','car','boat'])for(const fps of [30,60,120]){
    car.hide();ride.hide();root.position.setScalar(0);root.rotation.set(0,0,0)
    actor.animate(0,0,0,false,0,false,false,false,null,{})
    const probe=meshProbe(actor.avatar.model)
    const stats={id,mode,fps,arms:probe.arms,soles:probe.soles,frames:0,penetration:0,contactHeight:0,drift:0,samples:0}
    const speed=speeds[mode].cruise,dt=1/fps
    let distance=0,stroke=0
    for(let i=0;i<fps*3;i++){
      const t=(i+1)*dt,throttle=Number(t<1.64),braking=t>2.26,steer=.66*Math.sin(3.5*t)
      const v=speed*(braking?1-.83*(t-2.26):1)
      distance+=v*dt;root.position.z=-distance;root.rotation.y=.28*Math.sin(t*2)
      const floor=(x,z)=>-.12*z
      if(mode==='bike')root.position.y=floor(0,-distance)
      if(mode==='boat')root.position.y=waterLevel+.074
      if(mode==='boat')stroke+=dt*(.56+1.06*v)
      else if(throttle)stroke+=crankAngle(v*dt)
      actor.animate(t,stroke,v,mode==='bike',0,mode==='boat',false,mode==='car',mode==='bike'?floor:null)
      // Force a world query before the live driver writes this frame's targets.
      if(i%2===0)root.updateMatrixWorld(true)
      if(mode==='car')car.update(t,v,distance,steer,0,braking,{throttle})
      if(mode==='scooter'||mode==='board')ride.update(mode,t,v,distance,steer,0,braking,{throttle})
      if(mode==='boat')boat({boat:true,speed:v,pos:root.position},-root.rotation.y,t,stroke)
      scene.updateMatrixWorld(true);stats.frames++
      const contactBones=['LPalm','RPalm','LAnkle','RAnkle'].map(at)
      const initial=contactBones.map(o=>o.matrixWorld.clone())
      root.updateMatrixWorld(true)
      for(const [k,bone] of contactBones.entries())for(const [j,value] of bone.matrixWorld.elements.entries()){
        assert(Math.abs(value-initial[k].elements[j])<1e-7,`${mode} ${bone.name} changed on a second render`)
      }
      if(mode==='bike'||mode==='scooter')probe.handlebars(stats,root,mode)
      else if(mode==='board'){
        probe.pad(stats,0,at('CruiserDeck').matrixWorld,.129,.31)
        if(t>2.14&&!braking)probe.pad(stats,1,at('CruiserDeck').matrixWorld,.129,.31)
        probe.ground(stats,()=>0)
      }else for(const side of [0,1]){
        const s=side?1:-1
        if(mode==='car'){
          const rim=origin.makeTranslation(s*.173,0,0).multiply(orient.makeRotationZ(-s*Math.PI/2)).premultiply(at('SteeringWheel').matrixWorld)
          probe.grip(stats,side,rim,.017,.067,'rim')
          const pad=origin.makeTranslation(0,0,.012).multiply(orient.makeRotationX(Math.PI/2)).premultiply(at(side?'Accelerator':'BrakePedal').matrixWorld)
          probe.pad(stats,side,pad,.0455,.062)
        }else{
          const oar=origin.makeTranslation(-s*.30,0,0).premultiply(at(side?'RightOar':'LeftOar').matrixWorld)
          probe.grip(stats,side,oar,at(side?'RightOarGrip':'LeftOarGrip').geometry.parameters.radiusTop,.07)
          probe.pad(stats,side,origin.makeTranslation(0,.259,-.67).premultiply(at('RowingBoat').matrixWorld),.635,.145)
        }
      }
    }
    if(!(stats.pad<5&&stats.penetration<2&&stats.shoes>=fps*3))errors.push(`${id}/${mode}/${fps} sole`)
    if(mode!=='board'&&!(stats.grips===fps*6&&stats.digits<5&&stats.palm<5))errors.push(`${id}/${mode}/${fps} hand`)
    rows.push(stats)
  }
}
mkdirSync(out,{recursive:true});assert.equal(sha256,hash())
writeFileSync(out+'/vehicle-mesh.json',JSON.stringify({sha256,unit:'mm',rows,errors},null,2))
console.table(rows.filter(r=>r.fps===120).map(r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['frames','fps','soles','samples','contactHeight','drift','shoes'].includes(k)).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(3):v]))))
assert.deepEqual(errors,[])
