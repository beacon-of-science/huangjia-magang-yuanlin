// Run from the project root with the local authoring assets and Blender available.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clipInventory,reviewedSource} from '../../tools/animation/clip-inventory.mjs'
import {blendData,clearEditorPaths} from '../../tools/validation/portable-blend.mjs'

const home='../local/mixamo/',converted=home+'converted/',hero='src/actors/assets/hero-toon.glb'
const out='local/test-output/semester'
assert(process.argv.slice(2).every(a=>['--waist','--pairs'].includes(a)),'Usage: node tests/actors/semester-motion.mjs [--waist] [--pairs]')
const json=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const digest=file=>sha(readFileSync(file))
const register=json(home+'source-register.json'),takes=json('tools/animation/semester-takes.json')
// Byte-identical local export of external-motion.mjs's fixed Student baseline.
const baseline={commit:'4f657d0efc5264d97c1906f1e1b5f6b43028e3dc',path:'../local/exports/student-actions/hero-toon.glb',
  sha256:'120bea65322f1a64554590faf8b178b8b5399c7cd7c31334b4fb82a10d45899c'}
assert.equal(digest(baseline.path),baseline.sha256,'Restore the historical 34-clip Student export')
const sides=['L','R'],digits=sides.flatMap(s=>Array.from({length:5},(_,i)=>s+'Digit'+i))
const body=['Pelvis','Spine','Chest','Neck','Skull',...sides.flatMap(s=>
  ['Clavicle','Arm','Forearm','Palm','Thigh','Shin','Ankle','Toe'].map(n=>s+n))]
const imported=new Set(['Pelvis.position',...[...body,...digits].map(n=>n+'.quaternion')])
const secondary=['Hair','Hem','Pack'].map(n=>n+'.quaternion')
const expected=[...imported,...secondary].sort()
const stageDefinitions=[
  {dir:'',names:['Idle','Run','Walk'],character:'X Bot',reference:'TPose',count:34},
  {dir:'campus/',names:['Tread','Wave'],character:'Megan',reference:'Megan',count:35},
  {dir:'semester/',names:Object.keys(takes),character:'X Bot',reference:'TPose',count:43}
]
const files=new Map(),used=new Map(),stages=[],projects=[]
function source(relative){
  const bytes=readFileSync(home+relative),hash=sha(bytes),entry=reviewedSource(register,relative,hash)
  assert.equal(bytes.toString('ascii',0,18),'Kaydara FBX Binary',relative)
  assert.equal(bytes.readUInt32LE(23),7700,relative)
  assert.equal(register.assets[hash].bytes,bytes.length,relative)
  return {entry,bytes:bytes.length,relative}
}
for(const file of readdirSync(home+'animations',{recursive:true}).sort()){
  if(!/\.fbx$/i.test(file))continue
  const relative='animations/'+file.replaceAll('\\','/')
  files.set(relative,source(relative))
}
assert.equal(files.size,33)
assert.equal(new Set([...files.values()].map(f=>f.entry.sha256)).size,33,'Duplicate FBX contents')
const registered=Object.values(register.assets).flatMap(x=>x.paths).filter(p=>/^animations\/.+\.fbx$/i.test(p))
assert.deepEqual(registered.sort(),[...files.keys()].sort(),'FBX registry differs from disk')

