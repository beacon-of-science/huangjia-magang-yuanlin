import assert from 'node:assert/strict'
import {test} from 'node:test'
import {appointments,atTable,banquetBook,canAttend,characters,endings,hint,onTime,place,ready,tables} from '../../src/narrative/events/banquet-rules.js'

const old=[['exam',4],['returned',true],['clubBasketWins',1],['med:rounds',9],['exam:failures',2]]
test('Simplified Chinese table titles, cast, stories and album',()=>{
  assert.deepEqual(tables.map(t=>t.name),['歪歪的篮球','双皮奶的倒影','夜宵你话事'])
  assert.deepEqual(endings.map(([name])=>name),['镜头后的人','拼埋先齐','影相嗰个呢','第六张凳'])
  assert.doesNotMatch(JSON.stringify({characters,tables,endings}),/[約飯樓籃鏡張麵滿蘇陳顆曉門腳畫聲夾錄機頁畢業冊]/)
})
function permutations(ids,available=[1,2,3,4,6]){
  if(!ids.length)return [{}]
  const [id,...rest]=ids
  return available.flatMap(n=>permutations(rest,available.filter(x=>x!==n)).map(other=>({[id]:n,...other})))
}
test('all legal arrangements, nearest hint and seat swaps',()=>{
  for(const [i,t] of tables.entries()){
    const ids=Object.keys(t.ask),all=permutations(ids),solutions=all.filter(s=>ready(i,s))
    assert.equal(solutions.length,[2,1,1][i]);for(const s of t.sol)assert(solutions.some(a=>ids.every(id=>s[id]===a[id])))
    assert(!ready(i,{}));assert(!ready(i,{...t.sol[0],s:5}))
    for(const s of all){
      const matches=sol=>ids.filter(id=>sol[id]===s[id]).length
      for(let step=0;step<ids.length&&!ready(i,s);step++){
        const before=Math.max(...t.sol.map(matches));hint(i,s);assert(Math.max(...t.sol.map(matches))>before)
      }
      assert(ready(i,s))
    }
  }
  const s={s:3,f:4,c:1};hint(0,s);assert.deepEqual(s,{s:3,f:4,c:2})
  place(s,'c',3);assert.deepEqual(s,{s:2,f:4,c:3});place(s,'c',5);assert.equal(s.c,3)
})
test('old save, eight photographer combinations, six orders, albums survive a reload',()=>{
  const orders=permutations(['a','b','c'],[0,1,2]).map(Object.values)
  for(const order of orders)for(let mask=0;mask<8;mask++){
    const m=new Map(old),b=banquetBook(m)
    assert.deepEqual([0,1,2].map(b.route),['card','perfect','win'])
    const choices=[0,1,2].map(i=>mask>>i&1),id=mask===0?0:mask===7?2:1
    b.unlock(3);assert(!b.seen(3))
    for(const [j,i] of order.entries()){
      assert.equal(b.shoot(i,choices[i]),j<2?null:id)
      const size=m.size;b.shoot(i,choices[i]);assert.equal(m.size,size)
    }
    b.unlock(id);b.unlock(3);assert.match(b.revisit('tan-sui'),/今次我都坐低/)
    for(const i of order)b.shoot(i,1-choices[i])
    const restored=banquetBook(new Map(JSON.parse(JSON.stringify([...m]))))
    assert(restored.seen(id)&&restored.seen(3));assert.equal(restored.ending(),2-id)
    for(let i=0;i<6;i++)assert(restored.collected(i))
    for(const [k,v] of old)assert.equal(m.get(k),v)
    for(const id of ['captain','lecture','chen-yuhang'])assert(restored.revisit(id))
  }
})
test('exam, proof and basketball routes do not infer losses from aggregate plays',()=>{
  const m=new Map([['exam',3],['clubBasketPlays',5]]),b=banquetBook(m)
  assert(!b.route(1)&&!b.route(2));assert(b.proofAvailable());assert(!b.proof(1));assert(b.proof(0))
  assert.equal(b.route(1),'proof');assert.equal(m.get('exam'),3)
  b.grade(4);b.grade(0);assert.equal(b.route(1),'perfect')
  assert(!b.basket(false));assert(!b.route(2));b.basket(false);assert.equal(b.route(2),'rematch')
  b.basket(true);assert.equal(m.get('dinner:losses'),0);b.basket(false);assert.equal(b.route(2),'win')
})
test('table location, inclusive start, exclusive end, weather and incompatible activity gates',()=>{
  for(const [i,a] of appointments.entries()){
    assert.deepEqual([a.from-.01,a.from,a.to-.01,a.to].map(h=>onTime(i,h)),[false,true,true,false])
    const state={inside:{site:{id:a.site},room:a.room},mode:'walk',raining:true,pos:a,memory:new Map()}
    assert(atTable(i,state)&&canAttend(state))
    assert(!atTable(i,{...state,pos:{x:0,z:0}}))
    for(const k of ['activity','meal','eating','rest','seat','aerial','swim','air','wheelOpen','boat','fall'])assert(!canAttend({...state,[k]:true}))
    state.memory.set('security:wanted',true);assert(!canAttend(state))
  }
})
