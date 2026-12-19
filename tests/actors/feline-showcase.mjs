// node tests/actors/feline-showcase.mjs [--video]
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
const out='local/renders/actors/cats/'
mkdirSync(out,{recursive:true})
const server=await createServer({configFile:false,cacheDir:'node_modules/.vite-feline-stage',optimizeDeps:{include:['three','lucide','three/addons/loaders/GLTFLoader.js','three/addons/utils/SkeletonUtils.js','three/addons/geometries/RoundedBoxGeometry.js']},logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null},plugins:[{
  name:'feline-stage',configureServer(s){s.middlewares.use('/stage.html',(_,res)=>{res.setHeader('Content-Type','text/html');res.end('<body style="margin:0"><canvas></canvas></body>')})}
}]})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:960,height:640},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text())})
  await page.goto(server.resolvedUrls.local[0]+'stage.html')
  await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {campusCats,prepareCats}=await import('/src/actors/animals/campus-cats.js')
    await import('/src/presentation/ui/style.css')
    const {petSession}=await import('/src/gameplay/interaction/pet-session.js')
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1.5,.01,12)
    const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true})
    const old=campusCats(scene)
    await prepareCats()
    const colony=campusCats(scene)
    const hemi=new T.HemisphereLight(0xfffcf4,0xffe4ce,1.46),sun=new T.DirectionalLight(0xfff3e1,2.38)
    const rim=new T.DirectionalLight(0xc4e6ff,2.23)
    sun.position.set(-2,4,3);rim.position.set(1,1,-2)
    scene.background=new T.Color(0x87a59d)
    const floor=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshStandardMaterial({color:0xa4b7ae,roughness:.96}))
    floor.rotation.x=-Math.PI/2
    scene.add(floor,hemi,sun,rim)
    const state={hour:9,memory:new Map([['care0',3]])}
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-.87,right:.87,top:.87,bottom:-.87,near:.1,far:10})
    sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.002
    floor.receiveShadow=true;scene.add(sun.target)
    function resize(){
      renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    }
    resize()
    function hide(){for(const group of [old,colony])for(const c of group.cats)c.root.visible=false}
    const canvas=renderer.domElement
    const draw=()=>renderer.render(scene,camera)
    let session,time=0
    window.portrait=(id,angle,mode='Idle',frame=0,dist=1.09,legacy=false,step=1)=>{
      hide()
      const cat=(legacy?old:colony).cats[id],{root}=cat
      root.visible=true;root.rotation.y=0;root.position.set(0,0,0);root.scale.setScalar(1)
      if(!legacy){
        const speed=({Walk:.53,Trot:1.24,Run:2.7})[mode]||0
        cat.pose(mode,step,frame,speed,1,['Curl','Loaf','Side'].includes(mode)?1:0,.88,frame%1,false)
      }
      floor.position.set(0,-.0001,0)
      const y=dist<.7?.337:.223,z=dist<.7?.237:dist>1.15?-.09:.061
      camera.position.set(Math.sin(angle)*dist,y+dist*.18,z+Math.cos(angle)*dist)
      camera.lookAt(0,y,z);draw()
    }
    // Reproduce the south avenue seat dimensions without booting the full map.
    const bench=new T.Group(),wood=new T.MeshStandardMaterial({color:0x985435}),legs=new T.MeshStandardMaterial({color:0x304339})
    function board(mat,x,y,z,w,h,d){
      const b=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
      b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;bench.add(b)
    }
    for(let j=0;j<5;j++)board(wood,.24-.113*j,.51,0,.097,.069,2.19)
    for(let j=0;j<3;j++)board(wood,.27,.72+.146*j,0,.066,.119,2.19)
    for(const z of [-.84,.84]){
      board(legs,.27,.5,z,.082,1.06,.087);board(legs,-.18,.25,z,.082,.5,.093);board(legs,.04,.43,z,.57,.09,.087)
    }
    bench.visible=false;bench.position.set(14.5,0,-141);scene.add(bench)
    window.jumpFrame=t=>{
      const h=colony.cats[4].home
      bench.visible=true;floor.position.set(h.x,h.y-.0001,h.z)
      sun.position.copy(floor.position).add(new T.Vector3(-2,4,3));sun.target.position.set(h.x+.48,.42,h.z)
      colony.update(t,{hour:8,speed:0,pos:{x:h.x-(t<2.55?5:.91),z:h.z}})
      camera.position.set(13.28,.85,-138.38);camera.lookAt(13.94,.51,-141);draw()
      return colony.cats[4].anchor.y
    }
    window.begin=()=>{
      bench.visible=false
      hide();resize()
      const cat=colony.cats[0],h=cat.home
      state.pos=colony.focus(cat);state.pet=cat
      cat.anchor.set(h.x,h.y,h.z);cat.root.position.copy(cat.anchor);cat.root.scale.setScalar(h.size)
      floor.position.set(h.x,h.y-.0001,h.z)
      sun.position.copy(floor.position).add(new T.Vector3(-2,4,3));sun.target.position.copy(floor.position)
      session=petSession({state,camera,hero:{root:new T.Group()},finish:()=>session.dispose()},colony,cat,time)
    }
    window.advance=dt=>{
      time+=dt;colony.update(time,state);session.update(time,dt);draw()
      return [colony.cats[0].action,state.memory.get('care0')]
    }
    window.catPoint=()=>{
      const p=colony.cats[0].head.getWorldPosition(new T.Vector3()).project(camera)
      return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]
    }
    window.encoded=()=>canvas.toDataURL('image/jpeg',.93).split(',')[1]
    window.hasMaps=()=>['map','normalMap','roughnessMap'].every(k=>colony.cats[0].model.getObjectByName('Mantle').material[k].image.width>0)
  })
  assert(await page.evaluate(()=>hasMaps()))
  async function shot(name){
    const bytes=await page.screenshot({path:out+name+'.png'})
    const image=PNG.sync.read(bytes)
    assert(new Set(new Uint32Array(image.data.buffer,image.data.byteOffset,image.width*image.height)).size>200)
  }
  const pose=(...args)=>page.evaluate(a=>portrait(...a),args)
  for(let id=0;id<8;id++){
    await pose(id,.37);await shot('cat-'+id)
  }
  await pose(0,.37,'Idle',0,1.09,true);await shot('before')
  await pose(0,.19,'Idle',0,.48);await shot('face')
  for(const name of ['Idle','Walk','Run','Curl','Stretch','Sit','Groom','Side','Scratch','Feed']){
    await pose(0,1.38,name,.46,1.25);await shot('pose-'+name)
  }
  for(const [prefix,files,cols] of [
    ['portraits',Array.from({length:8},(_,i)=>'cat-'+i),4],
    ['comparison',['before','cat-0'],2],
    ['movement',['Idle','Walk','Run','Stretch','Sit','Curl','Side','Groom'].map(n=>'pose-'+n),4]
  ]){
    const sheet=new PNG({width:cols*480,height:Math.ceil(files.length/cols)*320})
    files.forEach((name,i)=>{
      const pic=PNG.sync.read(readFileSync(out+name+'.png'))
      for(let y=0;y<320;y++)for(let x=0;x<480;x++){
        const a=(y*2*pic.width+x*2)*4,b=((y+320*Math.floor(i/cols))*sheet.width+x+480*(i%cols))*4
        for(let k=0;k<4;k++)sheet.data[b+k]=pic.data[a+k]
      }
    })
    writeFileSync(out+prefix+'.png',PNG.sync.write(sheet))
  }
  if(process.argv.includes('--video'))await video(page,pose)
  for(const [width,height] of [[960,640],[390,844]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>begin())
    for(const action of ['pet','play','call','feed']){
      await page.locator('[data-action='+action+']').tap()
      const status=await page.evaluate(()=>{for(let j=0;j<33;j++)advance(1/24);return advance(1/24)})
      assert.deepEqual(status,[action,3]);await shot(action+'-'+width)
    }
    const target=await page.evaluate(()=>catPoint())
    await page.touchscreen.tap(...target)
    assert.deepEqual(await page.evaluate(()=>advance(.04)),['pet',3])
    await page.locator('#catRename').tap()
    await page.locator('#catNickname').fill('Shunde1')
    await page.locator('#catNickname').press('Enter')
    assert.equal(await page.evaluate(()=>localStorage.getItem('smu:cat:name:0')),'Shunde1')
    await page.locator('#catRename').tap();await page.locator('#catReset').tap()
    await page.locator('#catNickname').press('Enter')
    assert.equal(await page.evaluate(()=>localStorage.getItem('smu:cat:name:0')),null)
    await page.locator('.pet-exit').tap()
    assert.equal(await page.locator('#petSession').count(),0)
  }
  assert.deepEqual(errors,[])
  console.log('Eight coats, portrait, action samples and all pet controls pass in desktop and mobile viewports')
}finally{await browser?.close();await server.close()}

