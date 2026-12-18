import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {guide} from '../../src/world/map/guide.js'
import {collegeGardens,gateway,scenicPoints} from '../../src/world/map/layout.js'
import {accessible,routeBetween} from '../../src/world/map/routes.js'

const suite=process.argv[2]
if(suite==='residences'){
  await import('./geography.mjs')
}else if(suite==='labels'){
  const keys=new Set()
  for(const {key,name,anchor,point} of [...guide,...scenicPoints,...collegeGardens]){
    assert(key&&name.trim()&&!keys.has(key),`Missing or repeated landmark: ${key}`)
    keys.add(key)
    assert.equal((anchor??point).length,anchor?3:2,key)
    assert((anchor??point).every(Number.isFinite),key)
  }
  for(const {key,point} of [...scenicPoints,...collegeGardens]){
    assert(keys.has(key)&&accessible(...point)&&routeBetween([gateway.x,37],point).length>1,key)
  }
  console.log('Label anchors and garden routes verified',keys.size)
}else throw Error('Expected labels or residences')

// Keep the additional local survey assertions when the private suite is present.
const extra=new URL(suite==='labels'?'landmark-labels.mjs':'residence-survey.mjs',import.meta.url)
if(existsSync(extra))await import(extra.href)
else console.log('Local supplementary test unavailable:',extra.pathname.split('/').pop())
