import assert from 'node:assert/strict'
import {legacySurvey,navigationPage,checkOverview} from '../world/navigation-page.mjs'
import {pressHud} from './hud-helper.mjs'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {gateway,stairApproach} from '../../src/world/map/layout.js'
import {routeBetween} from '../../src/world/map/routes.js'

// Exercise the live sources without running the project's offline-package writer.
const testHooks={name:'building-label-checks',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js')){
    return code.replace('openStop(firstStop)',`window.labelTest={sites,state,camera,world,ui,scene,openStop,front(site){
      travel({...site,field:true,pitch:-.2,...stairApproach(site.id)})
      follow(1/60);camera.updateMatrixWorld();ui.updateBuildingLabels(camera,world)
    }};openStop(firstStop)`)
  }
  if(id.endsWith('/src/world/map/survey.js'))return code.replace('return {camera,toggle,update,align}',`
    window.focusRoof=id=>{
      const anchor=buildings.find(item=>item.p.site.id===id).anchor
      camera.position.sub(orbit.target).add(anchor);orbit.target.copy(anchor)
      zoom(5/camera.zoom);update()
    }
    return {camera,toggle,update,align}`)
}}
const serve=await navigationPage({probe:testHooks})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
async function checkPins(page,selector,bounds,expected){
  const result=await page.evaluate(({selector,bounds})=>{
    const rect=document.querySelector(bounds).getBoundingClientRect()
    const boxes=[...document.querySelectorAll(selector)].map(el=>el.getBoundingClientRect()).filter(b=>b.width)
    const issues=boxes.filter((a,i)=>a.left<rect.left||a.right>rect.right||a.top<rect.top||a.bottom>rect.bottom||
      boxes.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))
    return {count:boxes.length,issues:issues.length}
  },{selector,bounds})
  assert.equal(result.issues,0,`${selector} overlap at ${page.viewportSize().width}`)
  if(expected)assert.equal(result.count,expected,`${selector} at ${page.viewportSize().width}`)
  else assert(result.count>0,selector)
}
async function scenePixels(page){
  const {width,height,data}=PNG.sync.read(await page.screenshot())
  const values=[]
  for(let y=Math.floor(height*.25);y<height*.7;y+=9)for(let x=Math.floor(width*.18);x<width*.82;x+=9)values.push(data.readUInt32BE((y*width+x)*4))
  assert(new Set(values).size>110,'Blank scene')
  return values
}
async function checkInscription(page,key){
  const boxes=await page.evaluate(async key=>{
    const {scene,camera,openStop}=window.labelTest
    openStop(key)
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const face=scene.getObjectByName('NorthGate_Calligraphy')
    const point=(x,y)=>{
      const p=face.position.clone().set((x/1136-.5)*17.82,(.5-y/146)*2.32,0)
      face.localToWorld(p).project(camera)
      return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2]
    }
    // Six separate brush silhouettes in the crop of video frame 218 s.
    return [[82,192],[278,350],[432,519],[597,701],[779,845],[921,1055]].map(([a,b])=>[...point(a,13),...point(b,136)])
  },key)
  const {width,height,data}=PNG.sync.read(await page.screenshot())
  for(const [i,[x,y,right,bottom]] of boxes.entries()){
    const name=`${key} ${width} ${'南方医科大学'[i]}`
    assert(x>0&&y>0&&right<width&&bottom<height,`${name} clipped`)
    const halves=[0,0]
    for(let v=Math.ceil(y);v<bottom;v++)for(let u=Math.ceil(x);u<right;u++){
      const n=(v*width+u)*4
      if(data[n]>145&&data[n+1]>124&&data[n]-data[n+2]>50&&data[n+1]-data[n+2]>22)halves[Number(v>(y+bottom)/2)]++
    }
    assert(Math.min(...halves)>.025*(right-x)*(bottom-y),`${name} missing golden strokes: ${halves}`)
  }
  console.log(key,width,'six gate characters present in both halves of each projected glyph')
}
try{
  for(const [width,height] of [[1366,820],[390,844]]){
    const mobile=width<500
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
    page.setDefaultTimeout(20000)
    page.on('pageerror',error=>{errors.push(error.message);console.error(error)})
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    const entry=await serve(page)
    const click=pressHud(page,mobile)
    const search=term=>page.fill('#guideSearch',term)
    await page.goto(entry+'#map');await page.waitForSelector('#bigmap',{timeout:90000})
    assert.equal(await page.locator('.guideRow').count(),46)
    assert.equal(await page.locator('.buildingRow').count(),45)
    for(const [w,h] of [[320,640],[568,320],[844,390],[width,height]]){
      await page.setViewportSize({width:w,height:h})
      await click('#guideTab');await checkPins(page,'.poi','#bigmap',46)
      await click('#buildingTab');await checkPins(page,'.buildingPin','#bigmap',45)
    }
    const sites=await page.evaluate(()=>window.labelTest.sites.map(({id,name,x,z})=>({id,name,x,z})))
    assert.equal(sites.length,45)
    for(const {id,name,x,z} of sites){
      if(!mobile)assert(routeBetween([gateway.x,37],[x,z]).length>1,name)
      await search(name)
      assert(await page.locator(`.buildingRow[data-site="${id}"]`).isVisible(),name)
      assert(await page.locator(`.buildingPin[data-site="${id}"]`).isVisible(),name)
    }
    for(const [term,id] of [['春華堂第２號樓',5],['秋實堂五棟',21],['学生公寓 g',32],['學術廳',44],['春风园北座',9],['运动区东馆',37],['s1-12',40]]){
      await search(term);assert.equal(await page.locator('.buildingRow:visible').getAttribute('data-site'),String(id))
    }
    await search('春华堂');assert.equal(await page.locator('.buildingRow:visible').count(),6)
    await search('泳池附楼');assert.doesNotMatch(await page.innerText('.buildingRow:visible'),/暂称/)
    await search('春草園');assert.equal(await page.locator('.buildingRow:visible').count(),2)
    if(legacySurvey)assert.equal(await page.textContent('#nearbyBuildings [data-site="26"]'),'春草园')
    else assert.equal(await page.textContent('.buildingRow[data-site="26"] .guideGo'),'春草园南座')
    assert.equal(await page.locator('.buildingRow small,.buildingLabel small,.buildingPin small').count(),0)
    await search('16');await checkPins(page,'.poi','#bigmap',2)
    await search('许愿树');assert.equal(await page.locator('.poi:visible').getAttribute('data-key'),'16w')
    await search('不存在的地方');await page.waitForSelector('#guideEmpty')
    if(legacySurvey){
      await click('#original');assert.equal(await page.locator('.atlasPin').count(),46)
      await click('#mapGuide')
    }
    await click('#sites')
    for(const [term,expected] of [['春风原',['春风园','春风园中座','春风园南座']],['德风书院',['春风园','春风园中座','春风园南座']],['春华堂3栋',['春华堂三栋']],['学生公寓 A',['春草园南座']],['4102',['春华堂四栋']]]){
      await page.fill('#findSite',term)
      assert.deepEqual(await page.locator('.district .grid .cmd:visible').allTextContents(),expected)
    }
    await click('#back');await search('秋实堂三栋')
    if(legacySurvey){
      await click('.buildingRow:visible .guideRoute')
      await page.waitForSelector('#marker');assert.match(await page.innerText('#marker'),/秋实堂三栋/)
      await click('#aerial');await click('#vertical');const before=await scenePixels(page)
      await click('#zoomIn');await click('#zoomIn');await page.waitForSelector('#pins .buildingLabel:visible')
      await checkPins(page,'#pins .pin3d','#survey')
      const after=await scenePixels(page)
      assert(after.filter((v,i)=>v!==before[i]).length>after.length/2)
      const missing=await page.evaluate(()=>window.labelTest.sites.filter(({id})=>{
        window.focusRoof(id);return document.querySelector(`#pins [data-site="${id}"]`).hidden
      }).map(site=>site.name))
      assert.deepEqual(missing,[])
      await click('#labels');await page.waitForSelector('#pins',{state:'hidden'});await click('#labels')
      await click('#pins [data-site="44"]')
      await page.waitForFunction(()=>document.getElementById('place').textContent==='学术厅')
      await click('#aerial')
      await click('#alignment');await page.waitForSelector('#alignment[data-ready="true"]')
      assert.equal(await page.locator('#planFocus optgroup option').count(),46)
      assert.equal(await page.locator('#pins .buildingLabel:visible').count(),0)
      await page.selectOption('#planFocus','guide-26');await click('.pin3d[data-key="26"]')
      await page.waitForSelector('#walkLabels');await page.waitForSelector('#nearbyBuildings [data-site="14"]')
      await checkPins(page,'#nearbyBuildings .buildingLabel','#game')
      const visibleWalking='#nearbyBuildings .buildingLabel:visible'
      await click('#aerial');assert.equal(await page.locator(visibleWalking).count(),0)
      assert(await page.locator('#walkLabels').isHidden())
      await click('#walk');await page.waitForSelector('#nearbyBuildings [data-site="14"]')
      await click('#walkLabels');assert(await page.locator('#nearbyBuildings').isHidden())
      await click('#aerial');await click('#walk');assert.equal(await page.locator(visibleWalking).count(),0)
      await click('#walkLabels');await page.waitForSelector('#nearbyBuildings [data-site="14"]')
      await click('#interact');await page.waitForSelector('#leave')
      assert.equal(await page.locator(visibleWalking).count(),0);assert(await page.locator('#walkLabels').isHidden())
      await click('#leave');await page.waitForSelector('#walkLabels')
    }else{
      await click('.buildingRow:visible .guideGo')
      await page.waitForFunction(()=>document.querySelector('#place').textContent==='秋实堂三栋')
      await click('#map');await checkOverview(page,mobile)
    }
    for(const id of [35,1,44,33]){
      await page.keyboard.press('m');await search(sites[id].name);await click(`.buildingPin[data-site="${id}"]`)
      await page.waitForFunction(name=>document.getElementById('place').textContent===name,sites[id].name)
      const approach=stairApproach(id)||sites[id]
      const pos=await page.evaluate(()=>{const {x,z}=window.labelTest.state.pos;return {x,z}})
      assert(Math.hypot(pos.x-approach.x,pos.z-approach.z)<.1,sites[id].name)
      if(legacySurvey)await page.waitForSelector(`#nearbyBuildings [data-site="${id}"]`)
    }
    await scenePixels(page)
    if(legacySurvey){
      const missingFronts=await page.evaluate(()=>{
        const {sites,front}=window.labelTest
        return sites.filter(site=>{
          front(site);return document.querySelector(`#nearbyBuildings [data-site="${site.id}"]`).hidden
        }).map(site=>site.name)
      })
      assert.deepEqual(missingFronts,[])
      const sightline=await page.evaluate(()=>{
        const {ui,camera,world,state}=window.labelTest
        const altar=document.querySelector('#nearbyBuildings [data-site="35"]')
        state.first=true
        // Looking south through the administration building towards Zijing.
        camera.position.set(3,2,-366);camera.lookAt(3,2,-440);camera.updateMatrixWorld()
        ui.updateBuildingLabels(camera,{rayIntersect:()=>false})
        const clear=!altar.hidden
        camera.position.x+=.001;camera.updateMatrixWorld();ui.updateBuildingLabels(camera,world)
        return {clear,blocked:altar.hidden}
      })
      assert.deepEqual(sightline,{clear:true,blocked:true},'The administration building must obscure Zijing')
    }
    for(const key of ['north','01'])await checkInscription(page,key)
    await page.close();console.log(width,'all 45 buildings, 46 guide points, map, aerial, stairs and gate inscription passed')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
