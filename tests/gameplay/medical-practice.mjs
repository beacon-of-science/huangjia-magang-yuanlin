import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cards,courses,memoryKey,practiceSet,questionBank} from '../../src/gameplay/study/medical-cards.js'
import {answerOptions,drawCards,eligibleCards,migrateProgress,orderDependent,progress,startRound} from '../../src/gameplay/study/medical-bank.js'
import {articleRef,importBatch} from '../../tools/study/import-hmaide.mjs'

const template=JSON.parse(readFileSync('data/medical/hmaide-import.json','utf8'))
const stable=()=>.999
const anatomy={mode:'single',subject:courses.anatomy,year:'original',lesson:true}
const batch=(...questions)=>({...template,sourceVerified:true,questions})
// Metadata is local to these tests. All stems, answers and options come from the original bank.
function input(index=0,id='test-'+index){
  const {prompt,options,correctId,explanation,subject}=cards[index]
  return {id,year:1,semester:1,subject,type:'single',prompt,options:structuredClone(options),correctId,explanation,
    source:{account:'hmaide',title:'原版题库回归测试',urlOrAttachment:'attachment:'+id,date:'',locator:'题号 '+(index+1),
      yearEvidence:'测试标头 大一',answerEvidence:'原版 '+cards[index].id,usageScope:'game'}}
}

test('v1.01 order, stable keys, no inferred year and empty delta fallback',()=>{
  assert.equal(cards.length,30)
  assert.equal(new Set(questionBank.map(q=>q.id)).size,questionBank.length)
  assert.deepEqual(cards.filter((_,i)=>i%6===0).map(c=>c.id),['phys-pace','chem-glycolysis','path-size','mechanism-edema','anatomy-apex'])
  for(const c of cards){
    assert.equal(c.options.find(o=>o.id===c.correctId).text,c.answer)
    assert.deepEqual(c.options.map(o=>o.text),c.choices)
    assert.equal(c.year,'original')
  }
  for(const key of Object.keys(courses))assert.equal(practiceSet(new Map(),key).length,6)
  const {report,delta}=importBatch(template)
  assert.equal(report.total.added,0);assert.deepEqual(delta.questions,[])
  for(const year of [1,2])assert.equal(drawCards(cards,new Map(),{year}).length,0)
  assert.equal(drawCards(cards,new Map(),{year:'all'}).length,6)
})

test('legacy offsets migrate once and never replace stable mastery or other memories',()=>{
  const memory=new Map([['med:0',-1],['med:6',1],['med:anatomy:5',1],['med:path-1',-1],['med:phys-pace',1],['med:anatomy-pass',true],['exam',0]])
  migrateProgress(memory,cards)
  assert.equal(memory.get('med:phys-pace'),1);assert.equal(memory.get('med:chem-glycolysis'),1)
  assert.equal(memory.get('med:anatomy-diaphragm'),1);assert.equal(memory.get('med:path-death'),-1)
  memory.set('med:chem-glycolysis',-1)
  const migrated=[...memory];migrateProgress(memory,cards);assert.deepEqual([...memory],migrated)
  assert.equal(memory.get('med:anatomy-pass'),true);assert.equal(memory.get('exam'),0)
})

test('6/12/24 unique cards, wrong before unseen before mastered, subject limits and empty retry',()=>{
  const m=new Map([[memoryKey(cards[0]),1],[memoryKey(cards[25]),-1]])
  for(const count of [6,12,24]){
    const queue=drawCards(cards,m,{count},stable)
    assert.equal(new Set(queue).size,count);assert.equal(queue[0],cards[25]);assert(!queue.includes(cards[0]))
  }
  assert.equal(drawCards(cards,m,{...anatomy,count:24}).length,6)
  assert.deepEqual(drawCards(cards,m,{mode:'wrong',subject:courses.phys}),[])
  const round=startRound(cards,m,{mode:'wrong'})
  assert.equal(round.total,1);assert.equal(round.next(),false)
  assert.equal(round.answer('missing'),undefined);assert.equal(round.answer(round.card.correctId),true)
  assert.equal(round.answer('B'),undefined);assert.equal(round.hits,1)
  assert.deepEqual(drawCards(cards,m,{mode:'wrong'}),[])
  assert.deepEqual(progress(m,cards),{mastered:2,total:30,wrong:0})
  assert.equal(round.next(),true);assert.equal(round.next(),false);assert.equal(m.get('med:rounds'),1)
})

