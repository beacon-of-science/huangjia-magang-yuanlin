import {Scene,Matrix4,Vector3,Quaternion} from 'three'
import {wildlife} from '../../src/actors/animals/wildlife.js'
import {wet,onLakeSteps} from '../../src/world/map/layout.js'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const out=new URL('../../local/renders/actors/herd/',import.meta.url)
await mkdir(out,{recursive:true})
const scene=new Scene(),update=wildlife(scene),group=scene.getObjectByName('CampusWildlife')
const matrix=new Matrix4(),pos=new Vector3(),scale=new Vector3(),q=new Quaternion()
const batch=name=>group.getObjectByName(name)
const at=(name,i=0)=>{
  batch(name).getMatrixAt(i,matrix)
  matrix.decompose(pos,q,scale)
  return pos
}
let frame=0
const state={pos:{x:8,z:-34},quality:2}
function step(){
  update(frame++/60,1/60,state)
  for(const mesh of group.children){
    assert(mesh.count<=mesh.instanceMatrix.count)
    assert(mesh.instanceMatrix.array.every(Number.isFinite),mesh.name)
  }
}
step()
const report={}
const roost=at('Sparrow').clone()
let height=0,distance=0
for(let i=0;i<90;i++){
  step()
  height=Math.max(height,at('Sparrow').y)
  distance=Math.max(distance,Math.hypot(pos.x-roost.x,pos.z-roost.z))
}
assert(height>1&&distance>2,'Sparrow did not flee')
report.sparrow={height,distance}
state.pos={x:14,z:-34}
let landed=false
for(let i=0;i<245;i++){
  step()
  if(at('Sparrow').y<.01)landed=true
}
assert(landed)
report.sparrow.landed=true
state.pos={x:51,z:-455}
let held=0,hover=0,travel=0,checks=0
const prev=new Vector3()
for(let i=0;i<720;i++){
  step()
  for(let j=0;j<batch('Fish').count;j++){
    const {x,z}=at('Fish',j)
    assert(wet(x,z)&&!onLakeSteps(x,z,.19),`Fish on shore at ${x},${z}`)
    const base=q.clone()
    at('FishPeduncle',j)
    const mid=q.clone()
    at('FishTail',j)
    if(base.angleTo(mid)>.05&&mid.angleTo(q)>.12)checks++
  }
  // The last dragonfly belongs to the group beyond the player's startle radius.
  at('Dragonfly',batch('Dragonfly').count-1)
  const d=Math.hypot(prev.x-pos.x,prev.z-pos.z)
  held=d<.00001?held+1:0
  if(i)travel+=d
  hover=Math.max(hover,held)
  prev.copy(pos)
}
assert(checks>1000&&hover>12&&travel>2)
report.fish={waterChecks:batch('Fish').count*720,articulated:checks}
report.dragonfly={maxHoverSeconds:hover/60,travel}
state.rain=.9;step()
assert(!batch('Dragonfly').visible&&!batch('Butterfly').visible)
state.rain=0;state.night=1;step()
assert(!batch('Sparrow').visible&&!batch('Butterfly').visible)
state.inside=true;step()
assert(group.children.every(m=>!m.visible))
report.weatherAndCulling=true
console.log(report)
await writeFile(new URL('wild-checks.json',out),JSON.stringify(report,null,2))
