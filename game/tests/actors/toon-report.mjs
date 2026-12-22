import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const report=new URL('../../../local/archive/2026-12-18/html/Shunde-Character-Validation.html',import.meta.url)
for(const [,name] of readFileSync(report,'utf8').matchAll(/(?:src|href)="([^"#]+)"/g)){
  if(name.startsWith('data:'))continue
  const path=new URL(name,report)
  assert.equal(path.protocol,'file:');assert(existsSync(fileURLToPath(path)),name)
}
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const [width,height] of [[1280,900],[390,844]]){
    const page=await browser.newPage({offline:true,viewport:{width,height},hasTouch:width===390})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    await page.goto(report.href)
    const counts=await page.evaluate(async()=>{
      for(const image of document.images){image.loading='eager';await image.decode()}
      for(const v of document.querySelectorAll('video')){
        if(v.readyState<1)await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=reject})
        if(!Number.isFinite(v.duration))throw Error('Missing movie duration')
      }
      return [document.images.length,...Array.from(document.querySelectorAll('video'),v=>v.duration)]
    })
    assert.equal(counts[1],10);assert(counts.slice(2).every(s=>Math.abs(s-87.8)<.02))
    const main=page.locator('.compare.m input')
    await main.press('End');assert.equal(await main.evaluate(o=>o.parentElement.style.getPropertyValue('--split')),'100%')
    await main.press('Home');assert.equal(await main.evaluate(o=>o.parentElement.style.getPropertyValue('--split')),'0%')
    await main.evaluate(o=>{o.value=50;o.dispatchEvent(new Event('input'));o.blur()})
    await page.locator('#face').evaluate(el=>el.scrollIntoView())
    await page.screenshot({path:`local/renders/toon/report-${width}.png`})
    for(const item of await page.locator('article').all()){
      const controls=item.locator('select')
      assert.equal(await controls.first().locator('option').count(),22)
      await controls.last().selectOption('0.25');await controls.first().selectOption({label:'自行車'})
      const video=item.locator('video')
      await page.waitForFunction(v=>!v.seeking&&v.readyState>=2&&v.currentTime>20,await video.elementHandle())
      const clip=await video.evaluate(v=>{v.pause();return [v.currentTime,v.playbackRate]})
      assert.equal(clip[1],.25);assert(Math.abs(clip[0]-Number(await controls.first().inputValue()))<1)
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    assert.deepEqual(errors,[]);console.log({width,counts,errors});await page.close()
  }
}finally{await browser.close()}