test('option IDs survive shuffling and fixed-order choices',()=>{
  const card=cards[0],picks=answerOptions(card,()=>0)
  assert.notEqual(picks[0].id,card.correctId);assert.equal(picks.at(-1).id,card.correctId)
  const round=startRound([card],new Map())
  assert.equal(round.answer(picks.at(-1).id),true)
  assert.deepEqual(answerOptions({...card,fixedOrder:true},()=>0),card.options)
  for(const marker of ['以上皆是','A 与 B','Ａ與Ｂ','以上均不对','A、C'])assert(orderDependent(marker),marker)
})

test('only viewing a six-question anatomy lesson score with at least four correct awards chalk',()=>{
  for(const [lesson,hits,pass] of [[true,3,false],[true,4,true],[false,6,false]]){
    const before=[['exam',1],['exam:failures',2],['exam:retaken',false],['teaching',true],['study',false],['model',true]]
    const m=new Map(before),r=startRound(cards,m,{...anatomy,lesson})
    for(let i=0;i<6;i++){
      const c=r.card
      r.answer(i<hits?c.correctId:c.options[1].id)
      assert(!m.has('med:anatomy-pass'));assert(!m.has('med:rounds'));r.next()
    }
    assert.equal(m.has('med:anatomy-pass'),pass);assert.equal(m.get('med:rounds'),1)
    assert.deepEqual([...m].filter(([k])=>!k.startsWith('med:')),before)
  }
})

test('only stable article identifiers or opaque authorized attachments survive',()=>{
  assert.equal(articleRef('http://mp.weixin.qq.com/s/abc_DE-12?scene=1&token=private#anchor'),'https://mp.weixin.qq.com/s/abc_DE-12')
  assert.equal(articleRef('https://mp.weixin.qq.com/s?mid=2&idx=3&pass_ticket=private&__biz=abc&sn=DEF&scene=2'),'https://mp.weixin.qq.com/s?__biz=abc&mid=2&idx=3&sn=DEF')
  for(const ref of ['https://example.com/s/a','https://mp.weixin.qq.com/s?scene=1','attachment:../raw.pdf','file:///local.pdf',''])assert.equal(articleRef(ref),'')
})

test('unverified, ambiguous or incomplete submissions are reviewed without copying the text',()=>{
  const q=input(),bad=[{year:3},{type:'multi'},{correctId:'D'},{correctIds:['A','B']},{options:q.options.slice(0,1)},
    {options:[q.options[0],q.options[0]]},{ocrConfidence:.5},{imageMissing:true},{explanationConflict:true},{medicalConcern:true},
    {optionCount:4},{prompt:''},{reviewRequired:true}].map(fields=>({...q,...fields}))
  for(const fields of [{account:'other'},{title:''},{locator:''},{yearEvidence:'2024 级'},{yearEvidence:'大二'},
    {yearEvidence:'大一及大二'},{yearEvidence:'2021 学年'},{yearEvidence:q.subject},{answerEvidence:''},{usageScope:'read'},{urlOrAttachment:''},{date:'2024-02-30'}])bad.push({...q,source:{...q.source,...fields}})
  const result=importBatch(batch(...bad.map((item,i)=>({...item,id:'bad-'+i}))))
  assert.equal(result.review.length,bad.length);assert.equal(result.report.total.pending,bad.length)
  assert.equal(result.delta.questions.length,0);assert(!JSON.stringify(result).includes(q.prompt))
  assert.equal(importBatch({...template,questions:[q]}).review[0].reasons[0],'unverified-account')
})

