import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

const out=fileURLToPath(new URL('../../local/renders/actors/herd/',import.meta.url))
await mkdir(out,{recursive:true})
const glb=await readFile('src/actors/assets/herd.glb')
const runtime=await readFile('src/actors/animals/wetland-herd.js','utf8'),wild=await readFile('src/actors/animals/wildlife.js','utf8')
const inline=runtime.replace("'../assets/herd.glb?inline'",`'data:model/gltf-binary;base64,${glb.toString('base64')}'`)
assert(inline!==runtime)
const manifest=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
const report={bytes:glb.length,base64:glb.toString('base64').length,bones:manifest.skins[0].joints.length,
  triangles:manifest.meshes.map(m=>[m.name,manifest.accessors[m.primitives[0].indices].count/3])}
report.inlineModulesBytes=Buffer.byteLength(inline)+Buffer.byteLength(wild)
assert(report.inlineModulesBytes<4500000)
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1120,height:630}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text())})
  await page.route('**/*',async route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style>'})
    if(path==='/before/herd.js')return route.fulfill({path:out+'before/wetland-herd.js',contentType:'text/javascript'})
    if(path==='/before/layout.js')return route.fulfill({body:"export * from '/src/world/map/layout.js'",contentType:'text/javascript'})
    if(path==='/src/actors/animals/wetland-herd.js'&&route.request().url().endsWith('?inline'))return route.fulfill({body:inline,contentType:'text/javascript'})
    if(!/^\/(src|node_modules\/three)\/[\w./-]+\.(js|glb|json)$/.test(path))return route.abort()
    return route.fulfill({path:fileURLToPath(new URL('../..'+path,import.meta.url)),
      contentType:path.endsWith('.json')?'application/json':path.endsWith('.glb')?'model/gltf-binary':'text/javascript'})
  })
  await page.goto('https://herd.test/')
  await page.addScriptTag({type:'importmap',content:JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js',
    'three/addons/':'/node_modules/three/examples/jsm/'}})})
  report.inlineAnimals=await page.evaluate(async()=>{
    const T=await import('three'),mod=await import('/src/actors/animals/wetland-herd.js?inline')
    await mod.prepareHerd()
    const scene=new T.Scene(),herd=mod.wetlandHerd(scene)
    herd.update(1,{pos:herd.focus()})
    return herd.animals.filter(a=>a.skin.isSkinnedMesh&&a.skin.material.normalMap?.image?.width>0).length
  })
  assert.equal(report.inlineAnimals,5)
  report.clips=await page.evaluate(async()=>{
    const T=await import('three'),{prepareHerd,wetlandHerd,herdView}=await import('/src/actors/animals/wetland-herd.js')
    const [names]=await Promise.all([prepareHerd(),prepareHerd()]),before=await import('/before/herd.js')
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,16/9,.02,80)
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.shadowMap.enabled=true
    document.body.append(renderer.domElement)
    scene.background=new T.Color(0xd5e4e8);scene.fog=new T.Fog(0xd5e4e8,4,14)
    const key=new T.DirectionalLight(0xffefd5,2.12)
    key.position.set(3.5,5,2.2);key.castShadow=true
    Object.assign(key.shadow.camera,{left:-2,right:2,bottom:-2,top:2,near:.1,far:15})
    key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.003
    scene.add(key,new T.HemisphereLight(0xeaf5ff,0xf3e3c6,1.85))
    const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshLambertMaterial({color:0x91ad75}))
    floor.rotation.x=-Math.PI/2;floor.position.y=-.001;floor.receiveShadow=true;scene.add(floor)
    const grid=new T.GridHelper(60,240,0x70945f,0x70945f)
    grid.material.transparent=true;grid.material.opacity=.36;scene.add(grid)
    const current=new T.Group(),original=new T.Group()
    scene.add(current,original)
    let herd=wetlandHerd(current)
    const old=before.wetlandHerd(original)
    if(herd.animals.length!==5)throw Error('Unexpected wetland count')
    const focus=herdView(),state={pos:focus,quality:2,night:0}
    let time=0
    window.reset=()=>{
      for(const actor of herd.animals)actor.skin.skeleton.dispose()
      current.clear();herd=wetlandHerd(current);time=0
    }
    window.advance=t=>{
      while(time<t-1e-6){time=Math.min(t,time+1/60);herd.update(time,state)}
    }
    window.show=(index,yaw=1.1,past=false,jpg=false)=>{
      current.visible=!past;original.visible=past
      const group=past?original:current,actors=past?old:herd
      for(const [i,a] of actors.animals.entries())a.root.visible=i===index
      const {root}=actors.animals[index],scale=root.scale.x
      group.rotation.y=-root.rotation.y
      group.position.copy(root.position).applyQuaternion(group.quaternion).negate()
      grid.position.x=group.position.x%.25;grid.position.z=group.position.z%.25
      if(renderer.domElement.width!==innerWidth||renderer.domElement.height!==innerHeight)renderer.setSize(innerWidth,innerHeight)
      camera.aspect=innerWidth/innerHeight
      camera.fov=camera.aspect<1?52:31;camera.updateProjectionMatrix()
      const r=(camera.aspect<1?4.35:2.94)*scale
      camera.position.set(r*Math.sin(yaw),scale*1.03,r*Math.cos(yaw)+.2*scale)
      camera.lookAt(0,.584*scale,.2*scale)
      renderer.render(scene,camera)
      if(jpg)return renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
      return actors.animals[index].mode
    }
    window.lab={T,scene,renderer,camera,current,original,floor,grid,state,key}
    window.measure=()=>{
      const test=wetlandHerd(new T.Group()),modes=new Set(),changes=[],hoof={},v=new T.Vector3()
      let drift=0,vertical=0,samples=0,motion=0,furthest=0
      const first=test.animals.map(a=>a.root.position.clone())
      for(let i=0;i<=3600;i++){
        const t=i/60
        test.update(t,state)
        for(const [index,a] of test.animals.entries()){
          modes.add(a.mode)
          if(a.mode!==a.lastMode&&t<=13)changes.push([+t.toFixed(2),index,a.mode])
          a.lastMode=a.mode
          furthest=Math.max(furthest,a.root.position.distanceTo(first[index]))
          if(t>2||![0,3].includes(index))continue
          a.root.updateMatrixWorld(true)
          for(const [prefix,offset] of [['FL',.21],['FR',.71],['HL',0],['HR',.5]]){
            const id=index+prefix,cycle=a.cycle-offset,phase=cycle-Math.floor(cycle)
            a.skin.skeleton.getBoneByName(prefix+'Hoof').getWorldPosition(v)
            v.y-=a.root.position.y+.075*a.root.scale.y
            motion=Math.max(motion,v.y)
            if(phase<.025||phase>.59){delete hoof[id];continue}
            if(!hoof[id])hoof[id]=v.clone()
            drift=Math.max(drift,Math.hypot(v.x-hoof[id].x,v.z-hoof[id].z))
            vertical=Math.max(vertical,Math.abs(v.y));samples++
          }
        }
      }
      test.update(61,{pos:{x:0,z:0}})
      if(test.animals.some(a=>a.root.visible))throw Error('Distant herd not culled')
      return {modes:[...modes],changes,straightWalk:{samples,maxDriftMm:drift*1e3,maxHeightErrorMm:vertical*1e3,maxLiftMm:motion*1e3},furthest}
    }
    return names
  })
  async function capture(name,args){
    const state=await page.evaluate(args=>show(...args),args)
    const image=await page.screenshot({path:out+name+'.png'})
    const {width,height,data}=PNG.sync.read(image),colors=new Set()
    for(let y=height*.25|0;y<height*.75;y+=4)for(let x=width*.25|0;x<width*.75;x+=4)colors.add(data.readUInt32BE((y*width+x)*4))
    assert(colors.size>160,'Blank '+name)
    console.log(name,state,colors.size)
    return image
  }
  await capture('before-calf',[0,1.08,true]);await capture('before-lamb',[3,1.08,true])
  await capture('calf',[0,1.08]);await capture('lamb',[3,1.08]);await capture('graze',[1,1.46]);await capture('rest',[4,1.08])
  await page.setViewportSize({width:390,height:844})
  const mobile=await capture('mobile',[0,1.08])
  await page.evaluate(()=>{advance(.24);show(0,1.08)})
  assert(!mobile.equals(await page.screenshot()))
  await page.setViewportSize({width:1120,height:630})
  report.motion=await page.evaluate(()=>measure())
  console.log(JSON.stringify(report.motion))
  assert(report.motion.straightWalk.samples>400&&report.motion.straightWalk.maxLiftMm>60)
  assert(report.motion.straightWalk.maxDriftMm<4&&report.motion.straightWalk.maxHeightErrorMm<3)
  assert(report.motion.modes.length===7&&report.motion.furthest<2.68)
  await page.evaluate(()=>advance(4.5))
  await capture('calf-graze',[0,1.46])
  await page.evaluate(()=>advance(5.92))
  await capture('rise',[4,1.34])
  const wildlife=await page.evaluate(async()=>{
    const {T,scene,renderer,camera,current,original,grid,floor}=lab
    const {wildlife}=await import('/src/actors/animals/wildlife.js')
    const update=wildlife(scene),group=scene.getObjectByName('CampusWildlife')
    const mat=new T.Matrix4(),origin=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion()
    const stills={}
    current.visible=original.visible=grid.visible=floor.visible=false
    for(const [name,x,z,dist] of [['Sparrow',8,-34,1.23],['Egret',52,-460,2.92],['Fish',51,-455,.85],['Butterfly',6,-34,.43],['Dragonfly',51,-455,.398]]){
      const state={pos:{x,z},quality:2}
      for(let i=0;i<40;i++)update(i/60,1/60,state)
      const main=group.getObjectByName(name)
      if(!main.visible)throw Error('Missing '+name)
      for(const mesh of group.children){
        mesh.visible=mesh.name.startsWith(name)
        if(mesh.visible)mesh.count=1
      }
      main.getMatrixAt(0,mat);mat.decompose(origin,q,scale)
      group.quaternion.copy(q).invert()
      group.position.copy(origin).applyQuaternion(group.quaternion).negate()
      const center=name==='Sparrow'?.103:name==='Egret'?.41:0
      camera.position.set(dist*.58,center+dist*(name==='Dragonfly'?.81:.37),dist*.89)
      camera.lookAt(0,center,0)
      renderer.render(scene,camera)
      stills[name]=renderer.domElement.toDataURL().split(',')[1]
    }
    group.visible=false;grid.visible=floor.visible=true
    return stills
  })
  for(const [name,data] of Object.entries(wildlife)){
    const raw=Buffer.from(data,'base64'),png=PNG.sync.read(raw)
    let pixels=0
    for(let i=0;i<png.data.length;i+=4)if(png.data.readUInt32BE(i)!==png.data.readUInt32BE(0))pixels++
    assert(pixels>3000,name+' not visible')
    await writeFile(out+'wild-'+name+'.png',raw)
  }
  if(process.argv.includes('--video')){
    const path=out+'herd.mp4',video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30',
      '-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','3','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',path],
      {stdio:['pipe','ignore','inherit'],windowsHide:true})
    const done=once(video,'close')
    try{
      for(let i=0;i<435;i++){
        const jpeg=await page.evaluate(i=>{
          if([0,165,345].includes(i))reset()
          const start=i<165?0:i<345?165:345
          advance((i-start)/30+(i>=345?4.25:0))
          return show(i<165?0:i<345?3:4,1.28-.29*Math.cos((i-start)/41),false,true)
        },i)
        if(!video.stdin.write(Buffer.from(jpeg,'base64')))await once(video.stdin,'drain')
      }
    }finally{video.stdin.end();assert.equal((await done)[0],0)}
    report.video=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height,nb_frames,duration,avg_frame_rate','-of','json',path])).streams[0]
    assert.equal(+report.video.nb_frames,435)
  }
  assert.deepEqual(errors,[])
  console.log(report)
  await writeFile(out+'checks.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
