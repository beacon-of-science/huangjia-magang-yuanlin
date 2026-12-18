// node tests/actors/motion-video.mjs [--final]  (preview stills by default)
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,mkdirSync,writeFileSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {takes} from './motion-scenes.mjs'

const scratch='local/test-output/motion-qa',out='local/renders/sculpt/motion',final=process.argv.includes('--final')
const hash=()=>createHash('sha256').update(readFileSync('src/actors/assets/hero-toon.glb')).digest('hex')
const sha256=hash(),fps=120,errors=[],videos=[]
mkdirSync(scratch,{recursive:true})
if(final){
  const results=JSON.parse(readFileSync(scratch+'/regression-C.json'))
  assert(results.sha256===sha256&&!results.errors.length,'Repeat the mesh tests on this GLB before capturing')
}
const server=await createServer({configFile:false,cacheDir:scratch+'/vite',logLevel:'error',
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false,forwardConsole:false},
  optimizeDeps:{entries:['tests/actors/motion-scenes.mjs']},plugins:[{name:'motion-stage',configureServer(s){
    s.middlewares.use('/__motion',(_,res)=>{
      res.setHeader('Content-Type','text/html')
      res.end('<!doctype html><style>body{margin:0}canvas{width:100%;display:block}</style><link rel="icon" href="data:,">')
    })
  }}]})

async function setup(sha){
  const {performer,stairs:dimensions}=await import('/tests/actors/motion-scenes.mjs')
  const {prepareAvatar}=await import('/src/actors/player/people.js')
  const T=await import('/node_modules/three/build/three.module.js')
  await prepareAvatar()
  const w=512,h=768,width=3*w,height=864
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(w,h);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const camera=new T.PerspectiveCamera(35,w/h,.06,40),focus=new T.Vector3()
  const output=document.createElement('canvas');output.width=width;output.height=height;document.body.append(output)
  const ctx=output.getContext('2d',{alpha:false})
  const tile=document.createElement('canvas');tile.width=tile.height=256
  const pen=tile.getContext('2d');pen.fillStyle='#e4eeed';pen.fillRect(0,0,256,256)
  pen.fillStyle='#b8cecd';pen.fillRect(0,0,256,2);pen.fillRect(0,0,2,256)
  pen.fillStyle='#76989c';pen.fillRect(0,0,15,3);pen.fillRect(0,0,3,15)
  const texture=new T.CanvasTexture(tile);texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(320,320);texture.anisotropy=4
  const stages=['A','B','NPC'].map(id=>{
    const p=performer(id),scene=p.scene
    const key=new T.DirectionalLight(0xfff2dd,2.15),rim=new T.DirectionalLight(0xd5f1ff,1.35)
    key.castShadow=true;rim.position.set(-4,2,4)
    Object.assign(key.shadow.camera,{left:-2,right:2,bottom:-2,top:2,near:.1,far:16});key.shadow.camera.updateProjectionMatrix()
    key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.004;key.shadow.bias=-.0001
    scene.add(key,key.target,rim,new T.HemisphereLight(0xffffff,0xf4debd,1.53))
    scene.background=new T.Color(0xe6efef);scene.fog=new T.Fog(0xe6efef,5,13)
    const ground=new T.Mesh(new T.PlaneGeometry(160,160).rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:texture}))
    ground.receiveShadow=true;scene.add(ground)
    const steps=new T.Group();scene.add(steps)
    for(let j=-4;j<=13;j++){
      const {rise,tread}=dimensions
      const step=new T.Mesh(new T.BoxGeometry(2.5,2,tread),new T.MeshLambertMaterial({color:j%2?0xa8c4c8:0xb4d1d2}))
      step.position.set(0,rise*j-1,-tread*j);step.receiveShadow=step.castShadow=true;steps.add(step)
      const lip=new T.Mesh(new T.BoxGeometry(2.5,.005,.024),new T.MeshLambertMaterial({color:0x40646c}))
      lip.position.set(0,rise*j-.0025,-tread*j+tread/2-.015);steps.add(lip)
    }
    return {p,key,ground,steps}
  })
  const labels={flat:'Level walk',slope:'Incline + cross slope',up:'Stairs up',down:'Stairs down',pivot:'Pivot   45° / 90° / 180°',
    stop:'Running turn + hard stop',cycle:'Mount / pedal / coast / brake / dismount',impact:'Impact + recovery'}
  window.draw=(name,i,fps,render)=>{
    for(const [index,{p,key,ground,steps}] of stages.entries()){
      if(!i)p.begin(name)
      p.step(i,fps)
      if(!render)continue
      const bike=name==='cycle',stairs=name==='up'||name==='down',fall=name==='impact'
      steps.visible=stairs;ground.visible=!stairs
      ground.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),name==='slope'?new T.Vector3(-.035,1,.155).normalize():new T.Vector3(0,1,0))
      ground.position.y=fall?p.pos.y:0
      const radius=bike?5.25:fall?5.75:4.08,angle=bike?1.12:fall?1.04:stairs?1.30:name==='pivot'?.39:1.03
      // Keep one world anchor across both ownership changes. No pose or
      // camera filtering: the recorded motion is the live solver output.
      focus.copy(bike?p.bikeAnchor:p.pos);focus.y+=fall?.76:.91
      camera.position.set(radius*Math.sin(angle),fall?1.26:stairs?.9:.57,-radius*Math.cos(angle)).add(focus)
      camera.lookAt(focus);key.position.copy(focus).add(new T.Vector3(3.2,5.8,-3.7));key.target.position.copy(focus)
      renderer.render(p.scene,camera)
      if(!p.model.visible||!Number.isFinite(p.at('Skull').matrixWorld.elements[13]))throw Error('Lost actor '+p.id)
      ctx.drawImage(renderer.domElement,index*w,70)
      ctx.fillStyle='#163942';ctx.font='bold 21px Arial';ctx.fillText(['A   /   Male','B   /   Female','NPC   /   Close range'][index],index*w+22,106)
      if(index){ctx.fillStyle='#fcfdfd';ctx.fillRect(index*w-1,70,2,h)}
    }
    if(!render)return
    ctx.fillStyle='#13343c';ctx.fillRect(0,0,width,70);ctx.fillRect(0,838,width,26)
    ctx.fillStyle='#8fd9d2';ctx.font='bold 22px Arial';ctx.fillText('SHUNDE    /    C',24,44)
    ctx.fillStyle='#ffffff';ctx.font='bold 28px Arial';ctx.fillText(labels[name],248,45)
    ctx.font='20px Consolas';ctx.textAlign='right';ctx.fillText('GLB '+sha.slice(0,8)+'     '+((i+1)/fps).toFixed(3)+' s',width-24,43);ctx.textAlign='left'
    ctx.fillStyle='#62c5b9';ctx.fillRect(0,838,width*(i+1)/window.count,5)
    return output.toDataURL('image/jpeg',.94).split(',')[1]
  }
  window.pixels=()=>stages.map((_,i)=>{
    const bytes=ctx.getImageData(w*i+70,165,w-140,560).data,colors=new Set(new Uint32Array(bytes.buffer))
    return colors.size
  })
}

