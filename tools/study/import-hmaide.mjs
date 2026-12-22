import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {cards,courses} from '../../src/gameplay/study/medical-cards.js'
import {orderDependent} from '../../src/gameplay/study/medical-bank.js'

const data=new URL('../../data/medical/',import.meta.url)
const read=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const validId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(id)
const text=value=>typeof value==='string'?value.trim():''
const clean=value=>text(value).replace(/https?:\/\/\S+|(?:token|cookie|sessionid|pass_ticket|key)\s*[:=]\s*\S+/gi,'').trim()

export function articleRef(value){
  const raw=text(value)
  if(/^attachment:[\w.-]+$/.test(raw))return raw
  let url
  try{url=new URL(raw)}catch{return ''}
  if(!['https:','http:'].includes(url.protocol)||url.host!=='mp.weixin.qq.com'||url.username||url.password)return ''
  const base='https://mp.weixin.qq.com/s'
  if(/^\/s\/[\w-]+$/.test(url.pathname))return 'https://mp.weixin.qq.com'+url.pathname
  if(url.pathname!=='/s')return ''
  const ids=new URLSearchParams()
  for(const id of ['__biz','mid','idx','sn']){
    const value=url.searchParams.get(id)
    if(value&&/^[\w=+/-]+$/.test(value))ids.set(id,value)
  }
  return ids.has('__biz')&&ids.has('mid')&&ids.has('idx')?base+'?'+ids:''
}

function sourceInfo(s){
  const source={account:clean(s?.account),title:clean(s?.title),urlOrAttachment:articleRef(s?.urlOrAttachment),
    date:clean(s?.date),locator:clean(s?.locator),yearEvidence:clean(s?.yearEvidence),answerEvidence:clean(s?.answerEvidence),
    usageScope:s?.usageScope==='game'?'game':'pending'}
  if(s?.accountId)source.accountId=clean(s.accountId)
  return source
}

function yearOf(evidence){
  const label=evidence.normalize('NFKC').replace(/\s+/g,'')
  const first=/大一|第[一1][学學]年|(?<![十百\d])[一1]年[级級]|(?<!\d)1[学學]年/.test(label)
  const second=/大二|第[二2][学學]年|(?<![十百\d])[二2]年[级級]|(?<!\d)2[学學]年/.test(label)
  return first===second?0:first?1:2
}

function validate(q,s,verified){
  const issues=[]
  if(!verified||(s.accountId||s.account).toLowerCase()!=='hmaide'||!s.account)issues.push('unverified-account')
  if(!s.title||!s.urlOrAttachment||!s.locator)issues.push('untraceable-source')
  if(s.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(s.date)||!Number.isFinite(Date.parse(s.date))||new Date(s.date).toISOString().slice(0,10)!==s.date))issues.push('invalid-date')
  if(![1,2].includes(q.year)||yearOf(s.yearEvidence)!==q.year)issues.push('uncertain-year')
  if(s.usageScope!=='game')issues.push('usage-pending')
  if(!validId(q.id)||!text(q.subject)||!text(q.prompt)||!(typeof q.semester==='string'||Number.isInteger(q.semester))||
    (q.explanation!=null&&typeof q.explanation!=='string'))issues.push('missing-fields')
  if([q.prompt,q.explanation,q.subject,q.semester,...(Array.isArray(q.options)?q.options.map(o=>o?.text):[])].some(value=>clean(value)!==text(value)))issues.push('private-or-external-text')
  if(q.type!=='single')issues.push('not-single')
  const opts=Array.isArray(q.options)?q.options:[]
  if(opts.length<2||opts.some(o=>!validId(o?.id)||!text(o?.text))||new Set(opts.map(o=>o?.id)).size!==opts.length||
    (q.optionCount!=null&&q.optionCount!==opts.length)||q.incomplete)issues.push('invalid-options')
  if(!s.answerEvidence||!validId(q.correctId)||opts.filter(o=>o?.id===q.correctId).length!==1||
    (q.correctIds!=null&&(!Array.isArray(q.correctIds)||q.correctIds.length!==1||q.correctIds[0]!==q.correctId))||
    opts.some(o=>o?.correct!=null&&o.correct!==(o.id===q.correctId)))issues.push('ambiguous-answer')
  if(q.answerConflict||q.explanationConflict||q.medicalConcern||q.imageMissing||q.requiresImage||q.reviewRequired||q.lowConfidence||
    (q.reviewStatus&&q.reviewStatus!=='approved')||(q.ocr||q.ocrConfidence!=null)&&
    (q.ocrVerified!==true||q.ocrConfidence!=null&&(!Number.isFinite(q.ocrConfidence)||q.ocrConfidence<.95||q.ocrConfidence>1)))issues.push('manual-review')
  return issues
}

