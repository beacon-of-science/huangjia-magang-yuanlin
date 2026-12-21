import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import * as T from 'three'
import {campusCats} from '../../src/actors/animals/campus-cats.js'

const scene=new T.Scene(),cats=campusCats(scene),bowl=scene.getObjectByName('Bowl')
const world=o=>o.getWorldPosition(new T.Vector3())
for(const cat of cats.cats){
  const {root,body,legs,home,id}=cat,state={pos:cats.focus(cat)}
  const nap=44+14-id*11
  cats.update(nap,state)
  assert.ok(cat.lids.visible&&!cat.eyes.visible&&body.position.y<.14)
  const breath=body.position.y
  cats.update(nap+.5,state);assert.notEqual(breath,body.position.y)
  cats.update(nap+14,state)
  assert.ok(body.rotation.x>.3&&legs.filter(l=>l.front).every(l=>l.paw.position.z>.32))
  const start=nap+44
  cats.update(start,state)
  const sleeping=world(cat.head),duration=cats.interact(cat,'feed',start)
  cats.update(start,state);assert.ok(sleeping.distanceTo(world(cat.head))<.001)
  cats.update(start+1,state)
  assert.ok(bowl.visible&&bowl.parent===root&&cat.sleep===0)
  const mouth=[]
  for(let i=0;i<160;i++){
    cats.update(start+1.4+i/60,state)
    const local=bowl.worldToLocal(world(cat.mouth))
    assert.ok(Math.hypot(local.x,local.z)<.085&&local.y>.05&&local.y<.11)
    mouth.push(local.y)
    assert.ok(new T.Box3().setFromObject(bowl,true).min.y>=home.y)
  }
  assert.ok(Math.max(...mouth)-Math.min(...mouth)>.012)
  cats.update(start+duration+.01,state)
  assert.ok(!bowl.visible&&cat.action===null)
  for(const [name,seconds] of [['pet',3.6],['play',4.2],['call',2.8]]){
    assert.equal(cats.interact(cat,name,start+6),seconds)
    cats.update(start+7,state);assert.equal(cat.action,name);assert.ok(!bowl.visible)
    cats.cancel(cat)
  }
}

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({hasTouch:true}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('https://cats.test/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname
    const js=body=>route.fulfill({contentType:'text/javascript',body})
    if(path==='/')return route.fulfill({contentType:'text/html',body:''})
    if(path==='/icons.js')return js('export const {PawPrint,HandHeart,WandSparkles,AudioLines,Soup,LogOut,MapPin,createElement}=window.lucide')
    if(path.endsWith('.css')&&req.resourceType()==='script')return js('')
    if(!/^\/(src|node_modules\/(three|lucide))\/[\w./-]+\.(js|css)$/.test(path))return route.abort()
    return route.fulfill({path:fileURLToPath(new URL('../..'+path,import.meta.url)),contentType:path.endsWith('.css')?'text/css':'text/javascript'})
  })
  await page.goto('https://cats.test/')
  await page.addScriptTag({url:'/node_modules/lucide/dist/umd/lucide.min.js'})
  await page.addScriptTag({type:'importmap',content:JSON.stringify({imports:{lucide:'/icons.js',
    three:'/node_modules/three/build/three.module.js','three/addons/':'/node_modules/three/examples/jsm/'}})})
  await page.addStyleTag({url:'/src/presentation/ui/style.css'});await page.addStyleTag({url:'/src/gameplay/interaction/pet-session.css'})
  await page.evaluate(async()=>{
    const T=await import('three'),{campusCats}=await import('/src/actors/animals/campus-cats.js'),{petSession}=await import('/src/gameplay/interaction/pet-session.js')
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.05,100),hero={root:new T.Group()}
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    document.body.append(renderer.domElement);scene.background=new T.Color(0xb8cabc)
    scene.add(new T.HemisphereLight(0xffffff,0xf4e5d3,2.9))
    const cats=campusCats(scene),cat=cats.cats[0],bowl=scene.getObjectByName('Bowl')
    const state={pos:cats.focus(cat),pet:cat,memory:new Map([['care0',3]])}
    let t=0,session
    window.start=()=>{
      cat.trust=0
      camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)
      session=petSession({state,camera,hero,finish:()=>session.dispose()},cats,cat,t)
    }
    window.step=dt=>{
      session.update(t+=dt,dt);cats.update(t,state);renderer.render(scene,camera)
      if(bowl.visible){
        const p=bowl.localToWorld(new T.Vector3(0,.03,0)).project(camera)
        const element=document.elementFromPoint((1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2)
        if(element?.id!=='petSession')throw Error('Bowl covered or out of frame')
      }
      return [cat.action,bowl.visible,hero.root.visible,...state.memory]
    }
    window.pet=()=>session.press()
  })
  const step=dt=>page.evaluate(dt=>step(dt),dt),tap=id=>page.locator(`[data-action=${id}]`).tap()
  for(const [width,height] of [[1152,720],[390,844],[320,568],[568,320]]){
    await page.setViewportSize({width,height});await page.evaluate(()=>start())
    assert.deepEqual(await step(.75),['pet',false,false,['care0',3],['trust:0',1]])
    const buttons=page.locator('.pet-actions button')
    assert.deepEqual(await buttons.allTextContents(),['摸摸','逗玩','呼唤','喂食','握爪'])
    assert.ok(await buttons.evaluateAll(list=>list.every(button=>{
      const r=button.getBoundingClientRect()
      return r.top>=0&&r.bottom<=innerHeight&&r.height>=44&&button.scrollWidth<=button.clientWidth&&
        button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })))
    await tap('feed');await step(.65)
    assert.deepEqual(await step(1),['feed',true,false,['care0',3],['trust:0',3]])
    const shot=PNG.sync.read(await page.screenshot())
    assert.ok(new Set(new Uint32Array(shot.data.buffer,shot.data.byteOffset,width*height)).size>200)
    await tap('play');assert.deepEqual(await step(.8),['play',false,false,['care0',3],['trust:0',4]])
    await tap('call');assert.equal((await step(.6))[0],'call')
    await tap('paw');assert.deepEqual(await step(1.2),['paw',false,false,['care0',3],['trust:0',5]])
    await tap('feed');await step(1);await page.evaluate(()=>pet());assert.equal((await step(.4))[0],'pet')
    await tap('feed');await step(1);await page.locator('.pet-exit').tap()
    assert.deepEqual(await step(.1),[null,false,true,['care0',3],['trust:0',5]])
    assert.equal(await page.locator('#petSession').count(),0)
  }
  assert.deepEqual(errors,[])
  console.log('Eight cats, five interactions, sleep, stretch, feeding, cancellation, trust and story memory passed')
}finally{await browser.close()}
