// node tools/export/banquet-portraits.mjs [--preview] [sui|luo]
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../build/offline-game.mjs'

const dir='local/renders/v102/people',width=1600,height=900,fps=24,count=5*fps
const preview=process.argv.includes('--preview'),only=process.argv.slice(2).find(s=>!s.startsWith('--'))
const shots=only?[only]:['sui','luo']
assert(shots.every(s=>['sui','luo'].includes(s)))
mkdirSync(dir,{recursive:true})
const hook={name:'portrait-camera',enforce:'pre',transform(code,id){
  if(!id.endsWith('/src/core/main.js'))return
  const loop='renderer.setAnimationLoop(frame)'
  assert(code.includes(loop))
  return `import {reach as portraitReach} from '../actors/animation/social-poses.js'\n`+code.replace(loop,
    `window.stage={renderer,scene,state,camera,named,enter,sites,travel,hero,sky,shadows,ground,stops,
      reach:portraitReach,Vector3:T.Vector3,DirectionalLight:T.DirectionalLight}`)
}}
const {output}=await build({configFile:false,logLevel:'error',plugins:[hook,viteSingleFile()],
  build:{write:false,copyPublicDir:false}})
const html=compressModels(output.find(f=>f.fileName==='index.html').source)
console.log('In-memory campus',Buffer.byteLength(html),'bytes')

