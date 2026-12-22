import {chromium} from 'playwright'
import {pressHud} from '../presentation/hud-helper.mjs'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'
const baseline=process.env.BEFORE_HTML||'../local/archive/2026-12-18/html/Shunde-Explorer.original-20261218.html'
assert(!readFileSync(baseline).equals(readFileSync('dist/index.html')),'Baseline must be historical')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const out='local/renders/toon/'
mkdirSync(out,{recursive:true})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}}),errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  const ready=()=>page.waitForSelector('#load[hidden]',{state:'attached'})
  const tap=pressHud(page,false)
  const load=async label=>{
    await page.goto(pathToFileURL(label?'dist/index.html':baseline).href+'#cat0');await ready()
  }
  await load('')
  await page.evaluate(()=>{
    localStorage.setItem('smu:cat:name:0','酥酥')
    localStorage.setItem('smu:encounters:v2',JSON.stringify([['shirt',2],['female',true],['care0',1],['school',5]]))
  })
  await load('-Character-Remastered')
  const shared=await page.evaluate(()=>localStorage.getItem('smu:cat:name:0')==='酥酥')
  console.log({shared});assert(shared)
  await page.waitForFunction(()=>document.querySelector('#interact')?.textContent.includes('酥酥'))
  await tap('#interact');await tap('#ms-field');await tap('#ms-trait0');await tap('#ms-retry');await tap('#ms-trait1')
  await page.waitForSelector('#ms-visit');await page.screenshot({path:out+'field.png'})
  await tap('#ms-visit');await page.waitForSelector('[data-action=pet].responding');await page.waitForTimeout(1150)
  await page.screenshot({path:out+'stroke.png'})
  if(process.argv.includes('--movie')){
    const video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','24','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',out+'campus-pet.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
    const done=once(video,'close')
    try{
      for(const [id,length] of [['pet',3.6],['feed',5.2]]){
        await tap(`[data-action=${id}]`)
        const start=performance.now()
        for(let n=0;n<length*24;){
          const buffer=await page.screenshot({type:'jpeg',quality:91})
          const due=Math.ceil((performance.now()-start)*.024)
          do{if(!video.stdin.write(buffer))await once(video.stdin,'drain');n++}while(n<due&&n<length*24)
          await pause(Math.max(0,start+n*1000/24-performance.now()))
        }
      }
    }finally{video.stdin.end();assert.equal((await done)[0],0)}
  }
  await tap('[data-action=feed]');await page.waitForTimeout(1500)
  await page.screenshot({path:out+'pet-game.png'});await tap('.pet-exit')
  await tap('#weather');await tap('#envTab1')
  const presets=page.locator('#env-crowdDensity')
  assert.equal(await presets.locator('option').count(),6)
  for(const n of ['0','0.15','0.48','1.35','1.8','1'])await presets.selectOption(n)
  await tap('#envDone');await tap('#college')
  assert.equal(await page.getAttribute('#gender1','aria-pressed'),'true')
  assert.equal(await page.getAttribute('[data-shirt="2"]','aria-pressed'),'true')
  await page.selectOption('#hairStyle','2');await page.selectOption('#style-layer','4');await page.selectOption('#style-lower','2')
  await page.screenshot({path:out+'outfit-menu.png'});await tap('#later')
  await page.reload();await ready()
  const saved=await page.evaluate(()=>Object.fromEntries(JSON.parse(localStorage.getItem('smu:encounters:v2'))))
  assert(saved.fieldCat0&&saved.female&&saved.hair===2&&saved.shirt===2&&saved.school===5&&saved.layer===4&&saved.lower===2)
  await tap('#journal');assert.match(await page.locator('#modal').innerText(),/观察册.+1\/8/)
  await page.screenshot({path:out+'journal.png'});await tap('#close')
  assert.deepEqual(errors,[])
  writeFileSync(out+'offline.json',JSON.stringify({shared,saved,errors},null,2))
  console.log('Offline migration, journal, clothing and crowd controls passed',saved)
}finally{await browser.close()}