test('originals deduplicate across script, punctuation, question numbers and option permutations',()=>{
  const a=input(),b=input(0,'second')
  b.prompt='第１題： '+a.prompt.replace('心脏','心臟').replace('？','?')
  b.options.reverse();b.options.forEach((o,i)=>o.id='opt'+i);b.correctId='opt2'
  const first=importBatch(batch(a,b)),again=importBatch(batch(a,b),first)
  assert.deepEqual(first.delta.questions,[]);assert.equal(first.report.total.duplicates,2)
  assert.equal(first.delta.originalSources[cards[0].id].length,2)
  assert.deepEqual(again.delta,first.delta);assert.deepEqual(again.sources,first.sources)
})

test('isolated import of existing questions preserves answers, subject and year across reruns and conflicts',()=>{
  const q=input(1),other=input(6),dup=input(1,'dup')
  other.year=2;other.source.yearEvidence='第二學年';other.explanation=''
  const first=importBatch(batch(q,dup,other),{},[]),again=importBatch(batch(other,dup,q),first,[])
  assert.deepEqual(first.report.total,{articles:3,raw:3,duplicates:1,pending:0,added:2,unread:0})
  assert.equal(first.report.byYear[2][other.subject].added,1)
  assert.deepEqual(first.delta,again.delta);assert.equal(again.report.total.added,0)
  const items=again.delta.questions
  assert.equal(items[0].id,'hmaide-'+q.id);assert.deepEqual(items[0].options,q.options)
  assert.equal(eligibleCards(items,new Map(),{year:2})[0].prompt,other.prompt)
  assert.equal(eligibleCards(items,new Map(),{year:1})[0].prompt,q.prompt)
  const conflict=importBatch(batch(q,{...dup,correctId:'B'}),{},[])
  assert.equal(conflict.review.length,2);assert.equal(conflict.delta.questions.length,0)
  assert.equal(importBatch(batch({...other,id:q.id}),first,[]).review[0].reasons[0],'id-collision')
})

test('a confirmed duplicate in another year shares one ID and mastery record',()=>{
  const a=input(5),b=input(5,'second-year')
  b.year=2;b.source.yearEvidence='第 2 学年';b.major='临床医学'
  const first=importBatch(batch(a,b)),m=new Map([[memoryKey(cards[5]),1]])
  assert.deepEqual(first.sources.map(s=>s.entries[0].id),[cards[5].id,cards[5].id])
  const items=[{...cards[5],otherSources:first.delta.originalSources[cards[5].id]}]
  for(const year of ['all','original',1,2])assert.deepEqual(progress(m,eligibleCards(items,m,{year})),{total:1,mastered:1,wrong:0})
  assert.equal(items[0].otherSources[1].major,b.major)
})

test('unread sources, explicit review and usage restrictions never enter runtime data',()=>{
  const q=input(),restricted=input(3),unread=input(4)
  restricted.source.usageScope='read'
  const b={...batch(q,restricted),sources:[{...unread.source,year:1,subject:unread.subject,status:'unread'}],review:[q]}
  const first=importBatch(b),second=importBatch(b,first)
  assert.equal(first.report.total.unread,1);assert.equal(first.report.total.pending,2)
  assert.deepEqual(first.delta,{schema:1,questions:[],originalSources:{}})
  assert.equal(first.sources.length,3);assert.deepEqual(first.sources,second.sources);assert.deepEqual(first.review,second.review)
  assert(!JSON.stringify(first).includes(q.prompt));assert(!JSON.stringify(first).includes(restricted.answer))
  const approved=importBatch(batch(q),first)
  assert.equal(approved.review.length,1);assert.equal(approved.review[0].id,restricted.id)
})
