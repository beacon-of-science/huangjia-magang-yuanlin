import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {PNG} from 'pngjs'
import {shopDoor,wishPoint,entrance} from '../src/layout.js'
import {routeBetween} from '../src/routes.js'

mkdirSync('test-output',{recursive:true})
const start=entrance(11),shop=[shopDoor.x,shopDoor.z]
assert(routeBetween([start.x,start.z],shop).length>2)
assert(routeBetween(shop,[wishPoint.x,wishPoint.z]).length>2)
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  for(const [width,height] of [[1440,900],[390,844]]){
    const touch=width<500
    const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,isMobile:touch})
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    p.on('console',e=>{if(e.type()==='error'||e.text().includes('Stale Blender bake'))errors.push(e.text())})
    p.setDefaultTimeout(30000)
    const click=s=>touch?p.tap(s):p.click(s)
    const visit=s=>p.waitForFunction(v=>document.querySelector('#place').textContent.includes(v),s)
    const action=s=>p.waitForFunction(v=>document.querySelector('#interact:not([hidden])')?.innerText.includes(v),s)
    async function walkTo(s){await p.keyboard.down('w');try{await action(s)}finally{await p.keyboard.up('w')}}
    async function snap(name){
      const png=PNG.sync.read(await p.screenshot({path:`test-output/life-${name}-${width}.png`}))
      const colors=new Set()
      for(let x=40;x<width-40;x+=6)for(let y=155;y<height-140;y+=6)colors.add(png.data.readUInt32BE(4*(x+width*y)))
      assert(colors.size>175,`Blank ${name}`)
    }
    await p.goto(pathToFileURL('Shunde-Explorer.html').href+'#chunlin');await visit('春霖园门前');await snap('chunlin')
    await click('#directory');await click('#site11');await click('#routeShop');await p.waitForSelector('#marker')
    assert.match(await p.innerText('#marker'),/7-Eleven/)
    await p.keyboard.down('Shift');await walkTo('进入 7-Eleven');await p.keyboard.up('Shift')
    await snap('store');await click('#interact');await visit('一楼 7-Eleven');await snap('inside')
    await walkTo('和红阿姨聊聊');await click('#interact');await p.waitForSelector('#reply')
    assert.equal(await p.innerText('.head h2'),'红阿姨');await click('#breakfast');assert(await p.isDisabled('#breakfast'))
    await click('#askTree');await snap('talk');await click('#askTree');await visit('许愿树下');await snap('hill')
    await walkTo('挂许愿牌');await click('#interact');assert(await p.isDisabled('#hang'))
    const text='顺德，愿每次相聚都尽兴。ewasd'
    await p.fill('#wishText',text);await click('#hang');await action('查看许愿牌');await snap('wish')
    await p.goto(pathToFileURL('Shunde-Explorer.html').href+'#wish');await p.reload();await visit('许愿树下')
    await walkTo('查看许愿牌');await click('#interact');assert.equal(await p.inputValue('#wishText'),text)
    await click('#unhang');await action('挂许愿牌');assert.equal(await p.evaluate(()=>localStorage.getItem('smu:wish')),null)
    for(const [id,name] of [[40,'医工楼'],[23,'康复楼'],[7,'综合馆']]){
      await click('#directory');await click('#site'+id);await click('#front');await action('进入'+name);await click('#interact');await visit('大堂')
      if(id===40){
        await click('#directory');await click('#room3');await visit('南塔一楼 S1-12 学术报告厅')
        await snap('bme-south');await click('#leave');await visit('大堂')
      }
      if(id===7){await click('#directory');await click('#room0');await visit('主球场');await snap('arena');await click('#leave');await visit('大堂')}
      await click('#leave');await action('进入'+name)
    }
    for(const id of [9,11]){
      await click('#directory');await click('#site'+id);await click('#floor3');await click('#room2');await visit('303 宿舍')
      await snap('dorm-'+id);await p.keyboard.down('w');await p.waitForTimeout(2500);await p.keyboard.up('w')
      await p.keyboard.down('a');await action('进入卫浴');await p.keyboard.up('a');await snap('balcony-'+id)
      await click('#interact');await visit('卫浴');await click('#leave');await visit('303 宿舍');await click('#leave');await visit('大堂');await click('#leave');await p.waitForSelector('#leave',{state:'hidden'})
    }
    console.log('Chunlin, convenience store, auntie, wish persistence, faculties, arena and two dorms verified',width)
    await p.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
