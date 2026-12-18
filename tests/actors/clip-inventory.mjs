import assert from 'node:assert/strict'
import {test} from 'node:test'
import {clipInventory,reviewedSource} from '../../tools/animation/clip-inventory.mjs'

// Synthetic metadata, independent of any local FBX download.
const path='animations/Walk.fbx'
const item={binaryFBX:true,review:'confirmed',paths:[path],name:'Example',character:'Test rig',
  settings:'Without Skin',url:'https://www.mixamo.com/#/?page=52',acquired:'2026-12-18'}
const source=(overrides={})=>reviewedSource({assets:{sample:{...item,...overrides}}},path,'sample')
const reference={...source(),sha256:'reference',name:'T-pose'}
const extras={origin:'User-supplied FBX',sourceSha256:'sample',referenceSha256:'reference',targetSha256:'rig'}
const record={...extras,clip:'Walk',fps:30,sourceFrames:[1,22],duration:.7,keys:22,originalTravel:[0,0,.05],sha256:'glb'}
const inventory=(changes={},ref=reference)=>clipInventory('Walk',extras,{...record,...changes},Math.fround(.7),source(),ref)

test('source review is specific to a file and public landing page',()=>{
  for(const changes of [{review:'pending'},{binaryFBX:false},{paths:[]},{name:' '},{acquired:'2026-02-30'},
    {url:'https://www.mixamo.com/?private=1'},{url:'https://example.org/'}])assert.throws(()=>source(changes))
})

test('inventory retains measured timing, raw hashes and the corrected motion policy',()=>{
  const entry=inventory()
  assert.equal(entry.source.name,item.name)
  assert.equal(entry.source.sha256,'sample')
  assert.equal(entry.reference.sha256,'reference')
  assert.equal(entry.duration,.7)
  assert.equal(entry.loop,true)
  assert.equal(entry.rootMotion,'in-place')
  assert.deepEqual(entry.originalTravelMeters,[0,0,.05])
})

test('refuse stale bakes, mismatched rigs, bad timing and missing reviews',()=>{
  for(const changes of [{clip:'Run'},{sourceSha256:'other'},{targetSha256:'old'},{referenceSha256:'old'},
    {keys:24},{fps:60},{sourceFrames:[0,21,22]},{duration:.6},{originalTravel:[0,NaN,0]}])assert.throws(()=>inventory(changes))
  assert.throws(()=>inventory({},{...reference,character:'Another rig'}),/one source skeleton/)
  assert.throws(()=>clipInventory('Walk',extras,record,.7),/Missing source registration/)
})

test('fixture reports do not claim a download or review',()=>{
  const synthetic={...extras,origin:'NON-MIXAMO: StudentM exercise'}
  const entry=clipInventory('Walk',synthetic,{...record,...synthetic},.7)
  assert.match(entry.origin,/^NON-MIXAMO/)
  assert.deepEqual(entry.source,{sha256:'sample'})
})