function setup({width,height,fps,count}){
  const {renderer,scene,state,camera,named,enter,sites,travel,hero,sky,shadows,ground,stops,reach,Vector3,DirectionalLight}=window.stage
  const {sin,cos,PI}=Math
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d',{alpha:false}),plate=canvas.cloneNode(),soft=plate.getContext('2d')
  const mask=document.createElement('canvas'),probe=mask.getContext('2d',{willReadFrequently:true})
  mask.width=400;mask.height=450
  const focus=ctx.createLinearGradient(0,height*.46,0,height*.87)
  focus.addColorStop(0,'#ffffffff');focus.addColorStop(1,'#ffffff00')
  ctx.imageSmoothingQuality=soft.imageSmoothingQuality='high'
  renderer.setPixelRatio(2);renderer.setSize(width,height,false)
  const gl=renderer.getContext(),graded=new WeakSet()
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
  window.roll=name=>{
    const sui=name==='sui',id=sui?'tan-sui':'luo-ziyan',stop=sui?stops.bridge:stops.voice
    Object.assign(state,{hour:sui?14.85:16,weather:0,rain:0,raining:false,wind:.16,night:0,quality:2,
      timeScale:0,syncClock:false,autoQuality:false,quiet:false,trafficDensity:0,crowdDensity:1})
    if(sui)travel({x:stop.x,z:stop.z+1.6})
    else enter(sites[stop.site],stop.room,5)
    const room=state.inside,world=room?.scene||scene
    hero.root.visible=false
    named.update(0,0)
    const person=named.people.find(p=>p.id===id)
    if(!person.model||person.stop!==stop||!person.root.visible)throw Error('Missing resident '+id)
    for(const p of named.people)if(p!==person)p.root.visible=false
    const {root,model}=person,at=n=>model.skin.getObjectByName(n),pos=root.position
    if(sui)pos.set(256.09,ground(256.09,-349.52),-349.52)
    root.rotation.y=PI+(sui?.77:.43)
    person.range=2;person.speed=0
    const fill=new DirectionalLight(0xfff5e8,sui?1.08:.78)
    fill.target.position.copy(pos);fill.position.copy(pos).add(new Vector3(sui?1:-3,2,4))
    fill.layers.set(30);world.add(fill,fill.target)
    // The game's shadow camera already includes layer 30. Keep the actor's real
    // cast and contact shadows when separating the focal plane from the campus.
    world.traverse(o=>{if(o.isLight)o.layers.enable(30)})
    root.traverse(o=>{if(o.isMesh&&o.layers.mask)o.layers.set(30)})
    // Limit grazing highlights on bent elbows and fine strands under the fill.
    for(const mesh of [at(sui?'ArmsF':'Layer2M'),at(sui?'CutF02':'CutM02')]){
      if(graded.has(mesh.material))continue
      graded.add(mesh.material)
      const material=mesh.material,style=material.onBeforeCompile,key=material.customProgramCacheKey()
      material.customProgramCacheKey=()=>key+'-portrait-fill'
      material.onBeforeCompile=function(shader,renderer){
        style.call(this,shader,renderer)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight=min(outgoingLight,1.7*diffuseColor.rgb+vec3(.04));\n#include <opaque_fragment>')
      }
      material.needsUpdate=true
    }
    camera.aspect=width/height;camera.fov=sui?51:34;camera.far=400
    const hand=new Vector3(),head=at('Skull'),left=at('LPalm'),tip=new Vector3()
    let previous=-1
    window.take=i=>{
      for(let j=previous+1;j<=i;j++){
        const t=j/fps
        if(sui&&j===9)person.greet=true
        model.update(t+(sui?3.56:1.25),person.activity,false)
        if(sui){
          // Keep the native camera lift below the eyes after the wave.
          model.skin.worldToLocal(left.localToWorld(hand.set(0,.075,0)))
          model.skin.worldToLocal(left.localToWorld(tip.set(0,.15,0))).sub(hand)
          const lift=smooth((hand.y-1.16)/.44)
          reach(model.skin,-1,hand.x-.05*lift,hand.y-.16*lift,hand.z,tip.x,tip.y,tip.z,1,-.55)
          head.rotateX(.11-.055*lift)
        }else{
          const listen=smooth((t-.24)/.94)*(1-smooth((t-2.23)/.87))
          head.rotateZ(-.075*listen);head.rotateX(-.08*listen*sin(t*5.5))
          head.rotateY(-.21*smooth((t-2.2)/1.4))
          model.skin.worldToLocal(head.getWorldPosition(hand))
          const palm=reach(model.skin,1,hand.x+.146,hand.y-.029,hand.z-.069,-.42,1,.51,listen,-.57)
          palm?.rotateY(.94*listen)
          head.rotateX(-.1*sin(5*t)*smooth((t-3.1)/.7))
        }
        model.skin.userData.correctClothing?.()
      }
      previous=i
      const u=i/(count-1),v=.45*u+.55*smooth(u),t=i/fps
      const angle=sui?.85+.18*v:-.31+.26*v,d=sui?2.42-.23*v:3.96-.35*v
      camera.position.set(pos.x+d*sin(angle),pos.y+(sui?1.23-.027*v:1.42+.018*v),pos.z+d*cos(angle))
      camera.lookAt(pos.x,pos.y+(sui?.89:.92),pos.z)
      camera.setViewOffset(width,height,width*(sui?.079-.025*v:-.054+.022*v),0,width,height)
      camera.updateMatrixWorld(true)
      if(room)room.tick(t,1/fps,state)
      else sky(t+5,pos,0,state,0)
      shadows.update(t,camera)
      renderer.shadowMap.autoUpdate=true;camera.layers.set(0)
      renderer.render(world,camera)
      ctx.drawImage(renderer.domElement,0,0,width,height)
      soft.clearRect(0,0,width,height);soft.filter=`blur(${sui?1.8:3}px)`
      soft.drawImage(canvas,0,0);soft.filter='none'
      soft.globalCompositeOperation='destination-in';soft.fillStyle=focus
      soft.fillRect(0,0,width,height);soft.globalCompositeOperation='source-over'
      ctx.drawImage(plate,0,0)
      const background=world.background
      world.background=null;renderer.shadowMap.autoUpdate=false
      renderer.setClearColor(0,0);camera.layers.set(30)
      renderer.render(world,camera)
      ctx.drawImage(renderer.domElement,0,0,width,height)
      world.background=background
      probe.clearRect(0,0,mask.width,mask.height)
      probe.drawImage(renderer.domElement,0,0,mask.width,mask.height)
      const pixels=probe.getImageData(0,0,mask.width,mask.height).data
      let top=mask.height,bottom=0
      for(let k=3;k<pixels.length;k+=4)if(pixels[k]>127){
        const row=Math.floor(k/(4*mask.width))
        top=Math.min(top,row);bottom=Math.max(bottom,row)
      }
      const coverage=(bottom-top+1)/mask.height
      if(coverage<.6||coverage>.85||top<1||bottom>=mask.height-1)throw Error(`${name} frame ${i} height ${coverage}`)
      const error=gl.getError()
      if(error)throw Error('WebGL error '+error)
      return {coverage,jpeg:canvas.toDataURL('image/jpeg',.985).split(',')[1]}
    }
    return {id,location:stop.label,position:pos.toArray(),gear:at(sui?'GlassesF':'BudsM').visible}
  }
}

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,350))})
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({body:html,contentType:'text/html'}):r.abort())
  await page.goto('https://portraits.test/#deyueLake',{timeout:120000})
  await page.waitForFunction(()=>window.stage||document.querySelector('#load.failed'),null,{timeout:120000})
  await page.evaluate(setup,{width,height,fps,count})
  for(const name of shots){
    const scene=await page.evaluate(s=>window.roll(s),name)
    console.log(scene);assert(scene.gear)
    const file=`${dir}/${name}.mp4`,picks=[0,17,27,50,64,79,101,count-1]
    const encoder=preview?null:spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
      '-c:v','mjpeg','-i','pipe:0','-an','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
      '-c:v','libx264','-preset','slow','-crf','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709',
      '-color_trc','bt709','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','inherit']})
    const done=encoder&&once(encoder,'close'),heights=[]
    try{
      for(let i=0;i<count;i++){
        if(preview&&!picks.includes(i))continue
        const {jpeg,coverage}=await page.evaluate(i=>window.take(i),i)
        heights.push(coverage)
        const frame=Buffer.from(jpeg,'base64')
        if(picks.includes(i))writeFileSync(`${dir}/${name}-${i}.jpg`,frame)
        if(encoder&&!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
        if(i%fps===0)console.log(name,i,'/',count)
      }
    }finally{if(encoder){encoder.stdin.end();assert.equal((await done)[0],0)}}
    console.log('Height fraction',Math.min(...heights),Math.max(...heights))
    if(preview)continue
    const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height,nb_frames,avg_frame_rate,duration','-of','json',file],{windowsHide:true}))
    const [video]=probe.streams
    assert.equal(probe.streams.length,1);assert.equal(video.width,width);assert.equal(video.height,height)
    assert.equal(+video.nb_frames,count);assert.equal(video.avg_frame_rate,fps+'/1')
    const hashes=execFileSync('ffmpeg',['-v','error','-i',file,'-f','framemd5','-'],{encoding:'utf8',windowsHide:true})
    const unique=new Set(hashes.split('\n').filter(line=>line.startsWith('0,')).map(line=>line.split(',').at(-1).trim())).size
    assert.equal(unique,count)
    console.log(file,video,unique,'unique frames')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