// Convert comparison copies only. ICU receives text on stdin, never in a shell command.
function fingerprints(items){
  const input=JSON.stringify(items.map(q=>[q.prompt,...q.options.map(o=>o.text)]))
  const result=spawnSync('uconv',['-f','utf-8','-t','utf-8','-x','Traditional-Simplified'],{input,encoding:'utf8',maxBuffer:64*1024*1024})
  if(result.status!==0)throw Error('ICU uconv (Traditional-Simplified) required for deduplication. No files written.')
  const normalize=s=>s.replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0))
    .replace(/[\s。?!;、“”"‘’]/gu,'').replace(/[.,:](?!\d)/g,'')
  return JSON.parse(result.stdout).map(([prompt,...options],i)=>{
    const stem=normalize(prompt.replace(/^\s*(?:第\s*[0-9０-９]+\s*题|[（(][0-9０-９]+[）)]|[0-9０-９]+(?:[、)）]|[.:：．](?![0-9０-９])))\s*/,''))
    const choices=options.map(normalize)
    const answer=choices[items[i].options.findIndex(o=>o.id===items[i].correctId)]
    const key=JSON.stringify([stem,choices.slice().sort()])
    return {key,answer,invalid:!stem||choices.some(v=>!v)||new Set(choices).size!==choices.length}
  })
}

function publicQuestion(q,source){
  const options=q.options.map(({id,text})=>({id,text}))
  const item={id:'hmaide-'+q.id,year:q.year,semester:q.semester,subject:text(q.subject),type:'single',prompt:q.prompt,
    options,correctId:q.correctId,explanation:text(q.explanation)?q.explanation:'',source}
  for(const name of ['major','scope'])if(clean(q[name]))item[name]=clean(q[name])
  Object.assign(source,{year:item.year,semester:item.semester,subject:item.subject})
  for(const name of ['major','scope'])if(item[name])source[name]=item[name]
  if(q.fixedOrder||orderDependent(q.prompt)||options.some(o=>orderDependent(o.text)))item.fixedOrder=true
  return item
}

const sourceKey=s=>JSON.stringify([s.urlOrAttachment||s.title,s.locator,s.year])
const reviewKey=r=>JSON.stringify([r.id,r.urlOrAttachment,r.locator])
const stats=()=>({articles:0,raw:0,duplicates:0,pending:0,added:0,unread:0})

