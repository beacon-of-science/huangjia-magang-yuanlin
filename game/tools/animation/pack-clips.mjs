// Rebuild only the animation section of the Blender-exported student GLB.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Matrix4,Vector3,Quaternion} from 'three'
import {clipInventory,reviewedSource} from './clip-inventory.mjs'

const sha=b=>createHash('sha256').update(b).digest('hex')
function load(file){
  const b=readFileSync(file),n=b.readUInt32LE(12),offset=28+n
  assert(b.toString('ascii',0,4)==='glTF'&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length)
  assert(b.toString('ascii',16,20)==='JSON'&&b.toString('ascii',24+n,28+n)==='BIN\0')
  assert.equal(b.readUInt32LE(20+n),b.length-offset)
  const json=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(offset)
  assert(json.buffers.length===1&&!json.buffers[0].uri&&json.buffers[0].byteLength<=bin.length)
  return {json,bin,sha256:sha(b)}
}
function encode(json,bin){
  json.buffers[0].byteLength=bin.length
  const data=Buffer.from(JSON.stringify(json)),n=Math.ceil(data.length/4)*4
  const b=Buffer.alloc(28+n+bin.length,32)
  b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8)
  b.writeUInt32LE(n,12);b.write('JSON',16);data.copy(b,20)
  b.writeUInt32LE(bin.length,20+n);b.write('BIN\0',24+n);bin.copy(b,28+n)
  return b
}
function readTrack(src,i,type){
  const a=src.json.accessors[i],v=src.json.bufferViews[a.bufferView],width={VEC3:3,VEC4:4,SCALAR:1}[type]
  assert(a.componentType===5126&&a.type===type&&!a.sparse&&!v.byteStride&&!v.buffer&&a.count>0)
  const start=(v.byteOffset??0)+(a.byteOffset??0),size=a.count*width*4
  assert(start+size<=(v.byteOffset??0)+v.byteLength&&start+size<=src.bin.length)
  return new Float32Array(src.bin.buffer,src.bin.byteOffset+start,width*a.count)
}
function bind(n){
  return new Matrix4().compose(new Vector3(...(n.translation??[0,0,0])),new Quaternion(...(n.rotation??[0,0,0,1])),new Vector3(...(n.scale??[1,1,1])))
}
function checkRig(src,dst){
  const parent=(g,i)=>g.nodes.find(n=>n.children?.includes(i))?.name
  for(const i of dst.skins[0].joints){
    const node=dst.nodes[i],j=src.nodes.findIndex(n=>n.name===node.name)
    assert(j>=0&&src.nodes.filter(n=>n.name===node.name).length===1,'Missing or ambiguous '+node.name)
    if(node.name!=='Pelvis')assert.equal(parent(src,j),parent(dst,i),node.name)
    const a=bind(node),b=bind(src.nodes[j])
    assert(!src.nodes[j].matrix&&a.elements.every((x,k)=>Math.abs(x-b.elements[k])<1e-5),'Bind mismatch '+node.name)
  }
}

const originals=process.argv.includes('--student'),fixture=process.argv.includes('--fixture'),campus=process.argv.includes('--campus')
assert(process.argv.length<=3&&process.argv.slice(2).every(a=>['--student','--fixture','--campus','--semester'].includes(a)),'Choose one animation source')
const semester=process.argv.includes('--semester')
const takes=semester?JSON.parse(readFileSync(new URL('semester-takes.json',import.meta.url))):{}
const folder=semester?'../local/mixamo/converted/semester':originals?'../local/exports/student-actions':fixture?'../local/mixamo/converted/non-mixamo':campus?'../local/mixamo/converted/campus':'../local/mixamo/converted'
const register=originals||fixture?null:JSON.parse(readFileSync('../local/mixamo/source-register.json','utf8'))
const inventory=[]
function verifyInput(relative,hash){
  assert.equal(sha(readFileSync(join('../local/mixamo',relative))),hash,'Input changed: '+relative)
  if(register)return reviewedSource(register,relative,hash)
}
const base=load('src/actors/assets/hero-toon.glb'),g=structuredClone(base.json)
const clearance=new Set(['Sprint','Slow Walk','Walk Start','Fast Walk','Jog','Hard Stop'])
const names=semester?Object.keys(takes):campus?['Tread','Wave']:originals?['Idle','Walk','Run',...clearance]:['Idle','Walk','Run'],changes=[],seen=new Map()
for(const name of names)if(!g.animations.some(a=>a.name===name)){
  const template=takes[name]?.base??(name==='Wave'?'Idle':null)
  const clip=structuredClone(g.animations.find(a=>a.name===template))
  assert(clip,'Missing template for '+name)
  clip.name=name;g.animations.push(clip)
}
const authored=originals?load(join(folder,'actions.glb')):null
const required=/^(Pelvis|Spine|Chest|Neck|Skull|[LR](Clavicle|Arm|Forearm|Palm|Thigh|Shin|Ankle|Toe))$/
const arms=/^[LR](Arm|Forearm|Palm|Digit[0-4])$/

