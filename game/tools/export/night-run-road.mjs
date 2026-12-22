// node tools/export/night-run-road.mjs [--preview] [drive|tank|flyby ...]
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const dir='local/renders/night-run/road',fps=24,frames=96,fireFrame=25
const args=process.argv.slice(2),preview=args.includes('--preview')
const takes=args.filter(a=>!a.startsWith('--'))
if(!takes.length)takes.push('drive','tank','flyby')
assert(takes.every(name=>['drive','tank','flyby'].includes(name)))
const width=preview?800:1920,height=width*9/16
mkdirSync(dir,{recursive:true})

// Keep the production geometry, rig, driver, wheel animation, lighting and salute.
// The camera, paint and precise path are local to this one Vite process.
const probe={name:'night-run-road',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/vehicles/car/player-car.js')){
    assert(code.includes('jade=0x25b8a0'))
    return code.replace('jade=0x25b8a0,deep=0x11766e,mint=0x70e3c2','jade=0xf32d21,deep=0x8d120e,mint=0xff7952')
  }
  if(!id.endsWith('/src/core/main.js'))return
  assert(code.includes('renderer.setAnimationLoop(frame)'))
  return code.replace('renderer.setAnimationLoop(frame)',`{
    load.hidden=true
    window.road={T,scene,state,hero,camera,renderer,garage,car,sky,ground,shadows,plants,travel,changeMode,summonTank,
      get time(){return t},sync(yaw,now){t=now;heading=state.yaw=yaw;hero.root.rotation.y=-yaw},
      tick(){frame(prev+1000/24)}}
  }`)
}}
const server=await createServer({configFile:false,plugins:[probe],logLevel:'error',cacheDir:dir+'/vite',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,forwardConsole:false},optimizeDeps:{entries:['src/core/main.js']}})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
  const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.addInitScript(()=>localStorage.setItem('smu:sound-enabled:1','off'))
  await page.goto(server.resolvedUrls.local[0]+'#north')
  await page.waitForFunction(()=>window.road,null,{timeout:120000})
  await page.evaluate(({width,height,fps,frames,fireFrame})=>{
    const {renderer,scene,camera,hero,state,car,garage,ground,travel,changeMode,summonTank,shadows,sky,plants,sync,tick}=road
    const {sin,cos,PI,max,min}=Math,clamp=x=>min(1,max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x))
    const render=renderer.render.bind(renderer),p=state.pos
    renderer.render=()=>{};renderer.setPixelRatio(1);renderer.setSize(width,height,false)
    Object.assign(state,{timeScale:0,syncClock:false,weather:0,quality:2,autoQuality:false,crowdDensity:0,trafficDensity:0,quiet:true,night:0})
    const sun=scene.getObjectByName('CampusSun'),ambient=scene.children.find(o=>o.isHemisphereLight)
    let startTime
    window.setup=name=>{
      if(state.mode!=='walk')changeMode('walk',null,true)
      state.hour=name==='tank'?16.48:name==='drive'?16.96:16.62
      travel({x:27.5,z:name==='tank'?-104:name==='drive'?-80:-193,yaw:0,pitch:.16,field:true})
      if(name==='tank')summonTank();else if(!changeMode('car'))throw Error('Car unavailable')
      if(name==='tank'&&!garage.tank)throw Error('Tank unavailable')
      for(let i=0;i<28;i++)tick()
      garage.cancel();startTime=road.time+.12
      if(name!=='tank')scene.getObjectByName('CampusTank')?.removeFromParent()
      hero.root.visible=name!=='tank'
    }
    // The bend joins Nanfang Avenue to Hanlin Road with a circular apex.
    function path(name,s){
      if(name==='flyby'){
        const r=9.8,d=15.5*s-20.6,a=clamp(d/(PI*r/2))*PI/2
        const x=27.3+r*(1-cos(a))+max(0,d-PI*r/2),z=-226.6-r*sin(a)-min(d,0)
        return {x,z,yaw:a,speed:15.5,distance:20.6+d,turn:-.51*smooth(d/3)*smooth((PI*r/2-d)/3)}
      }
      if(name==='tank'){
        const d=4.9*s+.6*s*s
        return {x:26.8,z:-94-d,yaw:0,speed:4.9+1.2*s,distance:d,turn:0}
      }
      const d=17.8*s+.68*s*s
      return {x:26.9-.0069*d+1.18*sin(d*.065),z:-77-d,yaw:Math.atan(-.0069+.0767*cos(d*.065)),speed:17.8+1.36*s,distance:d,turn:.04*sin(.065*d)}
    }
    window.shot=(name,i,samples)=>{
      const u=i/(frames-1),s=i/fps,t=startTime+s,{x,z,yaw,speed,distance,turn}=path(name,s)
      p.set(x,ground(x,z),z);sync(yaw,t);state.speed=speed
      if(name==='tank'){
        const tank=garage.tank
        tank.place(p,yaw,distance,.28-.19*smooth(u*3),true,.22)
        if(i===fireFrame&&!tank.salute(t))throw Error('Salute failed')
        tank.animate(t)
      }else{
        hero.animate(t,0,0,false,0,false,false,true,ground,null)
        car.update(t,speed,distance,turn,0,false,{signedSpeed:speed,lights:true,throttle:1,door:false})
        garage.animate(t,yaw,{distance,speed,lights:true})
        if(hero.root.getObjectByName('PlayerCar').position.length()>.06)throw Error('Driver not seated')
      }
      function dolly(dx,y,dz,aimX,aimY,aimZ,fov,roll=0){
        camera.position.set(x+dx,p.y+y,z+dz)
        camera.lookAt(x+aimX,p.y+aimY,z+aimZ);camera.rotateZ(roll)
        camera.aspect=16/9;camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
      }
      if(name==='drive'){
        const a=.22+1.1*smooth(u),r=5.95-2.05*sin(u*PI)-.29*u
        dolly(r*sin(a),.68+.56*cos(PI*2*u+.35),-r*cos(a),-.03,.76,-.31,39+.9*sin(PI*u),.065*sin(u*PI))
      }else if(name==='tank'){
        const age=s-fireFrame/fps,kick=age<0?0:Math.exp(-9*age),burst=smooth((age+.3)/.5)*(1-smooth((age-1.1)/.7))
        const a=1.22-.82*smooth(u),r=7.4-1.58*sin(u*PI)+1.3*burst+.5*kick-.64*u
        dolly(r*sin(a),.69+.45*cos(u*PI*2)+.16*kick*sin(age*46),-r*cos(a),0,1.19+.81*burst,-.65-.55*burst,38+8*burst,.036*cos(PI*u)+.04*kick)
      }else{
        const a=yaw-.88+1.57*u,r=5.16-.19*sin(PI*u)
        dolly(-r*sin(a),5.7-4.91*smooth(u),r*cos(a),.1*sin(yaw),.69,-.1*cos(yaw),37+6*u,-.15*sin(PI*u))
      }
      plants(t,1/(fps*samples),state);shadows.update(t,camera);sky(t,p,name==='drive'?.78:.48,state,yaw)
      sun.intensity*=1.18
      if(ambient)ambient.intensity*=name==='tank'?1.28:1.13
      renderer.shadowMap.needsUpdate=true;render(scene,camera)
      if(renderer.getContext().getError())throw Error('WebGL capture failed')
      const data=renderer.domElement.toDataURL('image/jpeg',.978).split(',')[1]
      return {data,salute:!!scene.getObjectByName('TankSalute')?.visible}
    }
  },{width,height,frames,fps,fireFrame})
  for(const name of takes){
    await page.evaluate(name=>setup(name),name)
    const file=`${dir}/${name}.mp4`,sample=[0,12,24,25,30,36,48,60,72,84,95]
    // Sample the moving geometry within each shutter interval. Preserve a crisp one-frame salute cue.
    const samples=preview||name==='tank'?1:5
    const exposure=samples===1?'':`tmix=frames=${samples},select='eq(mod(n,${samples}),${samples-1})',setpts=N/(${fps}*TB),`
    const ff=preview?null:spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps*samples),'-c:v','mjpeg','-i','pipe:0',
      '-vf',exposure+'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709','-r',String(fps),'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
      '-an','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',file],
      {windowsHide:true,stdio:['pipe','ignore','inherit']})
    const finished=ff&&once(ff,'close')
    let last,firstSalute,lastSalute
    try{
      for(let i=0;i<frames;i++){
        if(preview&&!sample.includes(i))continue
        for(let j=0;j<samples;j++){
          const {data,salute}=await page.evaluate(args=>shot(...args),[name,i+.08*j,samples])
          assert(data.length>15000&&data!==last,'Blank or duplicate frame '+i);last=data
          if(salute){firstSalute??=i;lastSalute=i}
          const bytes=Buffer.from(data,'base64')
          if(!j&&sample.includes(i))writeFileSync(`${dir}/${name}-${i}.jpg`,bytes)
          if(ff&&!ff.stdin.write(bytes))await once(ff.stdin,'drain')
        }
        if(i%24===0)console.log(name,i)
      }
    }finally{if(ff){ff.stdin.end();assert.equal((await finished)[0],0)}}
    if(name==='tank'){assert.equal(firstSalute,fireFrame);console.log('Salute frames',firstSalute,lastSalute)}
    if(!preview){
      const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file],{windowsHide:true}))
      assert.equal(streams.length,1)
      const v=streams[0]
      assert.deepEqual([v.codec_name,v.width,v.height,v.r_frame_rate,+v.nb_frames],['h264',width,height,'24/1',frames])
      console.log(file,v.duration,v.nb_frames)
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
