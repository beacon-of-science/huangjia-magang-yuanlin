// node tests/physics/impact-video.mjs [--speed=13]     preview frames and measurements
// node tests/physics/impact-video.mjs --final          render and verify the complete matrix
// node tests/physics/impact-video.mjs --moving-rear    additional 2 m/s pursuit regression
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createServer} from 'vite'
import {chromium} from 'playwright'

const final=process.argv.includes('--final'),one=process.argv.find(x=>x.startsWith('--speed='))
const movingRear=process.argv.includes('--moving-rear')
const speeds=[3,5,6.5,8,10,13,16],fps=120,lead=96,mode='scooter'
const selection=one?[Number(one.split('=')[1])]:speeds
assert(!one||!final&&speeds.includes(selection[0]))
const temp='local/test-output/motion-qa/impact',dest='local/renders/sculpt/impact'
const dir=temp+(movingRear?'/moving-rear':final?'/encode':'/preview')
mkdirSync(dir,{recursive:true})
const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const inputs=['src/actors/assets/hero-toon.glb','src/physics/collision/life.js','src/physics/impact/npc-flight.js',
  'src/physics/ragdoll/impact-rig.js','src/actors/animation/npc-motion.js','src/actors/npc/crowds.js',
  'src/actors/npc/crowds-model.js','src/actors/avatar/avatar-runtime.js']
const hashes=()=>Object.fromEntries(inputs.map(f=>[f.split('/').pop(),digest(f)]))
const sources=hashes(),sha=sources['hero-toon.glb']
const entry=`import * as T from 'three'
import {kit} from '/src/shared/utils/draw.js'
import {foliage} from '/src/world/vegetation/foliage-trees.js'
import {student,prepareAvatar} from '/src/actors/player/people.js'
import {boardScooter} from '/src/vehicles/scooter/board-scooter.js'
import {crowds} from '/src/actors/npc/crowds.js'
import {impact} from '/src/physics/collision/life.js'
import {ground} from '/src/world/map/layout.js'
import {responseFor} from '/src/physics/impact/npc-flight.js'
window.game={T,kit,foliage,student,prepareAvatar,boardScooter,crowds,impact,ground,responseFor}`
const server=await createServer({configFile:false,cacheDir:temp+'/vite',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,forwardConsole:false},
  optimizeDeps:{entries:['src/actors/npc/crowds.js','src/physics/collision/life.js','src/actors/player/people.js','src/vehicles/scooter/board-scooter.js']},
  plugins:[{name:'impact-stage',resolveId(id){if(id==='/__impact.js')return id},load(id){if(id==='/__impact.js')return entry},
    configureServer(s){s.middlewares.use('/__stage',(_,res)=>{
      res.setHeader('Content-Type','text/html')
      res.end('<!doctype html><link rel="icon" href="data:,"><style>body{margin:0}canvas{display:block;width:100%}</style><script type="module" src="/__impact.js"></script>')
    })}}]})

