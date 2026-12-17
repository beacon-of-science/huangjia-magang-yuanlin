import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

const out=fileURLToPath(new URL('../renders/deep/',import.meta.url))
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:760}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('https://avatar.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:''})
    if(!/^\/(src|node_modules\/three)\/[\w./-]+\.(js|glb)$/.test(path))return route.abort()
    return route.fulfill({path:fileURLToPath(new URL('..'+path,import.meta.url)),
      contentType:path.endsWith('.glb')?'model/gltf-binary':'text/javascript'})
  })
  await page.goto('https://avatar.test/')
  await page.addScriptTag({type:'importmap',content:JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js',
    'three/addons/':'/node_modules/three/examples/jsm/'}})})
  await page.evaluate(async()=>{
    const T=await import('three'),{prepareAvatar,student,gaitPhase}=await import('/src/people.js')
    await prepareAvatar()
    const scene=new T.Scene(),hero=student(scene,0xfffbef,0x22475b,true)
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    document.body.style.margin=0;document.body.append(renderer.domElement)
    renderer.setScissorTest(true)
    scene.background=new T.Color(0xc2d5dd);scene.fog=new T.Fog(0xc2d5dd,5.5,13)
    const key=new T.DirectionalLight(0xffefd8,2.05),fill=new T.DirectionalLight(0xe0f7ff,1.1)
    key.position.set(4,6,-4);fill.position.set(-3,3,4)
    scene.add(key,fill,new T.HemisphereLight(0xfafafa,0xf4ebdf,1.67))
    const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshLambertMaterial({color:0x95acb2}))
    floor.rotation.x=-Math.PI/2;floor.position.y=-.003;scene.add(floor)
    const grid=new T.GridHelper(100,200,0x6b888b,0x829da0)
    grid.material.transparent=true;grid.material.opacity=.52;scene.add(grid)
    const camera=new T.PerspectiveCamera(32,1,.03,60)
    let t=0,distance=0,phase=0
    window.start=(female=false)=>{
      t=distance=phase=0;hero.root.getObjectByName('Portrait').userData.setGender(female)
      hero.animate(0,0,0,false,0)
    }
    window.draw=(speed,dt=1/30,capture=false)=>{
      const mobile=innerWidth<500,count=mobile?1:3,w=innerWidth/count,h=innerHeight
      if(renderer.domElement.width!==innerWidth||renderer.domElement.height!==h)renderer.setSize(innerWidth,h)
      t+=dt;distance+=speed*dt;phase+=gaitPhase(speed*dt,speed)
      hero.root.position.set(0,0,-distance)
      hero.animate(t,phase,speed,false,0,false,false,false,null,{forward:1,lateral:0})
      if(!hero.avatar.model.visible||hero.root.getObjectByName('RiderFrame').visible)throw Error('Skin inactive')
      camera.aspect=w/h;camera.fov=mobile?44:32;camera.updateProjectionMatrix()
      for(let i=0;i<count;i++){
        const a=mobile?.38:[0,Math.PI/2,Math.PI][i]
        camera.position.set(4*Math.sin(a),1.19,-4*Math.cos(a)-distance)
        camera.lookAt(0,.89,-distance)
        renderer.setViewport(i*w,0,w,h);renderer.setScissor(i*w,0,w,h);renderer.render(scene,camera)
      }
      if(capture)return renderer.domElement.toDataURL('image/jpeg',.955).split(',')[1]
    }
  })
  for(const [label,speed,female] of [['walk',1.7,false],['run',4.5,true],['sprint',6.2,false]]){
    await page.evaluate(f=>start(f),female)
    await page.evaluate(s=>draw(s,.07),speed)
    const shot=await page.screenshot({path:out+`avatar-${label}.png`}),png=PNG.sync.read(shot)
    for(let v=0;v<3;v++){
      const colors=new Set()
      for(let y=110;y<650;y+=3)for(let x=130;x<350;x+=3)colors.add(png.data.readUInt32BE(4*(y*1440+v*480+x)))
      assert.ok(colors.size>180,'Blank view')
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
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>{start();draw(1.7,.1)})
  const first=await page.screenshot({path:out+'avatar-mobile.png'})
  await page.evaluate(()=>draw(1.7,.2))
  assert.ok(!first.equals(await page.screenshot()))
  assert.deepEqual(errors,[])
  console.log('Campus avatar desktop and mobile WebGL capture OK')
}finally{await browser.close()}
