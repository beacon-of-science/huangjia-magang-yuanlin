// Add --video to render the same live frames to local/renders/security-escort.mp4.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../../tools/build/offline-game.mjs'

const record=process.argv.includes('--video'),fps=record?24:10
const dir='local/test-output/security-scene'
mkdirSync(dir,{recursive:true})
const probe={name:'detention-preview',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('renderer.setAnimationLoop(frame)',`{
    window.play={state,hero,garage,rules,pursuit,camera,travel,changeMode,summonTank,resize,
      tick:seconds=>frame(prev+seconds*1000)}
    frame(prev+16)
  }`)
}}
const {output}=await build({configFile:false,plugins:[probe,viteSingleFile()],build:{write:false},logLevel:'error'})
const html=compressModels(output.find(file=>file.fileName==='index.html').source)
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
let video,completed
try{
  const page=await browser.newPage({viewport:{width:1152,height:648},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:html}))
  await page.goto('http://security.test/#north');await page.waitForFunction(()=>window.play&&document.querySelector('#load').hidden)
  if(record){
    mkdirSync('local/renders',{recursive:true})
    video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
      '-an','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','local/renders/security-escort.mp4'],
      {stdio:['pipe','ignore','inherit'],windowsHide:true})
    completed=once(video,'close')
  }
  for(const mode of ['car','tank','walk']){
    if(mode==='tank')await page.setViewportSize({width:390,height:844})
    await page.evaluate(mode=>{
      const {rules,state,travel,changeMode,summonTank,resize,tick}=play
      for(let i=0;i<31;i++)rules.update(i,1,state)
      state.quality=1;state.crowdDensity=.5;state.trafficDensity=0;state.hour=10.5
      resize();travel({x:27.5,z:{car:-138,tank:-104,walk:-78}[mode],yaw:0,pitch:.16,field:true})
      if(mode==='car'&&!changeMode('car'))throw Error('car blocked')
      if(mode==='tank'){summonTank();if(!state.tank)throw Error('tank blocked')}
      for(let i=0;i<24;i++)tick(.1)
      for(let i=0;i<10;i++)state.onStudentHit({})
    },mode)
    const stages=[],shots=new Set()
    let elapsed=0,lastStage=null,done=false
    for(let i=0;i<fps*20;i++){
      const data=await page.evaluate(({i,fps,mode})=>{
        const {state,hero,rules,pursuit,garage,tick,camera}=play
        if(i===fps){for(let n=0;n<5;n++)state.onStudentHit({})}
        if(i===fps+1)state.yaw=Math.PI
        if(mode==='car')for(let j=1;j<=4;j++)if(i===fps+Math.round(j*.29*fps)){
          state.onStudentHit({});state.onStudentHit({})
        }
        tick(1/fps)
        const stage=state.detention||(rules.banned?'end':rules.wanted?'chase':'warning')
        const center=hero.root.position.clone();center.y+=1;center.project(camera)
        return {stage,active:pursuit.guards.filter(g=>g.root.visible).length,ban:rules.banned,
          visible:hero.root.visible&&Math.abs(center.x)<1&&Math.abs(center.y)<1&&center.z<1,
          mode:state.mode,parked:garage.fleet.has(mode==='tank'?'panzer':'car'),
          caught:state.memory.get('security:caught'),where:state.arrival?.name}
      },{i,fps,mode})
      if(data.stage!==lastStage){lastStage=data.stage;stages.push(lastStage);elapsed=0}
      if(data.stage==='warning')assert.equal(data.active,0)
      if(['hands','hold','escort','post','release'].includes(data.stage))assert(data.visible&&data.mode==='walk')
      if(data.stage==='chase'&&mode==='car'&&i===fps+Math.round(1.3*fps))assert.equal(data.active,5)
      if(data.stage==='hold'&&mode!=='car'&&elapsed===3){
        if(mode==='tank')await page.tap('#skipDetention');else await page.keyboard.press('Escape')
      }
      if(data.stage==='hands'&&elapsed===1)await page.keyboard.press('5')
      if(!shots.has(lastStage)&&elapsed/fps>=({chase:1.34,exit:.93,hold:1.04,hands:.78,post:.97,release:1.08}[lastStage]??.78)){
        await page.screenshot({path:`${dir}/${mode}-${lastStage}.png`});shots.add(lastStage)
      }
      if(video&&mode==='car'&&!video.stdin.write(await page.screenshot({type:'jpeg',quality:94})))await once(video.stdin,'drain')
      if(data.stage==='end'&&elapsed>=fps*.85){
        assert.equal(data.caught,1+['car','tank','walk'].indexOf(mode))
        assert.equal(data.where,'北门值勤岗');assert.equal(data.active,0);assert(data.ban>=29)
        if(mode!=='walk')assert(data.parked)
        assert.equal(await page.locator('#detentionScene').count(),0)
        assert(await page.locator('#hudBar').isVisible())
        done=true;break
      }
      elapsed++
    }
    assert(done,mode+' did not finish')
    assert.deepEqual(stages,['warning','chase','stop',...(mode==='walk'?[]:['exit']),'hands','hold',...(mode==='car'?['escort','post','release']:[]),'end'])
    console.log(mode,stages.join(' > '))
    if(video&&mode==='car'){video.stdin.end();assert.equal((await completed)[0],0);video=null}
  }
  assert.deepEqual(errors,[])
}finally{
  if(video){video.stdin.end();await completed}
  await browser.close()
}
