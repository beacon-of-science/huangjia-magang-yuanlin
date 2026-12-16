import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

mkdirSync('test-output',{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const lecture='春华堂四栋 · 4102 教室',computer='秋实堂一栋 · 2F 计算机实验室'
const lab='秋实堂二栋 · 1F 物理实验室',anatomy='秋实堂四栋 · 2F 局解实验室',dance='秋实堂 · 一楼舞房'

// The central skeleton chart has an orange diagram and a teal heading above the guide.
function checkChart(image){
  const {width,height,data}=PNG.sync.read(image)
  let orange=0,teal=0
  for(let y=Math.floor(height*.23);y<height*.51;y++)for(let x=Math.floor(width*.4);x<width*.6;x++){
    const i=4*(y*width+x),r=data[i],g=data[i+1],b=data[i+2]
    if(r>140&&r>g*1.55&&g>b*1.5)orange++
    if(g>45&&g>r*1.8&&b>r*1.8&&Math.abs(g-b)<18)teal++
  }
  assert(orange>200&&teal>300,`Missing anatomy chart: ${orange} orange, ${teal} teal pixels`)
}

async function test(width,height){
  const mobile=width<500
  const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:mobile,isMobile:mobile})
  const touch=mobile&&await p.context().newCDPSession(p)
  // Chromium can reset navigator.onLine on file navigation with a second CDP session.
  if(touch){
    await touch.send('Network.enable')
    await touch.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1})
  }
  p.setDefaultTimeout(30000)
  const fail=msg=>errors.push(`${width} ${p.url().split('/').pop()}: ${msg}`)
  p.on('pageerror',e=>fail(e.message))
  p.on('console',e=>{if(e.type()==='error'||e.text().includes('Stale Blender bake'))fail(e.text())})
  p.on('request',r=>{if(/^https?:/.test(r.url()))fail(r.url())})
  const press=s=>mobile?p.tap(s):p.click(s)
  const shot=name=>p.screenshot({path:`test-output/teaching-${name}-${width}.png`})
  const action=label=>p.locator('#interact').filter({hasText:label}).waitFor()
  async function visit(label){
    await p.locator('#place').filter({hasText:label}).waitFor()
    assert.equal(await p.textContent('#place'),label)
    assert.equal(await p.isVisible('#leave'),label.includes(' · '),label)
  }
  async function open(file,label){
    await p.goto(new URL('../dist/'+file,import.meta.url).href)
    await p.waitForSelector('#load[hidden]',{state:'attached'})
    assert.equal(await p.evaluate(()=>navigator.onLine),false,'Expected an offline browser')
    await visit(label)
  }
  // Sample the scene without the HUD, which changes even when standing still.
  async function frame(name){
    const pixels=await p.locator('#scene').evaluate(canvas=>new Promise(resolve=>requestAnimationFrame(()=>{
      const ctx=document.createElement('canvas').getContext('2d')
      ctx.drawImage(canvas,0,0,96,64)
      resolve(Array.from(new Uint32Array(ctx.getImageData(0,0,96,64).data.buffer)))
    })))
    assert(new Set(pixels).size>150,`${name}: blank scene`)
    return {pixels,image:await shot(name)}
  }
  async function walkTo(label){
    if(mobile){
      const box=await p.locator('#stick').boundingBox()
      assert(box,'Missing touch joystick')
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+8}]})
    }else await p.keyboard.down('w')
    try{await action(label)}finally{
      if(mobile)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      else await p.keyboard.up('w')
    }
  }
  async function enter(file,name){
    await open(file+'.html',name+'楼前')
    await frame(file.toLowerCase())
    await press('#run');await walkTo('进入'+name+'一栋')
    if(mobile)await press('#interact');else await p.keyboard.press('e')
    await visit(name+'一栋 · 1 楼大堂')
  }
  async function floor(n,rooms){
    await press('#teachingFloor'+n)
    const wing=await p.textContent('dialog h2')
    const visible=await p.locator('dialog .grid button:visible').allTextContents()
    try{assert.deepEqual(visible,rooms,`${wing} ${n}F rooms`)}catch(e){
      fail(e.message);await shot(`floor-${await p.locator('.primary[id^=teachingWing]').getAttribute('id')}-${n}`)
    }
  }
  async function back(wing,n,outside=false){
    await press('#leave');await visit(`${wing} · ${n} 楼大堂`)
    if(outside){
      await press('#leave');await action('进入'+wing)
      assert(await p.isHidden('#leave'))
    }
  }
  async function check(name,run){
    const before=errors.length
    try{await run();console.log(width,name,errors.length===before?'OK':'FAILED')}
    catch(e){
      await shot('failed-'+name).catch(()=>{})
      fail(`${name}: ${e.message}`);console.error(width,name,e.message)
    }
  }
  await check('spring',async()=>{
    await enter('Chunhua','春华堂')
    await press('#directory');await press('#teachingWing17')
    await press('#teachingFloor0')
    assert(await p.getByRole('button',{name:/讨论室/}).isVisible(),'春华四栋 · 全部应包含讨论室')
    await floor(3,['4301 教室','4302 教室'])
    await press('#lobby');await visit('春华堂四栋 · 3 楼大堂')
    await press('#directory');await press('#teachingFloor0');await press('#room2')
    await visit('春华堂四栋 · 讨论室');await back('春华堂四栋',3)
    await press('#directory')
    await floor(2,['4202 教室'])
    await floor(1,['4102 教室','4101 教室'])
    await press('#room0');await visit(lecture);await frame('4102')
    await press('#directory');await press('#teachingPhoto')
    assert.equal(await p.locator('.real').getAttribute('alt'),'春华堂四栋 4102 教室')
    await press('#compare');await visit(lecture)
    const photo=p.locator('#referencePhoto.expanded #photoLarge img')
    await photo.waitFor();assert.equal(await photo.evaluate(async img=>{await img.decode();return img.naturalWidth}),1269)
    await press('#photoClose')
    await back('春华堂四栋',1,true)
  })
  await check('autumn',async()=>{
    await enter('Qiushi','秋实堂')
    await press('#directory');await floor(2,['2F 计算机实验室','1203 教室管理中心'])
    await press('#room1');await visit(computer);await frame('computer')
    await back('秋实堂一栋',2)
    await press('#directory');await press('#teachingWing4')
    await floor(1,['1F 物理实验室','秋实堂一楼舞房'])
    await press('#room0');await visit(lab);await frame('lab')
    await back('秋实堂二栋',1)
    await press('#directory');await press('#teachingWing20')
    await floor(3,['3F 系解实验室']);await floor(2,['2F 局解实验室'])
    await press('#room0');await visit(anatomy)
    const {pixels:start}=await frame('anatomy')
    await walkTo('交谈');await visit(anatomy)
    const {pixels:end,image}=await frame('gallery')
    checkChart(image)
    const changed=end.filter((v,i)=>Math.abs((v&255)-(start[i]&255))>20).length/end.length
    assert(changed>.12,`Anatomy aisle: only ${(changed*100).toFixed(1)}% of pixels changed`)
    console.log(width,'Anatomy movement',`${(changed*100).toFixed(1)}%`)
    await back('秋实堂四栋',2)
    await press('#directory');await press('#teachingWing3')
    await floor(1,['1F 维修室','1106 教室管理中心','秋实堂一楼舞房'])
    await press('#danceHall');await visit(dance);await frame('dance')
    await back('秋实堂一栋',1,true)
    await press('#directory');await p.fill('#findSite','舞房');await press('#danceHall');await visit(dance)
    await back('秋实堂一栋',1,true)
  })
  for(const [file,label] of [['Lecture.html',lecture],['Computer.html',computer],['index.html#lab',lab],['Anatomy.html',anatomy],['Dance.html',dance]]){
    await check(file==='index.html#lab'?'Lab':file.split('.')[0],()=>open(file,label))
  }
  await p.close()
}
try{await test(1440,900);await test(390,844);assert.equal(errors.length,0,errors.join('\n'))}finally{await browser.close()}
