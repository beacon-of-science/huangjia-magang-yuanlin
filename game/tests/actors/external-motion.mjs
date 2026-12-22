// Run from the project root. --fixture checks the local StudentM round trip only.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {AnimationMixer,Group,LoopRepeat,Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clipInventory,reviewedSource} from '../../tools/animation/clip-inventory.mjs'
import {clipPlayer} from '../../src/actors/animation/clip-player.js'
import {footwork,gaitPhase} from '../../src/actors/animation/avatar-gait.js'
import {gaitSpeeds} from '../../src/physics/movement/motion.js'

const fixture=process.argv[2]==='--fixture'
assert.equal(process.argv.length,fixture?3:2,'Usage: node tests/actors/external-motion.mjs [--fixture]')
const dir='../local/mixamo/converted'+(fixture?'/non-mixamo':'')
const names=['Idle','Walk','Run'],sides=['L','R']
const joints=['Pelvis','Spine','Chest','Neck','Skull',...sides.flatMap(side=>
  ['Clavicle','Arm','Forearm','Palm','Thigh','Shin','Ankle','Toe'].map(part=>side+part))]
// Keep the original body RMS independent of the ten single-segment fingers.
const digits=sides.flatMap(side=>Array.from({length:5},(_,i)=>`${side}Digit${i}`))
const fingerTracks=new Set(digits.map(name=>name+'.quaternion'))
const importedTracks=new Set(['Pelvis.position',...joints.map(name=>name+'.quaternion'),...(fixture?[]:fingerTracks)])
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const labels=items=>items.map(x=>x.name).sort()
const degrees=180/Math.PI
const round=n=>Number(n.toFixed(5))
const loader=new GLTFLoader().register(()=>({name:'NoTextures',loadTexture:async()=>null}))

async function load(file){
  const bytes=Buffer.isBuffer(file)?file:readFileSync(file)
  const {scene,animations,parser}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  const clips=new Map(animations.map(c=>[c.name,c]))
  assert.equal(clips.size,animations.length,`Duplicate clip in ${file}`)
  return {scene,clips,doc:parser.json,bin:bytes.subarray(28+bytes.readUInt32LE(12)),bytes:bytes.length,sha256:sha(bytes)}
}

// The packer deduplicates animation streams. Compare the static descriptors and
// the complete binary prefix, including morphs, inverse bind matrices and images.
function staticData({doc,bin}){
  const {animations,accessors,bufferViews,buffers,...scene}=doc
  assert.equal(buffers.length,1)
  const first=Math.min(...animations.flatMap(c=>c.samplers.flatMap(s=>[s.input,s.output])))
  const view=accessors[first].bufferView,end=bufferViews[view].byteOffset
  assert(end>0&&end<=bin.length&&bufferViews.slice(0,view).every(v=>(v.byteOffset??0)+v.byteLength<=end))
  const geometry=scene.meshes.flatMap(m=>m.primitives.flatMap(p=>[
    p.indices,...Object.values(p.attributes),...(p.targets??[]).flatMap(t=>Object.values(t))]))
  assert([...geometry,...scene.skins.map(s=>s.inverseBindMatrices)].every(i=>i==null||i<first))
  assert(scene.images.every(i=>i.bufferView<view))
  const fixed=accessors.slice(0,first)
  assert(fixed.every(a=>[a,a.sparse?.indices,a.sparse?.values].every(v=>v?.bufferView==null||v.bufferView<view)))
  return {scene,accessors:fixed,views:bufferViews.slice(0,view),bytes:end,sha256:sha(bin.subarray(0,end))}
}

const packing=json(`${dir}/packing.json`),register=fixture?null:json('../local/mixamo/source-register.json')
const sourceFile='src/actors/assets/hero-toon.glb'
const installed=readFileSync(sourceFile)
const reference=sha(installed)===packing.base?installed:execFileSync('git',[
  '--no-replace-objects','cat-file','blob','4f657d0efc5264d97c1906f1e1b5f6b43028e3dc:'+sourceFile],{maxBuffer:64000000,windowsHide:true})