async function video(page,pose){
  const fps=24
  async function record(name,draw){
    const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-threads','4','-pix_fmt','yuv420p','-preset','fast','-crf','17','-movflags','+faststart',out+name+'.mp4'],{stdio:['pipe','ignore','inherit']})
    const done=once(ff,'close')
    try{
      await draw(async()=>{
        const jpg=Buffer.from(await page.evaluate(()=>encoded()),'base64')
        if(!ff.stdin.write(jpg))await once(ff.stdin,'drain')
      })
    }finally{ff.stdin.end();assert.equal((await done)[0],0)}
  }
  await record('motion',async frame=>{
    let t=0
    for(const [name,n,angle] of [['Idle',36,.4],['Walk',68,1.4],['Trot',42,1.38],['Run',50,1.42],['Sit',46,.84],['Groom',40,.66],['Curl',64,-.44],['Stretch',55,1.1],['Yawn',48,.16]]){
      for(let i=0;i<n;i++){
        await pose(0,angle+.09*Math.sin(t),name,t,1.28,false,1/fps)
        await frame();t+=1/fps
      }
    }
  })
  await record('bench',async frame=>{
    for(let i=0;i<100;i++){
      const height=await page.evaluate(t=>jumpFrame(t),i/fps)
      if(i===36)assert.equal(height,.5445)
      if(i===99)assert.equal(height,-.075)
      if(i===36)await page.screenshot({path:out+'bench.png'})
      await frame()
    }
  })
  await record('interactions',async frame=>{
    await page.evaluate(()=>begin())
    for(const [action,n] of [['pet',87],['play',101],['call',68],['feed',126]]){
      await page.locator('[data-action='+action+']').tap()
      for(let i=0;i<n;i++){
        await page.evaluate(dt=>advance(dt),1/fps)
        await frame()
      }
    }
    await page.locator('.pet-exit').tap()
  })
}
