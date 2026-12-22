// node tools/export/night-run-cast.mjs [--preview] [chase|bust|sprint]
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../build/offline-game.mjs'

const out='local/renders/night-run/cast',width=1920,height=1080,fps=24
const takes={chase:120,bust:90,sprint:60}
const args=process.argv.slice(2),preview=args.includes('--preview'),names=args.filter(a=>a!=='--preview')
if(!names.length)names.push(...Object.keys(takes))
assert(names.every(n=>Object.hasOwn(takes,n)))
mkdirSync(out,{recursive:true})
const probe={name:'night-run-cast',enforce:'pre',transform(source,id){
  if(!id.endsWith('/src/core/main.js'))return
  const loop='renderer.setAnimationLoop(frame)'
  assert(source.includes(loop))
  return `import {detentionPose} from '../actors/animation/detention.js'
    import {gaitSpeeds} from '../physics/movement/motion.js'\n`+source.replace(loop,
    `window.stage={renderer,scene,camera,state,travel,hero,pursuit,ground,world,shadows,sky,plants,
      gaitPhase,gaitSpeeds,detentionPose,Vector3:T.Vector3,DirectionalLight:T.DirectionalLight,Capsule}`)
}}
const {output}=await build({configFile:false,logLevel:'error',plugins:[probe,viteSingleFile()],build:{write:false,copyPublicDir:false}})
const html=compressModels(output.find(f=>f.fileName==='index.html').source)
console.log('Campus in memory',Buffer.byteLength(html))