function encode(rate,file){
  const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(rate),'-vcodec','mjpeg','-i','-',
    '-an','-c:v','libx264','-threads','4','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',
    '-metadata','comment=Shunde Explorer GLB '+sha256,scratch+'/'+file],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(ff,'close');videos.push({ff,done,file,rate})
  return async data=>{if(!ff.stdin.write(data))await once(ff.stdin,'drain')}
}
let browser
try{
  await server.listen();browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1536,height:864}})
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
  await page.goto(server.resolvedUrls.local[0]+'__motion');await page.evaluate(setup,sha256)
  const normal=final&&encode(60,'motion-C-1x.mp4'),slow=final&&encode(30,'motion-C-025x.mp4')
  const frames=[]
  for(const [name,len] of takes){
    const count=Math.round(len*fps),shot=Math.floor(count*(name==='impact'?.46:.51))
    await page.evaluate(count=>window.count=count,count)
    for(let start=0;start<count;start+=8){
      const data=await page.evaluate(({name,start,count,shot,fps,final})=>{
        const block=[]
        for(let i=start;i<Math.min(start+8,count);i++){
          const frame=draw(name,i,fps,final||i===shot)
          if(frame)block.push([i,frame])
        }
        return block
      },{name,start,count,shot,fps,final})
      for(const [i,frame] of data){
        const bytes=Buffer.from(frame,'base64')
        if(i===shot){
          writeFileSync(`${scratch}/${name}.jpg`,bytes)
          const palette=await page.evaluate(()=>pixels());assert(palette.every(n=>n>500),name+' blank panel')
          frames.push({name,count,shot,palette})
        }
        if(final){await slow(bytes);if(i%2===0)await normal(bytes)}
      }
    }
    console.log(name,count,errors)
  }
  for(const v of videos)v.ff.stdin.end()
  for(const v of videos){
    assert.equal((await v.done)[0],0)
    const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=nb_frames,width,height,avg_frame_rate,duration','-of','json',scratch+'/'+v.file]))
    assert.equal(+info.streams[0].nb_frames,frames.reduce((n,x)=>n+x.count,0)/(v.rate===60?2:1))
    console.log(v.file,info.streams)
  }
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>{for(let i=0;i<40;i++)draw('flat',i,60,i===39)})
  assert((await page.evaluate(()=>pixels())).every(n=>n>500))
  await page.screenshot({path:scratch+'/mobile.png'})
  assert.deepEqual(errors,[]);assert.equal(sha256,hash())
  writeFileSync(scratch+'/capture.json',JSON.stringify({sha256,fps,frames,final},null,2))
  if(final){mkdirSync(out,{recursive:true});for(const {file} of videos)copyFileSync(scratch+'/'+file,out+'/'+file)}
}finally{
  for(const {ff} of videos)if(!ff.stdin.writableEnded)ff.stdin.end()
  await browser?.close();await server.close()
}
