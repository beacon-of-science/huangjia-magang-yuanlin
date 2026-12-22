import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium,webkit,devices} from 'playwright'
import {PNG} from 'pngjs'

const url=process.env.MOBILE_URL||pathToFileURL(process.env.OFFLINE_HTML||'dist/index.html').href
const out='local/test-output/mobile-play'
mkdirSync(out,{recursive:true})
for(const [engine,name] of [[webkit,'iPhone 13'],[chromium,'Pixel 7']]){
  const android=engine===chromium
  if(process.env.MOBILE_ENGINE&&engine.name()!==process.env.MOBILE_ENGINE)continue
  const browser=await engine.launch(android?{channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']}:{})
  const page=await browser.newPage({...devices[name],offline:url.startsWith('file:')})
  const errors=[]
  page.setDefaultTimeout(60000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(name,e.message.slice(0,220))})
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,160))})
  const tap=selector=>page.locator(selector).tap()
  const frames=async n=>page.evaluate(async count=>{while(count--)await new Promise(requestAnimationFrame)},n)
  async function shot(label){
    await frames(2)
    const image=PNG.sync.read(await page.screenshot({path:`${out}/${engine.name()}-${label}.png`,scale:'css'}))
    const colors=new Set()
    for(let i=0;i<image.data.length;i+=304)colors.add(image.data.readUInt32BE(i))
    assert(colors.size>150,label+' blank')
    return image.data
  }
  try{
    await page.addInitScript(legacy=>{
      if(legacy){
        delete window.DecompressionStream
        delete Uint8Array.fromBase64
        delete Array.prototype.findLast
        delete Array.prototype.findLastIndex
        delete CanvasRenderingContext2D.prototype.roundRect
      }
      const create=document.createElement.bind(document),canvases=[]
      document.createElement=(tag,...args)=>{
        const node=create(tag,...args)
        if(tag==='canvas')canvases.push(new WeakRef(node))
        return node
      }
      window.canvasBytes=()=>canvases.reduce((sum,ref)=>{
        const canvas=ref.deref()
        return sum+(canvas?canvas.width*canvas.height*4:0)
      },0)
    },android)
    await page.goto(url,{timeout:90000})
    await page.waitForFunction(()=>!document.querySelector('#enterCampus')?.disabled)
    assert(await page.locator('#enterCampus').isVisible(),await page.innerText('#load'))
    const stats=await page.evaluate(()=>({ms:Math.round(performance.now()),canvasMB:Math.round(window.canvasBytes()/1e6)}))
    console.log(name,stats)
    await tap('#enterCampus');await page.waitForSelector('#load',{state:'hidden'})
    await page.waitForSelector('#stick');await tap('#run')
    const start=await shot('gate')
    const box=await page.locator('#stick').boundingBox()
    const pos={x:box.x+box.width/2,y:box.y+box.height/2}
    const cdp=android?await page.context().newCDPSession(page):null
    async function input(selector,action,x,y){
      if(cdp){
        const type={down:'touchStart',move:'touchMove',up:'touchEnd',cancel:'touchCancel'}[action]
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:action==='up'||action==='cancel'?[]:[{x,y}]})
      }else{
        // WebKit exposes tap but not continuous touch injection in Playwright.
        await page.dispatchEvent(selector,'pointer'+action,{pointerType:'touch',pointerId:5,clientX:x,clientY:y,buttons:action==='up'?0:1})
      }
    }
    await input('#stick','down',pos.x,pos.y)
    await input('#stick','move',pos.x,box.y+4)
    await page.waitForFunction(()=>document.querySelector('#place').textContent==='校园步道')
    await input('#stick','up',pos.x,box.y+4)
    await page.waitForFunction(()=>!document.querySelector('#stick span').style.transform)
    const moved=await shot('walk')
    assert(!start.equals(moved))
    await input('#scene','down',152,245);await input('#scene','move',292,318);await input('#scene','up',292,318)
    const turned=await shot('turn')
    assert(!moved.equals(turned))
    await input('#stick','down',pos.x,box.y+5);await input('#stick','cancel',pos.x,box.y+5)
    await page.waitForFunction(()=>!document.querySelector('#stick span').style.transform)
    await tap('#pause');await tap('#goSwans');await page.locator('#interact').filter({hasText:'观察黑天鹅'}).waitFor()
    await shot('swans');await tap('#interact');await tap('#swan-end')
    await page.evaluate(()=>location.hash='cat1')
    await page.locator('#interact').filter({hasText:'摸摸墨墨'}).waitFor()
    await tap('#interact');await tap('[data-action="paw"]')
    await page.locator('#petSession [role=status]').filter({hasText:'搭在了你手上'}).waitFor()
    await shot('paw');await tap('.pet-exit');await page.evaluate(()=>location.hash='')
    await page.waitForFunction(()=>document.querySelector('#place').textContent==='北大门')
    await page.setViewportSize({width:812,height:375});await frames(3)
    await tap('#hudMenu');await tap('#map');await page.waitForSelector('#bigmap canvas');await tap('#close')
    await tap('#pause');await tap('#goGarden');await page.locator('#interact').filter({hasText:'播种'}).waitFor()
    await tap('#interact');await tap('#seed0');await shot('landscape')
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('smu:garden:1'))[1].seed),0)
    await page.setViewportSize(devices[name].viewport);await frames(12);await shot('garden')
    // Restore a pursuit in the shipped HTML, without injecting source hooks.
    await page.evaluate(()=>{
      const key='smu:encounters:v2',log=new Map(JSON.parse(localStorage.getItem(key)||'[]'))
      log.set('security:wanted',true);log.set('security:count',23)
      localStorage.setItem(key,JSON.stringify([...log]))
    })
    await page.reload({timeout:90000});await tap('#enterCampus')
    await page.locator('#securityStatus').filter({hasText:'5 名保安追捕'}).waitFor()
    await page.locator('#detentionScene').filter({hasText:'接受检查'}).waitFor()
    await shot('detention');await tap('#skipDetention')
    await page.locator('#securityStatus').filter({hasText:'暂时禁驾'}).waitFor()
    assert.equal(await page.textContent('#place'),'北门值勤岗')
    assert(await page.locator('#stick').isVisible())
    assert(await page.evaluate(()=>{
      const log=new Map(JSON.parse(localStorage.getItem('smu:encounters:v2')))
      return !log.get('security:wanted')&&log.get('security:ban')>0&&log.get('security:caught')===1
    }))
    await tap('#pause');await page.dispatchEvent('#scene','webglcontextlost')
    await page.getByRole('button',{name:'重新载入'}).waitFor()
    assert(await page.locator('#overlay').isHidden())
    assert.deepEqual(errors,[])
    console.log(name,'Start, 10m run, turning, release, cancel, swans, paw, rotation, map, planting, pursuit reload, skip, penalty and recovery prompt passed')
  }catch(error){
    console.error(name,await page.locator('body').innerText({timeout:3000}).catch(()=>''),errors)
    await page.screenshot({path:`${out}/${engine.name()}-failed.png`,scale:'css',timeout:5000}).catch(()=>{})
    throw error
  }finally{await browser.close()}
}
