// Capture the real game with a fixed simulation clock and a camera used only by Vite's test page.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {tables} from '../../src/narrative/events/banquet-rules.js'

const dest='local/renders/v102/scenes',fps=24
const selected=new Set(process.argv.slice(2))
const take=name=>!selected.size||selected.has(name)
const probe={name:'trailer-stage',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('renderer.setAnimationLoop(frame)',`{
    load.hidden=true
    window.film={state,sites,enter,camera,renderer,named,ui,host:()=>host,hero,finish,start,proximity,
      get session(){return session},tick(){frame(prev+1000/48)}}
  }`)
}}
const server=await createServer({configFile:false,logLevel:'error',cacheDir:'local/temp/v102-film/vite',plugins:[probe],
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,forwardConsole:false},optimizeDeps:{entries:['src/core/main.js']}})
let browser
try{
  await server.listen();mkdirSync(dest,{recursive:true})
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1080,height:758},deviceScaleFactor:2,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.addInitScript(()=>localStorage.setItem('smu:sound-enabled:1','off'))
  await page.goto(server.resolvedUrls.local[0]+'#lecture');await page.waitForFunction(()=>window.film,null,{timeout:90000})
  await page.evaluate(()=>{
    const {state,renderer,camera,enter,sites,named,start,tick,hero}=film
    Object.assign(state,{timeScale:0,syncClock:false,weather:0,quality:2,autoQuality:false,crowdDensity:1,quiet:false})
    const render=renderer.render.bind(renderer)
    renderer.setPixelRatio(1);renderer.setSize(1920,1080,false);renderer.render=()=>{}
    window.setup=name=>{
      if(film.session)film.finish()
      state.hour=name==='supper'?20.75:15.2
      const [id,room]={basket:[7,'主球场'],supper:[24,'二楼小吃街'],library:[1,'自习室']}[name]
      enter(sites[id],room);tick();tick()
      if(name==='basket'){
        const rival=named.people.find(n=>n.id==='chen-yuhang')
        state.pos.copy(rival.root.position);state.pos.z+=1.35;tick();start('clubBasket',rival)
        if(!film.session)throw Error('Match unavailable')
        film.session.press();film.session.press(-1)
      }
    }
    window.shot=(name,i,count)=>{
      const u=i/(count-1)
      if(name==='basket'&&i===17)film.session.press()
      tick();tick()
      hero.root.visible=name==='basket';film.host().root.visible=false
      if(name==='basket'){
        camera.position.set(10.3-2.3*u,1.65-.35*Math.sin(u*3.14),7.3-.55*u)
        camera.lookAt(10.45+.55*u,2.09+.38*Math.sin(u*3.14),0);camera.fov=39
      }else if(name==='supper'){
        camera.position.set(1.4+1.62*u,1.42+.15*u,5.15-.7*u)
        camera.lookAt(3.96+.6*u,1.3,.7-.27*u);camera.fov=44
      }else{
        camera.position.set(1.3-1.95*u,1.62+.37*u,6.8-2.6*u)
        camera.lookAt(-1.33,1.27,-2.2);camera.fov=53
      }
      camera.aspect=16/9;camera.updateProjectionMatrix();camera.updateMatrixWorld()
      renderer.shadowMap.needsUpdate=true;render(state.inside.scene,camera)
      if(i===0&&renderer.getContext().getError())throw Error('WebGL capture failed')
      return renderer.domElement.toDataURL('image/jpeg',.972).split(',')[1]
    }
  })
  if(take('ui')){
    const click=selector=>page.locator(selector).click({timeout:8000})
    const close=async()=>{await click('#close');await page.waitForFunction(()=>!film.state.paused)}
    const frames={}
    async function still(name,target){
      await page.mouse.move(1,1)
      const dialog=page.locator('#overlay'),box=await dialog.boundingBox()
      assert(box&&box.height<710,name+' cropped')
      if(target){
        const b=await page.locator(target).boundingBox()
        frames[name]=[(b.x+b.width/2-box.x)/box.width,(b.y+b.height/2-box.y)/box.height]
      }
      await dialog.screenshot({path:`${dest}/${name}.png`,animations:'disabled'})
    }
    await page.evaluate(()=>{
      const {memory}=film.state
      for(const key of ['returned','med:anatomy-pass'])memory.set(key)
      memory.set('clubBasketWins',1);memory.set('med:anatomy-lung',-1);memory.set('med:phys-pace',1)
      film.ui.dinner.book.grade(4);film.state.hour=20.75;film.ui.shortcut('journal')
    })
    await click('#journal-med');await still('deck','#med-retry');await click('#med-retry');await still('retry','#med-start')
    await click('#med-start');await still('question','.medAnswers button:has-text("左心房")')
    await click('.medAnswers button:has-text("左心房")');await still('answer');await close()
    await page.evaluate(()=>film.ui.dinner.overview());await still('invites','#bq-go2');await click('#bq-go2')
    await page.waitForFunction(()=>!film.state.paused)
    await page.evaluate(()=>{film.tick();film.proximity();film.state.near.act()})
    await click('#bq-start2')
    let n=0
    for(const [guest,seat] of Object.entries(tables[2].sol[0])){
      await click(`[data-guest=${guest}]`);await still(`seat${n++}`,`[data-chair="${seat}"]`);await click(`[data-chair="${seat}"]`)
    }
    await still('seat5','#bq-eat');await click('#bq-eat');await still('choice','#bq-shoot1');await click('#bq-shoot1')
    await still('photo');await click('#bq-save')
    await page.evaluate(()=>{const d=film.ui.dinner;d.book.shoot(0,1);d.book.shoot(1,0);d.overview()})
    await still('album');await click('#bq-end1');await click('#bq-move');await click('#bq-count')
    await still('timer');await close()
    writeFileSync(`${dest}/touch.json`,JSON.stringify(frames,null,2));console.log('Captured notebook, six seating states and graduation album')
  }
  for(const [name,seconds] of [['basket',3],['supper',4],['library',2.5]]){
    if(!take(name))continue
    mkdirSync(`${dest}/${name}`,{recursive:true});await page.evaluate(name=>setup(name),name)
    const count=fps*seconds
    for(let i=0;i<count;i++){
      const data=await page.evaluate(args=>shot(...args),[name,i,count])
      writeFileSync(`${dest}/${name}/${String(i).padStart(4,'0')}.jpg`,Buffer.from(data,'base64'))
    }
    console.log(name,count,await page.locator('.cg-score').allInnerTexts())
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
