import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {build,normalizePath} from 'vite'
import {chromium} from 'playwright'
import {available} from '../../src/narrative/memories/encounters.js'

// Check both edges of each window, including the distinction between a zero
// score (played) and no result yet. No chapter or quest state is supplied.
function eligible(id,hour,flags={},weather=0,mode='walk'){
  return !!available(id,{hour,weather,mode},new Map(Object.entries(flags)))
}
for(const [id,from,to,flags] of [
  ['dragon',7,19],['dance',17,23],['comic',16,23],['student',16,20],
  ['exam',8,17,{study:true}],['exam',8,17,{model:true}],
  ['service',8,19,{returned:true}],['service',8,19,{study:true}],['service',8,19,{model:true}],
  ['race',7,19,{ran:true}],['cup',16,22,{basket:0}],['cup',16,22,{trained:true}]
]){
  assert.deepEqual([from-.01,from,to-.01,to].map(h=>eligible(id,h,flags)),
    [false,true,true,false],`${id} ${JSON.stringify(flags)}`)
  if(flags)assert.equal(eligible(id,from),false,`${id} needs a local prerequisite`)
}
for(const id of ['dragon','race']){
  assert.deepEqual([0,1,2].map(w=>eligible(id,12,{ran:true},w)),[true,true,false],id)
  for(const mode of ['bike','scooter','car'])assert.equal(eligible(id,12,{ran:true},0,mode),false)
}
assert.equal(eligible('dance',18,{},2),true)
assert.equal(eligible('exam',12,{returned:true}),false)