const loader=new GLTFLoader().register(()=>({name:'SkipImageDecoding',loadTexture:async()=>null}))
async function load(file){
  const bytes=readFileSync(file)
  assert.equal(bytes.toString('ascii',0,4),'glTF',file)
  assert.equal(bytes.readUInt32LE(8),bytes.length,file)
  const {parser,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  const clips=new Map(animations.map(c=>[c.name,c]))
  assert.equal(clips.size,animations.length,file+' duplicate clips')
  for(const clip of animations){
    assert(clip.duration>0&&clip.validate(),file+' '+clip.name)
    assert.deepEqual(clip.tracks.map(t=>t.name).sort(),expected,file+' '+clip.name)
  }
  return {file,clips,doc:parser.json,bytes:bytes.length,sha256:sha(bytes),bin:bytes.subarray(28+bytes.readUInt32LE(12))}
}

// Geometry, morph deltas, weights, inverse binds and the embedded PNGs precede
// the first sampler. Check their descriptors too, including the scene graph.
function staticData({doc,bin}){
  const {animations,accessors,bufferViews,buffers,...scene}=doc
  assert.equal(buffers.length,1)
  const first=Math.min(...animations.flatMap(c=>c.samplers.flatMap(s=>[s.input,s.output])))
  const view=accessors[first].bufferView,end=bufferViews[view].byteOffset
  const fixed=accessors.slice(0,first),views=bufferViews.slice(0,view)
  assert(end>0&&end<=bin.length&&views.every(v=>v.buffer===0&&(v.byteOffset??0)+v.byteLength<=end))
  assert(fixed.every(a=>[a,a.sparse?.indices,a.sparse?.values].every(v=>v?.bufferView==null||v.bufferView<view)))
  const refs=scene.meshes.flatMap(m=>m.primitives.flatMap(p=>[p.indices,...Object.values(p.attributes),...(p.targets??[]).flatMap(Object.values)]))
  assert([...refs,...scene.skins.map(s=>s.inverseBindMatrices)].every(i=>i==null||i<first))
  assert(scene.images.every(i=>i.bufferView<view))
  return {scene,accessors:fixed,views,bytes:end,sha256:sha(bin.subarray(0,end))}
}

function verifyClip(clip,original,baked,loop){
  const duration=clip.duration
  assert.equal(duration,(baked??original).duration,clip.name)
  const byName=c=>new Map(c.tracks.map(t=>[t.name,t]))
  const old=byName(original),fresh=baked&&byName(baked)
  let count=0,fingers=0
  for(const t of clip.tracks){
    const id=clip.name+' '+t.name,use=fresh&&imported.has(t.name),ref=(use?fresh:old).get(t.name)
    assert.equal(t.getInterpolation(),ref.getInterpolation(),id)
    assert.equal(t.ValueTypeName,ref.ValueTypeName,id)
    assert.deepEqual(t.values,ref.values,id+' values')
    const times=baked&&!use?ref.times.map(x=>x*(duration/original.duration)):ref.times
    assert.deepEqual(t.times,times,id+' times')
    assert(t.times.every((x,i)=>Number.isFinite(x)&&(!i||x>t.times[i-1]))&&t.values.every(Number.isFinite),id)
    if(!use)continue
    count++
    if(/^[LR]Digit[0-4]\.quaternion$/.test(t.name))fingers++
    assert.deepEqual(t.times,fresh.get('Pelvis.position').times,id+' bake timebase')
    assert(t.times.every((t,i)=>Math.abs(t-i/30)<1e-5)&&Math.abs(t.times.at(-1)-duration)<1e-5,id)
    const width=t.getValueSize(),v=t.values
    assert.equal(width,t.name==='Pelvis.position'?3:4,id)
    if(width===4)for(let i=0;i<v.length;i+=4)assert(Math.abs(Math.hypot(...v.subarray(i,i+4))-1)<.001,id)
    if(loop){
      const sign=width===4&&v.subarray(0,4).reduce((sum,x,i)=>sum+x*v[v.length-4+i],0)<0?-1:1
      for(let i=0;i<width;i++)assert(Math.abs(v[i]-sign*v[v.length-width+i])<.001,id+' open loop')
    }
  }
  if(baked){assert.equal(count,32);assert.equal(fingers,10)}
  return {importedTracks:count,fingerTracks:fingers}
}

let previous=await load(baseline.path)
const fixed=staticData(previous),originalNames=[...previous.clips.keys()]
assert.equal(originalNames.length,34)
for(const stage of stageDefinitions){
  const dir=converted+stage.dir,pack=json(dir+'packing.json'),next=await load(dir+'hero-toon.glb')
  assert.equal(pack.source,'retargeted FBX');assert.equal(pack.base,previous.sha256)
  assert.equal(pack.bytes,next.bytes);assert.equal(pack.sha256,next.sha256)
  assert.equal(next.clips.size,stage.count)
  assert.deepEqual(staticData(next),fixed,dir+' static payload changed')
  for(const list of [pack.changes,pack.inventory])assert.deepEqual(list.map(c=>c.name).sort(),[...stage.names].sort())
  const added=stage.names.filter(name=>!previous.clips.has(name))
  assert.deepEqual([...next.clips.keys()],[...previous.clips.keys(),...added])
  const reference=source(`characters/${stage.reference}.fbx`)
  assert.equal(reference.entry.character,stage.character)
  for(const [name,clip] of next.clips){
    if(!stage.names.includes(name)){
      verifyClip(clip,previous.clips.get(name));continue
    }
    const take=takes[name],base=take?.base??(name==='Wave'?'Idle':name)
    const file=take?.file??({Tread:'Treading Water',Wave:'Waving Gesture'}[name]??name)
    const fbx=files.get('animations/'+file+'.fbx')
    assert(fbx&&!used.has(fbx.relative),name+' missing or repeated FBX')
    assert.equal(fbx.entry.character,stage.character,name)
    const bake=await load(dir+name+'.glb'),record=json(dir+name+'.json'),blend=dir+name+'.blend'
    assert.equal(bake.clips.size,1);assert(bake.clips.has(name));assert(!bake.doc.meshes?.length)
    const extras=bake.doc.animations[0].extras
    assert.equal(extras.origin,'User-supplied FBX');assert.equal(extras.targetSha256,previous.sha256)
    assert.equal(extras.fingerChains,10);assert.equal(record.fingerChains,10)
    assert.equal(record.bytes,bake.bytes);assert.equal(record.sha256,bake.sha256)
    assert.deepEqual(Object.values(record.mapping).sort(),[...body].sort())
    assert.deepEqual(Object.keys(record.fingerMapping).sort(),digits)
    for(const digit of digits){
      const hand=digit[0]==='L'?'Left':'Right',finger=['Index','Middle','Ring','Pinky','Thumb'][+digit.at(-1)]
      assert.deepEqual(record.fingerMapping[digit].map(k=>k.split(':').at(-1)),[1,2,3].map(k=>hand+'Hand'+finger+k))
    }
    const loop=!take||['gait','seated','talk'].includes(take.mode)
    assert.equal(record.loop??true,loop);assert.equal(record.mode,take?.mode)
    if(take?.range)assert.deepEqual(record.sourceFrames,take.range)
    assert.equal(record.fps,30);assert.equal(record.keys,record.sourceFrames[1]-record.sourceFrames[0]+1)
    assert.equal(record.keys,bake.clips.get(name).tracks.find(t=>t.name==='Pelvis.position').times.length)
    const inventory=clipInventory(name,extras,record,clip.duration,fbx.entry,reference.entry)
    assert.deepEqual(pack.inventory.find(i=>i.name===name),inventory,name+' inventory')
    assert.deepEqual(pack.changes.find(c=>c.name===name),{name,changed:32,duration:clip.duration,source:bake.sha256})
    const action=record.blenderAction
    assert.equal(action.file,name+'.blend');assert.equal(action.sha256,digest(blend));assert.equal(action.frames,record.keys)
    assert(record.bindError<1e-4&&action.maxPositionErrorM<1e-4&&action.maxRotationErrorRad<1e-4,name+' conversion drift')
    const checked=verifyClip(clip,previous.clips.get(base),bake.clips.get(name),loop)
    used.set(fbx.relative,{name,base,stage:stage.dir||'root',file:fbx.relative,bytes:fbx.bytes,...inventory,...checked,
      blenderFile:blend,blenderSHA256:action.sha256,keys:record.keys,mode:take?.mode??'loop',markers:extras})
  }
  stages.push({file:dir+'packing.json',packingSHA256:digest(dir+'packing.json'),base:pack.base,sha256:next.sha256,
    bytes:next.bytes,clipCount:next.clips.size,added,replaced:pack.changes.map(r=>r.name),unchanged:stage.count-stage.names.length})
  previous=next
}
assert.equal(used.size,24);assert.equal(new Set([...used.values()].map(c=>c.name)).size,24)
assert(readFileSync(hero).equals(readFileSync(previous.file)),'Installed GLB differs from semester output')
const installed=await load(hero)
assert.equal(installed.sha256,previous.sha256);assert.deepEqual(staticData(installed),fixed)
assert.equal(installed.clips.size,43)
const names=[...installed.clips.keys()],usedClips=[...used.values()]
const unusedFBX=[...files.values()].filter(f=>!used.has(f.relative)).map(f=>({file:f.relative,bytes:f.bytes,...f.entry}))
assert.equal(unusedFBX.length,9)
for(const sex of ['M','F']){
  const filename=`Student${sex}.blend`,path='art/characters/blender/'+filename,staged='../local/exports/semester-actions/'+filename
  const bytes=readFileSync(path),source=readFileSync(staged)
  if(!bytes.equals(source)){
    const expected=blendData(source)
    assert(clearEditorPaths(expected)>0,'Unexpected change to staged file')
    assert(blendData(bytes).equals(expected),path+' differs from staged authoring file beyond path metadata')
  }
  projects.push({path,staged,sha256:sha(bytes),stagedSha256:sha(source),bytes:bytes.length})
}

// Inspect the actual action libraries and both production projects. Compare
// every F-curve path, component, frame, value and interpolation by action name.
const inspect=String.raw`
import bpy,sys,json,hashlib,array,math
from pathlib import Path
from io_scene_fbx import parse_fbx,fbx_utils
meta=json.load(sys.stdin)
def child(obj,key):
    return next(e for e in obj.elems if e.id==key)
def read(path):
    bpy.ops.wm.open_mainfile(filepath=str(Path(path).resolve()),load_ui=False)
def fingerprint(action, item):
    for key in ['origin','sourceSha256','targetSha256','referenceSha256','fingerChains']:
        assert action[key]==item['markers'][key],(action.name,key)
    assert list(action.frame_range)==[0,item['keys']-1]
    assert len(action.slots)==len(action.layers)==len(action.layers[0].strips)==1
    curves=action.layers[0].strips[0].channelbags[0].fcurves
    expected={('pose.bones["'+b+'"].rotation_quaternion',i) for b in meta['joints'] for i in range(4)}
    expected.update(('pose.bones["Pelvis"].location',i) for i in range(3))
    assert len(curves)==len(expected) and {(c.data_path,c.array_index) for c in curves}==expected,action.name
    digest=hashlib.sha256()
    for curve in sorted(curves,key=lambda f:(f.data_path,f.array_index)):
        pts=curve.keyframe_points
        assert not curve.mute and not curve.modifiers and len(pts)==item['keys']
        data=array.array('f',[0.])*(2*len(pts))
        pts.foreach_get('co',data)
        assert all(x==i for i,x in enumerate(data[::2])) and all(map(math.isfinite,data))
        assert all(k.interpolation=='LINEAR' for k in pts)
        digest.update((curve.data_path+str(curve.array_index)).encode());digest.update(data.tobytes())
    return digest.hexdigest()
assert __debug__
library={}
for item in meta['used']:
    name=item['name']
    root,version=parse_fbx.parse('../local/mixamo/'+item['file'])
    settings=child(child(root,b'GlobalSettings'),b'Properties70')
    mode=next(p.props[-1] for p in settings.elems if p.id==b'P' and p.props[0]==b'TimeMode')
    assert version==7700 and mode==6
    objects=child(root,b'Objects').elems
    assert not any(o.id==b'Geometry' for o in objects)
    assert sum(o.id==b'AnimationStack' for o in objects)==1
    keys={round(t*30/fbx_utils.FBX_KTIME_V7) for o in objects if o.id==b'AnimationCurve' for t in child(o,b'KeyTime').props[0]}
    start,end=item['sourceFrames']
    assert 0<=start<end<=max(keys) and keys==set(range(max(keys)+1))
    read(item['blenderFile'])
    assert len(bpy.data.actions)==1 and not bpy.data.objects and not bpy.data.meshes
    action=bpy.data.actions['Student.'+name]
    library[name]={'curveSHA256':fingerprint(action,item),'sourceFrames':len(keys),'curves':139}
for project in meta['projects']:
    read(project['path'])
    assert {a.name for a in bpy.data.actions if a.get('sourceSha256')}==set(library)
    assert set(meta['names']).issubset(set(bpy.data.actions.keys()))
    for item in meta['used']:
        name=item['name']
        assert fingerprint(bpy.data.actions[name],item)==library[name]['curveSHA256'],(project['path'],name)
print('SEMESTER_VERIFIED '+json.dumps({'version':bpy.app.version_string,'actions':library}))
`
const output=execFileSync(process.env.BLENDER||'blender',[
  '--background','--factory-startup','--disable-autoexec','--offline-mode','--python-exit-code','1','--python-expr',inspect],{
  input:JSON.stringify({used:usedClips,projects,names,joints:[...body,...digits,'Hair','Hem','Pack']}),
  encoding:'utf8',windowsHide:true,maxBuffer:4e6})
const blender=JSON.parse(output.split('SEMESTER_VERIFIED ')[1].split('\n')[0])
for(const item of usedClips){
  const n=blender.actions[item.name].sourceFrames
  if(!takes[item.name]?.range)assert.deepEqual(item.sourceFrames,[0,n-1])
  assert.equal(digest(home+item.file),item.source.sha256)
}
for(const p of projects){
  assert.equal(digest(p.path),p.sha256)
  assert.equal(digest(p.staged),p.stagedSha256)
}
assert.equal(digest(hero),installed.sha256)
const report={checkedUTC:new Date().toISOString(),baseline,stages,projects,blender,
  installed:{path:hero,sha256:installed.sha256,bytes:installed.bytes,clipCount:names.length,names},
  staticModel:{bytes:fixed.bytes,sha256:fixed.sha256,meshes:fixed.scene.meshes.length,joints:fixed.scene.skins[0].joints.length,images:fixed.scene.images.length},
  registrySHA256:digest(home+'source-register.json'),animationFBX:files.size,usedCount:used.size,unusedCount:unusedFBX.length,
  importedTracks:used.size*imported.size,fingerTracks:used.size*digits.length,secondary,
  retainedClips:originalNames.filter(n=>!usedClips.some(c=>c.name===n)),usedClips,unusedFBX}
mkdirSync(out,{recursive:true})
writeFileSync(out+'/animation-sources.json',JSON.stringify(report,null,2)+'\n')
console.log('Verified',stages.map(s=>s.clipCount),installed.sha256,report.importedTracks,'tracks including',report.fingerTracks,'digits',projects.length,'Student projects')
console.log('Unused:',unusedFBX.map(f=>f.file))

if(process.argv.length>2)await checkSocial()

async function checkSocial(){
  const T=await import('three')
  const {prepareAvatar,crowdStudent}=await import('../../src/actors/avatar/avatar-runtime.js')
  const {campusSocial}=await import('../../src/actors/npc/campus-social.js')
  const {kit}=await import('../../src/shared/utils/draw.js')
  const {pavilions}=await import('../../src/world/props/landmarks.js')
  const {pavilion}=await import('../../src/world/map/layout.js')
  assert.deepEqual(await prepareAvatar(),names)
  const scene=new T.Scene(),k=kit(scene)
  // Use the same physical bench as campus-social-people.mjs. No raster texture is needed.
  const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
    createLinearGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try{pavilions(k,new T.MeshBasicMaterial())}finally{delete globalThis.document}
  const world=k.finish()
  if(process.argv.includes('--pairs'))await checkPairs(T,()=>campusSocial(scene,world,k.benches).walking)
  if(!process.argv.includes('--waist'))return
  const {walking,seated}=campusSocial(scene,world,k.benches)
  assert(seated.bench?.socialReserved)
  const bvh=String.raw`
import sys,json,base64,numpy as np
from mathutils.bvhtree import BVHTree
def unpack(s,dtype):
    return np.frombuffer(base64.b64decode(s),dtype).reshape(-1,3)
def tree(p,ix):
    return BVHTree.FromPolygons(p.tolist(),ix.tolist(),all_triangles=True)
meshes={}
groups={}
for line in sys.stdin.buffer:
    row=json.loads(line)
    if 'indices' in row:
        meshes[row['name']]=(unpack(row['indices'],'<u4'),np.frombuffer(base64.b64decode(row['heights']),'<f4'))
        continue
    key=row['case']+' / '+row['top']+' / '+row['bottom']
    stats=groups.setdefault(key,dict(frames=0,waistFrames=0,waistPairs=0,allGarmentFrames=0,worstPairs=0,first=None))
    top,bottom=[unpack(s,'<f4') for s in row['points']]
    assert np.isfinite(top).all() and np.isfinite(bottom).all()
    ti,ty=meshes[row['top']]
    bi,by=meshes[row['bottom']]
    hits=tree(top,ti).overlap(tree(bottom,bi))
    if not len(hits):
        stats['frames']+=1
        continue
    a,b=np.asarray(hits).T
    heights=by[bi[b]]
    band=heights.max(axis=1)>=by.max()-.1
    pairs=int(band.sum())
    stats['frames']+=1
    stats['allGarmentFrames']+=1
    stats.setdefault('firstGarmentFrame',row['frame'])
    stats['lastGarmentFrame']=row['frame']
    stats['maxGarmentPairs']=max(stats.get('maxGarmentPairs',0),len(hits))
    for tag,coords in [('upper',ty[ti[a]]),('lower',heights)]:
        span=stats.setdefault(tag+'BindYRangeM',[float(coords.min()),float(coords.max())])
        span[0]=min(span[0],float(coords.min()))
        span[1]=max(span[1],float(coords.max()))
    stats['waistBandStartM']=float(by.max()-.1)
    if pairs:
        stats['waistFrames']+=1
        stats['waistPairs']+=pairs
        if stats['first'] is None:stats['first']=row['frame']
        if pairs>stats['worstPairs']:
            stats['worstPairs']=pairs
            stats['worstFrame']=row['frame']
            stats['worstCenterWorldM']=top[ti[a[band]]].mean(axis=(0,1)).tolist()
print('WAIST_VERIFIED '+json.dumps(groups,allow_nan=False))
`
  const child=spawn(process.env.BLENDER||'blender',[
    '-b','-t','4','--factory-startup','--disable-autoexec','--offline-mode','--python-exit-code','1','--python-expr',bvh],
    {windowsHide:true,stdio:['pipe','pipe','inherit']})
  const closed=once(child,'close'),sent=new Set(),v=new T.Vector3()
  let text='',frames=0
  child.stdout.on('data',chunk=>{text+=chunk})
  const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
  async function send(data){if(!child.stdin.write(JSON.stringify(data)+'\n'))await once(child.stdin,'drain')}
  async function sample(root,tag,frame){
    root.parent?.updateWorldMatrix(true,false)
    root.updateMatrixWorld(true)
    const parts=[]
    root.traverseVisible(m=>{if(m.isSkinnedMesh)parts.push(m)})
    const top=parts.find(m=>/^(Student|Layer\d+)[MF]$/.test(m.name))
    const bottom=parts.find(m=>/^(Jeans|Casual|Shorts|Pleats|Sport)[MF]$/.test(m.name))
    assert(top&&bottom,tag+' must use the close wardrobe')
    const points=[]
    for(const mesh of [top,bottom]){
      const {attributes:{position:p},index}=mesh.geometry
      if(!sent.has(mesh.name)){
        const indices=Uint32Array.from(index.array),heights=Float32Array.from({length:p.count},(_,i)=>p.getY(i))
        await send({name:mesh.name,indices:encode(indices),heights:encode(heights)});sent.add(mesh.name)
      }
      const pos=new Float32Array(p.count*3)
      for(let i=0;i<p.count;i++)mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).toArray(pos,i*3)
      points.push(encode(pos))
    }
    await send({case:tag,frame,top:top.name,bottom:bottom.name,points});frames++
  }
  const hz=30,dt=1/hz
  try{
    for(const female of [false,true])for(const [layer,lower] of [[0,0],[1,2],[2,3]]){
      const resident=crowdStudent()
      scene.add(resident.root)
      for(const [clip,seat,chat,seconds] of [['Seated Idle',true,false,4],['Seated Talk',true,true,7.2],['Talk',false,true,6]]){
        const p={id:4,style:+female,carry:-1,speed:0,posePhase:0,range:2,seat,chat,appearance:{female,face:2,layer,lower,bag:null,accessories:[]}}
        for(let i=0;i<Math.round(hz*seconds);i++){
          resident.update(p,i*dt,0x529ed4,0)
          assert.equal(resident.player.clip,clip)
          await sample(resident.root,clip,i)
        }
      }
      scene.remove(resident.root)
    }
    const observer=new T.Vector3(91,0,-346),player=new T.Vector3(),state={hour:12,raining:true}
    for(let i=0;i<6*hz;i++){
      if(i)observer.copy(walking.people[0].root.position)
      walking.update(i*dt,dt,observer,player,state)
      assert.equal(walking.phase,'umbrella');assert.equal(walking.people.length,2)
      for(const member of walking.people)await sample(member.root,'Shared umbrella',i)
    }
    observer.set(pavilion[0],0,pavilion[1])
    const noon={hour:12,raining:false}
    const phases=new Set()
    for(let i=0;i<10*hz;i++){
      if(i===6*hz)seated.onSit(seated.bench,6)
      seated.update(i*dt,dt,observer,player,noon)
      assert(seated.group.visible,'Missing pavilion couple at noon')
      phases.add(seated.phase);assert.equal(seated.people.length,2)
      for(const member of seated.people)await sample(member.root,'Pavilion '+seated.phase,i)
    }
    assert.deepEqual([...phases],['seated','glance','rising','leaving'])
  }finally{child.stdin.end()}
  const [code]=await closed
  assert.equal(code,0,text.slice(-900))
  const groups=JSON.parse(text.split('WAIST_VERIFIED ')[1].split('\n')[0]),rows=Object.values(groups)
  const sum=key=>rows.reduce((n,r)=>n+r[key],0)
  assert.equal(sum('frames'),frames);assert.equal(digest(hero),installed.sha256)
  const measurements={checkedUTC:new Date().toISOString(),sha256:installed.sha256,pavilionHour:12,hz,frames,waistFrames:sum('waistFrames'),
    waistPairs:sum('waistPairs'),allGarmentFrames:sum('allGarmentFrames'),
    method:'Blender BVH after Three.js skinning. Waist includes triangles reaching the top 100 mm of the lower garment in bind pose. Full garment counts include the waist. Y ranges describe intersecting triangle vertices before posing. Zero-based frames per character. Screen visibility untested.',groups}
  writeFileSync(out+'/animation-waist.json',JSON.stringify(measurements,null,2)+'\n')
  console.log({frames,waistFrames:measurements.waistFrames,allGarmentFrames:measurements.allGarmentFrames})
  assert.equal(measurements.waistFrames,0,'Waistband intersection. See animation-waist.json')
}

