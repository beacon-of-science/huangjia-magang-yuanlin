import assert from 'node:assert/strict'
import {pressHud} from '../presentation/hud-helper.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {PNG} from 'pngjs'
import {mkdirSync} from 'node:fs'

mkdirSync('local/test-output',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  for(const [width,height] of [[1240,760],[390,844]]){
    const mobile=width<500,errors=[]
    const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:mobile,isMobile:mobile})
    p.setDefaultTimeout(38000)
    p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    const click=pressHud(p,mobile)
    const tick=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const go=async key=>{await p.goto(pathToFileURL(process.env.OFFLINE_HTML||'dist/index.html').href+'#'+key);await tick()}
    const at=label=>p.waitForFunction(s=>document.querySelector('#place').textContent.includes(s),label)
    const snap=async name=>{
      await tick()
      const image=PNG.sync.read(await p.screenshot({path:`local/test-output/release-${width}-${name}.png`}))
      const colors=new Set()
      for(let i=0;i<image.data.length;i+=400)colors.add(image.data.readUInt32BE(i))
      assert(colors.size>160,`${name} blank`)
    }
    try{
      await go('map');await p.waitForSelector('#bigmap canvas');await snap('map');await click('#close')
      await go('room303');await at('303 宿舍');assert.equal(await p.evaluate(()=>navigator.onLine),false)
      await click('#roomTools');await click('.arrange summary');await click('[data-shirt="2"]');await p.selectOption('#decor0','4')
      await click('#pc0');await p.waitForSelector('#study');await click('#pomodoro');await p.waitForFunction(()=>document.querySelector('#pomodoro').textContent.includes('24:'))
      await snap('desktop');await click('#standUp');await tick();await p.reload();await at('303 宿舍')
      await click('#roomTools');await click('.arrange summary');assert.equal(await p.inputValue('#decor0'),'4')
      assert.equal(await p.getAttribute('[data-shirt="2"]','aria-pressed'),'true')
      await click('#stairs4');await at('楼梯间');await snap('stairs')
      await click('#run');await p.keyboard.down('w');await p.waitForFunction(()=>document.querySelector('#interact').textContent.includes('进入4楼'));await p.keyboard.up('w');await click('#interact');await at('4 楼大堂')
      await click('#roomTools');await click('#stairs3');await at('楼梯间');await p.keyboard.down('w');await p.waitForFunction(()=>document.querySelector('#interact').textContent.includes('进入3楼'));await p.keyboard.up('w');await click('#interact');await at('3 楼大堂')
      console.log(width,'desk, local settings, up and down stairs OK')
      await go('lecture');await at('4102');await click('#roomTools');await click('#class-seats');await click('#class-seat-J16');await p.waitForSelector('#study');await snap('lecture');await click('#standUp');await tick()
      await click('#directory');await click('#rooftop');await at('虹桥与凌云塔');await snap('roof')
      await click('#weather');await click('#envMoment4');await click('#envRate0');await click('#sky5');await tick();await p.waitForTimeout(1100);await snap('storm')
      await click('#sound');await click('#snap');await click('#ph-settings');await p.selectOption('#ph-filter','3');await click('#ph-settings');await click('#ph-shutter')
      await p.waitForSelector('#ph-review img');await p.waitForFunction(()=>document.querySelector('#ph-review img').naturalWidth>0)
      const dims=await p.locator('#ph-review img').evaluate(i=>[i.naturalWidth,i.naturalHeight]);assert.equal(Math.max(...dims),1920)
      await click('#ph-album');await p.waitForFunction(()=>document.querySelector('#ph-albumStatus').value.includes('已存'))
      await click('#ph-back');await click('#close');await tick();await click('#leave');await at('春华堂四栋 · 1 楼大堂')
      console.log(width,'lecture, roof, storm, HD photo and exit OK',dims)
      await click('#journal');await click('#writeDiary');await p.fill('#diaryForm textarea','<em>顺德</em> 今天去了天台。');await click('#saveDiary')
      await p.reload();await at('4102');await click('#journal');assert.equal(await p.locator('#personal span').textContent(),'<em>顺德</em> 今天去了天台。')
      await click('#personal .news');await click('#deleteDiary');await click('#deleteDiary');assert.equal(await p.locator('#personal .news').count(),0)
      await click('#album');await click('.album-grid button');assert.equal(await p.locator('.album-detail img').evaluate(i=>i.naturalWidth),dims[0])
      await click('#albumDelete');await click('#albumConfirm');await p.waitForFunction(()=>!document.querySelector('.album-grid button'))
      await click('#back');await click('#playNow');await click('#free-exam');await p.waitForSelector('#ms-answer0');await click('#close');await tick()
      await click('#journal');await click('#playNow');await click('#free-exercise');await p.waitForSelector('#exerciseGame');await snap('exercise');await p.keyboard.press('Space');await tick();await p.keyboard.press('Escape');await p.waitForSelector('#exerciseGame',{state:'detached'})
      console.log(width,'album, diary, optional activities and outdoor exercise OK')
      assert.deepEqual(errors,[])
    }catch(e){await p.screenshot({path:`local/test-output/release-${width}-failed.png`});console.error(await p.locator('body').innerText(),errors);throw e}
    finally{await p.close()}
  }
}finally{await browser.close()}
