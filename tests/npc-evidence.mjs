import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {prepareAvatar} from '../src/avatar-runtime.js'
import {npcStudent} from '../src/npc-motion.js'
import {Box3} from 'three'

const base='local/test-output/npc-qa',before=`${base}/before`,after=`${base}/final`,out='local/renders/sculpt/npc'
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const save=(name,data)=>writeFileSync(`${out}/${name}.json`,JSON.stringify(data,null,2)+'\n')
const sha256=hash('src/hero-toon.glb')
assert.equal(hash(`${after}/src/hero-toon.glb`),sha256)
mkdirSync(out,{recursive:true})
const start=json('local/test-output/sculpt-original/start.json').files
const changed=[],protectedFiles={}
for(const [path,oldHash] of Object.entries(start)){
  if(!path.startsWith('src/'))continue
  const actual=existsSync(path)?hash(path):null
  if(actual!==oldHash)changed.push(path)
  if(!/^src\/(avatar-|character-|crowds|named-|npc-|textiles\/portrait-|hero-toon\.glb|(?:board-scooter|boat|commerce-rooms|convenience|cycling|dance-session|indoor-life|main|motion|patrol|people|player-car|vehicle-transit)\.js$)/.test(path)){
    protectedFiles[path]=actual
    assert.equal(actual,oldHash,path)
  }
}
// Mixed modules contain both protected scenery and actor code. Check the
// unmodified scene-building sections separately from their imports and actors.
const sections={}
for(const [file,first,last] of [['convenience','const green','export function shopKeeper'],['commerce-rooms','const ink','  const shoppers='],
  ['patrol','export const posts','export function patrol'],['crowds-routes','// Split long surveyed edges',null],['named-profiles','export const profiles',null]]){
  const section=prefix=>{
    const text=readFileSync(`${prefix}src/${file}.js`,'utf8').replaceAll('\r\n','\n')
    assert(text.includes(first)&&(!last||text.includes(last)))
    return text.slice(text.indexOf(first),last?text.indexOf(last):undefined)
  }
  const text=section('');assert.equal(text,section(before+'/'),file)
  sections[file]={first,last,sha256:createHash('sha256').update(text).digest('hex')}
}
save('protection',{sha256,baseline:'local/test-output/sculpt-original/start.json',protectedFiles,sections,changedExistingSource:changed})
const crowd=dir=>json(`${dir}/renders/toon/crowd/crowd-metrics.json`)
const a=crowd(before),b=crowd(after)
for(const k of ['focus','camera','rotation','fov','resolution','quality','density'])assert.deepEqual(a[k],b[k])
assert.notEqual(hash(`${before}/src/hero-toon.glb`),sha256)
const metrics=({nearby,totalWithin60m,onScreen,onScreenCrowd,obstacleHits})=>({nearby,totalWithin60m,onScreen,onScreenCrowd,obstacleHits})
const comparison=b.captures.map((capture,i)=>{
  assert.equal(a.captures[i].file,capture.file);assert.equal(capture.obstacleHits,0)
  for(const [dir,label] of [[before,'before'],[after,'after']]){
    mkdirSync(`${out}/${label}`,{recursive:true})
    copyFileSync(`${dir}/renders/toon/crowd/${capture.file}`,`${out}/${label}/${capture.file}`)
  }
  return {file:capture.file,hour:capture.hour,weather:capture.weather,before:metrics(a.captures[i]),after:metrics(capture)}
})
assert(b.samples.length===40&&b.samples.every(s=>s.obstacleHits===0))
save('density',{sha256,beforeSha256:hash(`${before}/src/hero-toon.glb`),comparison,...b})
const shadows=`${after}/renders/character/shadows`,report=json(`${shadows}/verification.json`)
assert.equal(report.sha256,sha256);assert.equal(report.errors.length,0)
assert(report.captures.length>=52&&report.captures.every(c=>!c.glError&&!c.missing.length))
mkdirSync(`${out}/shadows`,{recursive:true})
for(const name of ['shopkeeper','guard','named-rain','named-night','named-library','named-clerk','crowd','fallen','stairs','bike','wardrobe','wardrobe-return','mobile']){
  assert(report.captures.find(c=>c.name===name)?.changed>0)
  for(const suffix of ['.png','-mask.png'])copyFileSync(`${shadows}/${name}${suffix}`,`${out}/shadows/${name}${suffix}`)
}
save('shadows/verification',report)

// The named-people suite is also run by the release owner in a separate QA
// folder. Only use a completed record for the same GLB and resident sources.
const namedRoot=process.env.NPC_NAMED_ROOT||after,peopleDir=`${namedRoot}/renders/character/people`
if(existsSync(`${peopleDir}/checks.json`)){
  for(const file of ['src/hero-toon.glb','src/named-actors.js','src/named-profiles.js','src/named-campus.js',
    'src/npc-motion.js','src/character-shadows.js','src/convenience.js','tests/named-people.mjs']){
    assert.equal(hash(file),hash(`${namedRoot}/${file}`),file)
  }
  const checks=json(`${peopleDir}/checks.json`)
  assert.equal(new Set(checks.people.map(p=>p.id)).size,16)
  assert(checks.rooms.length===5&&checks.rooms.every(room=>room.host>2))
  assert(checks.people.every(p=>!p.blocked&&!p.duplicate&&p.skins.some(s=>/^Cut[MF]0[1-6]$/.test(s))))
  save('residents',{sha256,source:`${peopleDir}/checks.json`,...checks})
}

// Measure the deformed vertices for the full fall and recovery on a flat datum.
await prepareAvatar()
const falls=[]
for(const [style,layer,lower] of [[1,2,3],[2,3,1],[3,0,0],[4,5,1]]){
  const rig=npcStudent(),appearance={face:style,hair:style,layer,lower,female:!!(style%2),bag:0x4466cc}
  const actor={id:style,style,range:1,look:0,carry:-1,posePhase:0,down:true,fell:0,speed:0,appearance}
  let low=Infinity,shoe=Infinity,worstLift=0,part,frame,identity
  const box=new Box3()
  for(let j=0;j<=164;j++){
    actor.down=j/60<2.72
    rig.update(actor,j/60,0xffdddd,0);rig.root.updateMatrixWorld(true)
    const pieces=[]
    rig.root.traverseVisible(m=>{
      if(!m.isSkinnedMesh)return
      pieces.push(m.name)
      const y=box.makeEmpty().expandByObject(m,true).min.y
      if(y<low){low=y;part=m.name;frame=j}
      if(/^Soles/.test(m.name)){shoe=Math.min(shoe,y);worstLift=Math.max(worstLift,y)}
    })
    if(!identity)identity=pieces
    assert.deepEqual(pieces,identity)
  }
  falls.push({appearance,identity,lowestPart:part,frame,minYmm:low*1000,minimumSoleYmm:shoe*1000,maximumSoleYmm:worstLift*1000})
  assert(shoe>-.002&&low>-.002,JSON.stringify(falls.at(-1)))
}
save('falls',{sha256,fps:60,framesPerOutfit:165,falls})
console.log({sha256,protected:Object.keys(protectedFiles).length,sections:Object.keys(sections),cases:report.captures.length,lowest:falls.map(f=>f.minYmm)})
