import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {legacySurvey,navigationOutput,navigationPage,checkOverview} from './navigation-page.mjs'
import {pressHud} from '../presentation/hud-helper.mjs'
import {scenicPoints,collegeGardens,gateway} from '../../src/world/map/layout.js'
import {accessible,routeBetween} from '../../src/world/map/routes.js'

for(const {name,point} of [...scenicPoints,...collegeGardens]){
  assert(accessible(...point)&&routeBetween([gateway.x,37],point).length>1,name)
}
const screens=process.argv.indexOf('--screens')
const screenshots=screens>=0&&mkdtempSync(join(process.argv[screens+1]||navigationOutput,'campus-labels-'))
if(screenshots)console.log(screenshots)
const hooks={name:'landmark-check',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return `import {landmarkStops} from '../world/map/landmark-points.js';\n`+code.replace('openStop(firstStop)',`
    window.check={${legacySurvey?'bird,':''}ui,state,world,camera,follow,fieldView,travel,guideByKey,landmarkStops}
    openStop(firstStop)`)
}}
const serve=await navigationPage({probe:hooks})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  for(const [width,height] of [[1366,820],[390,844]]){
    const mobile=width<500
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
    page.on('pageerror',e=>errors.push(e.message))
    const entry=await serve(page)
    const click=pressHud(page,mobile)
    async function snapshot(name){
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      const {data}=PNG.sync.read(await page.screenshot(screenshots?{path:join(screenshots,`${name}-${width}.png`)}:{}))
      const colors=new Set()
      for(let y=height*.2|0;y<height*.8;y+=8)for(let x=width*.1|0;x<width*.9;x+=8)colors.add(data.readUInt32BE((y*width+x)*4))
      assert(colors.size>150,`${name} is blank`)
    }
    await page.goto(entry+(legacySurvey?'':'#map'))
    let coverage
    if(legacySurvey){
      await page.waitForSelector('#pins .pin3d:visible')
      for(const mode of ['oblique','vertical','zoomIn','zoomIn']){
        await click('#'+mode)
        await snapshot(mode)
        const {names,bad}=await page.evaluate(()=>{
          const pins=[...document.querySelectorAll('#pins button:not([hidden])')]
          const boxes=pins.map(pin=>pin.getBoundingClientRect())
          const controls=[...document.querySelectorAll('#identity,#directory,#projection,#magnify,#walk,#planControls,#north,#scale,#osm,nav')]
          boxes.push(...controls.map(el=>el.getBoundingClientRect()).filter(r=>r.width))
          const bad=pins.filter((pin,i)=>{
            const a=boxes[i],span=pin.querySelector('span')
            return !span?.offsetWidth||!span.textContent.trim()||parseFloat(getComputedStyle(span).fontSize)<13||
              a.left<0||a.top<0||a.right>innerWidth||a.bottom>innerHeight||
              boxes.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)
          }).map(p=>p.title)
          return {names:pins.map(p=>p.title),bad}
        })
        assert.deepEqual(bad,[],mode);assert(names.length>=8,mode)
        console.log(width,mode,names.length,'readable labels')
      }
      coverage=await page.evaluate(()=>{
        const {bird}=window.check,select=document.querySelector('#landmarkPicker select')
        const options=[...select.querySelectorAll('optgroup option')],missing=[]
        for(const option of options){
          select.value=option.value;select.dispatchEvent(new Event('change'));bird.update()
          const pin=document.querySelector('#pins .selectedPin:not([hidden])')
          if(pin?.getAttribute('aria-label')!==option.text||!pin?.querySelector('span').offsetWidth){missing.push(option.text);continue}
          for(const [key,id] of [['daokang',15],['eastClass',39]]){
            if(document.querySelectorAll(`#pins :is([data-key="${key}"],[data-site="${id}"]):not([hidden])`).length>1)missing.push(key+' repeated')
          }
          const box=pin.getBoundingClientRect(),style=pin.style
          const dx=box.left+1+parseFloat(style.getPropertyValue('--tip-x'))-innerWidth/2
          const dy=box.top+1+parseFloat(style.getPropertyValue('--tip-y'))-innerHeight/2
          if(Math.hypot(dx,dy)>1)missing.push(option.text)
        }
        return {count:options.length,missing}
      })
      assert.deepEqual(coverage.missing,[])
      await click('#alignment');await page.waitForSelector('#alignment[data-ready=true]')
      assert.equal(await page.locator('#planFocus optgroup option').count(),46)
      for(const {key,name} of scenicPoints){
        await page.selectOption('#planFocus',key)
        await page.waitForSelector(`#pins .selectedPin[data-key="${key}"]`)
        assert.equal(await page.innerText(`#pins .selectedPin[data-key="${key}"]`),name)
      }
      await click('#walk');await page.waitForSelector('#walkLabels')
      const missing=await page.evaluate(()=>{
        const {ui,camera,world,follow,travel,guideByKey,landmarkStops}=window.check
        return [...guideByKey.values(),...landmarkStops].filter(p=>{
          travel(p);follow(1/60);camera.updateMatrixWorld();ui.updateBuildingLabels(camera,world)
          const site=p.number===17?22:p.site,entrance={daokang:15,eastClass:39}[p.key]
          const selector=site==null?`[data-key="${p.key}"]`:`[data-site="${site}"]`
          const pin=document.querySelector(`#nearbyBuildings ${selector}`)
          return !pin?.querySelector('span').offsetWidth||entrance&&!document.querySelector(`#nearbyBuildings [data-site="${entrance}"]`).hidden
        }).map(p=>p.key)
      })
      if(missing.length)errors.push([width,'missing walk labels',missing])
      await snapshot('walk')
      await click('#map')
    }else{
      await page.waitForSelector('#bigmap canvas',{timeout:90000})
      coverage={count:await page.locator('#guideList .guideGo').count()}
      await checkOverview(page,mobile)
      await click('#map')
    }
    const symbol=page.locator('.poi.mapSymbol:visible').first()
    if(await symbol.count()){
      const text=await symbol.getAttribute('title')
      if(!mobile){
        await symbol.hover();assert.equal(await page.innerText('.mapHint:visible'),text)
        await page.mouse.move(0,0);assert(await page.isHidden('.mapHint'))
      }
      await symbol.focus();assert.equal(await page.innerText('.mapHint:visible'),text)
    }
    for(const code of ['03','16','28','29']){
      await page.fill('#guideSearch',code)
      assert.equal(await page.locator('.poi:visible span:visible').count(),code==='03'?1:2,code)
    }
    await page.fill('#guideSearch','');await click('#gardenTab');await snapshot('map')
    const count=await page.locator('.gardenRow').count()
    assert.equal(coverage.count,46+45+count)
    assert.equal(await page.locator('.gardenPin:visible').count(),count)
    assert.equal(await page.locator('.gardenRow b,.gardenPin b').count(),0)
    for(const {name,key} of [...scenicPoints,...collegeGardens]){
      await page.fill('#guideSearch',name)
      assert(await page.isVisible(`.gardenRow[data-key="${key}"]`),name)
      assert(await page.isVisible(`.gardenPin[data-key="${key}"]`),name)
    }
    for(const [term,key] of [['十七孔橋','hongqiao'],['龍舟','dragon'],['停車場','parking'],['怡園','yiyuan'],['東區教學樓','eastClass'],['圍牆','yiyuanWall'],['景湖西階','lake'],['親水平台','lake']]){
      await page.fill('#guideSearch',term)
      assert(await page.isVisible(`.gardenRow[data-key="${key}"]`),term)
    }
    for(const [term,key,id] of [['道康苑','daokang',15],['东区教学楼','eastClass',39]]){
      await page.fill('#guideSearch',term)
      assert.equal(await page.locator(`.gardenPin[data-key=${key}]:visible,.buildingPin[data-site="${id}"]:visible`).count(),1)
    }
    await page.fill('#guideSearch','景湖碼頭');assert(await page.isVisible('#guideEmpty'))
    await page.fill('#guideSearch','38');assert.equal(await page.locator('.gardenRow:visible').count(),0)
    await page.fill('#guideSearch','得月橋')
    if(legacySurvey){
      await click('.gardenRow[data-key=deyue] .guideRoute')
      await page.waitForSelector('#marker')
      assert(await page.evaluate(()=>{
        const {state:{target,route},fieldView}=window.check,p=fieldView('deyue')
        return target.field&&target.garden&&target.key===p.key&&target.x===p.x&&target.z===p.z&&route?.path.length>1
      }))
      await click('#map');await page.waitForSelector('.gardenPin.routeTarget[data-key=deyue] span')
      await click('#close')
      await click('#marker');await click('#jumpStop');await page.waitForSelector('#nearbyBuildings [data-key=deyue]')
    }else{
      await click('.gardenRow[data-key=deyue] .guideGo')
      await page.waitForFunction(()=>document.querySelector('#place').textContent==='得月桥')
    }
    await snapshot('deyue')
    await click('#map');await page.fill('#guideSearch','牡丹亭');await click('.gardenPin[data-key=mudan]')
    if(legacySurvey)await page.waitForFunction(()=>window.check.state.field?.key==='mudan')
    else await page.waitForFunction(()=>document.querySelector('#place').textContent==='牡丹亭')
    await snapshot('mudan')
    console.log(width,coverage.count,'locatable names,',count,'unnumbered map entries')
    await page.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
