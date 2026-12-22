// BEFORE_HTML points to the unmodified snapshot. Only the in-memory page gets a clock and camera probe.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {gunzipSync} from 'node:zlib'

const before=process.argv.includes('--before'),tag=before?'before':'after'
const trial=process.argv.includes('--mixamo')
const dir=trial?'local/renders/phase2/mixamo':'local/renders/phase2',fps=30
mkdirSync(dir,{recursive:true})
const file=before?process.env.BEFORE_HTML:'dist/index.html'
assert(file,'Set BEFORE_HTML to the archived HTML')
const hash=b=>createHash('sha256').update(b).digest('hex')
const html=readFileSync(file,'utf8')
if(trial){
  const folder='../local/mixamo/converted',pack=JSON.parse(readFileSync(`${folder}/packing.json`))
  const actor=readFileSync(`${folder}/hero-toon.glb`)
  assert.equal(pack.source,'retargeted FBX');assert.equal(hash(actor),pack.sha256)
  const models=[...html.matchAll(/data:application\/gzip;base64,([\w+/=]+)/g)].map(m=>hash(gunzipSync(Buffer.from(m[1],'base64'))))
  assert.equal(models.filter(id=>id===(before?pack.base:pack.sha256)).length,1,'Wrong rig in comparison HTML')
  if(!before)assert.equal(jsonBefore().model,pack.base,'Missing matching baseline')
}
function jsonBefore(){return JSON.parse(readFileSync(`${dir}/before.json`))}
const sha256=hash(html)
if(!before)assert.notEqual(sha256,JSON.parse(readFileSync(`${dir}/before.json`)).sha256)
const tail=html.slice(html.lastIndexOf('powerPreference:'))
const hook=tail.match(/([\w$]+)\.setAnimationLoop\(([\w$]+)\)\}/)
const context=tail.match(/\(\{state:([\w$]+),renderer:([\w$]+),scene:([\w$]+),camera:([\w$]+),hero:([\w$]+),world:[\w$]+,clear:[\w$]+,travel:([\w$]+),sites:/)
const prev=tail.match(/\([\w$]+-([\w$]+)\)\*\.001,\.001,\.12\)/)?.[1]
const students=tail.match(/npcs:\(\)=>\[\.\.\.[\w$]+\.people,([\w$]+)\.group/)?.[1]
assert(hook&&context&&prev&&students,'Check the frame probe against the current bundle')
const refs=['state','renderer','scene','camera','hero','travel'].map((key,i)=>`${key}:${context[i+1]}`)
const offset=html.lastIndexOf(hook[0])
const body=html.slice(0,offset)+`window.reel={${refs},students:${students},step(){${hook[2]}(${prev}+1000/60)}}}`+html.slice(offset+hook[0].length)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],log={sha256,fps,shots:[]}
if(trial){
  const pack=JSON.parse(readFileSync('../local/mixamo/converted/packing.json'))
  log.model=before?pack.base:pack.sha256
}
const encode=['-an','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart']
try{
  const page=await browser.newPage({viewport:{width:848,height:576},deviceScaleFactor:1})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({body,contentType:'text/html'}):r.abort())
  await page.goto('https://reel.test/#guard',{timeout:120000})
  await page.waitForFunction(()=>window.reel,null,{timeout:120000})
  await page.evaluate(()=>{
    const {renderer,hero,camera,state,scene,step,students,travel}=reel
    const render=renderer.render.bind(renderer),look=hero.root.getObjectByName('Portrait').userData
    renderer.render=()=>{}
    window.startShot=name=>{
      travel({x:27,z:-50,yaw:0})
      Object.assign(state,{hour:10,weather:0,timeScale:0,syncClock:false,autoQuality:false,trafficDensity:0,
        mode:name==='impact'?'scooter':name==='bike'?'bike':'walk',bike:name==='bike',quality:2,crowdDensity:name==='impact'?1:0})
      for(let i=0;i<40;i++)step()
      if(name==='impact'){
        const p=students.people.find(p=>p.root.visible&&!p.seat&&!p.leaving)
        p.root.position.set(27,0,-65);p.previous.copy(p.root.position);p.wait=1e4;p.speed=0;p.alpha=1
        reel.subject=p
      }
    }
    window.capture=(name,i)=>{
      if(name==='outfits'&&i%30===0){
        look.setGender(i>=60)
        Object.assign(look,[{layer:0,bag:1,hair:0},{layer:5,bag:4,hair:3},{layer:6,bag:2,hair:0},{layer:3,bag:3,hair:5}][i/30])
      }
      step();step()
      const hit=name==='impact',down=hit&&!!reel.subject.down
      const pos=hit?reel.subject.root.position:state.pos
      const dist=hit?6:name==='bike'?4.15:3.05,a=name==='outfits'?Math.PI*(1-i/150):hit?1.08:1.91
      camera.fov=44;camera.updateProjectionMatrix()
      camera.position.set(pos.x+dist*Math.sin(a),pos.y+(hit?2.05:1.28),pos.z+dist*Math.cos(a))
      camera.lookAt(pos.x,pos.y+(hit?1.25:.92),pos.z+(hit?.65:0))
      render(scene,camera)
      const gl=renderer.getContext(),pixels=new Uint8Array(4*64*64)
      if(i%30===0){
        gl.readPixels((gl.drawingBufferWidth-64)>>1,(gl.drawingBufferHeight-64)>>1,64,64,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(new Set(pixels).size<16||gl.getError())throw Error('Blank WebGL frame')
      }
      return {jpeg:renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1],down,speed:state.speed,z:state.pos.z}
    }
  })
  for(const [name,count] of [['stride',165],...before||trial?[]:[['bike',120],['outfits',120],['impact',240]]]){
    await page.evaluate(name=>startShot(name),name)
    const dest=`${dir}/${name==='stride'?tag:name}.mp4`
    const enc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',...encode,dest],{stdio:['pipe','ignore','inherit'],windowsHide:true})
    const done=once(enc,'close'),shot={name,count,peakSpeed:0,downFrames:0,recovered:false}
    try{
      for(let i=0;i<count;i++){
        if(!i&&name!=='outfits')await page.keyboard.down('w')
        if(i===65&&name==='stride')await page.keyboard.down('Shift')
        if(name==='stride'&&i===135||name==='bike'&&i===95)await page.keyboard.up('w')
        const frame=await page.evaluate(([name,i])=>capture(name,i),[name,i])
        if(frame.down&&!shot.downFrames)await page.keyboard.up('w')
        if(frame.down)shot.downFrames++
        else if(shot.downFrames)shot.recovered=true
        shot.peakSpeed=Math.max(shot.peakSpeed,frame.speed);shot.z=frame.z
        const bytes=Buffer.from(frame.jpeg,'base64')
        if([29,89,119].includes(i))writeFileSync(`${dir}/${tag}-${name}-${i}.jpg`,bytes)
        if(!enc.stdin.write(bytes))await once(enc.stdin,'drain')
      }
    }finally{enc.stdin.end();assert.equal((await done)[0],0)}
    await page.keyboard.up('Shift');await page.keyboard.up('w')
    console.log(shot);log.shots.push(shot)
    if(name==='stride')assert(shot.peakSpeed>5&&shot.z< -60)
    if(name==='impact')assert(shot.recovered)
    if(name==='bike')assert(shot.peakSpeed>5)
  }
  assert.deepEqual(errors,[])
  writeFileSync(`${dir}/${tag}.json`,JSON.stringify(log,null,2))
}finally{await browser.close()}
if(!before){
  const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args.slice(0,-1),...encode,`${dir}/${args.at(-1)}.mp4`],{windowsHide:true})
  ff('-i',`${dir}/before.mp4`,'-i',`${dir}/after.mp4`,'-filter_complex','hstack=inputs=2','comparison')
  for(const shot of trial?['comparison']:['comparison','impact','bike','outfits'])ff('-i',`${dir}/${shot}.mp4`,'-vf','setpts=4*PTS','-r','30',shot+'-quarter')
}