const base=await load(reference),hero=await load(`${dir}/hero-toon.glb`)
assert.equal(packing.source,fixture?'NON-MIXAMO fixture':'retargeted FBX')
assert.equal(packing.base,base.sha256,'Candidate was built for another student GLB')
assert.equal(packing.sha256,hero.sha256,'Candidate differs from packing.json')
assert.equal(packing.bytes,hero.bytes)
assert.notEqual(hero.sha256,base.sha256,'Candidate is identical to the baseline')
for(const list of [packing.inventory,packing.changes])assert.deepEqual(labels(list),[...names].sort())
assert.equal(new Set(packing.inventory.map(item=>item.source.sha256)).size,3)
const fixed=staticData(base)
assert.deepEqual(staticData(hero),fixed,'Student mesh, skeleton, texture or scene changed')
assert.equal(base.clips.size,34)
assert.deepEqual([...hero.clips.keys()],[...base.clips.keys()])

function source(relative,expected){
  const hash=sha(readFileSync('../local/mixamo/'+relative))
  assert.equal(hash,expected,relative)
  if(!fixture)return reviewedSource(register,relative,hash)
}

// Origin markers live on the individual baked animations. Bind them to the
// input files and then compare every imported track with the merged clip.
async function bake(name){
  const asset=await load(`${dir}/${name}.glb`),record=json(`${dir}/${name}.json`)
  const clip=asset.clips.get(name),extras=asset.doc.animations[0].extras
  assert(asset.clips.size===1&&clip?.validate()&&extras,`Missing ${name} bake or source markers`)
  assert.equal(extras.origin,fixture?'NON-MIXAMO: StudentM exercise':'User-supplied FBX')
  assert.equal(extras.targetSha256,base.sha256)
  assert.equal(record.sha256,asset.sha256)
  const mapped=Object.values(record.mapping)
  // Fingers may be derived separately from the direct body mapping.
  const expectedMapping=fixture||mapped.length===joints.length?joints:[...joints,...digits]
  assert.deepEqual(mapped.sort(),[...expectedMapping].sort(),name+' joint mapping')
  const motion=source(`${fixture?'non-mixamo':'animations'}/${name}.fbx`,extras.sourceSha256)
  const reference=source(`${fixture?'non-mixamo':'characters'}/TPose.fbx`,extras.referenceSha256)
  const item=clipInventory(name,extras,record,clip.duration,motion,reference)
  const entry=packing.inventory.find(x=>x.name===name)
  assert.equal(entry.clipSha256,asset.sha256,`${name} bake changed since packing`)
  assert.deepEqual(entry,item)
  const change=packing.changes.find(x=>x.name===name)
  assert.equal(change.changed,fixture?22:32,`${name} ${packing.source} imported tracks`)
  assert.deepEqual(change,{name,changed:importedTracks.size,duration:clip.duration,source:asset.sha256})
  return clip
}

