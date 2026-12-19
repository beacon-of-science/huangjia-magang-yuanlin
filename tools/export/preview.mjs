import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {renameSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

// Take the actual WebGL output before HUD composition. No source photos or video are spliced in.
for(const path of ['local/renders/videos','local/test-output'])mkdirSync(path,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const page=await browser.newPage({viewport:{width:1600,height:900},acceptDownloads:true})
page.setDefaultTimeout(16000)
const problems=[]
page.on('pageerror',e=>problems.push(e.message))
const keys=async (down,buttons)=>{for(const key of buttons)await page.keyboard[down?'down':'up'](key)}
const click=selector=>page.locator(selector).click()
const delay=ms=>page.waitForTimeout(ms)
async function field(key,duration,button='w',first=true){
  await click('#directory');await click('#field-'+key)
  if(first)await page.keyboard.press('v')
  await delay(320);await clip(key,duration,[button])
}
async function view(i){
  await click('#journal');await page.locator('.item').nth(i).click();await click('#compare')
  await page.locator('#referencePhoto.expanded').waitFor()
  await page.locator('#photoLarge img').evaluate(el=>el.decode())
  await click('#photoClose');await delay(240)
}
async function clip(label,duration,buttons=[]){
  await page.screenshot({path:`local/test-output/view-${label}.png`})
  await page.evaluate(()=>window.cameraRoll.state==='inactive'?window.cameraRoll.start():window.cameraRoll.resume())
  await keys(true,buttons);await delay(duration);await keys(false,buttons)
  await page.evaluate(()=>window.cameraRoll.pause())
  console.log(label,await page.locator('#place').textContent())
}
try{
  await page.goto(pathToFileURL('dist/index.html').href+'#walk');await page.locator('#load').waitFor({state:'hidden'})
  await page.evaluate(()=>{
    const canvas=document.querySelector('#scene'),stream=canvas.captureStream(30)
    const recording=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:12500000})
    const clips=[]
    recording.ondataavailable=e=>clips.push(e.data)
    recording.onstop=()=>{
      const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(clips,{type:'video/webm'}))
      link.download='walk.webm';link.click()
    }
    window.cameraRoll=recording
  })
  await view(0)
  await page.evaluate(()=>window.cameraRoll.start());await delay(1750)
  await page.evaluate(()=>window.cameraRoll.pause())
  await clip('north',3050,['w'])
  await field('screen',2050,'a')
  await field('parking',2800,'w')
  await field('arena',2250,'d')
  await field('stands',2250,'a')
  await field('chunhua',2340,'d')
  await field('gallery',2260,'w',false)
  await field('qiushi',2440,'a')
  await field('bme',2210,'d')
  await field('rehab',2200,'a')
  await field('daokang',2250,'w')
  await field('eastClass',2100,'w')
  await view(1);await clip('admin',3080,['w'])
  await field('zijing',2740,'w',false)
  await page.keyboard.press('v')
  await view(3);await clip('library',3020,['w'])
  await field('taoran',2210,'a')
  await field('ruyi',2260,'d')
  await field('chunlinGate',2240,'w')
  await field('seven',2070,'d')
  await field('yiyuan',2300,'a')
  await field('guixin',2240,'w')
  await field('yiyuanWall',2680,'w')
  await field('chuncao',2020,'w')
  await field('dormLane',3700,'w',false)
  await view(10);await clip('chunfeng',2490,['w'])
  await field('courtyard',2040,'a')
  await field('wetland',2420,'w')
  await field('deyue',2720,'w')
  await field('deyueLake',2380,'a')
  await field('hongqiao',3000,'w')
  await field('mudan',2140,'a')
  await field('adminWest',2550,'w')
  await field('eastSteps',2660,'w')
  await field('dragon',3100,'a')
  await view(4);await page.keyboard.press('v');await click('#interact');await delay(300);await clip('lake',2650,['w'])
  await click('#interact');await page.keyboard.press('v');await view(5);await clip('bridge',2510,['d'])
  await view(6);await clip('pagoda',2680,['a'])
  await field('across',2830,'w')
  await field('crossing',2450,'w')
  await field('clinic',2450,'w')
  await page.keyboard.press('t');await click('#directory');await click('#site22');await click('#room2')
  await page.locator('#interact').waitFor();await delay(1140);await clip('terrace',3190)
  await click('#interact');await click('#leave');await page.keyboard.press('t');await view(3);await delay(1120);await clip('night',2250,['d'])
  const ready=page.waitForEvent('download')
  await page.evaluate(()=>window.cameraRoll.stop())
  await (await ready).saveAs('local/test-output/walk.webm')
  assert.deepEqual(problems,[])
}finally{await browser.close()}
const encode=spawn('ffmpeg.exe',['-loglevel','error','-y','-i','local/test-output/walk.webm','-ss','1.78','-an','-vf','fps=30','-pix_fmt','yuv420p','-c:v','libx264','-crf','18','-preset','fast','-movflags','+faststart','local/test-output/Shunde-Walk.mp4'],{windowsHide:true,stdio:'inherit'})
const [code]=await once(encode,'close');assert.equal(code,0)
renameSync('local/test-output/Shunde-Walk.mp4','local/renders/videos/Shunde-Walk.mp4')
