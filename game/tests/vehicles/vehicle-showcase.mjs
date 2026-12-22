import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {PNG} from 'pngjs'

const dir='local/renders/toon/vehicles'
mkdirSync(dir,{recursive:true})
const results={errors:[],cases:[]}
const plugin={name:'vehicle-probe',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/actors/avatar/avatar-runtime.js'))results.connected=code.includes('transit?.apply(')
  if(id.endsWith('/src/core/main.js'))results.pedalInput=/garage\.animate\(t,\s*heading,/.test(code)
  if(id.endsWith('/src/core/main.js'))return code.replace('renderer.setAnimationLoop(frame)',`
    window.g={T,state,hero,scene,renderer,camera,car,ride,garage,sky,plants,travel,changeMode,gender,shadows,crankAngle,
      boatUpdate,sail,waterLevel,frame,keys,follow,resize}
    load.hidden=true`)
}}
const server=await createServer({configFile:false,logLevel:'error',cacheDir:'node_modules/.vite-vehicle-check',
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false,forwardConsole:false},plugins:[plugin]})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:864,height:540}})
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>{console.error(e.message);results.errors.push(e.message)})
  page.on('console',msg=>{if(msg.type()==='error'){console.error(msg.text().slice(0,800));results.errors.push(msg.text())}})
  await page.addInitScript(()=>localStorage.setItem('smu:parking:2',JSON.stringify(['bike','scooter','car','board'].map((m,i)=>[m,27,-71-i*29,0]))))
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(()=>window.g||document.querySelector('#load').innerText.includes('失败'))
  await page.evaluate(()=>{
    const {T,scene,hero,renderer:r,sky,plants,state:s,camera,car,ride,garage,shadows,crankAngle,boatUpdate}=g
    const pos=s.pos,root=hero.root,model=hero.avatar.model,aim=new T.Vector3()
    const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')
    Object.assign(s,{quality:2,timeScale:0,autoQuality:false,hour:10,night:0,weather:0})
    g.time=1
    g.capture=(mode,female,index)=>{
      const item=garage.fleet.get(mode),at=n=>root.getObjectByName(n),water=mode==='boat'
      const look=at('Portrait').userData
      if(water)g.sail()
      else g.travel({x:item.x-(mode==='car'?1.28:.68),z:item.z+.16,yaw:0})
      g.gender(female);look.hair=0;look.helmet=1
      const origin=pos.clone(),axis=mode==='car'?[-4.27,2.34,2.83]:[-3.58,1.86,-1.6]
      const vehicle=water?origin:new T.Vector3(item.x,item.y,item.z),v=vehicle.clone()
      sheet.width=4*432;sheet.height=2*270
      const records=[]
      const image=i=>{
        sky(g.time,pos,0,s,0);plants(g.time,1/30,s)
        const offset=water?[-4.45,3.95,4.25]:axis
        aim.copy(v);aim.y+=water?.32:.86;aim.x-=mode==='car'?.5:.22
        camera.position.set(...offset).add(v);camera.fov=water?39:mode==='car'?39:36
        camera.aspect=864/540;camera.lookAt(aim);camera.updateProjectionMatrix()
        shadows.update(g.time,camera);r.render(scene,camera)
        if(!model.visible||!model.getObjectByName(female?'FaceF':'FaceM').visible)throw Error('Character hidden')
        ctx.drawImage(r.domElement,i%4*432,Math.floor(i/4)*270,432,270)
        records.push({i,mode,door:at('DriverDoor').rotation.y,helmet:root.userData.helmet,
          transit:root.userData.transit?.progress,head:at('Skull').matrixWorld.elements.slice(12,15),ripples:scene.getObjectByName('OarRipples').count})
      }
      function tick(t,distance=0){
        g.time=t
        if(water){
          const phase=distance*2+.7
          s.speed=1.9;pos.z=origin.z-distance;v.copy(pos)
          hero.animate(t,phase,1.9,false,0,true);boatUpdate(s,0,t,phase);return
        }
        const moving=distance>0?2:0,settings={speed:moving,signedSpeed:moving,throttle:moving?1:0,distance,braking:false}
        if(s.mode==='walk')hero.animate(t,0,0,false,0,false,false,false,()=>0,{forward:1,lateral:0})
        else{
          pos.z=v.z=vehicle.z-distance
          hero.animate(t,s.bike?crankAngle(distance):0,moving,s.bike,0,false,false,s.mode==='car')
          if(mode==='car')car.update(t,moving,distance,0,0,false,settings)
          else if(!s.bike)ride.update(mode,t,moving,distance,0,0,false,settings)
        }
        garage.animate(t,0,settings);root.updateMatrixWorld(true)
      }
      function change(next,i){
        if(!garage.change(s.mode,next,pos,0,g.time,next==='walk'?null:mode))throw Error('Cannot mount '+mode)
        car.hide();ride.hide();s.mode=next;s.bike=next==='bike';root.rotation.y=0
        const {duration,start}=root.userData.transit
        const count=Math.ceil(duration*60)
        let k=0
        const moments=next==='walk'?[.44,.79,1]:[.19,.34,.57,.79]
        for(let j=0;j<=count;j++){
          tick(start+j/60)
          if(j/count>=moments[k]){image(i+k);k++}
        }
      }
      if(water){
        for(let j=0;j<128;j++){tick(g.time+1/60,j*1.9/60);if(j%16===0)image(j/16)}
        g.sail()
      }else{
        tick(g.time+.3);change(mode,0)
        for(let j=0;j<=32;j++)tick(g.time+1/60,j*.033)
        image(4);change('walk',5)
      }
      return {image:sheet.toDataURL(),records,gl:r.getContext().getError()}
    }
  })
  for(const female of [false,true])for(const [i,mode] of ['bike','scooter','car','board','boat'].entries()){
    const label=(female?'F':'M')+'-'+mode
    const {image,records,gl}=await page.evaluate(([m,f,n])=>g.capture(m,f,n),[mode,female,i])
    const bytes=Buffer.from(image.split(',')[1],'base64')
    const rgba=PNG.sync.read(bytes).data
    assert(new Set(rgba).size>98);assert.equal(records.length,8);assert.equal(gl,0)
    assert.deepEqual(results.errors,[])
    writeFileSync(`${dir}/${label}.png`,bytes)
    results.cases.push({label,records,gl});console.log(label,'OK')
  }
  assert(results.connected,'Armature transit callback missing')
  await page.setViewportSize({width:390,height:844})
  const control=await page.evaluate(()=>{
    const {hero,scene,renderer:r,frame,garage,state:s,keys,travel,changeMode,camera,resize}=g
    const at=n=>hero.root.getObjectByName(n),crank=at('Crank'),wheel=at('RearWheel')
    resize();s.first=false;s.paused=false;s.quality=1
    let now=performance.now()
    const step=(n=1)=>{for(let i=0;i<n;i++)frame(now+=1000/30)}
    travel({x:27,z:-96,yaw:0});step(2)
    if(!changeMode('bike'))throw Error('Bicycle unavailable')
    const duration=hero.root.userData.transit.duration
    step(Math.ceil(duration*30)+4);keys.add('KeyW');step(34)
    const before=crank.rotation.x,axle=wheel.rotation.x
    keys.delete('KeyW');step(15)
    const result={freewheel:Math.abs(wheel.rotation.x-axle),pedals:Math.abs(crank.rotation.x-before),
      coast:hero.root.userData.bikeFeedback.coasting,speed:s.speed,screen:r.domElement.toDataURL(),view:[camera.aspect,r.domElement.width,r.domElement.height]}
    keys.add('Space');step(9);result.pull=at('RightBrakeLever').rotation.y
    step(28);keys.delete('Space');result.stopped=s.speed
    changeMode('walk');step(46)
    result.backOnFoot=!garage.active&&s.mode==='walk'&&!hero.root.userData.transit
    result.finite=scene.getObjectByName('CampusAvatar').matrixWorld.elements.every(Number.isFinite)
    return result
  })
  const {screen,...input}=control
  results.input=input;console.log('Main controls',input)
  const sample=Buffer.from(screen.split(',')[1],'base64')
  assert(new Set(PNG.sync.read(sample).data).size>70)
  writeFileSync(dir+'/mobile-bike.png',sample)
  assert(input.backOnFoot&&input.finite&&input.freewheel>1&&input.stopped<.01)
  if(results.pedalInput)assert(input.coast&&input.pedals<.02&&input.pull>.2)
  assert.deepEqual(results.errors,[])
}finally{
  writeFileSync(dir+'/browser.json',JSON.stringify(results,null,2))
  await browser?.close();await server.close()
}