// Distinguish the two actors by owner, including when both wear the same mesh.
// The umbrella moves with the pair, but its shaft is separate from the canopy.
async function checkPairs(T,createPair){
  const social='src/actors/npc/campus-social.js',socialSHA256=digest(social)
  const probe=String.raw`
import sys,json,base64,numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
def decode(raw,kind):
    return np.frombuffer(base64.b64decode(raw),kind).reshape(-1,3)
def candidates(xyz,indices,lo,hi):
    # Reject a triangle only if all three vertices are outside the same slab.
    side=np.zeros(len(xyz),dtype=np.uint8)
    for axis in range(3):
        side|=(xyz[:,axis]<lo[axis]).astype(np.uint8)<<(2*axis)
        side|=(xyz[:,axis]>hi[axis]).astype(np.uint8)<<(2*axis+1)
    ids=np.flatnonzero((side[indices[:,0]]&side[indices[:,1]]&side[indices[:,2]])==0)
    if not len(ids):return None,None
    unique,inverse=np.unique(indices[ids].ravel(),return_inverse=True)
    tree=BVHTree.FromPolygons(xyz[unique].tolist(),inverse.reshape(-1,3).tolist(),all_triangles=True)
    return tree,ids
def cuts(a,b):
    # Intersect each edge with the opposing triangular face. Retain a real
    # intersection point rather than the midpoint of two bounding boxes.
    e=b[:,1]-b[:,0];f=b[:,2]-b[:,0];normal=np.cross(e,f)
    dist=((a-b[:,0,None,:])*normal[:,None,:]).sum(axis=2)
    i,k=np.where(dist*np.roll(dist,-1,axis=1)<=0)
    frac=dist[i,k]/(dist[i,k]-dist[i,(k+1)%3]+1e-35)
    p=a[i,k]+frac[:,None]*(a[i,(k+1)%3]-a[i,k])
    n=normal[i];v=p-b[i,0];area=(n*n).sum(axis=1)
    u=(np.cross(v,f[i])*n).sum(axis=1);w=(np.cross(e[i],v)*n).sum(axis=1)
    valid=(area>1e-24)&(u>=-1e-6*area)&(w>=-1e-6*area)&(u+w<=area*1.000001)
    return p[valid],i[valid]
def vertex_gap(a,b):
    tree=KDTree(len(a))
    for i,p in enumerate(a):tree.insert(p,i)
    tree.balance()
    return min(tree.find(p)[2] for p in b)*1000
def update_span(obj,name,value):
    span=obj.setdefault(name,[value,value]);span[0]=min(span[0],value);span[1]=max(span[1],value)
def point_info(key,t,pt):
    owner,name=key.split('/',1)
    local=np.array(r['inverse'][owner]).reshape(4,4).T@np.r_[pt,1.]
    joints=mesh[name]['bones']
    return dict(owner=owner,mesh=name,triangle=int(t),localM=local[:3].round(6).tolist(),
                bones=sorted({joints[j] for j in mesh[name]['ix'][t]}) if joints else [])
mesh={};groups={};checks=[]
for line in sys.stdin.buffer:
    r=json.loads(line)
    if 'indices' in r:
        mesh[r['mesh']]=dict(ix=decode(r['indices'],'<u4'),bones=r['bones']);continue
    xyz={k:decode(v,'<f4') for k,v in r['points'].items()}
    group=groups.setdefault(r['tag'],dict(frames=0,first=r['frame'],contacts={},intersectionFrames=0))
    group['frames']+=1;group['last']=r['frame']
    for name,v in r['metrics'].items():update_span(group,name,round(v,3))
    if r['gap']:
        a,b=r['gap'];gap=vertex_gap(xyz[a],xyz[b])
        update_span(group,'nearestVertexMM',round(gap,3))
        if 'direct' in r:
            checks.append(dict(tag=r['tag'],frame=r['frame'],meshes=[a,b],kdTreeMM=gap,**r['direct'],errorMM=abs(gap-r['direct']['bruteForceMM'])))
    found=False
    for key1,key2,lo,hi in r['pairs']:
        a,b=xyz[key1],xyz[key2]
        ix,iy=[mesh[k.split('/',1)[1]]['ix'] for k in (key1,key2)]
        ta,ia=candidates(a,ix,lo,hi)
        if ta is None:continue
        tb,ib=candidates(b,iy,lo,hi)
        if tb is None:continue
        hits=ta.overlap(tb)
        if not hits:continue
        found=True;name=key1+' vs '+key2
        rec=group['contacts'].setdefault(name,dict(frames=0,first=r['frame'],peakPairs=0))
        rec['frames']+=1;rec['last']=r['frame']
        if len(hits)<=rec['peakPairs']:continue
        x,y=np.array(hits).T;x=ia[x];y=ib[y]
        u=a[ix[x]].astype(float);v=b[iy[y]].astype(float)
        points,ids=cuts(u,v);other,ii=cuts(v,u)
        points=np.concatenate((points,other));ids=np.r_[ids,ii]
        if len(points)==0:continue
        center=points.mean(axis=0);j=np.argmin(np.linalg.norm(points-center,axis=1))
        pt=points[j];index=ids[j];world=pt+np.array(r['origin'])
        rec.update(peakPairs=len(hits),frame=r['frame'],time=r['time'],worldM=world.round(6).tolist(),
                   spanXYZmm=(np.ptp(points,axis=0)*1000).round(2).tolist(),
                   a=point_info(key1,x[index],world),b=point_info(key2,y[index],world))
    group['intersectionFrames']+=int(found)
print('PAIR_REPORT '+json.dumps(dict(groups=groups,checks=checks),allow_nan=False))
`
  const proc=spawn(process.env.BLENDER||'blender',[
    '-b','--factory-startup','--disable-autoexec','--offline-mode','--python-exit-code','1','--python-expr',probe],
    {windowsHide:true,stdio:['pipe','pipe','inherit']})
  const closed=once(proc,'close'),sent=new Set(),v=new T.Vector3()
  let text='',frames=0
  proc.stdout.on('data',chunk=>{text+=chunk})
  const encoded=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
  async function write(row){if(!proc.stdin.write(JSON.stringify(row)+'\n'))await once(proc.stdin,'drain')}
  // For attached skins, the mesh world matrix cancels its inverse bind.
  // Reconstruct world vertices directly from bone matrices, without either
  // mesh matrix, getVertexPosition's skinning step, or the packed float buffer.
  function directDistance(targets,origin){
    let maxWorldErrorMM=0
    const [a,b]=targets.map(({mesh,coords})=>{
      assert.equal(mesh.bindMode,T.AttachedBindMode)
      const {skinIndex,skinWeight}=mesh.geometry.attributes
      const points=new Float64Array(coords.length),rest=new T.Vector3(),world=new T.Vector3()
      const transforms=mesh.skeleton.bones.map((bone,j)=>new T.Matrix4().multiplyMatrices(bone.matrixWorld,mesh.skeleton.boneInverses[j]))
      for(let i=0;i<skinIndex.count;i++){
        T.Mesh.prototype.getVertexPosition.call(mesh,i,rest).applyMatrix4(mesh.bindMatrix)
        world.setScalar(0)
        for(let k=0;k<4;k++){
          const weight=skinWeight.getComponent(i,k)
          if(weight)world.addScaledVector(v.copy(rest).applyMatrix4(transforms[skinIndex.getComponent(i,k)]),weight)
        }
        world.toArray(points,3*i)
        maxWorldErrorMM=Math.max(maxWorldErrorMM,world.distanceTo(v.fromArray(coords,3*i).add(origin))*1000)
      }
      return points
    })
    let d2=Infinity
    for(let i=0;i<a.length;i+=3)for(let j=0;j<b.length;j+=3){
      const dx=a[i]-b[j],dy=a[i+1]-b[j+1],dz=a[i+2]-b[j+2]
      d2=Math.min(d2,dx*dx+dy*dy+dz*dz)
    }
    return {maxWorldErrorMM,bruteForceMM:Math.sqrt(d2)*1000}
  }
  async function inspectPair(pair,tag,frame,time){
    // SkinnedMesh refreshes bindMatrixInverse only through updateMatrixWorld.
    pair.group.parent?.updateWorldMatrix(true,false)
    pair.group.updateMatrixWorld(true)
    const [a,b]=pair.people,origin=a.root.position.clone().lerp(b.root.position,.5)
    const inverse={},items=[],points={},pairs=[],metrics={}
    function add(root,owner,mesh,name=mesh.name,indices=mesh.geometry.index.array){
      inverse[owner]??=root.matrixWorld.clone().invert().toArray()
      const key=owner+'/'+name,{position,skinIndex}=mesh.geometry.attributes
      const coords=new Float32Array(position.count*3),box=new T.Box3()
      for(let i=0;i<position.count;i++){
        mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).sub(origin).toArray(coords,i*3)
      }
      for(const i of indices)box.expandByPoint(v.fromArray(coords,i*3))
      assert(box.min.length()<3&&box.max.length()<3,`${key} outside pair space`)
      if(!sent.has(name)){
        const bones=skinIndex?Array.from({length:position.count},(_,i)=>mesh.skeleton.bones[skinIndex.getX(i)].name):[]
        proc.stdin.write(JSON.stringify({mesh:name,bones,indices:encoded(Uint32Array.from(indices))})+'\n');sent.add(name)
      }
      items.push({key,owner,name,box,coords,mesh})
    }
    for(const person of pair.people){
      assert(person.face.visible,'Expected facial mesh at close detail')
      person.root.traverseVisible(o=>{if(o.isMesh)add(person.root,person.root.name,o)})
    }
    if(pair.umbrella.visible){
      const u=pair.umbrella,{index,attributes:{position}}=u.geometry,shaft=[],canopy=[]
      for(let i=0;i<index.count;i+=3){
        const tri=[index.getX(i),index.getX(i+1),index.getX(i+2)]
        const dst=tri.every(j=>Math.hypot(position.getX(j),position.getZ(j))<.02)?shaft:canopy
        dst.push(...tri)
      }
      assert(shaft.length&&canopy.length)
      add(u,u.name,u,'shaft',shaft);add(u,u.name,u,'canopy',canopy)
      const local=u.worldToLocal(b.palm.localToWorld(new T.Vector3(0,.079,0)))
      metrics.gripAxisMM=1000*Math.hypot(local.x*u.scale.x,local.z*u.scale.z)
    }
    const need=o=>{points[o.key]??=encoded(o.coords);return o.key}
    for(let i=0;i<items.length;i++)for(const j of items.slice(i+1)){
      const k=items[i]
      if(k.owner===j.owner||!k.box.intersectsBox(j.box))continue
      const box=k.box.clone().intersect(j.box).expandByScalar(.00001)
      pairs.push([need(k),need(j),box.min.toArray(),box.max.toArray()])
    }
    let gap=null
    const pads=pair.people.map(p=>p.palm.localToWorld(new T.Vector3(0,.079,0)))
    if(pair.phase==='walk'){
      metrics.palmPadsMM=pads[0].distanceTo(pads[1])*1000
      gap=items.filter(i=>i.name.startsWith('Arms')).map(need)
    }else if(pair.phase==='kiss'||pair.phase==='turn'){
      gap=items.filter(i=>i.name.startsWith('Lips')).map(need)
      const lips=pair.people.map(p=>p.head.localToWorld(new T.Vector3(0,.015,p.female?-.095:-.09)))
      metrics.lipAnchorsMM=lips[0].distanceTo(lips[1])*1000
    }
    if(gap)assert.equal(gap.length,2)
    const direct=[30,150,240].includes(frame)?directDistance(gap.map(key=>items.find(m=>m.key===key)),origin):undefined
    await write({tag,frame,time,metrics,gap,direct,origin:origin.toArray(),inverse,points,pairs});frames++
  }
  const hz=30,dt=1/hz
  try{
    for(const [hour,cast] of [[17,'MF'],[18,'MM'],[20,'FF']]){
      const pair=createPair(),eye=new T.Vector3(91,0,-346),player=new T.Vector3()
      const phases=new Set()
      for(let i=0;i<=11*hz;i++){
        const time=4+i*dt,raining=time>=6&&time<8
        if(i)eye.copy(pair.people[0].root.position)
        pair.update(time,dt,eye,player,{hour,raining})
        assert.equal(pair.people.map(p=>p.female?'F':'M').join(''),cast)
        phases.add(pair.phase)
        const phase=pair.phase==='umbrella'?(!raining?'closing':pair.umbrella.scale.x<1.13999?'opening':'umbrella'):pair.phase
        await inspectPair(pair,cast+' '+phase,i,+time.toFixed(5))
      }
      for(const name of ['walk','turn','kiss','umbrella'])assert(phases.has(name),cast+' missing '+name)
      pair.group.removeFromParent()
      console.log('Sampled',cast,frames)
    }
  }finally{proc.stdin.end()}
  const [code]=await closed
  assert.equal(code,0,text.slice(-450))
  const {groups,checks}=JSON.parse(text.split('PAIR_REPORT ')[1].split('\n')[0])
  assert.equal(Object.values(groups).reduce((a,g)=>a+g.frames,0),frames)
  assert.equal(frames,993);assert.equal(checks.length,9)
  assert(checks.every(c=>c.maxWorldErrorMM<.001&&c.errorMM<.001),'World-space cross-check failed')
  for(const [key,g] of Object.entries(groups)){
    if(g.nearestVertexMM)assert(g.nearestVertexMM[1]<1500,key+' vertex separation exceeds pair bounds')
    for(const h of Object.values(g.contacts))assert(h.worldM&&h.a&&h.b,key+' missing intersection location')
  }
  assert.equal(digest(hero),installed.sha256);assert.equal(digest(social),socialSHA256,'Social model changed during sampling')
  const result={checkedUTC:new Date().toISOString(),sha256:installed.sha256,socialSHA256,frames,
    coordinateCheck:{supersedes:'549-frame sample using stale inverse bind matrices',checks,
      maxWorldErrorMM:Math.max(...checks.map(c=>c.maxWorldErrorMM)),maxGapErrorMM:Math.max(...checks.map(c=>c.errorMM))},
    scenario:{MF:17,MM:18,FF:20,startSeconds:4,endSeconds:15,rain:[6,8],simulationHz:hz,sampleHz:hz},
    method:'All visible cross-owner triangles, close LOD. Peak by BVH pair count. worldM is a point on the intersection and localM is relative to each owner. spanXYZmm is contact extent, not penetration depth. Nearest vertex gap uses arms during walk and lips in turn/kiss. Frame indices are zero-based simulation ticks. Contact may be intentional.',groups}
  writeFileSync(out+'/animation-pairs.json',JSON.stringify(result,null,2)+'\n')
  for(const [k,g] of Object.entries(groups))console.log(k,g.intersectionFrames,g.frames,Object.keys(g.contacts).length)
  for(const [key,group] of Object.entries(groups)){
    assert.equal(group.intersectionFrames,0,key+' cross-owner penetration')
    if(key.endsWith(' walk'))assert(group.nearestVertexMM[1]<5,key+' hand contact')
    if(key.endsWith(' kiss'))assert(group.nearestVertexMM[1]<8,key+' face alignment')
  }
}
