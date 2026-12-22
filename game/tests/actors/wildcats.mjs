import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import * as T from 'three'
import {campusCats,homes,nameCat} from '../../src/actors/animals/campus-cats.js'

const colony=campusCats(new T.Scene())
assert.equal(homes.length,8)
for(const key of ['name','coat','iris','size','trait'])assert.equal(new Set(homes.map(h=>h[key])).size,8)
const behaviors=new Set()
for(const cat of colony.cats){
  const {home:h}=cat,state={hour:8,pos:{x:h.x+6,z:h.z},speed:0}
  for(let i=0;i<960;i++){
    colony.update(i/20,state);behaviors.add(cat.behavior)
    assert(Math.hypot(cat.anchor.x-h.x,cat.anchor.z-h.z)<=h.range+.001)
    assert(Number.isFinite(cat.root.rotation.y))
  }
  state.hour=12
  for(let i=0;i<120;i++)colony.update(48+i/20,state)
  assert(cat.sleep>.95)
  state.raining=true
  for(let i=0;i<20;i++)colony.update(54+i/20,state)
  assert.equal(cat.behavior,'shelter')
  state.hour=8;state.raining=false;state.speed=5;state.pos.x=h.x+.9
  colony.update(55,state);assert.equal(cat.behavior,'flee')
  const name=cat.name
  for(const text of ['<b>你好','abc&','1"','\'','123456789']){
    assert(nameCat(cat,text));assert.equal(cat.name,name)
  }
}
for(const mode of ['walk','jump','chase','nap'])assert(behaviors.has(mode),mode)

mkdirSync('local/renders/deep',{recursive:true})
const probe={name:'wildcat-test',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('openStop(firstStop)',
    `window.catTest={state,cats,openStop,camera,hero,lens};openStop(firstStop)`)
}}
const server=await createServer({configFile:false,plugins:[probe],server:{host:'127.0.0.1',port:0,watch:null,forwardConsole:false},logLevel:'error'})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  for(const mobile of [false,true]){
    const width=mobile?390:1050,height=mobile?844:680,errors=[]
    const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
    p.setDefaultTimeout(20000)
    const error=text=>{if(!errors.includes(text)){errors.push(text);console.error(text)}}
    p.on('pageerror',e=>error(e.message));p.on('console',m=>{if(m.type()==='error')error(m.text())})
    await p.goto(server.resolvedUrls.local[0]+'#cat0');await p.waitForSelector('#load[hidden]',{state:'attached'})
    const tap=selector=>mobile?p.tap(selector):p.click(selector)
    const shot=async name=>{
      const img=PNG.sync.read(await p.screenshot({path:`local/renders/deep/cats-${width}-${name}.png`}))
      const colors=new Set()
      for(let i=0;i<img.data.length;i+=236)colors.add(img.data.readUInt32BE(i))
      assert(colors.size>150,'blank '+name)
    }
    for(const i of mobile?[7]:[0,1,2,3,4,5,6,7]){
      await p.evaluate(i=>{catTest.openStop('cat'+i);catTest.state.hour=8},i)
      await p.waitForFunction(i=>catTest.state.near?.label.includes(catTest.cats.cats[i].name),i,{timeout:5000}).catch(async err=>{
        console.error('Cat access',i,await p.evaluate(()=>[catTest.state.near?.label,catTest.state.pos.toArray()]));throw err
      })
      await tap('#interact');await p.waitForSelector('#petSession')
      assert((await p.textContent('#petSession h2')).includes(homes[i].name))
      await tap('[data-action=call]');await p.waitForFunction(()=>catTest.state.pet.action==='call')
      await shot('cat'+i)
      if(i===0||mobile){
        await tap('#catRename');await p.fill('#catNickname','<b>猫');await p.keyboard.press('Enter')
        await p.waitForSelector('#petSession output:not(:empty)')
        await p.fill('#catNickname','南医P7');await p.keyboard.press('Enter')
        assert.equal(await p.textContent('#petSession h2'),'南医P7')
        assert.equal(await p.evaluate(()=>catTest.state.memory.get('care'+catTest.state.pet.id)),1)
        if(mobile)await tap('#catPhoto');else await p.keyboard.press('p')
        await p.waitForSelector('#ph-shutter');assert(!await p.isVisible('#petSession'))
        assert(!await p.isChecked('#ph-player'))
        await tap('#ph-shutter');await p.waitForSelector('#ph-save')
        assert.equal(await p.locator('#ph-review img').evaluate(async img=>{await img.decode();return Math.max(img.naturalWidth,img.naturalHeight)}),1920)
        await shot('portrait');await tap('#ph-back');await tap('#close')
      }else{
        if(i===4){await tap('[data-action=play]');await p.waitForSelector('[data-action=play].responding');await shot('wand')}
        await tap('.pet-exit')
      }
    }
    await p.evaluate(()=>localStorage.setItem('smu:cat:name:1','<b>bad</b>'))
    await p.reload();await p.waitForSelector('#load[hidden]',{state:'attached'})
    assert.equal(await p.evaluate(i=>catTest.cats.cats[i].name,mobile?7:0),'南医P7')
    assert.equal(await p.evaluate(()=>catTest.cats.cats[1].name),homes[1].name)
    assert.deepEqual(errors,[]);await p.close();console.log('Cat interactions passed',width)
  }
}finally{await browser?.close();await server.close()}
