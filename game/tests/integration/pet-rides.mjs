import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../../tools/build/offline-game.mjs'
import {PNG} from 'pngjs'

const out='local/test-output/pet-rides',record=process.argv.includes('--video')
mkdirSync(out,{recursive:true})
const probe={name:'pet-rides',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('renderer.setAnimationLoop(frame)',`{
    window.play={state,hero,garage,riders,crowd,world,travel,cats,openStop,camera,resize,proximity,changeMode,
      get time(){return t},step:dt=>frame(prev+dt*1000)}
    state.trafficDensity=0;state.hour=10.5;state.quality=1;resize();frame(prev+16)
  }`)
}}
const {output}=await build({configFile:false,plugins:[probe,viteSingleFile()],build:{write:false},logLevel:'error'})
const html=compressModels(output.find(f=>f.fileName==='index.html').source)
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
let video,done
try{
  for(const mobile of [false,true]){
    const width=mobile?390:1152,height=mobile?844:648,errors=[]
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    await page.route('**/*',r=>r.fulfill({body:html,contentType:'text/html'}))
    const ready=()=>page.waitForFunction(()=>window.play&&document.querySelector('#load').hidden,null,{timeout:60000})
    const click=selector=>mobile?page.tap(selector):page.click(selector)
    const interact=()=>mobile?click('#interact'):page.keyboard.press('e')
    const still=async label=>{
      const img=PNG.sync.read(await page.screenshot({path:`${out}/${width}-${label}.png`}))
      const colors=new Set()
      for(let i=0;i<img.data.length;i+=596)colors.add(img.data.readUInt32BE(i))
      assert(colors.size>150,label+' blank')
    }
    const tick=async (seconds,film=false)=>{
      const n=Math.ceil(seconds*(film&&video?24:10))
      if(!film||!video)return page.evaluate(([n,dt])=>{for(let i=0;i<n;i++)play.step(dt)},[n,seconds/n])
      for(let i=0;i<n;i++){
        await page.evaluate(()=>play.step(1/24))
        if(!video.stdin.write(await page.screenshot({type:'jpeg',quality:93})))await once(video.stdin,'drain')
      }
    }
    try{
      await page.goto('http://pet-rides.test/#cat1');await ready();await tick(.2)
      if(record&&!mobile){
        mkdirSync('local/renders',{recursive:true})
        video=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-c:v','mjpeg','-i','pipe:0',
          '-an','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','local/renders/campus-pet-rides.mp4'],
          {windowsHide:true,stdio:['pipe','ignore','inherit']})
        done=once(video,'close')
      }
      async function checkPair(label){
        const issues=await page.evaluate(()=>{
          const {hero,camera,state:{pet}}=play,issues=[]
          if(!hero.root.visible||!hero.avatar.model.visible||!pet.root.visible||pet.root.getObjectByName('Pet')?.visible)issues.push('visibility')
          for(const name of ['Skull','RPalm','LAnkle','RAnkle','cat']){
            const obj=name==='cat'?pet.head:hero.avatar.model.getObjectByName(name)
            const pt=obj.getWorldPosition(hero.root.position.clone()).project(camera)
            const element=document.elementFromPoint((1+pt.x)*innerWidth/2,(1-pt.y)*innerHeight/2)
            if(element?.id!=='petSession'||Math.abs(pt.x)>=.99||Math.abs(pt.y)>=.99)issues.push([name,pt.toArray(),element?.id])
          }
          return issues
        })
        await still(label);assert.deepEqual(issues,[],label)
      }
      const cats=await page.evaluate(()=>play.cats.cats.map(c=>({id:c.id,name:c.name})))
      assert.equal(cats.length,8)
      for(const {id,name} of cats){
        await page.evaluate(i=>play.openStop('cat'+i),id);await tick(.22)
        const origin=await page.evaluate(()=>play.state.pos.toArray())
        assert((await page.textContent('#interact')).includes(name),name+' prompt')
        await interact();await page.waitForSelector('#petSession')
        assert.equal(await page.textContent('#petSession h2'),name)
        for(const [action,when] of [['pet',1.15],['paw',1.55],['play',1.3],['call',1.1],['feed',1.63]]){
          if(action!=='pet')await click(`[data-action="${action}"]`)
          await tick(when,id===1);await checkPair(`cat${id}-${action}`)
          assert.equal(await page.evaluate(()=>play.state.pet.action),action)
          assert((await page.innerText('#petSession [role=status]')).includes(name))
          if(id===1&&action!=='feed')await tick(.73,true)
        }
        await tick(1.41,id===1);await tick(2.4);await checkPair(`cat${id}-idle`)
        assert.equal(await page.locator('.pet-trust .earned').count(),5)
        if(mobile){
          await page.setViewportSize({width:568,height:320});await page.evaluate(()=>play.resize())
          await tick(.2)
          const point=await page.evaluate(()=>{
            const foot=play.state.pet.legs.find(l=>l.front&&l.s>0).paw
            const q=foot.getWorldPosition(play.state.pos.clone()).project(play.camera)
            return [(q.x+1)*innerWidth/2,(1-q.y)*innerHeight/2]
          })
          await page.touchscreen.tap(...point);await tick(1.2);await checkPair(`cat${id}-landscape`)
          assert.equal(await page.evaluate(()=>play.state.pet.action),'paw')
          await page.setViewportSize({width,height});await page.evaluate(()=>play.resize())
        }
        await click('.pet-exit');assert.deepEqual(await page.evaluate(()=>play.state.pos.toArray()),origin)
        console.log(width,name,'Five interactions, both rigs, trust, idle and exit passed')
      }
      const ids=['traffic-0','traffic-1','path-bike-0']
      for(const id of ids){
        const info=await page.evaluate(id=>{
          const {state,travel,crowd,riders,step,proximity,garage}=play
          const p=[...riders.people,...crowd.people].find(r=>r.rideId===id)
          state.hour=10.5;state.trafficDensity=1;state.crowdDensity=1
          if(id.startsWith('path')){
            p.delay=play.time-(.42-(.31*crowd.people.indexOf(p)+.2)%2)*p.total/p.speed
            p.nextCheck=0;travel({x:-25.45,z:-121,yaw:0,pitch:.25,field:true})
          }else{
            const pos=p.root.position.clone()
            travel({x:pos.x+5,z:pos.z,yaw:0,pitch:.25,field:true})
            for(let i=0;i<5;i++)step(.1)
          }
          for(let i=0;i<3;i++)step(.08)
          const {x,z}=p.root.position,a=p.root.rotation.y
          travel({x:x+1.34*Math.cos(a)-.4*Math.sin(a),z:z-1.34*Math.sin(a)-.4*Math.cos(a),yaw:-a,pitch:.24,field:true})
          step(.055);proximity();play.person=p
          return {visible:p.root.visible,speed:p.speed,mode:p.mode,prompt:state.near?.label,selected:state.near?.rider===p,
            gap:state.pos.distanceTo(p.root.position),side:garage.handoffSide(p,state.pos,play.time),x,z}
        },id)
        assert(info.visible&&info.speed>0&&info.selected,JSON.stringify(info))
        assert.equal(info.prompt,info.mode==='bike'?'抢自行车':'抢电动车')
        await still(id+'-near');await interact();await tick(.4,true);await still(id+'-transfer')
        const result=await page.evaluate(()=>{
          const {hero,garage,state,person:p}=play
          return {id:garage.active?.id,mode:state.mode,riding:p.riding,student:p.root.visible,hero:hero.root.visible,
            transferred:garage.owns(p.rideId)&&!garage.fleet.has(p.rideId)&&!p.canTake(play.time),
            paint:garage.active?.color===p.color,oldFrame:p.root.getObjectByName('Lean')?.visible??p.root.getObjectByName('Bicycle').visible}
        })
        assert.deepEqual(result,{id,mode:info.mode,riding:false,student:true,hero:true,transferred:true,paint:true,oldFrame:false})
        await tick(1.75,true);await still(id+'-mounted')
        const start=await page.evaluate(()=>play.state.pos.toArray())
        await page.keyboard.down('w');await tick(1.4,true);await page.keyboard.up('w')
        assert(await page.evaluate(p=>play.state.pos.distanceTo(play.state.pos.clone().fromArray(p))>1,start))
        await interact();await tick(1.65)
        assert(await page.evaluate(id=>play.state.mode==='walk'&&play.garage.fleet.has(id),id))
        await page.evaluate(()=>{play.state.trafficDensity=0});await tick(1.15)
        console.log(width,id,'moving handoff, ride and park passed')
      }
      if(video){video.stdin.end();assert.equal((await done)[0],0);video=null}
      await page.reload();await ready()
      assert(await page.evaluate(ids=>ids.every(id=>play.garage.fleet.has(id)&&!play.riders.people.some(p=>p.rideId===id))&&
        !play.crowd.people[23].riding&&play.state.memory.get('rides:taken')===3&&play.cats.cats.every(cat=>cat.trust===5),ids))
      assert.deepEqual(errors,[])
    }catch(error){
      await page.screenshot({path:`${out}/${width}-failed.png`});console.error(await page.locator('body').innerText());throw error
    }finally{await page.close()}
  }
}finally{
  if(video){video.stdin.end();await done}
  await browser.close()
}
