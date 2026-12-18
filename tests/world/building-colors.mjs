import assert from 'node:assert/strict'
import {buildingPalette,buildingPaletteCount} from '../../src/world/buildings/building-palette.js'
import {footprints} from '../../src/world/map/layout.js'

const ids=[...footprints.filter(b=>!b.link).map(b=>b.site),22,44].sort((a,b)=>a-b)
assert.deepEqual(ids,Array.from({length:45},(_,i)=>i))
assert.equal(buildingPaletteCount,ids.length)
for(const id of ids){
  const p=buildingPalette(id)
  assert.ok(['slate','terra','flat'].includes(p.roof),`site ${id} roof`)
  for(const key of ['wall','trim','roofColor']){
    const c=p[key]
    assert.ok(Number.isInteger(c)&&c>=0&&c<=0xffffff,`site ${id} ${key}`)
  }
  assert.ok(['confirmed','type-based','unconfirmed'].includes(p.confidence))
  assert.ok(p.evidence.length&&p.uncertainty.length,`site ${id} evidence`)
  assert.ok((p.wall>>16)>(p.wall>>8&255),`site ${id} red masonry`)
}

const withRoof=roof=>ids.filter(id=>buildingPalette(id).roof===roof)
assert.deepEqual(withRoof('terra'),[0,35])
assert.deepEqual(withRoof('flat'),[42])
for(const id of [0,35]){
  const p=buildingPalette(id)
  assert.equal(p.wall,0xb6513c)
  assert.equal(p.roofColor,0xde9335)
  assert.equal(p.roofTone,'gold-orange')
}
for(const id of withRoof('slate')){
  const {roofColor}=buildingPalette(id)
  assert.ok((roofColor&255)>(roofColor>>16),`site ${id} blue-grey roof`)
}
for(const id of [8,9,11,12,13,26,27,28,29,30,31,32,43]){
  assert.equal(buildingPalette(id).wall,0xb77466,`site ${id} residence wall`)
}
for(const id of [14,41])assert.equal(buildingPalette(id).roofColor,0x41516a)
for(const id of [6,10,15,24,25,37,38,39,41,42,43])assert.equal(buildingPalette(id).confidence,'unconfirmed')
for(const field of ['roof','roofColor','wall','trim'])assert.equal(buildingPalette(44)[field],buildingPalette(1)[field])
const copy=buildingPalette(9)
copy.wall=0
assert.equal(buildingPalette(9).wall,0xb77466)
for(const id of [-1,45,0.5,'9',null,NaN])assert.throws(()=>buildingPalette(id),RangeError)
console.log(`Building colors: ${ids.length} sites, ${withRoof('slate').length} slate, ${withRoof('terra').length} terra, ${withRoof('flat').length} flat`)