// Bundle the two production modules and their styles in memory. Only the
// dialog shell and the handoff to a 3D activity belong to the test page.
const entry=normalizePath(fileURLToPath(new URL('../../encounter-page.js',import.meta.url)))
const fixture=`
  import './src/presentation/ui/style.css'
  import {memories} from './src/narrative/memories/encounters.js'
  import {encounters} from './src/narrative/events/medical-story.js'
  import {createElement,MessageCircle,Heart,NotebookPen,Check,X} from 'lucide'
  const icons={MessageCircle,Heart,NotebookPen,Check,X}
  const dialog=document.querySelector('#overlay'),modal=document.querySelector('#modal')
  const memory=memories(),state={memory,hour:12,weather:0,mode:'walk',inside:{card:{visible:!memory.get('card')}}}
  const close=()=>dialog.close(),starts=[]
  const cmd=(id,icon,label)=>'<button class="cmd" id="'+id+'">'+label+'</button>'
  function panel(id,icon,title,body){
    modal.innerHTML='<header class="head"><i data-i="'+icon+'"></i><h2>'+title+'</h2>'+
      '<button class="xbtn" id="close"><i data-i="X"></i></button></header>'+body
    modal.querySelector('#close').onclick=close
    for(const node of modal.querySelectorAll('[data-i]'))node.replaceWith(createElement(icons[node.dataset.i]))
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
  }
  const story=encounters({state,cmd,panel,close,start:kind=>starts.push(kind)})
  Object.assign(window,{state,story,starts})
`
const bundle=await build({
  root:fileURLToPath(new URL('../../',import.meta.url)),configFile:false,logLevel:'error',
  plugins:[{name:'encounter-page',
    resolveId(id){if(normalizePath(id)===entry)return entry},
    load(id){if(normalizePath(id)===entry)return fixture}
  }],
  build:{write:false,lib:{entry,formats:['iife'],name:'EncounterPage'}}
})
const {output}=Array.isArray(bundle)?bundle[0]:bundle
const script=output.find(o=>o.type==='chunk'&&o.isEntry)
const css=output.find(o=>o.type==='asset'&&o.fileName.endsWith('.css'))
assert.ok(script&&css,'missing test bundle or stylesheet')
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>${css.source}</style><body><dialog id="overlay"><div id="modal"></div></dialog>
  <script src="/fixture.js"></script></body></html>`

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
  const page=await browser.newPage({hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.setDefaultTimeout(3500)
  await page.route('**/*',route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:html})
    if(path==='/fixture.js')return route.fulfill({contentType:'text/javascript',body:script.code})
    return route.abort()
  })
  await page.goto('https://story.test/')
  assert.deepEqual(errors,[])
  const fresh=async(width,height)=>{
    await page.setViewportSize({width,height})
    await page.evaluate(()=>localStorage.clear())
    await page.reload()
  }
  const opened=()=>page.locator('#overlay[open]').count()
  const text=()=>page.locator('#med-story').innerText()
  const read=key=>page.evaluate(key=>state.memory.get(key),key)
  const can=id=>page.evaluate(id=>!!story.eligible(id),id)
  const change=values=>page.evaluate(values=>{Object.assign(state,values)},values)
  const button=id=>page.locator('#ms-'+id)
  const fits=async()=>{
    const issues=await page.evaluate(()=>{
      const dialog=document.querySelector('#overlay'),box=dialog.getBoundingClientRect(),issues=[]
      if(box.left<0||box.right>innerWidth+1||box.top<0||box.bottom>innerHeight+1)issues.push('dialog')
      // Short landscape screens can scroll vertically inside the dialog.
      for(const el of [dialog,...dialog.querySelectorAll('#modal,.head,section,figure,p,button,.ms-choices,.ms-model')]){
        if(el.scrollWidth>el.clientWidth+1)issues.push('overflow '+(el.id||el.className||el.tagName))
      }
      const rects=[]
      for(const el of dialog.querySelectorAll('#med-story button')){
        const r=el.getBoundingClientRect()
        if(r.height<44||r.width<44)issues.push('touch size '+el.id)
        if(rects.some(b=>b.right>r.left&&r.right>b.left&&b.bottom>r.top&&r.bottom>b.top))issues.push('overlap '+el.id)
        rects.push(r)
      }
      return issues
    })
    assert.deepEqual(issues,[],`layout at ${page.viewportSize().width}px: ${issues.join(', ')}`)
  }
  const open=async(id,expected=true)=>{
    assert.equal(await opened(),0,`previous dialog still open before ${id}`)
    await page.evaluate(id=>story.open(id),id)
    assert.equal(await opened(),Number(expected),id)
    if(expected)await fits()
  }
  const tap=async id=>{
    await button(id).tap()
    if(await opened())await fits()
  }
  const close=()=>page.locator('#close').tap()

  // Each path starts independently, and returning the card is a one-time action.
  for(const captainFirst of [false,true]){
    await fresh(captainFirst?390:320,640)
    if(captainFirst){
      await open('captain')
      assert.equal(await button('return').count(),0)
      await close();await page.reload()
    }
    await open('card')
    assert.match(await text(),captainFirst?/阿岑找的/:/预约单/)
    await tap('leave')
    assert.equal(await read('card'),undefined)
    assert.equal(await page.evaluate(()=>state.inside.card.visible),true)
    await open('card');await tap('take')
    assert.equal(await page.evaluate(()=>state.inside.card.visible),false)
    await page.reload()
    assert.equal(await read('card'),true)
    assert.equal(await can('service'),false)
    await open('captain');await tap('return');await tap('leave')
    await page.reload()
    assert.equal(await read('returned'),true)
    assert.equal(await can('service'),true)
    assert.equal(await can('exam'),false)
    await open('captain')
    assert.equal(await button('return').count(),0)
    await tap('practice')
    assert.deepEqual(await page.evaluate(()=>starts),['basket'])
  }

  // An untouched save can join open activities directly. Re-evaluate changing
  // conditions on the same instance, including when the player comes back.
  await fresh(1280,780)
  await change({hour:17,weather:2});await open('dragon',false)
  await open('dance');await tap('join')
  await change({weather:1,mode:'bike'});await open('dragon',false)
  await change({mode:'walk'});await open('dragon');await tap('join')
  assert.deepEqual(await page.evaluate(()=>starts),['dance','dragon'])
  await page.evaluate(()=>localStorage.setItem('smu:medical-story:v1',JSON.stringify({step:'end',line:'voice'})))
  await page.reload();await change({hour:17})
  await open('dance');await tap('join')
  assert.deepEqual(await page.evaluate(()=>starts),['dance'])
  assert.equal(await read('study'),undefined)
  await page.evaluate(()=>state.memory.set('incident'))
  await open('student',false);await open('patrol');await tap('help');await tap('leave')
  await page.reload();await change({hour:17})
  assert.equal(await read('incident'),false)
  assert.equal(await read('helped'),true)
  await open('patrol',false);await open('student');await tap('duty');await tap('leave')

  // Study and anatomy are alternative entry points. Opening either alone
  // does not grant credit, and an incomplete paper must not replace a score.
  for(const [source,width,height] of [['lecture',320,640],['model',667,375]]){
    await fresh(width,height)
    await open('exam',false);await open(source)
    assert.equal(await can('exam'),false)
    if(source==='lecture'){
      await tap('read');await tap('leave')
      assert.equal(await read('model'),undefined)
    }else{
      await tap('part3');await page.reload();await open('model')
      assert.equal(await button('part3').getAttribute('aria-pressed'),'true')
      assert.equal(await button('part0').getAttribute('aria-pressed'),'false')
      assert.equal(await read('study'),undefined)
      await close()
    }
    await page.reload();await change({hour:17});await open('exam',false)
    await change({hour:8});await open('exam')
    await tap('answer0');await close()
    assert.equal(await read('exam'),undefined)
    assert.equal(await read('exam:failures'),undefined)
    await open('exam')
    for(const answer of [0,1,2,3])await tap('answer'+answer)
    assert.equal(await page.locator('h2').innerText(),'期末考 · 0 分')
    assert.match(await text(),/挂科 · 待补考/)
    assert.equal(await page.locator('#med-story > p:not(.ms-say)').count(),4)
    await page.reload();assert.equal(await read('exam'),0)
    assert.equal(await read('exam:failures'),1)
    await open('lecture');assert.match(await text(),/上次考了 0 分/);await close()
    await open('exam')
    for(const answer of [1,0,2,3])await tap('answer'+answer)
    assert.equal(await page.locator('h2').innerText(),'期末考 · 50 分')
    assert.equal(await read('exam:failures'),2)
    assert.equal(await page.locator('#med-story > p:not(.ms-say)').count(),2)
    await tap('retry')
    for(const [i,answer] of ['左心房','右心房','左心室','右心室'].entries()){
      assert.ok((await text()).includes(`${i+1} / 4`))
      assert.equal(await read('exam'),2)
      await page.getByRole('button',{name:answer,exact:true}).tap()
      await fits()
    }
    assert.equal(await page.locator('h2').innerText(),'期末考 · 100 分')
    assert.match(await text(),/补考通过/)
    assert.equal(await page.locator('#med-story > p:not(.ms-say)').count(),0)
    await tap('leave');await page.reload()
    assert.equal(await read('exam'),4)
    assert.equal(await read('exam:failures'),2)
    assert.equal(await read('exam:retaken'),true)
    await open('lecture');assert.match(await text(),/上次考了 100 分/)
  }
  assert.deepEqual(errors,[])
  console.log('Free encounters OK: both card orders, exams and retries, persisted results, independent events, time/weather and touch layouts')
}finally{await browser.close()}
