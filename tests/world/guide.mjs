import {chromium} from 'playwright'
import {mkdirSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {guide} from '../../src/world/map/guide.js'

mkdirSync('local/test-output',{recursive:true})
assert.deepEqual(readdirSync('dist').filter(f=>f.endsWith('.html')),['index.html'])
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  for(const [width,height] of [[1440,900],[390,844]]){
    const mobile=width<500
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,offline:true})
    page.setDefaultTimeout(14000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const click=q=>mobile?page.tap(q):page.click(q)
    const at=text=>page.waitForFunction(v=>document.querySelector('#place').textContent===v,text)
    const open=async key=>{
      await page.goto(new URL('../../dist/index.html#'+key,import.meta.url).href)
      await page.waitForSelector('#load[hidden]',{state:'attached'})
    }
    async function snap(name){
      await page.screenshot({path:`local/test-output/guide-${name}-${width}.png`})
    }
    await open('map');await page.waitForSelector('#bigmap')
    assert.equal(await page.locator('.guideRow').count(),46)
    for(const [w,h] of [[320,640],[844,390],[568,320],[width,height]]){
      await page.setViewportSize({width:w,height:h})
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
      const issues=await page.evaluate(()=>{
        const bounds=document.querySelector('#bigmap').getBoundingClientRect(),pins=Array.from(document.querySelectorAll('.poi'),b=>b.getBoundingClientRect())
        return pins.filter((a,i)=>a.left<bounds.left||a.right>bounds.right||a.top<bounds.top||a.bottom>bounds.bottom||
          pins.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.1)).length
      })
      assert.equal(issues,0,'Pin overlap at '+w)
    }
    await snap('map')
    await page.fill('#guideSearch','16');assert.equal(await page.locator('.poi:visible').count(),2)
    await page.fill('#guideSearch','许愿树');assert.equal(await page.locator('.poi:visible').getAttribute('data-key'),'16w')
    await click('[data-key="16w"] .guideRoute');await page.waitForSelector('#marker');assert.match(await page.innerText('#marker'),/湿地公园/)
    await click('#map');await click('#original')
    const markers=await page.evaluate(async()=>{
      const image=document.querySelector('#atlas');await image.decode()
      const bounds=image.getBoundingClientRect(),ctx=document.createElement('canvas').getContext('2d')
      ctx.canvas.width=2048;ctx.canvas.height=1533;ctx.drawImage(image,0,0,2048,1533)
      return Array.from(document.querySelectorAll('.atlasPin'),pin=>{
        const box=pin.getBoundingClientRect(),u=(box.left+box.width/2-bounds.left)/bounds.width*2048,v=(box.top+box.height/2-bounds.top)/bounds.height*1533
        const rgb=ctx.getImageData(u-12,v-12,24,24).data
        let red=0;for(let i=0;i<rgb.length;i+=4)if(rgb[i]-rgb[i+1]>75&&rgb[i]>155)red++
        return [pin.dataset.key,red]
      })
    })
    assert.equal(markers.length,46);assert.deepEqual(markers.filter(([,red])=>red<270),[],'Red number is not under the interactive target')
    await snap('original')
    await click('.atlasPin[data-key="24"]');await at('春霖园（尚进书院）')
    await click('#interact');await at('春霖园 · 1 楼大堂');await click('#leave')
    for(const p of guide.filter(point=>!mobile||[13,14,16,21,24,26,28,29,35,36,40,43].includes(point.number))){
      await click('#map');await click(`.poi[data-key="${p.key}"]`);await at(p.name)
      if([13,14,16,21,24,26,35,36,40,43].includes(p.number))await snap(p.key)
      if([14,21,26,34,36].includes(p.number)){
        await page.waitForSelector('#interact:not([hidden])');await click('#interact');await page.waitForSelector('#leave')
        if(p.number===14){
          await click('#directory');await click('#room0');await at('学术厅 · 学术报告厅');await snap('hall');await click('#leave')
          await at('学术厅 · 1 楼大堂')
        }
        await click('#leave');await page.waitForSelector('#map')
      }
    }
    // Cross the outer wall into the open-air yard before taking the indoor door.
    for(const [key,site] of [['23','春草园'],['25','春晖园']]){
      await open(key);await page.waitForSelector('#interact:not([hidden])')
      await snap(key+'-portal')
      await page.keyboard.down('w')
      try{
        await page.waitForSelector('#interact[hidden]',{state:'attached'})
        await page.waitForFunction(s=>document.querySelector('#interact:not([hidden])')?.innerText==='进入'+s,site)
      }finally{await page.keyboard.up('w')}
      await snap(key+'-court');await click('#interact');await at(site+' · 1 楼大堂')
      await click('#leave');await page.waitForSelector('#map')
    }
    await open('plan');await page.waitForSelector('#alignment[data-ready=true]')
    assert.equal(await page.locator('#planFocus optgroup option').count(),46)
    await page.selectOption('#planFocus','guide-26');await click('.pin3d[data-key="26"]');await at('陶然轩')
    await open('13');await at('图书馆')
    await open('16w');await at('湿地公园 · 西区')
    console.log(width,'guide marker overlay, navigation, room entrances and hash travel passed')
    await page.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