function setup({width,height,fps,preview}){
  const {scene,state,hero,renderer,camera,world,travel,sky,shadows,plants,ground,pursuit,
    gaitSpeeds,gaitPhase,detentionPose,DirectionalLight,Vector3,Capsule}=window.stage
  const {sin,cos,PI,atan2,hypot}=Math,dt=1/fps
  const ease=(t,a,b)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)}
  const gate=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
  const {root,avatar}=hero,at=n=>avatar.model.getObjectByName(n),head=at('Skull'),face=at('FaceM')
  const express=(key,w)=>{face.morphTargetInfluences[face.morphTargetDictionary[key]]=w}
  const look=root.getObjectByName('Portrait').userData
  look.setGender(false);Object.assign(look,{layer:0,lower:0,outer:0,tint:0,bag:0,shoe:0})
  Object.assign(state,{hour:15.6,weather:0,rain:0,raining:false,wind:.22,night:0,quality:2,autoQuality:false,
    timeScale:0,syncClock:false,trafficDensity:0,crowdDensity:1,quiet:false,mode:'walk'})
  const avenue=26.55
  travel({x:avenue,z:-218,yaw:PI})
  // Recruit the actual pursuit unit, including both reflective armbands. Only the
  // movement paths are staged so all four officers stay in the tracking shot.
  pursuit.update(0,dt,state,4)
  const team=pursuit.guards
  for(const g of team){
    if(!g.nav.equipped||!g.model.skin.getObjectByName('SecurityBandR'))throw Error('Officer not ready')
    for(const side of ['L','R'])g.model.skin.getObjectByName('SecurityBand'+side).scale.set(1.16,1,1.16)
    shadows.register(g)
  }
  const cast=[root,...team.map(g=>g.root)],capsule=new Capsule(new Vector3(),new Vector3(),.31)
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d',{alpha:false});ctx.imageSmoothingQuality='high'
  const exposure=canvas.cloneNode().getContext('2d',{alpha:false})
  const soft=canvas.cloneNode().getContext('2d')
  const focus=soft.createLinearGradient(0,height*.55,0,height*.82)
  focus.addColorStop(0,'#ffffffff');focus.addColorStop(1,'#ffffff00')
  renderer.setPixelRatio(preview?1:1.5);renderer.setSize(width,height,false)
  const gl=renderer.getContext(),fill=new DirectionalLight(0xfff0da,1.15)
  scene.add(fill,fill.target)
  // Use the same extra layer as the game's shadow camera for the focus pass.
  fill.layers.set(30)
  scene.traverse(o=>{if(o.isLight)o.layers.enable(30)})
  const graded=new WeakSet()
  for(const actor of cast)actor.traverse(mesh=>{
    if(!mesh.isSkinnedMesh||!(/^(Layer2|Jeans|Casual|Hair|Cut|Arms)/.test(mesh.name)))return
    const material=mesh.material
    if(graded.has(material))return
    graded.add(material)
    const key=material.customProgramCacheKey(),style=material.onBeforeCompile
    material.customProgramCacheKey=()=>key+'-night-run'
    material.onBeforeCompile=function(shader,r){
      style.call(this,shader,r)
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight=min(outgoingLight,1.85*diffuseColor.rgb+vec3(.036));\n#include <opaque_fragment>')
    }
    material.needsUpdate=true
  })
  camera.aspect=width/height;camera.near=.045;camera.far=390
  const marker=new Vector3(),startZ=-218,pace=gaitSpeeds.sprint*.95
  const lanes=[[-1.24,2.86,1.4],[1.33,3.25,4.3],[-2.94,4.27,.2],[2.89,4.12,3.2]]
  const place=(o,x,z,yaw=PI)=>{
    o.position.set(x,ground(x,z),z);o.rotation.y=yaw
    capsule.start.set(x,o.position.y+.35,z);capsule.end.set(x,o.position.y+1.42,z)
    if(world.capsuleIntersect(capsule))throw Error('Blocked mark '+[x,z])
  }
  function animateHero(clock,phase,speed){
    hero.animate(clock,phase,speed,false,0,false,false,false,ground,{forward:1,lateral:0})
  }
  function poseGuard(g,clock,x,z,yaw,phase,speed){
    place(g.root,x,z,yaw);g.speed=speed;g.phase=phase
    g.pose(clock,speed>.1?'chase':'guard',2)
  }
  function frame(x,y,z,tx,ty,tz,fov,roll=0){
    camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);camera.rotateZ(roll)
    camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  }
  function pursuitShot(t,u,shoes){
    const clock=8+t,phase=gaitPhase(t*pace,pace)+1.15
    const z=startZ+pace*t,x=avenue+.29*sin(2.12*t),sway=.61*cos(2.12*t)
    place(root,x,z,PI+atan2(sway,pace))
    animateHero(clock,phase,pace)
    const glance=gate(t,1.25,1.7,1.97,2.36)
    head.rotateY(-.84*glance);head.rotateX(-.095+.05*glance)
    express('Brow',.53+.39*glance);express('Startle',.31+.48*glance)
    for(const [i,[side,gap,offset]] of lanes.entries()){
      const speed=pace+.24+.04*i,a=2*t+offset
      const lane=side*(i<2?1:1-.15*ease(t,.9,4.55))+.092*sin(a)
      poseGuard(team[i],clock,x+lane,z-gap+(speed-pace)*t,
        PI+atan2(sway+.184*cos(a),speed),gaitPhase(t*speed,speed)+offset,speed)
      team[i].model.skin.getObjectByName('Skull').rotateY(-.085*side)
    }
    if(shoes){
      const a=1.88-.96*u,d=1.55-.21*sin(PI*u)
      frame(x+d*sin(a),.19+.065*cos(PI*u),z+d*cos(a),x,.406+.012*u,z+.06,44,-.043+.085*u)
    }else{
      const jolt=sin(2*phase),slide=.21*sin(1.46*t-.45),surge=ease(t,2.1,4.8)
      frame(x+slide,.52+.072*cos(1.9*t)+.018*jolt,z+3.75-.35*surge+.065*sin(3*t),
        x,.895+.007*jolt,z,36.5,.015*sin(1.6*t)+.0035*sin(phase))
    }
  }
  let escortPhase
  function caught(t,u,delta){
    const clock=11+t,z0=startZ+pace*5,x=avenue
    const stop=gate(t,-.11,.37,.72,1.14),hands=gate(t,.37,.81,1.6,2.16)
    // Give the student's lowered hand a clear path before the officer steps in.
    const join=ease(t,2.04,2.76),hold=ease(t,2.3,2.78),walk=ease(t,2.68,4.35)
    const z=z0-.68*(1-ease(t,-.15,.4))+2.58*walk
    const speed=Math.max(0,(z-root.position.z)/delta)
    const turn=-.41*gate(t,.08,.50,1.7,2.43)
    place(root,x,z,PI+turn)
    escortPhase+=gaitPhase(speed*delta,speed)
    animateHero(clock,escortPhase,speed)
    const officer=team[0],offset=1-ease(t,-.13,.44)
    const lx=x-1.06-.62*offset+.43*join-.14*gate(t,1.56,1.9,2.07,2.7),lz=z+(.29+.28*offset)*(1-join)-.18*join
    const leadSpeed=hypot(lx-officer.root.position.x,lz-officer.root.position.z)/delta
    officer.phase+=gaitPhase(leadSpeed*delta,leadSpeed)
    poseGuard(officer,clock,lx,lz,PI+1.12*(1-join),officer.phase,leadSpeed)
    for(let i=1;i<4;i++){
      const a=team[i],progress=ease(t,-.3,.75+i*.22),d=3.5+1.2*i
      const gx=x+[0,1.27,-2.46,2.8][i],gz=z0-1.6-.46*i-d*(1-progress)
      const speed=Math.max(0,(gz-a.root.position.z)/delta)
      a.phase+=gaitPhase(speed*delta,speed)
      poseGuard(a,clock,gx,gz,PI+atan2(x-gx,z-gz),a.phase,speed)
    }
    detentionPose(hero,officer,{stop,hands,hold,time:clock})
    const lookBack=gate(t,.83,1.13,1.64,1.94)
    head.rotateY(-.42*hands+.94*lookBack);head.rotateZ(-.11*lookBack)
    express('Startle',.9*hands);express('Open',.43*hands);express('Brow',.2+.72*hands)
    express('Down',.53*hold)
    const punch=gate(t,.77,1.07,1.57,2.37),track=.5+.27*join,center=x-.5+.22*join+.082*punch-.22*offset
    frame(center+track-.33*punch,1.24+.28*punch,z+2.88-.77*punch+.19*join+.23*offset,
      center,1.31+.12*punch,z,33.5-.8*punch,-.046*stop+.021*sin(u*PI))
  }
  window.roll=name=>{
    avatar.reset();root.visible=true;escortPhase=0
    const bust=name==='bust',shoes=name==='sprint',z0=startZ+pace*5
    for(const [i,actor] of cast.entries())actor.traverse(o=>{
      if(o.isMesh&&o.layers.mask)o.layers.set(i===0||bust&&i===1||!bust&&!shoes?30:0)
    })
    place(root,avenue,z0-.68)
    for(const [i,g] of team.entries()){
      g.root.visible=true;g.phase=lanes[i][2]
      place(g.root,avenue+(i?i:-1.68),z0+(i?-9:.57))
    }
    let previous=-5
    function step(i,count,draw){
      const time=i/fps,u=Math.max(0,i/(count-1)),delta=(i-previous)/fps
      previous=i
      if(bust)caught(time,u,delta);else pursuitShot(shoes?time+1.1:time,u,shoes)
      if(!draw)return
      const t=i/fps+8,p=root.position
      for(const a of cast)for(const b of cast)if(a!==b&&a.position.distanceTo(b.position)<.6)throw Error('Cast overlap '+i)
      fill.target.position.copy(p);fill.position.set(p.x-2,2.6,p.z+4)
      sky(t,p,0,state,PI);plants(t,delta,state);shadows.update(t,camera)
      camera.layers.set(0);renderer.shadowMap.autoUpdate=true
      renderer.render(scene,camera)
      ctx.drawImage(renderer.domElement,0,0,width,height)
      soft.clearRect(0,0,width,height)
      soft.filter=`blur(${bust?3.9:shoes?3.2:1.65}px)`
      soft.drawImage(canvas,0,0);soft.filter='none'
      if(!bust){
        soft.globalCompositeOperation='destination-in';soft.fillStyle=focus
        soft.fillRect(0,0,width,height);soft.globalCompositeOperation='source-over'
      }
      ctx.drawImage(soft.canvas,0,0)
      const background=scene.background
      scene.background=null;renderer.setClearColor(0,0);renderer.shadowMap.autoUpdate=false;camera.layers.set(30)
      renderer.render(scene,camera)
      scene.background=background
      if(!face.visible||!at('SatchelM').visible||!at('StudentM').visible||!at('JeansM').visible)throw Error('Unexpected lead wardrobe')
      const faces=[head,...team.map(g=>g.model.skin.getObjectByName('Skull'))].map(b=>{
        b.getWorldPosition(marker).project(camera)
        return [marker.x,marker.y].map(n=>Math.round(n*1000)/1000)
      })
      if(name==='chase'){
        if(faces.some(([x,y])=>Math.abs(x)>.9||Math.abs(y)>.9))throw Error('Lost runner '+JSON.stringify(faces))
        for(const actor of cast)for(const joint of ['LPalm','RPalm','LToe','RToe','Skull']){
          actor.getObjectByName(joint).getWorldPosition(marker).project(camera)
          if(Math.abs(marker.x)>.975||Math.abs(marker.y)>.975)throw Error(`Clipped ${joint} at ${i}`)
        }
      }
      if(gl.getError())throw Error('WebGL failure')
      ctx.drawImage(renderer.domElement,0,0,width,height)
      return faces
    }
    // Integrate real sub-frame poses over a short shutter to soften fast footfalls.
    window.take=({i,count})=>{
      for(let j=Math.floor(previous)+1;j<i;j++)step(j,count,false)
      const samples=preview?1:shoes?6:bust?4:3,shutter=shoes?.2:bust?.085:.16
      let faces
      for(let j=0;j<samples;j++){
        faces=step(i+shutter*j/samples,count,true)
        exposure.globalAlpha=1/(j+1);exposure.drawImage(canvas,0,0)
      }
      return {jpeg:exposure.canvas.toDataURL('image/jpeg',.98).split(',')[1],faces}
    }
  }
}

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width,height}}),errors=[]
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)})
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,260))})
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({body:html,contentType:'text/html'}):r.abort())
  await page.goto('https://cast.test/#avenue',{timeout:120000})
  await page.waitForFunction(()=>window.stage||document.querySelector('#load.failed'),null,{timeout:120000})
  await page.evaluate(setup,{width,height,fps,preview})
  for(const name of names){
    const count=takes[name],file=`${out}/${name}.mp4`
    await page.evaluate(n=>window.roll(n),name)
    const enc=preview?null:spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
      '-an','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
      '-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709',
      '-color_trc','bt709','-movflags','+faststart',file],{stdio:['pipe','ignore','inherit'],windowsHide:true})
    const done=enc&&once(enc,'close')
    try{
      for(let i=0;i<count;i++){
        const pick=i%10===0||i===count-1
        if(preview&&!pick)continue
        const {jpeg,faces}=await page.evaluate(opt=>window.take(opt),{i,count})
        const bytes=Buffer.from(jpeg,'base64')
        if(pick)writeFileSync(`${out}/${name}-${i}.jpg`,bytes)
        if(enc&&!enc.stdin.write(bytes))await once(enc.stdin,'drain')
        if(i%24===0||i===count-1)console.log(name,i,faces)
      }
    }finally{if(enc){enc.stdin.end();assert.equal((await done)[0],0)}}
    if(preview)continue
    const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,nb_frames,avg_frame_rate,duration','-of','json',file],{windowsHide:true}))
    assert.equal(info.streams.length,1)
    const [video]=info.streams
    assert.equal(video.width,width);assert.equal(video.height,height);assert.equal(video.codec_name,'h264')
    assert.equal(+video.nb_frames,count);assert.equal(video.avg_frame_rate,`${fps}/1`)
    const hashes=execFileSync('ffmpeg',['-v','error','-i',file,'-f','framemd5','-'],{encoding:'utf8',windowsHide:true})
    const unique=new Set(hashes.split('\n').filter(line=>line.startsWith('0,')).map(line=>line.split(',').at(-1).trim())).size
    assert.equal(unique,count);console.log(file,video,unique,'distinct frames')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
