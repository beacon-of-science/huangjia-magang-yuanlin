import assert from 'node:assert/strict'
import {campusRules,secretSequence} from '../../src/gameplay/interaction/campus-rules.js'
import {vegetableBeds} from '../../src/gameplay/interaction/kitchen-garden.js'
import {memories} from '../../src/narrative/memories/encounters.js'

const storage=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}})
let distance=30,caught=false
const pursuit={reset(){},update:()=>({distance,caught})}
const load=()=>campusRules(memories(),pursuit,()=>{})
let rules=load()
rules.report('a',0);rules.report('b',1);rules.report('b',2);rules.report('c',90)
assert(!rules.wanted)
rules.report('d',91);assert(rules.wanted)
rules=load();assert(rules.wanted)
for(let i=0;i<7;i++)rules.update(92+i,1,{})
distance=28;rules.update(99,1,{})
distance=30
for(let i=0;i<7;i++)rules.update(100+i,1,{})
assert(rules.wanted)
rules.update(107,1,{});assert(!rules.wanted&&!load().banned)
for(const id of ['a','b','c'])rules.report(id,108)
caught=true;assert(rules.update(109,.05,{}).caught)
rules=load();assert(!rules.wanted);assert.equal(rules.banned,30)
rules.update(110,1,{})
assert.equal(load().banned,29);assert.equal(memories().get('security:caught'),1)

let summons=0
const sequence=secretSequence(()=>assert.fail('Unexpected photo shortcut'),()=>summons++)
for(const letter of 'PANZEXPANZER')sequence.press('Key'+letter)
assert.equal(summons,1)
let beds=vegetableBeds()
assert(beds.plant(0,0,true));assert(!beds.water(0));assert(!beds.plant(0,1))
assert(beds.plant(1,1));assert(beds.water(1));assert(!beds.water(1))
assert(beds.plant(2,2));assert.equal(beds.harvest(2),null)
beds=vegetableBeds()
for(const [i,expected] of [27,48,120].entries()){
  const {at}=beds.inspect(i)
  assert.equal(beds.inspect(i,at).left,expected)
  assert.equal(beds.inspect(i,at+expected*1000-1).left,1)
  assert.equal(beds.inspect(i,at+expected*1000).stage,3)
}
console.log('Distinct incidents, expiry, escape, detention, reload, code entry and crop timing passed')