async function setup({fps,lead,mode,sha,final,movingRear}){
  const {T,kit,foliage,student,prepareAvatar,boardScooter,crowds,impact,ground,responseFor}=window.game
  const names=await prepareAvatar()
  if(!names.includes('Fall')||!names.includes('Get Up'))throw Error('Incomplete actor library')
  const {PI,sin,cos}=Math,dt=1/fps,W=1600,H=960,w=796,h=384
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  renderer.setSize(w,h);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const camera=new T.PerspectiveCamera(34,w/h,.05,42)
  const makeCanvas=(width,height)=>{const el=document.createElement('canvas');el.width=width;el.height=height;return el}
  const output=makeCanvas(W,H),ctx=output.getContext('2d',{alpha:false});document.body.append(output)
  const colors=['#86ded0','#f0c273','#96c9ff','#ffac91','#a3e8c1']
  const directions=['Side','Oblique','Rear','Oncoming','Front']
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const jpeg=el=>el.toDataURL('image/jpeg',.94).split(',')[1]
  function label(c,str,x,y,size,color='#fff',align='left',font='Arial'){
    c.textAlign=align;c.fillStyle=color;c.font=`600 ${size}px ${font}`;c.fillText(str,x,y)
  }

  // A level test lane in campus coordinates. The kit builds the same collision
  // octree used by the game. Its long axis is the contact normal in each view.
  function lane(scene,angle){
    const k=kit(scene),x=22.39,z=-84.30
    k.local(x,z,1,1,1,()=>{
      k.box(0x80898b,0,-.06,0,10,.12,48)
      for(const side of [-1,1]){
        k.box(0xece4cf,side*4.33,.002,0,.09,.003,48)
        k.box(0xc6cfc7,side*6,.027,0,2,.06,48)
        k.box(0x8db36a,side*9,.014,0,4,.038,48)
        k.wall(side*7.6,0,.16,48,1.1)
      }
      for(let i=-16;i<=16;i++){
        k.box(i%5===0?0xecc580:0xe9e9dc,1.48,.003,i,i%5===0?.52:.22,.004,.042)
        if(i%3===0)k.box(0xf2dc9e,-2,.003,i,.065,.004,1.25)
        k.box(i%2?0xd4d9ca:0x616f6b,-5,.074,i,.18,.148,.99)
      }
      // A low rail, hedges and planted walkway give a fixed height reference.
      for(let i=-16;i<=16;i+=2){
        k.box(0x375e57,-6.8,.52,i,.065,1.04,.065)
        k.box(0x608f51,-7.75,.46,i,.95,.9,2)
      }
      for(const y of [.39,.98])k.box(0x45685c,-6.8,y,0,.085,.075,32)
      k.box(0xf2dfbf,-13,3.8,0,2,7.6,42)
      for(let j=0;j<3;j++){
        k.box(0xfdf2d9,-11.83,j*2.45+.4,0,.38,.17,42)
        for(let i=-20;i<=20;i+=2)k.box(0x47727a,-11.96,j*2.45+1.7,i,.14,1.5,1.4)
      }
      foliage(k,Array.from({length:7},(_,i)=>[-8.15,(i-3)*4.5,4.8+i%3*.5,i%3===0,true]))
    },angle)
    scene.background=new T.Color(0xdbecef);scene.fog=new T.Fog(0xe2f0ed,8.5,27)
    const sun=new T.DirectionalLight(0xfff1db,2.15)
    sun.position.set(x+5*cos(angle)-3*sin(angle),9,z+5*sin(angle)+3*cos(angle));sun.target.position.set(x,0,z)
    sun.castShadow=true;sun.shadow.mapSize.setScalar(1024)
    Object.assign(sun.shadow.camera,{left:-11,right:11,bottom:-11,top:11,near:.1,far:26});sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias=.003;sun.shadow.bias=-.00014
    scene.add(sun,sun.target,new T.HemisphereLight(0xf5ffff,0xffe4cb,1.64))
    return k.finish()
  }
  const environments=[PI/2,PI/4,PI,0,0].map(angle=>{
    const scene=new T.Scene(),world=lane(scene,angle)
    // The rider is an external swept input, outside the avoidance grid.
    const vehicle=new T.Group();scene.add(vehicle)
    const hero=student(vehicle,0xfffbef,0x244357,true),ride=boardScooter(hero)
    hero.root.getObjectByName('Portrait').userData.helmet=1
    return {scene,world,hero,ride,angle}
  })
  function trial(speed,index){
    const env=environments[index],{scene,world,hero,ride,angle}=env
    if(env.group)scene.remove(env.group)
    hero.root.visible=false;ride.hide()
    const api=crowds(scene,world),state={pos:v(27,0,-85),quality:2,hour:10.5,weather:0,crowdDensity:1,yaw:0,mode:'walk'}
    env.group=api.group;api.update(0,0,state)
    const p=api.people.find(q=>q.root.visible&&q.id===241)
    if(!p||p.speed||p.seat||p.chat)throw Error('Stationary comparison subject missing')
    const front=index===4,npcSpeed=index===2&&movingRear?2:index===3?-2:0
    const start=p.root.position.clone(),initialYaw=p.root.rotation.y
    const subjectFace=v(-sin(initialYaw),0,-cos(initialYaw))
    const normal=npcSpeed||front?subjectFace.clone().multiplyScalar(index===2?1:-1):v(sin(angle),0,-cos(angle))
    const side=v(-normal.z,0,normal.x)
    const skew=index===1?PI/6:0,travel=normal.clone().multiplyScalar(cos(skew)).addScaledVector(side,sin(skew))
    const last=v(),view=v(),relative=v(),scooter=hero.root.position
    // Only set the starting route speed. The live crowd owns the complete
    // approach, impact and recovery. The stationary front case is head-on.
    if(npcSpeed){p.wait=0;p.speed=p.pace=Math.abs(npcSpeed)}
    const closing=speed*cos(skew)-npcSpeed
    hero.root.visible=true;hero.root.rotation.y=Math.atan2(-travel.x,-travel.z)
    state.crowdFocus=start.clone()
    const data={speed,direction:directions[index],id:p.id,targetAlongNormalMps:npcSpeed,incidenceDeg:Math.round(skew*180/PI),
      facingDeg:Math.round(subjectFace.angleTo(normal)*180/PI),peakM:0,peakTime:0,airTime:0,travelM:0,
      recovery:null,flightFrames:0,visibleFrames:0,minHead:Infinity,maxHipRotation:0,
      minBorderPx:Infinity,soleDepthMm:0,armDepthMm:0,lowestFrame:{},peakSoleClearanceM:0}
    const tiles=Array.from({length:4},()=>makeCanvas(w,h)),times=[],path=[],priorFrame=makeCanvas(w,h)
    let mesh,hip,head,flight,hit,rest,air=0,reacting=false,lastY=0,peak=false,landed=false,ended=false
    const parts=[],point=v(),clip=new T.Matrix4()
    function checkMesh(u){
      for(const o of parts){
        const shoe=o.name.startsWith('Soles'),field=shoe?'soleDepthMm':'armDepthMm'
        let low=Infinity
        for(let j=0;j<o.geometry.attributes.position.count;j++){
          o.getVertexPosition(j,point).applyMatrix4(o.matrixWorld)
          low=Math.min(low,point.y)
          point.applyMatrix4(clip)
          data.minBorderPx=Math.min(data.minBorderPx,(1-Math.abs(point.x))*w/2,(1-Math.abs(point.y))*h/2)
        }
        if(-low*1000>data[field]){data[field]=-low*1000;data.lowestFrame[field]=u}
        if(shoe)data.peakSoleClearanceM=Math.max(data.peakSoleClearanceM,low)
      }
      point.setFromMatrixPosition(head.matrixWorld).applyMatrix4(clip)
      data.minBorderPx=Math.min(data.minBorderPx,(1-Math.abs(point.x))*w/2-22,(1-Math.abs(point.y))*h/2-26)
      if(!Number.isFinite(data.minBorderPx)||data.minBorderPx<0)throw Error('NPC outside camera '+JSON.stringify(data))
    }
    function advance(i){
      const time=(i+lead+1)*dt,u=i*dt
      state.crowdFocus.copy(p.root.position)
      api.update(time,dt,state)
      if(i<=0){
        last.copy(scooter)
        start.copy(p.root.position)
        scooter.copy(start).addScaledVector(normal,-.79-npcSpeed*u).addScaledVector(travel,speed*u)
        scooter.y=ground(scooter.x,scooter.z)
      }
      const distance=speed*Math.min(u,0)
      hero.animate(time,0,i<0?speed:0,false,0)
      ride.update('scooter',time,i<0?speed:0,distance,0,0,i>=0,{throttle:i<0?1:0,roughness:0})
      if(!p.root.visible||p.id!==data.id||!p.skinned||p.detail!==0)throw Error('Crowd identity or near LOD changed')
      if(!mesh){
        mesh=api.group.children.find(o=>o.visible&&o.userData.actorId===p.id)
        if(!mesh)throw Error('No pooled GLB for actor '+p.id)
        hip=mesh.getObjectByName('Pelvis');head=mesh.getObjectByName('Skull');rest=hip.quaternion.clone()
        mesh.traverseVisible(o=>{if(o.isSkinnedMesh&&/^(Soles|Arms|Hands)[MF]$/.test(o.name))parts.push(o)})
        if(parts.length!==2)throw Error('Expected one visible arm mesh and one sole mesh')
      }
      if(i<=0&&i>-lead){
        const candidate=impact(last,scooter,p.previous,p.root.position,dt,mode,false)
        if(i<0&&candidate)throw Error('Early collision '+i)
        if(!i){
          hit=candidate
          if(!hit?.other||Math.abs(hit.impactSpeed-closing)>1e-5)throw Error('Unexpected sweep '+JSON.stringify(hit))
          data.measuredTargetMps=relative.subVectors(p.root.position,p.previous).dot(normal)/dt
          data.measuredVehicleMps=relative.subVectors(scooter,last).dot(normal)/dt
          if(Math.abs(data.measuredTargetMps-npcSpeed)>1e-5||Math.abs(data.measuredVehicleMps-speed*cos(skew))>1e-5)throw Error('Route velocity changed '+JSON.stringify(data))
          if(!p.knockDown(time,-hit.side,{...hit,range:p.range,source:hero.root}))throw Error('Impact refused')
          flight=p.flight
          if(!flight)throw Error('Missing flight response')
          const expected=responseFor(hit.impactSpeed,mode)
          Object.assign(data,{impactSpeed:hit.impactSpeed,stage:flight.stage,parts:flight.parts.length,duration:flight.duration})
          if(data.stage!==expected.stage||data.parts!==(expected.fallen?11:1))throw Error('Unexpected physical rig '+JSON.stringify(data))
        }
      }
      scene.updateMatrixWorld(true)
      if(!mesh.visible||mesh.userData.actorId!==p.id||!mesh.getObjectByName('FaceF').visible)throw Error('Lost visible actor')
      const pos=p.root.position
      if(mesh.position.distanceTo(pos)>.0001)throw Error('GLB detached from crowd root')
      const y=ground(pos.x,pos.z)
      air=Math.max(0,pos.y-y)
      data.visibleFrames++
      peak=landed=ended=false
      if(!flight)return
      if(p.down&&Math.abs(air-flight.air)>1e-4)throw Error('Altitude mismatch')
      if(p.down){
        reacting=true;data.flightFrames++
        const h=head.matrixWorld.elements[13]-pos.y
        data.minHead=Math.min(h,data.minHead);data.maxHipRotation=Math.max(data.maxHipRotation,rest.angleTo(hip.quaternion))
        data.travelM=Math.max(data.travelM,Math.hypot(pos.x-start.x,pos.z-start.z))
        if(air>data.peakM){data.peakM=air;data.peakTime=u}
        if(air>.001)path.push(pos.clone())
        if(lastY>0&&air<lastY&&!tiles[1].taken)peak=true
        if(flight.grounded&&lastY>0&&!data.airTime){data.airTime=u;landed=true}
        lastY=air
      }else if(reacting&&data.recovery===null){data.recovery=u;ended=true}
    }
    function render(i,draw){
      const u=i*dt,pos=p.root.position
      const shift=relative.subVectors(pos,start).dot(normal),cross=relative.dot(side)
      // Recovered pedestrians can resume walking while other panels are
      // still in flight. Follow the ground track without following altitude.
      const lag=T.MathUtils.clamp(.605*shift-.42,-1.85,2.7)
      view.copy(start).addScaledVector(normal,shift-lag).addScaledVector(side,cross)
      view.y=1.18+.29*T.MathUtils.smoothstep(closing,7,13)
      camera.position.copy(view).addScaledVector(side,6.25+2.35*T.MathUtils.smoothstep(closing,11,18)).addScaledVector(normal,front?0:.6);camera.position.y=2.3
      camera.lookAt(view)
      if(draw)renderer.render(scene,camera)
      else camera.updateMatrixWorld(true)
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);checkMesh(u)
      if(!draw)return
      const px=front?4:(index%2)*804,py=front?100:80+Math.floor(index/2)*440,scale=front?2:1
      ctx.fillStyle='#16363c';ctx.fillRect(px,py,w*scale,48)
      label(ctx,directions[index],px+18,py+31,22,colors[index])
      const stage=!hit?'Approach':data.recovery!==null?'Recovered':air>.001?'Airborne':data.airTime?'Landed':flight.stage
      label(ctx,stage,px+164,py+30,19)
      label(ctx,`Closing ${(hit?.impactSpeed??closing).toFixed(2)} m/s    Height ${air.toFixed(2)} m`,px+w*scale-16,py+30,18,'#ebf3ef','right','Consolas')
      ctx.drawImage(renderer.domElement,px,py+48,w*scale,h*scale)
      if(path.length>1&&(!data.airTime||u<data.airTime+.85)){
        ctx.save();ctx.beginPath();ctx.rect(px,py+48,w*scale,h*scale);ctx.clip()
        if(data.airTime)ctx.globalAlpha=1-T.MathUtils.smoothstep(u-data.airTime,.3,.85)
        ctx.beginPath();ctx.lineWidth=2.2;ctx.strokeStyle='#ffc454'
        for(const pt of path){
          relative.copy(pt).project(camera)
          ctx.lineTo(px+(relative.x+1)*w*scale/2,py+48+(1-relative.y)*h*scale/2)
        }
        ctx.stroke();ctx.restore()
      }
      function save(j,image=renderer.domElement,when=u){
        if(tiles[j].taken)return
        tiles[j].getContext('2d').drawImage(image,0,0,w,h);tiles[j].taken=true;times[j]=when
      }
      if(i===0)save(0)
      if(peak&&final)save(1,priorFrame,data.peakTime)
      else if(peak||flight&&!data.peakM&&u>=data.duration*.28)save(1)
      if(final&&air>0&&!tiles[1].taken)priorFrame.getContext('2d').drawImage(renderer.domElement,0,0,w,h)
      if(landed||flight&&!data.peakM&&u>=data.duration*.6)save(2)
      if(data.recovery!==null&&u>data.recovery+.22)save(3)
    }
    return {advance,render,data,tiles,times,get key(){return peak||landed||ended}}
  }
  const coefficients={}
  for(const kind of ['scooter','bike','board','car','walk']){
    const h=impact(v(0,0,1.6),v(0,0,.3),v(),v(),.1,kind,false)
    if(!h||h.mode!==kind||h.impactSpeed!==13)throw Error('Mode sweep failed '+kind)
    const result=responseFor(h.impactSpeed,kind)
    coefficients[kind]={factor:result.scale,vertical:result.vertical}
  }
  let panels,speed
  window.startCase=({value,front})=>{
    speed=value;renderer.setSize(front?2*w:w,front?2*h:h)
    panels=front?[trial(value,4)]:[0,1,2,3].map(index=>trial(value,index))
  }
  window.next=(from,count)=>{
    const frames=[]
    for(let i=from;i<from+count;i++){
      for(const p of panels)p.advance(i)
      const u=i*dt,done=panels.every(p=>p.data.recovery!==null&&u>=p.data.recovery+.65)&&i%2===1
      if(u>10)throw Error('Missing recovery '+JSON.stringify(panels.map(p=>p.data)))
      if(final||i%12===0||panels.some(p=>p.key)||done){
        ctx.fillStyle='#eff5f3';ctx.fillRect(0,0,W,H);ctx.fillStyle='#0d2c32';ctx.fillRect(0,0,W,72)
        label(ctx,'SHUNDE   /   IMPACT',22,45,25,'#8ddacc')
        label(ctx,`Scooter    ${speed} m/s`,350,46,31)
        label(ctx,'NPC '+panels[0].data.id+'    /    GLB '+sha.slice(0,8),W-265,44,19,'#bbd9d7','right','Consolas')
        label(ctx,`${u<0?'': '+'}${u.toFixed(3)} s`,W-24,46,26,'#fff','right','Consolas')
        for(const p of panels)p.render(i,true)
        function stamp(text){
          ctx.fillStyle='#0d2c32';ctx.fillRect(665,0,290,72)
          label(ctx,text,810,45,23,'#f6cd88','center')
        }
        stamp('0.25x   SLOW MOTION')
        if(final){
          const slow=jpeg(output)
          stamp('1x   REAL TIME')
          frames.push([slow,i%2===0?jpeg(output):null])
        }
      }else for(const p of panels)p.render(i,false)
      if(done){
        const sheet=makeCanvas(1920,68+268*panels.length),c=sheet.getContext('2d')
        c.fillStyle='#103138';c.fillRect(0,0,sheet.width,sheet.height)
        label(c,`SHUNDE   /   NPC IMPACT     ${speed} m/s`,22,44,26,'#aeebe0')
        label(c,'Contact    /    Peak or reaction    /    Landing or balance    /    Recovery',1896,44,23,'#fff','right')
        for(const [row,p] of panels.entries())for(const [col,tile] of p.tiles.entries()){
          if(!tile.taken)throw Error('Missing evidence for '+p.data.direction+' '+col)
          const x=480*col,y=66+268*row
          label(c,`${p.data.direction}   +${p.times[col].toFixed(3)} s`,x+15,y+23,18,colors[row])
          c.drawImage(tile,x+4,y+32,472,228)
        }
        return {frames,done:true,sheet:jpeg(sheet),example:jpeg(output),count:i+lead+1,rows:panels.map(p=>({...p.data,sheetSeconds:p.times}))}
      }
    }
    return {frames,done:false}
  }
  return coefficients
}

