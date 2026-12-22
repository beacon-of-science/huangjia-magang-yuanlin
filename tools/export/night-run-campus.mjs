// node tools/export/night-run-campus.mjs [--preview] [shot ...]
// A private Vite camera. It never enters the player's build or save profile.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {lakeSteps} from '../../src/world/map/layout.js'

const preview=process.argv.includes('--preview'),only=process.argv.slice(2).filter(x=>x!=='--preview')
const out='local/renders/night-run/campus',fps=24
const shots={call:84,whip:72,avenue:60,leap:72,swim:60,paw:72,skyline:84,gate:60,shop:60,lens:72}
const probe={name:'night-run',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('renderer.setAnimationLoop(frame)',`{
    load.hidden=true
    window.reel={T,renderer,camera,state,scene,hero,openStop,travel,keys,start,finish,cats,named,stops,changeMode,
      shadows,sky,plants,ground,jump,waterLevel,swimRootDepth,boatUpdate,step:dt=>frame(prev+dt*1000)}
  }`)
}}
function stage({width,height,stairs}){
  const {T,renderer,camera,state,scene,hero,openStop,travel,keys,start,finish,cats,named,stops,changeMode,
    shadows,sky,plants,ground,jump,waterLevel,swimRootDepth,boatUpdate,step}=window.reel
  const {sin,cos,PI}=Math,pos=state.pos,V=(...a)=>new T.Vector3(...a)
  const original=renderer.render.bind(renderer),gl=renderer.getContext()
  renderer.render=()=>{};renderer.setPixelRatio(1);renderer.setSize(width,height,false)
  renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false
  const figure=hero.root,fill=new T.DirectionalLight(0xffe7ce,1.62)
  scene.add(fill,fill.target);camera.near=.05;camera.far=700;camera.aspect=width/height
  const aim=(from,to,fov,bank=0)=>{
    camera.position.copy(from);camera.lookAt(to);camera.rotateZ(bank)
    camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  }
  const anchor=V(),look=V(),pan=V()
  let model,contact
  window.resetShot=name=>{
    finish();keys.clear();openStop('north');hero.avatar.reset();figure.visible=true
    Object.assign(state,{quality:2,autoQuality:false,timeScale:0,syncClock:false,weather:0,wind:.47,rain:0,fog:0,season:0,
      hour:17.17,night:0,quiet:true,crowdDensity:0,trafficDensity:0,paused:false,first:false})
    const refresh=()=>{for(let j=0;j<26;j++)step(1/24)}
    model=figure;fill.intensity=1.65
    if(name==='call'){
      travel({x:29.5,z:-85,yaw:.1});state.pose='call';refresh()
    }else if(name==='whip'||name==='avenue'){
      travel({x:27.2,z:-60,yaw:0});state.hour=17.38
      if(!changeMode(name==='whip'?'scooter':'board'))throw Error(name)
      keys.add('KeyW');keys.add('ShiftLeft');refresh();for(let i=0;i<44;i++)step(1/24)
    }else if(name==='leap'){
      travel({x:stairs[0],z:stairs[1],yaw:PI/2});refresh();jump();keys.add('KeyW')
    }else if(name==='swim'){
      travel({x:91,z:-457,yaw:0});state.hour=17.35;refresh();state.swim=true
    }else if(name==='paw'){
      openStop('cat0');state.hour=15.2;refresh();contact=cats.cats[0];start('pet',contact)
      for(let i=0;i<88;i++)step(1/24)
      document.querySelector('[data-action=paw]').click();model=contact.root
    }else if(name==='lens'){
      const stop=stops.bridge
      travel({x:stop.x,z:stop.z+1.52});state.hour=15.6;state.quiet=false;state.crowdDensity=1;refresh()
      const sui=named.people.find(p=>p.id==='tan-sui')
      for(const p of named.people)if(p!==sui)p.root.visible=false
      sui.root.position.set(256.09,ground(256.09,-349.52),-349.52);sui.root.rotation.y=PI+.68
      window.sui=sui;figure.visible=false;model=sui.root
    }else{
      if(name==='shop')openStop('ruyi')
      state.hour=name==='skyline'?17.71:name==='gate'?17.35:17.55
      refresh();figure.visible=false;anchor.copy(pos);fill.intensity=0;model=null
    }
    return [name,anchor.toArray(),pos.toArray(),state.mode,state.pose,state.speed]
  }
  window.roll=(name,i,n,capture)=>{
    const u=i/(n-1),s=u*u*(3-2*u),t=i/24,dt=name==='leap'?1/50:1/24
    const shift=(a,b)=>V(...a).lerp(V(...b),.65*u+.35*s)
    if(!['swim','gate','skyline','shop','lens'].includes(name)){step(dt/2);step(dt/2)}
    if(name==='call'){
      const a=-.94+.88*s,dist=2.55-.99*s
      aim(pos.clone().add(V(dist*sin(a),1.34+.16*s,-dist*cos(a))),pos.clone().add(V(.13,1.38+.05*s,0)),33,-.054+.073*s)
    }
    if(name==='whip'||name==='avenue'){
      const bike=name==='whip',a=bike?-.95+1.34*s:1.24+.98*s,d=bike?3.25+.83*cos(u*PI*2):3.4-.66*u
      aim(pos.clone().add(V(d*sin(a),bike?.58+.42*u:.29+.48*u,-d*cos(a))),pos.clone().add(V(0,.9,-.13)),bike?45:43,bike?.10-.19*s:.071)
    }
    if(name==='leap'){
      const y=state.swim?waterLevel+.23:pos.y+.79
      look.set(pos.x+.25,y,pos.z);pan.copy(look).add(shift([1.84,.25,3.85],[.73,1.1,3.4]))
      pan.y=Math.max(waterLevel+.34,pan.y);aim(pan,look,42,-.12+.16*u)
    }
    if(name==='swim'){
      pos.set(91,waterLevel-swimRootDepth,-457-1.75*t);state.speed=1.75
      figure.position.copy(pos);figure.rotation.y=0;hero.animate(t+2,t*2,1.75,false,0,false,false,false,null,{swim:true})
      boatUpdate(state,0,t,t*2);aim(pos.clone().add(shift([2.75,1.86,1.45],[2,2.28,-1.42])),pos.clone().add(V(0,1.52,-.25)),37,.045)
    }
    if(name==='paw'){
      const head=contact.head.getWorldPosition(V()),a=contact.root.rotation.y-.45+.61*u
      const d=1.98-.74*s
      aim(head.clone().add(V(d*sin(a),.22+.38*u,d*cos(a))),head.clone().lerp(figure.position,.24).add(V(0,.19-.1*u,0)),39)
    }
    if(name==='lens'){
      const p=window.sui,a=.51+.37*s,d=1.88-.85*s
      p.model.update(4.36+t,'camera',false);const f=p.root.position
      aim(f.clone().add(V(d*sin(a),1.29+.15*u,d*cos(a))),f.clone().add(V(.03,1.32+.055*u,0)),35,.06-.14*s)
    }
    if(name==='gate')aim(shift([-21,8,53],[12,1.48,24]),shift([-2,6,2],[3,7,-3]),48,.068-.087*s)
    if(name==='skyline')aim(shift([284,47,-327],[218,17,-390]),V(157,19,-475),41,-.074+.12*u)
    if(name==='shop')aim(shift([455,4.3,-450],[442,1.65,-434]),V(444,4.8,-418),50,.04-.13*u)
    if(!capture)return null
    if(['swim','gate','skyline','shop','lens'].includes(name)){
      state.night=Math.min(1,Math.max(0,(state.hour-17.9)/1.3))
      sky(t+26,camera.position,name==='lens'?.42:1,state,0);plants(t+26,dt,state)
      scene.fog.density=.0027
    }
    if(model){
      fill.target.position.copy(model.position);fill.position.copy(camera.position).add(V(-1.5,2.25,.1))
      shadows.update(26+t,camera)
    }
    renderer.shadowMap.needsUpdate=!!model||!i
    // Reflections render a second camera through the renderer's public method.
    renderer.render=original;original(scene,camera);renderer.render=()=>{}
    const img=renderer.domElement.toDataURL('image/jpeg',.966).split(',')[1]
    if(gl.getError()||img.length<14000)throw Error('Capture failed '+name)
    return img
  }
}
let browser
const server=await createServer({configFile:false,plugins:[probe],logLevel:'error',cacheDir:'local/temp/night-run-campus/vite',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,forwardConsole:false},optimizeDeps:{entries:['src/core/main.js']}})
try{
  mkdirSync(out,{recursive:true});await server.listen()
  const width=preview?960:1920,height=width*9/16
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width,height}}),errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.goto(server.resolvedUrls.local[0]+'#north');await page.waitForFunction(()=>window.reel,null,{timeout:100000})
  await page.evaluate(stage,{width,height,stairs:lakeSteps[0].at(lakeSteps[0].length-.7,2.7)})
  for(const [name,n] of Object.entries(shots)){
    if(only.length&&!only.includes(name))continue
    console.log(await page.evaluate(name=>resetShot(name),name))
    const encoder=preview?null:spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
      '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709','-c:v','libx264','-crf','14','-preset','fast',
      '-colorspace','bt709','-pix_fmt','yuv420p',`${out}/${name}.mp4`],{windowsHide:true,stdio:['pipe','ignore','inherit']})
    const done=encoder&&once(encoder,'close')
    try{
      for(let i=0;i<n;i++){
        const part=[0,Math.floor(n*.33),Math.floor(n*.62),n-1].indexOf(i)
        const jpg=await page.evaluate(a=>roll(...a),[name,i,n,!preview||part>=0])
        if(!jpg)continue
        const buf=Buffer.from(jpg,'base64')
        if(part>=0)writeFileSync(`${out}/${name}-${part}.jpg`,buf)
        if(encoder&&!encoder.stdin.write(buf))await once(encoder.stdin,'drain')
      }
    }finally{if(encoder){encoder.stdin.end();assert.equal((await done)[0],0)}}
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
