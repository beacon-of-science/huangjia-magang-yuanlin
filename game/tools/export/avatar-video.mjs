import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

const out=fileURLToPath(new URL('../../local/renders/toon/',import.meta.url))
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:760}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('https://avatar.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:''})
    if(!/^\/(src|node_modules\/three)\/[\w./-]+\.(js|glb|webp)$/.test(path))return route.abort()
    return route.fulfill({path:fileURLToPath(new URL('../..'+path,import.meta.url)),
      contentType:path.endsWith('.webp')?'image/webp':path.endsWith('.glb')?'model/gltf-binary':'text/javascript'})
  })
  await page.goto('https://avatar.test/')
  await page.addScriptTag({type:'importmap',content:JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js',
    'three/addons/':'/node_modules/three/examples/jsm/'}})})
  await page.evaluate(async()=>{
    const T=await import('three'),{prepareAvatar,student,gaitPhase}=await import('/src/actors/player/people.js')
    await prepareAvatar()
    const scene=new T.Scene(),hero=student(scene,0xfffbef,0x22475b,true)
    const {playerCar}=await import('/src/vehicles/car/player-car.js'),car=playerCar(hero)
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    document.body.style.margin=0;document.body.append(renderer.domElement)
    renderer.setScissorTest(true)
    scene.background=new T.Color(0xfff0e3);scene.fog=new T.Fog(0xfff0e3,4.5,8)
    const key=new T.DirectionalLight(0xfff1e8,2.25),fill=new T.DirectionalLight(0xffe3be,2.7)
    key.position.set(-4,4,-6);fill.position.set(3,4,3)
    scene.add(key,fill,new T.HemisphereLight(0xfafafa,0xf4ebdf,1.67))
    const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshLambertMaterial({color:0xd6d7d6}))
    floor.rotation.x=-Math.PI/2;floor.position.y=-.003;scene.add(floor)
    const grid=new T.GridHelper(100,200,0x6b888b,0x829da0)
    grid.material.transparent=true;grid.material.opacity=.055;scene.add(grid)
    const camera=new T.PerspectiveCamera(32,1,.03,60)
    const steps=new T.Group();scene.add(steps)
    const bench=new T.Mesh(new T.BoxGeometry(1.36,.46,.42),new T.MeshLambertMaterial({color:0x6b7974}))
    bench.position.set(0,.225,.116);bench.visible=false;scene.add(bench)
    const stairs=(x,z)=>Math.max(0,Math.min(6,Math.floor(-z/.36)+1))* .14
    for(let i=0;i<6;i++){
      const step=new T.Mesh(new T.BoxGeometry(2,.14*(i+1),.36),new T.MeshLambertMaterial({color:i%2?0x779093:0x91a9af}))
      step.position.set(0,.07*(i+1),-.18-.36*i);steps.add(step)
    }
    steps.visible=false
    const portrait=hero.root.getObjectByName('Portrait').userData
    window.style=(index)=>{portrait.setGender(index>=6);portrait.hair=index%6;portrait.layer=index%6;portrait.lower=index%4}
    window.demo=(id,n)=>{
      const seconds=n/30,dt=1/30,p=hero.root.position
      if(n===0){car.hide();hero.root.rotation.y=0;p.setScalar(0);distance=phase=0;start(id==='read'||id==='stairs'||id==='bike')}
      steps.visible=id==='stairs';t+=dt
      bench.visible=id==='sit'
      let speed=0,lift=0,pose=null,floor=null
      if(id==='stop')speed=Math.max(0,Math.min(5.7,seconds*9,(2.3-seconds)*13))
      if(id==='jump'){
        hero.root.rotation.y=Math.PI*T.MathUtils.smoothstep(seconds,.2,.96)
        const u=Math.max(0,seconds-1.19);lift=Math.max(0,u*(4.52-u*6.775))
      }
      if(id==='stairs'){
        const desc=seconds>=2
        hero.root.rotation.y=Math.PI*T.MathUtils.smoothstep(seconds,1.83,2.28)
        p.z=.39-1.48*Math.min(1.83,seconds,4.1-seconds);floor=stairs
        speed=seconds<1.83||seconds>2.27?1.48:0
        if(desc&&seconds>4.1)speed=0
      }
      if(id==='bike'||id==='drive')speed=id==='bike'?5.36:9.45
      if(['read','sit','phone','drink','lie','umbrella'].includes(id))pose=seconds>2.45?null:id
      distance+=speed*dt;phase+=gaitPhase(speed*dt,speed,!!floor)
      if(!floor)p.z=-distance
      p.y=(floor?stairs(0,p.z):0)+lift
      hero.animate(t,id==='bike'?distance/1.246:phase,speed,id==='bike',lift,false,false,id==='drive',floor,{pose,support:{height:.455}})
      if(id==='drive')car.update(t,speed,distance,.18*Math.sin(t))
      renderer.setSize(960,600);renderer.setViewport(0,0,960,600);renderer.setScissor(0,0,960,600)
      camera.aspect=1.6;camera.fov=36;camera.updateProjectionMatrix()
      const a=(id==='drive'?-1.11:id==='stairs'?1.35:id==='stop'?1.53:.68)+.18*Math.sin(1.7*seconds)
      const radius=id==='drive'?5.85:id==='umbrella'?4.3:3.59,y=p.y-lift*.65+(id==='lie'?.55:.96)
      camera.position.set(radius*Math.sin(a),y+.46,p.z-radius*Math.cos(a));camera.lookAt(0,y,p.z)
      renderer.render(scene,camera)
      if(!hero.avatar.model.visible||!hero.avatar.model.getObjectByName(id==='read'||id==='stairs'||id==='bike'?'FaceF':'FaceM').visible)throw Error('Lost skin '+id)
      return renderer.domElement.toDataURL('image/jpeg',.93).split(',')[1]
    }
    let t=0,distance=0,phase=0
    window.turntable=n=>{
      const w=720,h=800
      if(renderer.domElement.width!==2*w||renderer.domElement.height!==h)renderer.setSize(2*w,h)
      camera.aspect=w/h;camera.fov=8.3;camera.updateProjectionMatrix()
      const a=Math.PI*.5*Math.sin(2*Math.PI*n/300)
      for(let i=0;i<2;i++){
        portrait.setGender(!!i)
        hero.root.position.setScalar(0);hero.animate(1+n/30,0,0,false,0)
        const y=i?1.526:1.62
        camera.position.set(2.69*Math.sin(a),y,-2.69*Math.cos(a));camera.lookAt(0,y-.01,0)
        renderer.setViewport(i*w,0,w,h);renderer.setScissor(i*w,0,w,h);renderer.render(scene,camera)
      }
      return renderer.domElement.toDataURL('image/jpeg',.974).split(',')[1]
    }
    window.start=(female=false)=>{
      t=distance=phase=0;hero.root.getObjectByName('Portrait').userData.setGender(female)
      hero.animate(0,0,0,false,0)
    }
    window.draw=(speed,dt=1/30,capture=false,portrait=false)=>{
      const mobile=innerWidth<500,count=mobile?1:portrait?3:4,w=innerWidth/count,h=innerHeight
      if(renderer.domElement.width!==innerWidth||renderer.domElement.height!==h)renderer.setSize(innerWidth,h)
      t+=dt;distance+=speed*dt;phase+=gaitPhase(speed*dt,speed)
      hero.root.position.set(0,0,-distance)
      hero.animate(t,phase,speed,false,0,false,false,false,null,{forward:1,lateral:0})
      if(!hero.avatar.model.visible||hero.root.getObjectByName('RiderFrame').visible)throw Error('Skin inactive')
      camera.aspect=w/h;camera.fov=mobile?44:32;camera.updateProjectionMatrix()
      for(let i=0;i<count;i++){
        const a=mobile?.38:portrait?[0,Math.PI/4,Math.PI/2][i]:[0,Math.PI/2,Math.PI,Math.PI/4][i]
        camera.position.set(4*Math.sin(a),1.19,-4*Math.cos(a)-distance)
        camera.lookAt(0,.89,-distance)
        if(portrait){
          const y=hero.root.getObjectByName('FaceF').visible?1.53:1.6
          camera.fov=10.4;camera.updateProjectionMatrix()
          camera.position.set(2.69*Math.sin(a),y,-2.69*Math.cos(a)-distance);camera.lookAt(0,y-.007,-distance)
        }
        renderer.setViewport(i*w,0,w,h);renderer.setScissor(i*w,0,w,h);renderer.render(scene,camera)
      }
      if(capture)return renderer.domElement.toDataURL('image/jpeg',.955).split(',')[1]
    }
  })
  for(const [label,speed,female] of [['male',0,false],['female',0,true],['walk',1.79,false],['run',4.73,true],['sprint',6.51,false]]){
    await page.evaluate(f=>start(f),female)
    await page.evaluate(s=>draw(s,.07),speed)
    const shot=await page.screenshot({path:out+`avatar-${label}.png`}),png=PNG.sync.read(shot)
    for(let v=0;v<3;v++){
      const colors=new Set()
      for(let y=110;y<650;y+=3)for(let x=70;x<300;x+=3)colors.add(png.data.readUInt32BE(4*(y*1440+v*360+x)))
      assert.ok(colors.size>180,'Blank view')
    }
    if(!speed){
      await page.setViewportSize({width:1920,height:760})
      await page.evaluate(()=>draw(0,.01,false,true))
      await page.screenshot({path:out+`head-${label}.png`})
      await page.setViewportSize({width:1440,height:760});continue
    }
    if(!process.argv.includes('--video'))continue
    const video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg',
      '-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',
      out+`avatar-${label}.mp4`],{stdio:['pipe','ignore','inherit'],windowsHide:true})
    const done=once(video,'close')
    try{
      for(let i=0;i<120;i++){
        const jpg=await page.evaluate(s=>draw(s,1/30,true),speed)
        if(!video.stdin.write(Buffer.from(jpg,'base64')))await once(video.stdin,'drain')
      }
    }finally{video.stdin.end();assert.equal((await done)[0],0)}
    console.log(label,'120 frames')
  }
  if(process.argv.includes('--video')){
    const video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',out+'actions.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
    const done=once(video,'close')
    try{
      for(const id of ['stop','jump','stairs','bike','drive','umbrella','sit','phone','read','drink','lie']){
        for(let n=0;n<(id==='stairs'?123:90);n++){
          const data=await page.evaluate(([id,n])=>demo(id,n),[id,n])
          if(!video.stdin.write(Buffer.from(data,'base64')))await once(video.stdin,'drain')
          if(n===45)await page.locator('canvas').screenshot({path:out+id+'.png'})
        }
        console.log(id)
      }
    }finally{video.stdin.end();assert.equal((await done)[0],0)}
  }
  if(process.argv.includes('--portraits')){
    const enc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',out+'faces.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
    const done=once(enc,'close')
    try{
      for(let n=0;n<300;n++){
        const jpg=await page.evaluate(i=>turntable(i),n)
        if(!enc.stdin.write(Buffer.from(jpg,'base64')))await once(enc.stdin,'drain')
      }
    }finally{enc.stdin.end();assert.equal((await done)[0],0)}
  }
  await page.evaluate(()=>{start();style(0)})
  for(let i=0;i<12;i++){
    await page.evaluate(i=>{style(i);draw(0,.04)},i)
    await page.screenshot({path:out+'style-'+i+'.png'})
  }
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>{start();draw(1.7,.1)})
  const first=await page.screenshot({path:out+'avatar-mobile.png'})
  await page.evaluate(()=>draw(1.7,.2))
  assert.ok(!first.equals(await page.screenshot()))
  assert.deepEqual(errors,[])
  console.log('Campus avatar desktop and mobile WebGL capture OK')
}finally{await browser.close()}