const encoders=[]
function encoder(name,rate){
  const file=`impact-${name}.mp4`,ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(rate),'-vcodec','mjpeg','-i','-',
    '-an','-c:v','libx264','-threads','4','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',
    '-metadata','comment=Shunde Explorer GLB '+sha,dir+'/'+file],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  encoders.push({ff,done:once(ff,'close'),file,rate})
  return async bytes=>{if(!ff.stdin.write(bytes))await once(ff.stdin,'drain')}
}
let browser
try{
  await server.listen();browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1600,height:960}}),errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,240));console.error(errors.at(-1))}})
  await page.goto(server.resolvedUrls.local[0]+'__stage');await page.waitForFunction(()=>!!window.game,null,{timeout:20000})
  const coefficients=await page.evaluate(setup,{fps,lead,mode,sha,final,movingRear})
  for(const [kind,scale] of Object.entries({scooter:1,bike:.8,board:.55,car:1.35}))assert.equal(coefficients[kind].factor,scale)
  assert.equal(coefficients.walk.vertical,0)
  const result={sources,mode,coefficients,simulationFps:fps,gravityMps2:9.81,contactAtSeconds:lead/fps,
    setup:'Level pavement. The oncoming pedestrian approaches at 2 m/s. The front shot uses a stationary pedestrian and a perpendicular camera. Scooter stops at swept contact. Gold trace is measured root height above ground.',
    rearTargetMps:movingRear?2:0,
    contactLimitMm:2,
    chapters:[],videos:[],final}
  const normal=final&&encoder('1x',60),slow=final&&encoder('025x',30)
  let total=0
  const chapters=selection.map(value=>({value,front:false}))
  if(selection.includes(13))chapters.push({value:13,front:true})
  for(const {value:speed,front} of chapters){
    await page.evaluate(opts=>window.startCase(opts),{value:speed,front})
    const stride=final?6:48
    for(let first=-lead;;first+=stride){
      const block=await page.evaluate(([first,size])=>window.next(first,size),[first,stride])
      for(const [quarter,real] of block.frames){await slow(Buffer.from(quarter,'base64'));if(real)await normal(Buffer.from(real,'base64'));total++}
      if(!block.done)continue
      const file=`impact-${front?'front-':''}${speed.toString().replace('.','p')}ms.jpg`
      writeFileSync(dir+'/'+file,Buffer.from(block.sheet,'base64'))
      if(!final)writeFileSync(dir+`/layout-${front?'front-':''}${speed}.jpg`,Buffer.from(block.example,'base64'))
      const start=final?(total-block.count)/fps:0
      result.chapters.push({speed,front,start,seconds:block.count/fps,sheet:file,rows:block.rows})
      console.log(speed,block.rows.map(r=>[r.direction,r.stage,r.parts,+r.peakM.toFixed(3),r.airTime,r.recovery]))
      if(movingRear)writeFileSync(dir+'/impact-results.json',JSON.stringify(result,null,2))
      for(const r of block.rows){
        assert(r.soleDepthMm<2,`Sole depth at ${speed} m/s ${r.direction}: ${r.soleDepthMm} mm at +${r.lowestFrame.soleDepthMm} s`)
        assert(r.armDepthMm<2,`Arm depth at ${speed} m/s ${r.direction}: ${r.armDepthMm} mm at +${r.lowestFrame.armDepthMm} s`)
        assert(r.recovery!==null&&r.recovery>=r.duration-.02&&r.visibleFrames===block.count)
        assert.equal(r.peakM>0,r.impactSpeed>=6.5)
        assert(r.minBorderPx>0&&r.maxHipRotation>=(r.parts===11?.1:0))
        if(r.peakM>0)assert(r.airTime>r.peakTime&&r.recovery>r.airTime)
        if(r.impactSpeed>=13)assert(r.peakM>.8&&r.travelM>2)
      }
      break
    }
  }
  for(const {ff} of encoders)ff.stdin.end()
  for(const {done,file,rate} of encoders){
    assert.equal((await done)[0],0)
    const path=dir+'/'+file,info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=nb_frames,width,height,avg_frame_rate,duration','-of','json',path])).streams[0]
    assert.equal(+info.nb_frames,rate===60?total/2:total)
    execFileSync('ffmpeg',['-v','error','-xerror','-i',path,'-f','null','-'])
    result.videos.push({file,sha256:digest(path),frames:+info.nb_frames,fps:rate,seconds:+info.duration})
  }
  assert.deepEqual(errors,[])
  if(final)assert.deepEqual(hashes(),sources,'Impact inputs changed during capture')
  writeFileSync(dir+'/impact-results.json',JSON.stringify(result,null,2))
  if(final){
    mkdirSync(dest,{recursive:true})
    for(const file of ['impact-results.json',...result.chapters.map(c=>c.sheet),...result.videos.map(v=>v.file)])copyFileSync(dir+'/'+file,dest+'/'+file)
  }
}finally{
  for(const {ff} of encoders)if(!ff.stdin.writableEnded)ff.stdin.end()
  await browser?.close();await server.close()
}
