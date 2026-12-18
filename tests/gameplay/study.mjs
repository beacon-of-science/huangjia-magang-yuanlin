import {chromium} from 'playwright'
import {pressHud} from '../presentation/hud-helper.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {mkdirSync} from 'node:fs'

mkdirSync('local/test-output',{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
async function shot(p,name){
  const png=PNG.sync.read(await p.screenshot({path:`local/test-output/study-${name}.png`}))
  const colors=new Set(),values=[]
  // Portrait study panels occupy the bottom half. Include shelves and lighting
  // above the book, while keeping the motion comparison away from the HUD.
  if(png.width<500)for(let y=0;y<png.height*.48;y+=2)for(let x=0;x<png.width;x+=2){
    colors.add(png.data.readUInt32BE(4*(y*png.width+x)))
  }
  for(let y=100;y<Math.min(png.height*.48,420);y+=4)for(let x=35;x<png.width*.64;x+=4){
    const offset=4*(y*png.width+x)
    colors.add(png.data.readUInt32BE(offset));values.push(png.data[offset])
  }
  assert(colors.size>110,`${name}: empty 3D view`)
  return values
}
async function test(width,height){
  const mobile=width<500
  const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:mobile,isMobile:mobile})
  p.setDefaultTimeout(24000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error'||e.text().includes('Stale Blender bake'))errors.push(e.text())})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  const press=pressHud(p,mobile)
  const action=label=>p.waitForFunction(s=>document.querySelector('#interact:not([hidden])')?.innerText.includes(s),label)
  const location=label=>p.waitForFunction(s=>document.querySelector('#place').innerText.includes(s),label)
  const enter=async()=>{if(mobile)await press('#interact');else await p.keyboard.press('e')}
  await p.goto(pathToFileURL(process.env.OFFLINE_HTML||'dist/index.html').href+'#library')
  await location('图书馆前廊');await shot(p,'steps-'+width)
  await p.keyboard.down('w');await action('进入图书馆');await p.keyboard.up('w');await enter()
  await location('图书馆 · 2 楼大堂');await shot(p,'hall-'+width)
  await p.keyboard.down('w');await action('进入自习室');await p.keyboard.up('w');await enter()
  await location('图书馆 · 自习室');await action('坐下学习')
  const standing=await shot(p,'room-'+width)
  await enter();await p.waitForSelector('#study');assert.match(await p.innerText('#seatNumber'),/^A0[34] 座$/)
  const seated=await shot(p,'seated-'+width)
  assert(seated.filter((v,i)=>Math.abs(v-standing[i])>20).length>seated.length*.25)
  await press('#deskView');const first=await shot(p,'page-'+width)
  assert(first.filter((v,i)=>Math.abs(v-seated[i])>20).length>first.length*.1)
  await p.waitForFunction(()=>document.querySelector('#focusTime').innerText!=='00:00')
  await press('#focusPause');const time=await p.innerText('#focusTime')
  await press('#nextPage');assert.equal(await p.innerText('#pageCounter'),'2 / 4')
  await press('#noteToggle');await p.fill('#studyNote','校园比例尺 1:2000 ');await p.keyboard.type('ewasd')
  const note=await p.inputValue('#studyNote');assert(note.endsWith('ewasd'))
  await p.waitForTimeout(1020);assert.equal(await p.innerText('#focusTime'),time)
  await press('#focusPause');await press('#standUp');await p.waitForSelector('#study',{state:'hidden'})
  await action('坐下学习');await enter();await press('#noteToggle');assert.equal(await p.inputValue('#studyNote'),note)
  await press('#noteToggle');await p.setInputFiles('#textFile',{name:'课程.txt',mimeType:'text/plain',buffer:Buffer.from('<b>练习</b>\n'+'今日课程。'.repeat(150))})
  await p.waitForFunction(()=>document.querySelector('#chapterTitle').textContent==='课程')
  assert((await p.innerText('#passage')).startsWith('<b>练习</b>'));assert.equal(await p.locator('#passage b').count(),0)
  await press('#nextPage');assert(await p.locator('#nextPage').isDisabled())
  for(const [w,h] of [[width,height],[320,640],[844,390],[667,375]]){
    await p.setViewportSize({width:w,height:h})
    const issues=await p.evaluate(()=>{
      const els=['study','standUp','bookNav','bookTitle','deskView','openText','noteToggle','seatNumber'].map(id=>document.getElementById(id))
      return els.filter(el=>{const r=el.getBoundingClientRect();return r.left<0||r.right>innerWidth+.1||r.top<0||r.bottom>innerHeight+.1||el.scrollWidth>el.clientWidth+1}).map(el=>el.id)
    })
    assert.deepEqual(issues,[],`${w}px: ${issues}`)
  }
  await p.setViewportSize({width,height});await p.keyboard.press('Escape');await p.waitForSelector('#study',{state:'hidden'})
  await press('#leave');await location('2 楼大堂');await press('#directory');await press('#room4');await location('二楼电子阅览区')
  await shot(p,'digital-'+width);await action('坐下学习');await enter();await press('#standUp')
  await press('#leave');await location('2 楼大堂')
  for(const [room,id,n] of [['单人学习舱','P18',18],['研讨室 7','R7-3',4],['四楼赠书专区','C06',24]]){
    await press('#directory');await press('#selectSeat');await p.selectOption('#readingArea',room)
    assert.equal(await p.locator('#seats button').count(),n);await press('#seat-'+id)
    await location(room);assert.equal(await p.innerText('#seatNumber'),id+' 座')
    await shot(p,`${id}-${width}`);await press('#standUp');await press('#leave')
    if(n===4){await location('研讨室');await press('#leave')}
    await location('2 楼大堂')
  }
  await press('#leave');await action('进入图书馆')
  await p.goto(pathToFileURL(process.env.OFFLINE_HTML||'dist/index.html').href+'#study');await p.reload();await action('坐下学习');await enter()
  assert.equal(await p.innerText('#pageCounter'),'2 / 4');await press('#noteToggle');assert.equal(await p.inputValue('#studyNote'),note)
  await p.close();console.log('Library arcade, lobby, study, TXT, notes, timing, digital room and exit verified',width)
}
try{await test(1440,900);await test(390,844);assert.deepEqual(errors,[])}finally{await browser.close()}