function compareTracks(actual,original,baked){
  const {name,duration,tracks}=actual
  assert(actual.validate()&&duration>0,name)
  assert.equal(duration,(baked??original).duration,name)
  assert.deepEqual(labels(tracks),labels(original.tracks),name)
  assert.equal(new Set(labels(tracks)).size,tracks.length,name)
  if(baked){
    assert.deepEqual(labels(baked.tracks),labels(tracks),name)
    assert.equal(tracks.filter(t=>importedTracks.has(t.name)).length,importedTracks.size,name)
    assert.equal(tracks.filter(t=>fingerTracks.has(t.name)).length,10,name+' finger tracks')
  }
  for(const t of tracks){
    const imported=baked&&importedTracks.has(t.name)
    const ref=(imported?baked:original).tracks.find(x=>x.name===t.name)
    const id=`${name} ${t.name}`
    assert.equal(t.ValueTypeName,ref.ValueTypeName,id)
    assert.equal(t.getInterpolation(),ref.getInterpolation(),id)
    assert.deepEqual(t.values,ref.values,id+' values')
    // Hair, Pack and Hem retain the student curves. The fixture also retains all fingers.
    const times=baked&&!imported?ref.times.map(x=>x*(duration/original.duration)):ref.times
    assert.deepEqual(t.times,times,id+' times')
    if(!baked)continue
    if(fingerTracks.has(t.name)){
      assert.equal(t.ValueTypeName,'quaternion',id)
      assert.equal(t.getValueSize(),4,id)
      if(imported)assert.deepEqual(t.times,baked.tracks.find(x=>x.name==='Pelvis.position').times,id+' bake cadence')
    }
    assert(t.times[0]===0&&Math.abs(t.times.at(-1)-duration)<1e-5,id)
    assert(t.times.every((v,i)=>Number.isFinite(v)&&(!i||v>t.times[i-1]))&&t.values.every(Number.isFinite),id)
    const w=t.getValueSize(),v=t.values
    if(w===4){
      const q=i=>new Quaternion().fromArray(v,i).normalize()
      assert(q(0).angleTo(q(v.length-w))<1e-5,id+' open loop')
      for(let i=0;i<v.length;i+=w){
        assert(Math.abs(Math.hypot(...v.subarray(i,i+w))-1)<1e-5,id+' invalid quaternion')
        if(i)assert(q(i).angleTo(q(i-w))<Math.PI/2,id+' rotation jump')
      }
    }else{
      assert.equal(t.name,'Pelvis.position')
      assert(new Vector3().fromArray(v).distanceTo(new Vector3().fromArray(v,v.length-w))<1e-5,id+' drifting loop')
    }
  }
}

for(const [name,clip] of hero.clips){
  compareTracks(clip,base.clips.get(name),names.includes(name)?await bake(name):null)
}

const root=new Group().add(hero.scene)
const bones=asset=>Object.fromEntries(asset.scene.getObjectByName('StudentM').skeleton.bones.map(b=>[b.name,b]))
const rig=bones(hero),owned=bones(base)
const pos=name=>new Vector3().setFromMatrixPosition(rig[name].matrixWorld)
for(const digit of digits)assert.equal(rig[digit].parent,rig[digit[0]+'Palm'],digit+' parent')
const soles=['SolesM','SolesF'].map(name=>{
  const mesh=hero.scene.getObjectByName(name),{skinIndex,skinWeight}=mesh.geometry.attributes
  const vertices={L:[],R:[]}
  for(let i=0;i<skinIndex.count;i++){
    const bone=mesh.skeleton.bones[skinIndex.getX(i)].name
    assert(/^[LR]Ankle$/.test(bone)&&skinWeight.getX(i)>.999,`${name} sole binding`)
    vertices[bone[0]].push(i)
  }
  return {mesh,vertices}
})

// Measure the deformed shoe vertices in world metres, separately for each foot.
const vertex=new Vector3()
function bottom({mesh,vertices},side){
  let y=Infinity
  for(const i of vertices[side])y=Math.min(y,mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld).y)
  assert(Number.isFinite(y),mesh.name+' '+side)
  return y
}

