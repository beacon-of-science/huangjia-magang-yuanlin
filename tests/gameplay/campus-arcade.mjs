import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../../tools/build/offline-game.mjs'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {pressHud} from '../presentation/hud-helper.mjs'

const trailer=process.argv.includes('--trailer'),campus=trailer||process.argv.includes('--campus')
const out='local/test-output/v100-games',temp='local/temp/v100-games'
mkdirSync(out,{recursive:true})
// Use the real index, journal, HUD, audio, storage and embedded photo catalog.
// --campus additionally loads the full 3D world and tests movement after exit.
const probe={name:'arcade-test',enforce:'pre',transform(code,id){
  if(!id.endsWith('/src/core/main.js'))return
  if(campus)return code.replace('openStop(firstStop)','window.arcadeTest={state,keys};openStop(firstStop)')
  return `import '../presentation/ui/style.css'
    import {interfaceFor} from '../presentation/ui/ui.js'
    import {memories} from '../narrative/memories/encounters.js'
    const state={mode:'walk',memory:memories(),paused:false},keys=new Set()
    document.querySelector('#load').hidden=true
    interfaceFor([],state,{cats:[],clear:()=>keys.clear()})
    window.arcadeTest={state,keys}`
}}
const {output}=await build({configFile:false,cacheDir:temp+'/vite',publicDir:false,logLevel:'error',
  plugins:[probe,viteSingleFile()],build:{outDir:temp+'/unused',write:false,emptyOutDir:false}})