export function importBatch(batch,previous={},original=cards){
  if(batch?.schema!==1||batch.mode!=='append'||batch.accountQuery!=='hmaide'||!['questions','sources','review'].every(k=>Array.isArray(batch[k])))throw Error('Expected the hmaide append template (schema 1)')
  const delta=structuredClone(previous.delta||{schema:1,questions:[],originalSources:{}})
  const sources=new Map(structuredClone(previous.sources||[]).map(s=>[s.urlOrAttachment||s.title,s]))
  const review=new Map((previous.review||[]).map(r=>[reviewKey(r),r]))
  const report={total:stats(),byYear:{}},articles=new Map(),blocked=new Set()
  function bucket(year,subject){
    const group=report.byYear[year]??=Object.create(null)
    return group[subject]??=stats()
  }
  for(const year of [1,2])for(const subject of Object.values(courses))bucket(year,subject)
  function count(row,field){report.total[field]++;row[field]++}
  function record(q,s,read){
    const row=bucket([1,2].includes(q.year)?q.year:0,clean(q.subject)||'待核对')
    const ref=s.urlOrAttachment||s.title
    if(ref){
      const old=sources.get(ref)
      const verified=batch.sourceVerified===true&&(s.accountId||s.account).toLowerCase()==='hmaide'
      const status=read?'read':'unread'
      if(!old||old.status==='unread'||verified&&(!old.verified||s.usageScope==='game'))sources.set(ref,{account:s.account,title:s.title,urlOrAttachment:s.urlOrAttachment,
        date:s.date,verified,usageScope:s.usageScope,status,entries:old?.entries||[]})
      if(!articles.has(ref))articles.set(ref,new Set())
      articles.get(ref).add(row)
    }
    if(!read)count(row,'unread')
    return row
  }
  function pending(entry,reasons){
    const {q,s,row}=entry
    const item={id:validId(q.id)?q.id:'',year:[1,2].includes(q.year)?q.year:0,subject:clean(q.subject),
      urlOrAttachment:s.urlOrAttachment,locator:s.locator,reasons}
    review.set(reviewKey(item),item);count(row,'pending')
  }
  for(const s of batch.sources)record(s||{},sourceInfo(s),s?.status!=='unread')
  for(const q of batch.review){
    if(!q)continue
    if(validId(q.id))blocked.add(q.id)
    const s=sourceInfo(q.source||q),row=record(q,s,q.status!=='unread')
    pending({q,s,row},['manual-review'])
  }
  const valid=[]
  for(const raw of batch.questions){
    const q=raw||{},s=sourceInfo(q.source),row=record(q,s,true),entry={q,s,row}
    count(row,'raw')
    const reasons=validate(q,s,batch.sourceVerified===true)
    if(blocked.has(q.id))continue
    if(reasons.length)pending(entry,reasons)
    else valid.push(entry)
  }
  report.total.articles=articles.size
  for(const rows of articles.values())for(const row of rows)row.articles++
  if(valid.length){
    const base=[...original,...delta.questions],known=new Map(),ids=new Map(),answers=new Map()
    const signatures=fingerprints([...base,...valid.map(e=>e.q)])
    // Inspect the entire batch before accepting a first occurrence: two new sources may disagree.
    signatures.forEach(({key,answer,invalid},i)=>{
      if(invalid)return
      if(!answers.has(key))answers.set(key,new Set())
      answers.get(key).add(answer)
      if(i<base.length){known.set(key,base[i]);ids.set(base[i].id,key)}
    })
    valid.forEach((entry,i)=>{
      const {q,s,row}=entry,{key,invalid}=signatures[base.length+i]
      if(invalid)return pending(entry,['empty-or-duplicate-option'])
      if(answers.get(key).size!==1)return pending(entry,['conflicting-answers'])
      const item=publicQuestion(q,s)
      if(ids.has(item.id)&&ids.get(item.id)!==key)return pending(entry,['id-collision'])
      ids.set(item.id,key)
      review.delete(reviewKey({id:q.id,...s}))
      const match=known.get(key)
      const article=sources.get(s.urlOrAttachment)
      const locator={id:match?.id||item.id,year:q.year,subject:item.subject,locator:s.locator}
      article.entries??=[]
      if(!article.entries.some(e=>e.id===locator.id&&e.locator===locator.locator&&e.year===locator.year))article.entries.push(locator)
      if(match){
        const other=match.year==='original'?(delta.originalSources[match.id]??=[]):(match.otherSources??=[])
        if(![match.source,...other].some(source=>source&&sourceKey(source)===sourceKey(s)))other.push(s)
        if(!other.length)delete match.otherSources
        count(row,'duplicates')
      }else{
        delta.questions.push(item);known.set(key,item);count(row,'added')
      }
    })
  }
  return {delta,sources:[...sources.values()],review:[...review.values()],report}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),files=args.filter(a=>a!=='--write')
  if(files.length>1||files[0]?.startsWith('-'))throw Error('Usage: node tools/study/import-hmaide.mjs [input.json] [--write]')
  const targets=['delta','sources','review'].map(k=>[k,new URL(`hmaide-${k}.json`,data)])
  const previous=Object.fromEntries(targets.map(([k,file])=>[k,read(file)]))
  const batch=read(files[0]||new URL('hmaide-import.json',data))
  const result=importBatch(batch,previous)
  console.log(JSON.stringify({write:args.includes('--write'),...result.report,bank:cards.length+result.delta.questions.length,review:result.review},null,2))
  if(args.includes('--write'))for(const [k,file] of targets){
    if(JSON.stringify(previous[k])!==JSON.stringify(result[k]))writeFileSync(file,JSON.stringify(result[k],null,2)+'\n')
  }
}
