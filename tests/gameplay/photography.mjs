import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

// A small scene exercises the real camera, character and pose interface without booting the campus.
const fixture=`
import * as T from 'three'
import '/src/presentation/ui/style.css'
import {photography} from '/src/gameplay/photography/photography.js'
import {poses,poseWheel} from '/src/gameplay/photography/poses.js'
import {student} from '/src/actors/player/people.js'
const canvas=document.querySelector('#scene'),renderer=new T.WebGLRenderer({canvas,antialias:true})
const camera=new T.PerspectiveCamera(54,1,.075,330),scene=new T.Scene()
scene.background=new T.Color(0x90cfe1)
scene.add(new T.HemisphereLight(0xfffefe,0xddccaa,2))
const sun=new T.DirectionalLight(0xfff8ef,2);sun.position.set(2,5,-3);scene.add(sun)
const hero=student(scene,0xfffbef,0x22475b,true),friend=student(scene,0xe78132),state={mode:'walk',pose:null}
friend.root.position.set(.72,0,.16)
const wheel=poseWheel(state)
const floor=new T.GridHelper(24,24,0x467856,0x295462);scene.add(floor)
camera.position.set(0,1.5,4);camera.lookAt(0,1,0)
const resize=()=>{camera.aspect=innerWidth/innerHeight;camera.fov=54;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight,false)}
resize();addEventListener('resize',resize)
const photos=photography({renderer,camera,scene,state,hero,npcs:()=>[friend],poses,getPose:()=>state.pose,setPose:wheel.select})
window.game={state,hero,friend,camera,renderer,photos,leaks:0}
addEventListener('keydown',()=>game.leaks++);canvas.onpointerdown=canvas.onwheel=()=>game.leaks++
scene.onBeforeRender=()=>game.visible=[hero.root.visible,friend.root.visible]
const tick=()=>{
  if(photos.active)photos.render(1/60)
  else renderer.render(scene,camera)
  requestAnimationFrame(tick)
}
photos.open('flight');tick()
`
const server=await createServer({configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,forwardConsole:false},
  optimizeDeps:{include:['three','lucide','three/addons/postprocessing/Pass.js']},
  plugins:[{name:'photo-fixture',resolveId(id){if(id==='/photography-test.js')return id},load(id){if(id==='/photography-test.js')return fixture},
    configureServer(dev){
      dev.middlewares.use('/photo-test',(_,res)=>{
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
          <main id="game"><canvas id="scene"></canvas><button id="hud">漫游</button></main><script type="module" src="/photography-test.js"></script>`)
      })
    }}]
})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  for(const mobile of [false,true]){
    const width=mobile?390:1100,height=mobile?844:700
    const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
    p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
    await p.goto(server.resolvedUrls.local[0]+'photo-test')
    await p.waitForSelector('#ph-flight',{timeout:15000})
    await p.context().setOffline(true)
    const click=id=>mobile?p.tap('#ph-'+id):p.click('#ph-'+id)
    const pos=()=>p.evaluate(()=>game.camera.position.toArray())
    const tick=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    async function pixels(name){
      await tick()
      const image=await p.screenshot(),{data}=PNG.sync.read(image)
      if(process.env.PHOTO_SHOTS)await (await import('node:fs/promises')).writeFile(`${process.env.PHOTO_SHOTS}/photography-${width}-${name}.png`,image)
      const colors=new Set()
      for(let i=0;i<data.length;i+=124)colors.add(data.readUInt32BE(i))
      assert(colors.size>75,`${name} unexpectedly blank`)
    }
    async function layout(){
      const conflicts=await p.evaluate(()=>{
        const buttons=[...document.querySelectorAll('#photography button,#ph-stick')].filter(b=>b.checkVisibility({visibilityProperty:true}))
        const bad=[]
        for(const [i,b] of buttons.entries()){
          const r=b.getBoundingClientRect()
          if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)bad.push(b.id)
          for(const other of buttons.slice(i+1)){
            const q=other.getBoundingClientRect()
            if(r.left<q.right&&q.left<r.right&&r.top<q.bottom&&q.top<r.bottom)bad.push([b.id,other.id])
          }
        }
        return bad
      })
      assert.deepEqual(conflicts,[])
    }
    assert(!await p.isVisible('#hud'));await layout();await pixels('flight')
    if(mobile){
      const cdp=await p.context().newCDPSession(p)
      const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
      const center=async id=>{const {x,y,width,height}=await p.locator('#ph-'+id).boundingBox();return {x:x+width/2,y:y+height/2}}
      const joy=await center('stick'),up=await center('up')
      await touch('touchStart',joy,up);await touch('touchMove',{x:joy.x,y:joy.y-38},up);await tick()
      await touch('touchEnd');const [,y,z]=await pos();assert(y>1.5&&z<4)
      await touch('touchStart',{x:120,y:220},{x:220,y:220});await touch('touchMove',{x:90,y:220},{x:250,y:220});await touch('touchEnd')
      assert(await p.evaluate(()=>game.camera.fov<50))
    }else{
      await p.keyboard.down('w');await p.keyboard.down('Shift');await tick();await p.keyboard.up('w');await p.keyboard.up('Shift')
      assert((await pos())[2]<4)
      await p.mouse.move(300,300);await p.mouse.down();await p.mouse.move(340,350);await p.mouse.up();await p.mouse.wheel(0,100);await tick()
      assert(await p.evaluate(()=>game.camera.rotation.y<0&&game.camera.fov>54))
    }
    assert.equal(await p.evaluate(()=>game.leaks),0)
    await click('photo');await click('home');assert.deepEqual(await pos(),[0,1.5,4])
    await click('hide');assert(!await p.isVisible('#photography'));await p.locator('#scene').click()
    await click('settings');await layout();await pixels('settings')
    await click('tele');assert.equal(await p.evaluate(()=>game.camera.fov),18)
    await click('wide');assert.equal(await p.evaluate(()=>game.camera.fov),86)
    await click('aerial');assert((await pos())[1]>40)
    await click('group');await pixels('group');await click('selfie');await pixels('selfie')
    await click('settings');await p.selectOption('#ph-pose','peace');assert.equal(await p.evaluate(()=>game.state.pose),'peace')
    await click('player');await click('npc');await tick()
    assert.deepEqual(await p.evaluate(()=>[...game.visible,game.hero.root.visible,game.friend.root.visible]),[false,false,true,true])
    await click('player');await click('npc')
    await p.evaluate(()=>{
      for(const [id,value] of Object.entries({blur:55,exposure:.2,temperature:6100})){
        const field=document.querySelector('#ph-'+id);field.value=value;field.dispatchEvent(new Event('input'))
      }
    })
    await p.selectOption('#ph-filter','4');await p.selectOption('#ph-timer','3')
    if(!mobile)await p.selectOption('#ph-resolution','2560')
    await click('settings');await pixels('grade')
    await click('shutter');await tick();await click('shutter');assert.equal(await p.inputValue('#ph-timer'),'3')
    assert.equal(await p.locator('#ph-status').textContent(),'')
    await click('shutter');await p.waitForSelector('#ph-save',{timeout:15000});await pixels('preview')
    const dimensions=await p.evaluate(async()=>{
      const image=document.querySelector('#ph-review img');await image.decode()
      const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.drawImage(image,0,0,64,64)
      const colors=new Set(new Uint32Array(ctx.getImageData(0,0,64,64).data.buffer))
      const canvas=game.renderer.domElement
      return [image.naturalWidth,image.naturalHeight,canvas.width,canvas.height,colors.size]
    })
    const long=mobile?1920:2560
    assert.deepEqual(dimensions.slice(0,4),[Math.round(long*width/Math.max(width,height)),Math.round(long*height/Math.max(width,height)),width,height])
    assert(dimensions[4]>80,'blank JPEG')
    const download=p.waitForEvent('download');await click('save')
    const file=await download;assert.match(file.suggestedFilename(),/\.jpg$/);assert.equal(await file.failure(),null)
    await click('back');await p.click('#close');assert(await p.isVisible('#hud'))
    assert.deepEqual(await pos(),[0,1.5,4]);assert.deepEqual(await p.evaluate(()=>[game.state.pose,game.camera.fov,game.camera.far]),[null,54,330])
    await p.keyboard.press('w');assert.equal(await p.evaluate(()=>game.leaks),1)
    await p.evaluate(()=>game.photos.open());await p.locator('.capture').evaluate(img=>img.decode())
    const quick=p.waitForEvent('download');await p.click('#save');assert.equal(await (await quick).failure(),null)
    await p.keyboard.press('Escape');assert(!await p.isVisible('#photography'))
    await p.evaluate(()=>{
      game.state.inside={scene:game.hero.root.parent,world:{rayIntersect:()=>({distance:1.9})}}
      game.photos.open('flight')
    })
    await click('group');await tick()
    assert(Math.abs((await pos())[2])<1.9)
    assert(await p.evaluate(()=>game.camera.fov>52))
    if(mobile){
      await p.setViewportSize({width:844,height:390});await tick();await layout()
      await click('settings');assert(await p.isDisabled('#ph-aerial'));await pixels('landscape')
    }
    await p.evaluate(()=>game.state.inside=null);await tick();assert(await p.isVisible('#hud'))
    assert.deepEqual(errors,[]);await p.close()
    console.log(`${width}x${height} passed, offline JPEG ${dimensions[0]}x${dimensions[1]}`)
  }
}finally{await browser?.close();await server.close()}