const source=output.find(o=>o.fileName==='index.html').source
const html=campus?compressModels(source):source
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,offline:true}),errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,300))})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.route('**/*',route=>{
    if(route.request().isNavigationRequest())return route.fulfill({contentType:'text/html',body:html})
    errors.push(route.request().url().slice(0,100));return route.abort()
  })
  const wait=ms=>page.waitForTimeout(ms),click=s=>page.locator(s).click(),paused=()=>page.evaluate(()=>arcadeTest.state.paused)
  const ready=()=>page.waitForFunction(()=>window.arcadeTest&&document.querySelector('#load').hidden,null,{timeout:120000})
  const journal=async mobile=>{await pressHud(page,mobile)('#journal');await pressHud(page,mobile)('#playNow')}
  const shot=async name=>{
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('#modal img')].map(m=>m.decode())))
    const image=PNG.sync.read(await page.screenshot({path:`${out}/${name}.png`}))
    const colors=new Set()
    for(let i=0;i<image.data.length;i+=388)colors.add(image.data.readUInt32BE(i))
    assert(colors.size>100,name+' blank')
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#overlay,#modal,.ca-bar,.ca-board,.ca-result>div')]
      .filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>n.className||n.id)),[],name+' overflow')
    assert.deepEqual(errors,[])
  }
  // Capture only gameplay. Duplicate the last frame across still intervals to
  // keep the original wall-clock timing when the compositor skips idle frames.
  async function record(name){
    if(!trailer)return async()=>{}
    const session=await page.context().newCDPSession(page),frames=[]
    session.on('Page.screencastFrame',({sessionId,data,metadata})=>{
      frames.push({at:metadata.timestamp,bytes:Buffer.from(data,'base64')})
      session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
    })
    await session.send('Page.startScreencast',{format:'jpeg',quality:94,maxWidth:1280,maxHeight:720,everyNthFrame:1})
    return async()=>{
      await wait(650);await session.send('Page.stopScreencast');await session.detach()
      assert(frames.length>10,name+' missing gameplay')
      const stream=[]
      for(let i=0;i<frames.length;i++){
        const end=frames[i+1]?.at??frames[i].at+.65
        while(stream.length<Math.round((end-frames[0].at)*30))stream.push(frames[i].bytes)
      }
      const encode=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30',
        '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','16','-preset','veryfast','-pix_fmt','yuv420p',
        '-movflags','+faststart',`${out}/${name}.mp4`],{input:Buffer.concat(stream),windowsHide:true})
      assert.equal(encode.status,0,encode.error?.message||encode.stderr?.toString())
      console.log(name,frames.length,'frames captured',stream.length/30,'seconds')
    }
  }
  await page.goto('http://arcade.test/#bridge',{timeout:120000});await ready()
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  const score=()=>page.locator('.ca-score b').evaluate(b=>Number(b.textContent))
  const result=async id=>{
    await page.waitForSelector('#ca-replay',{timeout:7000});await wait(240)
    const points=await score();assert(points>0,id+' no score')
    assert.equal(await page.evaluate(id=>arcadeTest.state.memory.get('arcade:'+id+':best'),id),points)
    await shot(id+'-result');return points
  }
  await journal(false);assert(await paused());await shot('activities')
  assert.equal(await page.locator('#free-exercise,#free-exam,#free-med,#stroll').count(),4)
  const location=await page.evaluate(()=>arcadeTest.state.pos?.toArray())
  const scores={}
  let stop=await record('memory')
  await click('#free-memory');await wait(460);await shot('memory-preview')
  const cards=page.locator('.ca-card'),labels=await cards.locator('b').allTextContents()
  const pairs=[...new Set(labels)].map(label=>[labels.indexOf(label),labels.lastIndexOf(label)])
  assert.equal(pairs.length,6);assert(pairs.every(([a,b])=>a!==b))
  if(!trailer)await click('.ca-tool')
  await page.waitForFunction(()=>!document.querySelector('.ca-up'));await wait(390)
  const turn=async i=>{await cards.nth(i).click();await wait(trailer?390:70)}
  await turn(pairs[0][0]);await turn(pairs[1][0]);await turn(pairs[2][0])
  if(!trailer)assert.equal(await page.locator('.ca-up').count(),2)
  await page.waitForFunction(()=>!document.querySelector('.ca-up'))
  for(const [index,pair] of pairs.entries()){
    await turn(pair[0]);await turn(pair[1])
    if(index===2){await wait(370);await shot('memory-playing')}
  }
  scores.memory=await result('memory');await stop()
  await click('#ca-replay');assert.equal(await score(),0);await click('#back');assert(await paused())

  stop=await record('puzzle');await click('#free-puzzle');await wait(360);await shot('puzzle-scrambled')
  await click('.ca-tool');assert(await page.isVisible('.ca-preview>img'));await wait(trailer?1200:80);await click('.ca-tool')
  const pieces=page.locator('.ca-puzzle .ca-board button')
  const slots=()=>pieces.evaluateAll(tiles=>tiles.map(n=>Math.round(parseFloat(n.style.left)*.03)+3*Math.round(parseFloat(n.style.top)*.03)))
  const solve=async mobile=>{
    for(let move=0;move<9;move++){
      const order=await slots(),a=order.findIndex((value,i)=>value!==i)
      if(a<0)break
      const b=order.indexOf(a)
      if(!mobile&&!move)await pieces.nth(a).dragTo(pieces.nth(b))
      else for(const i of [a,b]){
        if(mobile)await pieces.nth(i).tap();else await pieces.nth(i).click()
        if(trailer&&!mobile)await wait(270)
      }
      await wait(trailer&&!mobile?500:320)
      assert.equal((await slots())[a],a,'Swap failed')
      if(move===2&&!mobile)await shot('puzzle-playing')
    }
  }
  await solve(false);scores.puzzle=await result('puzzle');await stop()
  await click('#ca-replay');assert.equal(await score(),0);await click('#back')

  stop=await record('rhythm');await click('#free-rhythm');await click('.ca-cue')
  if(!trailer){
    await wait(440);await click('.ca-tool');const top=await page.locator('.ca-note').first().evaluate(n=>n.style.top)
    await wait(250);assert.equal(await page.locator('.ca-note').first().evaluate(n=>n.style.top),top)
    await click('.ca-cue')
  }
  for(let i=0;i<36;i++){
    const lane=await page.waitForFunction(()=>{
      if(!document.querySelector('.ca-result').hidden)return -1
      const lanes=[...document.querySelectorAll('.ca-lane')]
      return lanes.findIndex(b=>[...b.querySelectorAll('.ca-note')].some(n=>Math.abs(parseFloat(n.style.top)-83)<3))+1
    },null,{timeout:4500}).then(h=>h.jsonValue())
    if(lane===-1)break
    await page.keyboard.press('dfjk'[lane-1])
    if(i===9)await shot('rhythm-playing')
  }
  scores.rhythm=await result('rhythm');assert(scores.rhythm>1200);await stop()
  assert.deepEqual(await page.evaluate(()=>arcadeTest.state.pos?.toArray()),location)
  await click('#ca-exit');await page.waitForFunction(()=>!arcadeTest.state.paused)
  if(campus){
    await page.keyboard.down('w');await page.waitForFunction(p=>arcadeTest.state.pos.toArray().some((x,i)=>i!==1&&Math.abs(x-p[i])>.01),location)
    await page.keyboard.up('w')
  }
  await page.reload({timeout:120000});await ready()
  await page.setViewportSize({width:390,height:844});await journal(true)
  for(const [id,value] of Object.entries(scores))assert.equal(await page.textContent(`#free-${id} small`),'最佳 '+value)
  await shot('mobile-activities');await page.tap('#free-memory');await wait(400);await shot('mobile-memory')
  await page.tap('.ca-tool');await wait(360);await cards.first().tap();assert.equal(await page.locator('.ca-up').count(),1)
  await page.tap('#back');await page.tap('#free-puzzle');await shot('mobile-puzzle');await solve(true)
  await page.waitForSelector('#ca-games');await page.tap('#ca-games');await page.tap('#free-rhythm');await page.tap('.ca-cue')
  await page.waitForFunction(()=>[...document.querySelectorAll('.ca-note')].some(n=>parseFloat(n.style.top)>77))
  const target=await page.evaluate(()=>[...document.querySelectorAll('.ca-lane')].findIndex(b=>parseFloat(b.querySelector('.ca-note')?.style.top)>75))
  await page.locator('.ca-lane').nth(target).tap();assert(await score()>0);await shot('mobile-rhythm')
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!arcadeTest.state.paused)
  await page.setViewportSize({width:640,height:360});await journal(true);await page.tap('#free-memory');await wait(390);await shot('landscape-memory')
  await page.tap('#close');await page.waitForFunction(()=>!arcadeTest.state.paused)
  assert.deepEqual(errors,[]);console.log('Campus arcade passed',scores,campus?'full campus':'UI only')
}finally{await browser.close()}