function playback(name){
  const clip=hero.clips.get(name),original=base.clips.get(name)
  const mixer=new AnimationMixer(hero.scene),reference=new AnimationMixer(base.scene)
  mixer.clipAction(clip).setLoop(LoopRepeat,Infinity).play()
  reference.clipAction(original).setLoop(LoopRepeat,Infinity).play()
  const times=clip.tracks.find(t=>t.name==='Pelvis.position').times
  const steps=2*(times.length-1),moving=name!=='Idle'
  assert(times.every((t,i)=>Math.abs(t-i/30)<1e-5),name+' bake rate')
  const lead=[],swing=[],poses=[],floor=[],keyFloor=[],elbows=[],width=[],tilt=[],ankleGap=[]
  const feet=soles.flatMap(sole=>sides.map(side=>({sole,side,heights:[]})))
  const fingers=digits.map(digit=>({digit,delta2:0,excursion:0,step:0}))
  let rotation2=0,maxStep=0,repeatError=0,loops=0
  mixer.addEventListener('loop',()=>loops++)
  // Advance both mixers at identical normalized phases, including half-frames
  // and two wraps. Raw endpoints were checked before LoopRepeat could wrap them.
  for(let i=0;i<=steps*2+1;i++){
    mixer.update(i?clip.duration/steps:0)
    reference.update(i?original.duration/steps:0)
    root.updateMatrixWorld(true)
    // Compare rotations local to the palm. Wrist swing and quaternion sign
    // changes must not count as finger motion, including at the loop seam.
    for(const f of fingers){
      const q=rig[f.digit].quaternion.clone().normalize()
      f.start??=q
      if(f.last)f.step=Math.max(f.step,q.angleTo(f.last))
      f.last=q
      if(i<steps){
        f.delta2+=q.angleTo(owned[f.digit].quaternion.clone().normalize())**2
        f.excursion=Math.max(f.excursion,q.angleTo(f.start))
      }
    }
    const pose=joints.map(pos)
    if(i)for(const [k,p] of pose.entries())maxStep=Math.max(maxStep,p.distanceTo(poses[i-1][k]))
    poses.push(pose)
    if(i>=steps){
      for(const [k,p] of pose.entries())repeatError=Math.max(repeatError,p.distanceTo(poses[i-steps][k]))
      continue
    }
    for(const joint of joints){
      const angle=rig[joint].quaternion.clone().normalize().angleTo(owned[joint].quaternion.clone().normalize())
      rotation2+=angle**2
    }
    const pelvis=pos('Pelvis'),left=pos('LArm'),right=pos('RArm'),id=`${name} sample ${i}`
    assert(Math.hypot(pelvis.x,pelvis.z)<.15&&pelvis.y>.55&&pelvis.y<1.2,id+' in-place root')
    width.push(right.x-left.x)
    tilt.push(Math.abs(left.y-right.y))
    const l=pos('LAnkle'),r=pos('RAnkle')
    ankleGap.push(l.distanceTo(r))
    assert(r.x>l.x&&ankleGap[i]>.12,id+' crossed or overlapping ankles')
    lead.push(l.z-r.z)
    swing.push(pos('LPalm').z-pos('RPalm').z)
    for(const side of sides){
      const arm=pos(side+'Arm'),elbow=pos(side+'Forearm'),hand=pos(side+'Palm')
      const sign=side==='L'?-1:1
      assert((elbow.x-pelvis.x)*sign>.18&&(hand.x-pelvis.x)*sign>.08,id+' '+side+' arm clearance')
      assert(arm.y>elbow.y&&arm.y>hand.y,id+' '+side+' arm elevation')
      elbows.push(arm.sub(elbow).angleTo(hand.sub(elbow))*degrees)
    }
    for(const foot of feet)foot.heights.push(bottom(foot.sole,foot.side))
    for(const sole of soles){
      const support=Math.min(...feet.filter(f=>f.sole===sole).map(f=>f.heights[i]))
      floor.push(support)
      if(i%2===0){
        keyFloor.push(support)
        assert(support>=-.001&&support<=(name==='Run'?.15:.001),`${id} ${sole.mesh.name} ground ${support}`)
      }
    }
  }
  mixer.stopAllAction();reference.stopAllAction()
  const rmsDeg=Math.sqrt(rotation2/(steps*joints.length))*degrees
  // The exercise can reproduce the original. Real inputs must change the pose,
  // even if the only apparent file differences are key count or quaternion sign.
  if(!fixture)assert(rmsDeg>3,`${name} only ${rmsDeg} degrees RMS from student action`)
  assert(loops>=2&&repeatError<1e-5&&maxStep<.15,`${name} loops ${loops}, repeat ${repeatError}, step ${maxStep}`)
  assert(Math.max(...tilt)<(moving?.08:.005)&&Math.min(...width)>.30,name+' shoulder alignment')
  assert(Math.min(...elbows)>40&&Math.max(...elbows)<179,name+' elbow range')
  assert(Math.min(...floor)>-.012&&(name==='Run'||Math.max(...floor)<.015),name+' subframe ground error')
  const stanceTravel=[]
  for(const {sole,side,heights} of feet){
    assert(Math.min(...heights)<.001,`${name} ${sole.mesh.name} ${side} never lands`)
    const lift=Math.max(...heights)
    assert(moving?lift>.025:lift<.005,`${name} ${side} lift ${lift} m`)
    // Reversing a clip can preserve the two lead poses. During contact the
    // supporting ankle must travel toward +Z to oppose forward (-Z) motion.
    const ankle=joints.indexOf(side+'Ankle')
    let travel=0
    for(let i=0;i<steps;i++){
      if(heights[i]<.005&&heights[(i+1)%steps]<.005)travel+=poses[i+1][ankle].z-poses[i][ankle].z
    }
    if(moving)assert(travel>.15,`${name} ${side} stance travel ${travel} m`)
    stanceTravel.push(travel)
  }
  const range=a=>[round(Math.min(...a)),round(Math.max(...a))]
  const digitRms=fingers.map(({digit,delta2})=>{
    const delta=Math.sqrt(delta2/steps)
    assert(fixture?delta<1e-5:delta>1e-4,`${name} ${digit} student RMS ${delta*degrees} deg`)
    return delta*degrees
  })
  const metrics={name,seconds:round(clip.duration),rmsDeg:round(rmsDeg),loops,repeatErrorM:round(repeatError),
    fingerRmsDeg:range(digitRms),fingerExcursionDeg:range(fingers.map(f=>f.excursion*degrees)),
    maxFingerStepDeg:round(Math.max(...fingers.map(f=>f.step))*degrees),
    maxStepM:round(maxStep),shoulderWidthM:range(width),maxShoulderGapM:round(Math.max(...tilt)),elbowDeg:range(elbows),
    minAnkleGapM:round(Math.min(...ankleGap)),keyFloorM:range(keyFloor),floorM:range(floor),
    maxLiftM:sides.map(side=>round(Math.max(...feet.filter(f=>f.side===side).flatMap(f=>f.heights))))}
  if(moving){
    // Forward is -Z. The right foot leads at phase zero and moves back in
    // model space during stance. The opposite arm should swing forward.
    const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
    const opposition=dot(lead,swing)/Math.sqrt(dot(lead,lead)*dot(swing,swing))
    assert(lead[0]>.1&&lead[steps/2]<-.1&&lead[Math.round(steps/4)]<lead[0]-.2,name+' reversed gait')
    assert(opposition<-.5&&Math.max(...swing)-Math.min(...swing)>.3,name+' arm swing')
    assert.equal(Math.max(...keyFloor)>.005,name==='Run',name+' flight')
    Object.assign(metrics,{rightLeadM:[round(lead[0]),round(lead[steps/2])],stanceTravelM:range(stanceTravel),armLegCosine:round(opposition)})
  }else assert(Math.max(...lead.map(Math.abs))<.08,'Idle stepping')
  return metrics
}

