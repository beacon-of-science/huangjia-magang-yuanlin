import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {createServer} from 'vite'

mkdirSync('local/renders/deep',{recursive:true})
const probe={name:'overview-test',enforce:'pre',transform(code,id){
  if(!id.endsWith('/src/core/main.js'))return
  return code.replace('openStop(firstStop)','window.campus={state,camera,hero,sites,world,openStop};openStop(firstStop)')
}}
const server=await createServer({configFile:false,plugins:[probe],server:{host:'127.0.0.1',port:0,watch:null,forwardConsole:false},logLevel:'error'})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  for(const mobile of [false,true]){
    const width=mobile?390:1200,height=mobile?844:760,errors=[]
    const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
    p.setDefaultTimeout(45000)
    p.on('pageerror',err=>{if(!errors.includes(err.message)){errors.push(err.message);console.error(err)}})
    p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
    await p.goto(server.resolvedUrls.local[0]);await p.waitForSelector('#load[hidden]',{state:'attached'})
    const position=()=>p.evaluate(()=>campus.state.pos.toArray())
    const camera=()=>p.evaluate(()=>campus.camera.position.toArray())
    const tick=(n=2)=>p.evaluate(async count=>{for(let i=0;i<count;i++)await new Promise(requestAnimationFrame)},n)
    const click=id=>mobile?p.tap('#ov-'+id):p.click('#ov-'+id)
    async function shot(name){
      const png=PNG.sync.read(await p.screenshot({path:`local/renders/deep/overview-${width}-${name}.png`}))
      const colors=new Set()
      for(let i=0;i<png.data.length;i+=164)colors.add(png.data.readUInt32BE(i))
      assert(colors.size>140,`${name} blank`)
    }
    const initial=await position()
    if(mobile){await p.tap('#hudMenu');await p.tap('#map');await p.tap('#open3D')}else await p.keyboard.press('h')
    await p.waitForSelector('.ov-pin:visible');await shot('campus')
    assert(await p.evaluate(()=>campus.state.aerial))
    const before=await camera()
    if(mobile){
      const cdp=await p.context().newCDPSession(p)
      const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
      await click('tags');await touch('touchStart',{x:120,y:300},{x:270,y:300})
      await touch('touchMove',{x:60,y:250},{x:320,y:350});await touch('touchEnd');await tick(5)
      assert((await camera())[1]<before[1]);assert.notEqual((await camera())[0],before[0])
      await touch('touchStart',{x:155,y:355});await touch('touchMove',{x:200,y:320});await touch('touchEnd');await tick()
      await click('tags')
    }else{
      await click('tags')
      const water=await p.evaluate(()=>{
        const v=campus.camera.position.clone().set(91,0,-464).project(campus.camera)
        return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]
      })
      await p.mouse.dblclick(...water);await p.waitForSelector('#ov-confirm:visible')
      assert(!await p.isVisible('#ov-land'));assert.deepEqual(await position(),initial);await click('dismiss')
      const xy=await p.evaluate(()=>{
        const v=campus.camera.position.clone().set(3,18,-393).project(campus.camera)
        return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]
      })
      await p.mouse.click(...xy);await p.waitForSelector('#ov-info:visible')
      assert.equal(await p.textContent('#ov-title'),'行政楼')
      await click('fly');await p.waitForFunction(()=>campus.camera.position.y<110);await tick(4)
      await p.click('#ov-rooms summary');await shot('building');await click('dismiss')
      await p.keyboard.down('Shift');await p.keyboard.down('w');const z=(await camera())[2];await tick(5)
      await p.keyboard.up('w');await p.keyboard.up('Shift');assert((await camera())[2]<z)
      await p.mouse.move(400,320);await p.mouse.down({button:'right'});await p.mouse.move(510,400);await p.mouse.up({button:'right'})
      await p.mouse.wheel(0,135);await tick();await click('angle');await tick()
      await click('light');await p.fill('#ov-hour','1071');await p.selectOption('#ov-weather','3')
      assert.equal(await p.evaluate(()=>campus.state.hour),17.85);await shot('sunset');await click('dismiss')
    }
    assert.equal(await p.locator('#ov-routes,#ov-player,[data-route]').count(),0)
    await p.keyboard.press(mobile?'h':'Escape');await tick();assert.deepEqual(await position(),initial)
    assert(await p.evaluate(()=>!campus.state.aerial&&campus.state.weather===0&&campus.camera.far<=510))
    await p.keyboard.press('h');await click('drone');await tick()
    assert.equal(await p.getAttribute('#photography','data-mode'),'flight')
    const launch=await camera();assert(launch[1]>40)
    await p.keyboard.down('w');await tick(4);await p.keyboard.up('w')
    const moved=await camera();assert(Math.hypot(launch[0]-moved[0],launch[2]-moved[2])>.05)
    assert(Math.abs(moved[1]-launch[1])<.001,'pitch should not change cruising altitude')
    await p.keyboard.down('e');await tick(4);await p.keyboard.up('e');assert((await camera())[1]>moved[1])
    await shot('drone');await p.keyboard.press('Escape');await tick()
    await p.keyboard.press('h');await click('search');await p.fill('#ov-query','凌云塔')
    await p.locator('#ov-results button').first().click();await click('orbit');await tick()
    assert.equal(await p.getAttribute('#ph-orbit','aria-pressed'),'true')
    const startOrbit=await camera();await tick(6)
    const endOrbit=await camera();assert(Math.hypot(endOrbit[0]-startOrbit[0],endOrbit[2]-startOrbit[2])>.1)
    await shot('tower-orbit')
    if(mobile)await p.tap('#ph-orbit');else await p.keyboard.press('r')
    assert.equal(await p.getAttribute('#ph-orbit','aria-pressed'),'false')
    await p.keyboard.press('Escape');await tick();assert.deepEqual(await position(),initial)
    await p.evaluate(()=>campus.openStop('lecture'));await tick();const inside=await position()
    await p.keyboard.press('h');await p.waitForSelector('#ov-home');await p.keyboard.press('Escape');await tick()
    assert.deepEqual(await position(),inside);assert(await p.evaluate(()=>!!campus.state.inside))
    await p.keyboard.press('h');await click('search');await p.fill('#ov-query','图书馆')
    await p.locator('#ov-results button').first().click();await click('arrive');await p.waitForSelector('#ov-land:visible')
    assert.deepEqual(await position(),inside);await click('land');await tick()
    assert(await p.evaluate(()=>!campus.state.aerial&&!campus.state.inside&&campus.state.pos.z< -450))
    assert.deepEqual(errors,[]);await p.close();console.log('Overview passed',width)
  }
}finally{await browser?.close();await server.close()}