// Blender stores the mesh, skin, morph and texture payloads before the first time stream.
const first=Math.min(...g.animations.flatMap(a=>a.samplers.flatMap(s=>[s.input,s.output])))
const view=g.accessors[first].bufferView,boundary=g.bufferViews[view].byteOffset
const attributeRefs=g.meshes.flatMap(m=>m.primitives.flatMap(p=>[p.indices,...Object.values(p.attributes),...(p.targets??[]).flatMap(t=>Object.values(t))]))
assert([...attributeRefs,...g.skins.map(s=>s.inverseBindMatrices)].every(i=>i==null||i<first))
assert(g.images.every(i=>i.bufferView<view)&&g.bufferViews.slice(0,view).every(v=>(v.byteOffset??0)+v.byteLength<=boundary))
assert(g.accessors.slice(0,first).every(a=>[a,a.sparse?.indices,a.sparse?.values].every(v=>v?.bufferView==null||v.bufferView<view)))
g.accessors.length=first;g.bufferViews.length=view
const chunks=[base.bin.subarray(0,boundary)]
let length=boundary
function insert(values,type){
  const b=Buffer.from(values.buffer,values.byteOffset,values.byteLength),key=type+sha(b)
  if(seen.has(key))return seen.get(key)
  const bufferView=g.bufferViews.push({buffer:0,byteOffset:length,byteLength:b.length})-1
  const a={bufferView,componentType:5126,type,count:values.length/({SCALAR:1,VEC3:3,VEC4:4}[type])}
  if(type==='SCALAR'){a.min=[values[0]];a.max=[values.at(-1)]}
  chunks.push(b);length+=b.length
  const id=g.accessors.push(a)-1;seen.set(key,id);return id
}
for(const clip of g.animations){
  const replace=names.includes(clip.name),src=replace?(authored??load(join(folder,clip.name+'.glb'))):base
  const match=src.json.animations.filter(a=>a.name===clip.name)
  assert.equal(match.length,1,'Expected exactly one '+clip.name)
  const take=takes[clip.name],loop=!take||['gait','seated','talk'].includes(take.mode)
  const incoming=match[0],old=base.json.animations.find(c=>c.name===clip.name)??base.json.animations.find(c=>c.name===(take?.base??'Idle'))
  const fingers=replace&&!originals&&!fixture&&incoming.extras?.fingerChains===10
  const duration=Math.max(...incoming.samplers.map(s=>readTrack(src,s.input,'SCALAR').at(-1)))
  assert(duration>0&&duration<60)
  if(replace){
    checkRig(src.json,g)
    if(!originals){
      assert.equal(incoming.extras?.targetSha256,base.sha256,'Re-bake for the current rig')
      assert.equal(incoming.extras.origin.startsWith('NON-MIXAMO'),fixture,'Wrong source category')
      const file=campus?{Tread:'Treading Water',Wave:'Waving Gesture'}[clip.name]:take?.file??clip.name
      const source=verifyInput(`${fixture?'non-mixamo':'animations'}/${file}.fbx`,incoming.extras.sourceSha256)
      const reference=verifyInput(`${fixture?'non-mixamo':'characters'}/${campus?'Megan':'TPose'}.fbx`,incoming.extras.referenceSha256)
      const record=JSON.parse(readFileSync(join(folder,clip.name+'.json')))
      if(take){
        assert.equal(record.loop,loop);assert.equal(record.mode,take.mode)
        if(take.range)assert.deepEqual(record.sourceFrames,take.range)
        assert.equal(record.blenderAction.sha256,sha(readFileSync(join(folder,clip.name+'.blend'))))
      }
      assert.equal(record.sha256,src.sha256,'Unverified bake '+clip.name)
      assert(!inventory.some(entry=>entry.source.sha256===incoming.extras.sourceSha256),'Duplicate FBX for '+clip.name)
      inventory.push(clipInventory(clip.name,incoming.extras,record,duration,source,reference))
    }
  }
  const tracks=new Map()
  for(const {target,sampler} of incoming.channels){
    const key=src.json.nodes[target.node].name+'.'+target.path
    assert(!tracks.has(key),'Repeated channel '+key);tracks.set(key,incoming.samplers[sampler])
  }
  const originalDuration=Math.max(...old.samplers.map(s=>readTrack(base,s.input,'SCALAR').at(-1)))
  let changed=0
  for(const ch of clip.channels){
    const {node,path}=ch.target,name=g.nodes[node].name,key=name+'.'+path
    const use=replace&&((originals&&clearance.has(clip.name)?/^[LR]Arm$/:originals?arms:required).test(name)||fingers&&/^[LR]Digit[0-4]$/.test(name))
    const data=use?src:base,s=use?tracks.get(key):old.samplers[ch.sampler]
    assert(s,'Missing baked '+clip.name+' '+key)
    const type=path==='rotation'?'VEC4':'VEC3'
    assert(path==='rotation'||name==='Pelvis'&&path==='translation')
    const t=readTrack(data,s.input,'SCALAR').slice(),v=readTrack(data,s.output,type)
    assert(['LINEAR','STEP'].includes(s.interpolation??'LINEAR')&&v.every(Number.isFinite))
    const width=type==='VEC4'?4:3
    assert(t.length*width===v.length&&t.every((x,i)=>Number.isFinite(x)&&x>=0&&(!i||x>t[i-1])))
    if(replace&&!use)for(let i=0;i<t.length;i++)t[i]*=duration/originalDuration
    if(use){
      changed++
      assert(t[0]===0&&Math.abs(t.at(-1)-duration)<.0001,'Incomplete track '+key)
      for(let i=0;i<v.length;i+=width){
        if(width===4)assert(Math.abs(Math.hypot(...v.subarray(i,i+4))-1)<.001,'Not a unit rotation '+key)
        else assert(Math.abs(v[i])<.15&&Math.abs(v[i+2])<.15&&v[i+1]>(['impact','recovery'].includes(take?.mode)?.13:.55)&&v[i+1]<1.2,'Unexpected root in '+clip.name)
      }
      const sign=width===4&&v.slice(0,4).reduce((sum,x,i)=>sum+x*v[v.length-4+i],0)<0?-1:1
      if(loop)for(let i=0;i<width;i++)assert(Math.abs(v[i]-sign*v[v.length-width+i])<.001,'Open loop '+clip.name+' '+key)
    }
    clip.samplers[ch.sampler]={input:insert(t,'SCALAR'),output:insert(v,type),interpolation:s.interpolation??'LINEAR'}
  }
  if(replace){
    assert.equal(changed,originals&&clearance.has(clip.name)?2:originals?16:fingers?32:22)
    changes.push({name:clip.name,changed,duration,source:src.sha256})
  }
}
assert.equal(changes.length,names.length)
const result=encode(g,Buffer.concat(chunks)),out=folder
mkdirSync(out,{recursive:true})
const report={source:originals?'student-actions':fixture?'NON-MIXAMO fixture':'retargeted FBX',changes,base:base.sha256,bytes:result.length,sha256:sha(result)}
if(!originals)report.inventory=inventory
writeFileSync(join(out,'hero-toon.glb'),result)
writeFileSync(join(out,'packing.json'),JSON.stringify(report,null,2)+'\n')
console.log(report)