const clips=names.map(playback)

// Stress the three tracks directly with the game's phase-driven player. Raw
// cross-fades can sink into the floor. Test the game's flat-ground IK separately.
function transitions(){
  const player=clipPlayer(hero.scene,[...hero.clips.values()])
  const ik=footwork(root,name=>rig[name]),speed={Idle:0,Walk:gaitSpeeds.walk,Run:gaitSpeeds.run}
  const probes=['LArm',...digits].map(joint=>({joint,error:0,curves:new Map(names.map(name=>{
    const track=hero.clips.get(name).tracks.find(t=>t.name===joint+'.quaternion')
    return [name,track.createInterpolant()]
  }))}))
  const path=['Idle','Walk','Run','Walk','Idle'],dt=1/60
  const saved=joints.map(name=>[rig[name],new Quaternion()])
  let prior,frames=0,phase=0,clock=0,maxJump=0,minRaw=0,minIK=0,maxContact=0,contacts=0
  function frame(from,to,w){
    const v=speed[from]*(1-w)+speed[to]*w
    const move=(from==='Idle'?0:1)*(1-w)+(to==='Idle'?0:1)*w
    clock+=dt;root.position.z-=v*dt;phase+=gaitPhase(v*dt,v)
    const u=name=>name==='Idle'?clock/hero.clips.get(name).duration%1:phase/(2*Math.PI)%1
    player.begin()
    player.sample(from,1-w,u(from));player.sample(to,w,u(to))
    player.mixer.update(0)
    root.updateMatrixWorld(true)
    for(const probe of probes){
      const q=name=>new Quaternion().fromArray(probe.curves.get(name).evaluate(u(name)*hero.clips.get(name).duration)).normalize()
      const expected=q(from).slerp(q(to),w)
      probe.error=Math.max(probe.error,expected.angleTo(rig[probe.joint].quaternion.clone().normalize()))
    }
    const pose=['LPalm','RPalm','LAnkle','RAnkle'].map(k=>pos(k).sub(root.position))
    if(prior)for(const [i,p] of pose.entries())maxJump=Math.max(maxJump,p.distanceTo(prior[i]))
    prior=pose;frames++
    for(const sole of soles)for(const side of sides)minRaw=Math.min(minRaw,bottom(sole,side))
    const pelvis=rig.Pelvis.position.clone()
    for(const [bone,rotation] of saved)rotation.copy(bone.quaternion)
    ik.update(phase,v,1,move,null,false,1,0,dt,0)
    root.updateMatrixWorld(true)
    for(const sole of soles)for(const [i,side] of sides.entries()){
      const height=bottom(sole,side)
      minIK=Math.min(minIK,height)
      if(!move||ik.feet[i].planted){
        maxContact=Math.max(maxContact,Math.abs(height))
        if(move)contacts++
      }
    }
    // Restore the uncorrected pose just as avatar-runtime does before mixing.
    rig.Pelvis.position.copy(pelvis)
    for(const [bone,rotation] of saved)bone.quaternion.copy(rotation)
  }
  for(let i=0;i<Math.round(hero.clips.get('Idle').duration/dt);i++)frame('Idle','Walk',0)
  for(let k=1;k<path.length;k++)for(let i=1;i<=60;i++)frame(path[k-1],path[k],i/60)
  player.mixer.stopAllAction()
  for(const {joint,error} of probes)assert(error<1e-4,`${joint} blend error ${error} rad`)
  assert(maxJump<.15,`Joint jump ${maxJump} m`)
  assert(contacts>20&&minIK>-.002&&maxContact<.002,`IK contacts ${contacts}, minimum ${minIK} m, error ${maxContact} m`)
  return {path,frames,maxArmErrorDeg:round(probes[0].error*degrees),maxStepM:round(maxJump),
    maxFingerErrorDeg:round(Math.max(...probes.slice(1).map(p=>p.error))*degrees),
    rawMinM:round(minRaw),ikMinM:round(minIK),plantedSamples:contacts,maxContactErrorM:round(maxContact)}
}

console.log(JSON.stringify({mode:packing.source,candidate:hero.sha256,base:base.sha256,meshes:hero.doc.meshes.length,
  staticBytes:fixed.bytes,unchangedClips:hero.clips.size-names.length,importedTracks:importedTracks.size*names.length,
  importedFingerTracks:fixture?0:fingerTracks.size*names.length,
  clips,blend:transitions()},null,2))
