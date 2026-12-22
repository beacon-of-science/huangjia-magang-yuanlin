import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {prepareAvatar} from '../../src/actors/avatar/avatar-runtime.js'
import {modelFor} from '../../src/actors/npc/named-actors.js'
import {profiles,routine,stops} from '../../src/narrative/characters/named-profiles.js'

const sui=profiles.find(p=>p.id==='tan-sui'),luo=profiles.find(p=>p.id==='luo-ziyan')
assert.equal(sui.name,'谭穗');assert.match(sui.hello,/阿穗/);assert.match(sui.role,/大四.*毕业册摄影/)
assert.equal(luo.name,'骆子言');assert.match(luo.hello,/阿洛/);assert.match(luo.role,/校园广播剪辑/)
assert.deepEqual([stops.snacks.site,stops.snacks.room],[24,'二楼小吃街'])
assert.deepEqual([stops.voice.site,stops.voice.room],[3,'5F 数字语音室'])

for(const wet of [false,true])for(let minute=0;minute<1440;minute++){
  const h=minute/60
  const camera=h<14||h>=20?null:h>=17?stops.snacks:wet?stops.library:stops.bridge
  const radio=h<15||h>=21?null:h<18||wet?stops.voice:stops.ruyi
  for(const [person,stop,activity] of [[sui,camera,'camera'],[luo,radio,'listen']]){
    const slot=routine(person,h,wet),label=`${person.id} minute=${minute} wet=${wet}`
    assert.equal(slot?.stop??null,stop,label)
    assert.equal(slot?.activity,stop?activity:undefined,label)
  }
}

await prepareAvatar()
for(const [profile,activity,face,gear] of [[sui,'camera','FaceF','GlassesF'],[luo,'listen','FaceM','BudsM']]){
  const person={profile,root:new Group(),range:2,speed:0,phase:0,seed:profiles.indexOf(profile)*.819}
  const model=modelFor(person),at=name=>model.skin.getObjectByName(name)
  const height=()=>at('RPalm').getWorldPosition(new Vector3()).y
  function pose(t){model.update(t,activity,false);person.root.updateMatrixWorld(true)}
  pose(0)
  assert(at(face).visible&&at(gear).visible)
  const skeleton=at(face).skeleton
  assert.equal(skeleton.bones.length,37)
  model.skin.traverseVisible(mesh=>{if(mesh.isSkinnedMesh)assert.equal(mesh.skeleton,skeleton)})
  const idle=height()
  person.greet=true
  let peak=idle
  for(let frame=1;frame<=120;frame++){
    pose(frame/60);peak=Math.max(peak,height())
    if(profile===sui)assert(at('LPalm').getObjectByName('ResidentProp_camera').visible)
  }
  assert(!person.greet&&peak>idle+.35&&Math.abs(height()-idle)<.1,`${profile.id} wave ${idle} / ${peak} / ${height()}`)
}
console.log('Banquet residents passed full dry and rainy days, rig, accessories and wave recovery')
