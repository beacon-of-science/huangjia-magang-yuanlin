import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync} from 'node:fs'

// Run the actual interior shell and dialog content without building the outdoor campus.
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},
  cacheDir:'node_modules/.vite-classroom',optimizeDeps:{include:['lucide'],exclude:['three']},
  plugins:[{name:'classroom-fixture',configureServer(server){
    server.middlewares.use('/classroom-test',(req,res)=>{
      res.setHeader('Content-Type','text/html')
      res.end(`<!doctype html><link rel="icon" href="data:,"><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="scene"></canvas><dialog id="overlay"><div id="modal"></div></dialog>`)
    })
  }}]})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  mkdirSync('local/test-output',{recursive:true})
  for(const [width,height] of [[1366,850],[390,844]]){
    const mobile=width<500,page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
    const errors=[],press=selector=>mobile?page.tap(selector):page.click(selector)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
    const shot=async name=>{
      assert(await page.evaluate(()=>[...document.querySelectorAll('dialog[open],#classroom')].every(e=>e.scrollWidth<=e.clientWidth+1)),name+' overflows')
      await page.screenshot({path:`local/test-output/classroom-${name}-${width}.png`})
    }
    await page.goto(server.resolvedUrls.local[0]+'classroom-test')
    await page.evaluate(async()=>{
      await import('/src/presentation/ui/style.css')
      const T=await import('/node_modules/three/build/three.module.js')
      const {Capsule}=await import('/node_modules/three/examples/jsm/math/Capsule.js')
      const {interior}=await import('/src/world/interiors/interior.js'),{sites,teachingFloor}=await import('/src/world/map/places.js')
      const {openClassroom,classroomActions}=await import('/src/gameplay/study/classroom.js')
      const renderer=new T.WebGLRenderer({canvas:document.querySelector('#scene'),antialias:true,preserveDrawingBuffer:true})
      renderer.setSize(innerWidth,innerHeight)
      const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.04,65)
      window.frame=(advance=0,hour=10)=>{
        inside.tick(1,.33,{hour,night:0})
        camera.position.set(0,2.22,inside.depth-.54-advance);camera.rotation.x=-.053
        renderer.render(inside.scene,camera)
        return checksum(renderer.domElement)
      }
      window.checksum=canvas=>{
        const c=document.createElement('canvas').getContext('2d')
        c.drawImage(canvas,0,0,192,128)
        const data=new Uint32Array(c.getImageData(0,0,192,128).data.buffer)
        if(new Set(data).size<30)throw Error('Blank renderer')
        return data.reduce((a,b)=>Math.imul(a^b,16777619),0)
      }
      window.enter=(id,room)=>{
        window.inside?.dispose()
        const h=window.inside=interior(sites[id],room,teachingFloor(room)??1)
        if(!classroomActions(h).length)throw Error('Missing classroom actions '+room)
        if(new Set(h.seats.map(s=>s.id)).size!==h.seats.length)throw Error('Duplicate seat '+room)
        for(const {exitX:x,exitZ:z} of h.seats){
          if(h.world.capsuleIntersect(new Capsule(new T.Vector3(x,.346,z),new T.Vector3(x,1.56,z),.335)))throw Error('Blocked exit '+room+' '+x+','+z)
        }
        return h.seats.length
      }
      const dialog=document.querySelector('dialog'),modal=document.querySelector('#modal')
      function panel(key,icon,title,body,back){
        modal.innerHTML=`<header class="head"><button id="back">返回</button><h2>${title}</h2><button id="close">关闭</button></header>${body}`
        document.querySelector('#back').onclick=back;document.querySelector('#close').onclick=()=>dialog.close()
        if(!dialog.open)dialog.showModal()
        dialog.scrollTop=0
      }
      dialog.onclose=()=>{if(!dialog.open)modal.replaceChildren()}
      window.openRoom=tab=>openClassroom({inside,panel,close:()=>dialog.close(),takeSeat(site,name,id){
        if(site!==inside.site||name!==inside.room)throw Error('Wrong room')
        window.chosen=inside.seats.find(s=>s.id===id)
      }},tab)
      window.ink=()=>document.querySelector('.class-slate canvas').toDataURL()
      if(innerWidth>500)for(const id of [2,3,4,5,16,17,18,19,20,21])for(const room of sites[id].rooms){
        if(/维修|咨询|小屋/.test(room))continue
        enter(id,room);inside.tick(.1,.1,{hour:8})
      }
    })
    assert.equal(await page.evaluate(()=>enter(17,'4102 教室')),160)
    const initial=await page.evaluate(()=>frame())
    await shot('lecture')
    assert.notEqual(initial,await page.evaluate(()=>frame(5)))
    await page.evaluate(()=>openRoom())
    await shot('controls')
    await press('#class-projector')
    assert.equal(await page.evaluate(()=>inside.scene.getObjectByName('Teaching screen').visible),false)
    await press('#class-screen');await press('#class-projector')
    assert.equal(await page.evaluate(()=>inside.scene.getObjectByName('Teaching screen').visible),false)
    await press('#class-screen');await press('#class-fan')
    assert.equal(await page.evaluate(()=>inside.scene.getObjectByName('Teaching screen').visible),true)
    const light=await page.evaluate(()=>{frame();return inside.scene.children.find(m=>m.isHemisphereLight).intensity})
    await press('#class-lights')
    assert(await page.evaluate(()=>{frame();return inside.scene.children.find(m=>m.isHemisphereLight).intensity})<light)
    await press('#class-lights');await press('#class-seats')
    assert.equal(await page.locator('.class-seating button').count(),160)
    await shot('seats');await press('#class-seat-J16')
    assert(await page.evaluate(()=>chosen.id==='J16'&&chosen.y>.78&&chosen.x>7))
    await page.evaluate(()=>openRoom('board'))
    const clean=await page.evaluate(()=>ink())
    const slate=page.locator('.class-slate canvas'),r=await slate.boundingBox()
    const pixel=()=>slate.evaluate(c=>[...c.getContext('2d').getImageData(c.width*.33,c.height*.51,1,1).data])
    const x=r.x+r.width*.33,y=r.y+r.height*.51
    if(mobile)await slate.tap({position:{x:r.width*.33,y:r.height*.51}})
    else{
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+75,y+30,{steps:12});await page.mouse.up()
    }
    assert(clean!==await page.evaluate(()=>ink()))
    await press('[title="板擦"]')
    if(mobile){
      await page.waitForSelector('[title="板擦"][aria-pressed=true]')
      await slate.tap({position:{x:r.width*.33,y:r.height*.51}})
      assert.deepEqual(await pixel(),[33,78,66,255])
    }
    else await page.mouse.click(x,y)
    await press('[title="撤销"]');await press('[title="撤销"]')
    assert(clean===await page.evaluate(()=>ink()))
    await press('[title="黄色"]');await page.fill('.class-text input','春华堂 4102');await press('.class-text button')
    const written=await page.evaluate(()=>ink())
    assert(written!==clean)
    await shot('board');await page.selectOption('.class-tools select',{index:1})
    assert(written!==await page.evaluate(()=>ink()))
    await page.selectOption('.class-tools select',{index:0});await press('[title="清空黑板"]');await press('[title="撤销"]')
    await press('#close')
    assert(written===await page.evaluate(()=>inside.scene.getObjectByName('Left chalkboard').material.map.image.toDataURL()))
    for(const [site,room,name] of [[19,'2F 临床技能实验室','clinical'],[21,'1F 形态学实验室','morphology'],[20,'2F 局解实验室','anatomy']]){
      await page.evaluate(([site,room])=>{enter(site,room);frame(2)},[site,room]);await shot(name)
    }
    await page.evaluate(()=>openRoom('model'))
    await page.waitForFunction(()=>document.querySelector('.class-specimen canvas')?.width!==300)
    const sample=()=>page.evaluate(()=>checksum(document.querySelector('.class-specimen canvas')))
    const front=await sample();await shot('model')
    const b=await page.locator('.class-specimen canvas').boundingBox()
    await press('.class-bones button:nth-child(5)')
    assert.equal(await page.textContent('.class-lesson h3'),'股骨')
    const head={position:{x:b.width/2,y:b.height*.12}}
    if(mobile)await page.locator('.class-specimen canvas').tap(head)
    else await page.locator('.class-specimen canvas').click(head)
    assert.equal(await page.textContent('.class-lesson h3'),'颅骨')
    await page.mouse.move(b.x+30,b.y+50);await page.mouse.down();await page.mouse.move(b.x+115,b.y+50);await page.mouse.up()
    assert.notEqual(front,await sample());await press('[title="复位"]');await press('[title="放大"]')
    assert.notEqual(front,await sample())
    for(const mode of [2,3]){
      await press(`.class-modes button:nth-child(${mode})`)
      for(let i=1;i<=6;i++)await press(`.class-bones button:nth-child(${i})`)
      assert.match(await page.textContent('.class-lesson p'),/答对了/);await press('#nextBone')
      assert.equal(await page.textContent('.class-lesson p'),'')
    }
    await press('#back');await press('#close');assert.deepEqual(errors,[])
    await page.close();console.log(width,'classroom interaction checks passed')
  }
}finally{await browser?.close();await server.close()}
