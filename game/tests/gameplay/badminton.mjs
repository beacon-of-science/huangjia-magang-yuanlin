import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({hasTouch:true}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('https://badminton.test/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname
    const js=body=>route.fulfill({contentType:'text/javascript',body})
    if(path==='/')return route.fulfill({contentType:'text/html',body:''})
    if(path==='/src/world/map/places.js')return js('export const photo=null')
    if(path==='/icons.js')return js('export const {Feather,LogOut,Wind,createElement}=window.lucide')
    if(path.endsWith('.css')&&req.resourceType()==='script')return js('')
    if(!/^\/(src|node_modules\/(three|lucide))\/[\w./-]+\.(js|css)$/.test(path))return route.abort()
    return route.fulfill({path:fileURLToPath(new URL('../..'+path,import.meta.url)),contentType:path.endsWith('.css')?'text/css':'text/javascript'})
  })
  await page.goto('https://badminton.test/')
  await page.addScriptTag({url:'/node_modules/lucide/dist/umd/lucide.min.js'})
  await page.addScriptTag({type:'importmap',content:JSON.stringify({imports:{lucide:'/icons.js',
    three:'/node_modules/three/build/three.module.js','three/addons/':'/node_modules/three/examples/jsm/'}})})
  await page.addStyleTag({url:'/src/presentation/ui/style.css'});await page.addStyleTag({url:'/src/gameplay/sports/badminton.css'})
  await page.evaluate(async()=>{
    const T=await import('three'),{kit}=await import('/src/shared/utils/draw.js'),{sportRoom}=await import('/src/world/interiors/room-public.js')
    const {student}=await import('/src/actors/player/people.js'),{badmintonSession}=await import('/src/gameplay/sports/badminton.js')
    const outdoors=new T.Scene(),scene=new T.Scene(),k=kit(scene),locations=[]
    sportRoom(k,{site:{id:7},room:'羽毛球室',width:9.6,depth:10,locations,guidePos:[],windowPane(){}})
    k.finish();scene.background=new T.Color(0xcadbe0);scene.add(new T.HemisphereLight(0xffffff,0xf5ebe1,2.8))
    const camera=new T.PerspectiveCamera(54,1,.075,300),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    document.body.append(renderer.domElement)
    const hero=student(scene,0xfffbef,0x22475b,true),state={inside:{scene}},count=scene.children.length
    const hand=hero.root.getObjectByName('RightHand'),sleeve=hand.parent.children.find(o=>o.isMesh),relaxed=sleeve.geometry
    let session,t=0,finished=0,selected
    function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
    addEventListener('resize',resize)
    addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();session.press()}})
    window.start=index=>{
      resize();selected=locations.filter(o=>o.kind==='badminton')[index]
      hero.root.position.set(2,0,6);hero.root.visible=false;hero.root.rotation.y=.6
      session=badmintonSession({hero,state,scene:outdoors,camera,finish(){finished++;session.dispose()}},selected)
    }
    window.step=(dt,paused=false)=>{
      state.paused=paused;session.update(t+=dt,dt);renderer.render(scene,camera)
      const shuttle=scene.getObjectByName('Shuttlecock'),partner=scene.getObjectByName('BadmintonPartner')
      const bat=who=>who.getObjectByName('BadmintonRacket').localToWorld(new T.Vector3(.48,0,0))
      const p=shuttle.position,screen=p.clone().project(camera)
      if(shuttle.visible&&(Math.abs(screen.x)>1||Math.abs(screen.y)>1))throw Error('Shuttle out of frame')
      if(Math.abs(p.x-selected.x)>1.4||outdoors.children.length)throw Error('Wrong court or scene')
      return {x:p.x,y:p.y,z:p.z,near:p.distanceTo(bat(hero.root)),far:p.distanceTo(bat(partner)),
        hand:bat(hero.root).toArray(),streak:document.querySelector('.bm-score b').textContent,
        best:document.querySelector('.bm-score strong').textContent}
    }
    window.rally=()=>{
      const game=document.querySelector('#badmintonGame')
      let hits=0
      for(let i=0;i<3600;i++){
        session.update(t+=1/60,1/60)
        if(game.classList.contains('bm-ready'))session.press()
        hits=Number(game.querySelector('b').textContent)
        if(hits>=20)break
      }
      return hits
    }
    window.cleanup=()=>{
      session.dispose();session.update(t,1);session.press()
      return [finished,scene.children.length===count,!!scene.getObjectByName('BadmintonRacket'),
        !!document.querySelector('#badmintonGame'),hero.root.visible,hero.root.position.toArray(),hero.root.rotation.y,
        sleeve.geometry===relaxed,hand.children[0].visible,camera.fov]
    }
  })
  const step=dt=>page.evaluate(dt=>step(dt),dt)
  const button=page.locator('.bm-action')
  let runs=0
  for(const [width,height,index] of [[1200,760,0],[390,844,1],[667,375,0]]){
    await page.setViewportSize({width,height})
    await page.evaluate(index=>start(index),index)
    const initial=await step(0)
    assert.ok(initial.far<1e-5&&initial.z< -3)
    const middle=await step(.63)
    assert.ok(Math.abs(middle.z)<.2&&middle.y>2.5)
    assert.deepEqual(await page.evaluate(()=>step(.6,true)),middle)
    const ready=await step(.69)
    assert.equal(await page.locator('#badmintonGame.bm-ready').count(),1)
    const before=PNG.sync.read(await page.screenshot())
    assert.ok(new Set(new Uint32Array(before.data.buffer,before.data.byteOffset,width*height)).size>200)
    await button.tap();await page.keyboard.press('Space')
    const contact=await step(.2)
    assert.equal(contact.streak,'1');assert.ok(contact.near<1e-5&&contact.z>3)
    assert.notDeepEqual(ready.hand,contact.hand)
    const sent=await step(.45)
    assert.ok(Math.abs(sent.z)<.2&&sent.y>2.3)
    const after=PNG.sync.read(await page.screenshot())
    let changed=0
    for(let i=width*Math.floor(height*.2);i<width*Math.floor(height*.7);i++){
      if(before.data.readUInt32BE(4*i)!==after.data.readUInt32BE(4*i))changed++
    }
    assert.ok(changed>width*height*.001,'Static practice scene')
    assert.ok((await step(.64)).far<1e-5)
    await step(1.17);await page.keyboard.press('Space');assert.equal((await step(.201)).streak,'2')
    await step(1.09);await button.tap();await step(1.36);await button.tap()
    const missed=await step(.61)
    assert.ok(missed.y<.12&&missed.streak==='0'&&missed.best==='2')
    assert.ok((await step(.55)).z< -3)
    await step(1.39);await page.keyboard.press('Space')
    assert.equal(await page.locator('#badmintonGame [role=status]').innerText(),'过晚')
    assert.equal((await step(.95)).streak,'0')
    assert.equal(await page.evaluate(()=>rally()),20)
    await page.locator('.bm-exit').tap()
    assert.deepEqual(await page.evaluate(()=>cleanup()),[++runs,true,false,false,false,[2,0,6],.6,true,false,54])
  }
  assert.deepEqual(errors,[])
  console.log('Badminton: both indoor courts, racket contacts, net clearance, timing, pause, touch, Space, restart and cleanup passed')
}finally{await browser.close()}
