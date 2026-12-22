import {createServer} from 'vite'
import {chromium} from 'playwright'
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const dir='local/test-output/npc-qa',label=process.argv[2]||'after',root=`${dir}/overdraw-${label}`
const modular=existsSync(`${root}/src/core/main.js`)
const probe={name:'npc-dialogue-free-profile',enforce:'pre',transform(source,id){
  if(!id.endsWith(modular?'/src/core/main.js':'/src/main.js'))return
  return source.replace('renderer.setAnimationLoop(frame)',`window.measure={T,renderer,camera,hero,state,scene,travel,students,named,shadows,security,crowd,riders,sky,follow,k};load.hidden=true`)
}}
const dev=await createServer({root,configFile:false,cacheDir:'node_modules/.vite-test',logLevel:'error',plugins:[probe],server:{host:'127.0.0.1',port:0,hmr:false,watch:null,forwardConsole:false}})
let browser
try{
  await dev.listen()
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,230));errors.push(m.text().slice(0,230))}})
  await page.goto(dev.resolvedUrls.local[0]+'#guard');await page.waitForFunction(()=>!!window.measure,null,{timeout:90000})
  const cases=await page.evaluate(()=>{
    const {T,renderer:r,camera,hero,state:s,scene,travel,students,named,shadows,security,crowd,riders,sky,follow,k}=measure
    Object.assign(s,{quality:2,quiet:false,crowdDensity:1,trafficDensity:1,weather:0,night:0,hour:8,autoQuality:false,timeScale:0,syncClock:false})
    let t=0,counts,groups
    const draw=r.renderBufferDirect
    r.renderBufferDirect=function(cam,sc,geo,mat,obj){
      const start=r.info.render.triangles
      draw.apply(this,arguments)
      const triangles=r.info.render.triangles-start
      if(!counts||triangles<=0)return
      let parent=obj
      while(parent.parent&&parent.parent!==scene&&parent.parent!==students.group)parent=parent.parent
      let type=parent.parent===students.group?(parent.isInstancedMesh?'instance':'walker'):
        parent===hero.root?'hero':parent.userData.namedId?'named':parent.name.startsWith('NightPatrol')?'guard':
        parent.name.startsWith('Traffic_')?'traffic':parent.children[0]?.name==='RiderFrame'?'otherNPC':'campus'
      const pass=mat.isMeshDepthMaterial||mat.isMeshDistanceMaterial?'depth':cam===camera?'color':'other'
      const entry=counts[type]??={color:0,depth:0,other:0,calls:0}
      entry[pass]+=triangles;entry.calls++
      if(type==='walker'){
        const row=groups[parent.userData.actorId]??={color:0,depth:0,other:0}
        row[pass]+=triangles
      }
    }
    const results=[]
    const benches=k.benches
    let best=0,cluster=benches[0]
    for(const b of benches){
      const n=benches.filter(c=>Math.hypot(c.x-b.x,c.z-b.z)<29).length
      if(n>best){best=n;cluster=b}
    }
    for(const [place,x,z,yaw] of [['gate',12.6,21.1,0],['avenue',60,-239,-1.41],['benches',cluster.x,cluster.z+3,0],['library',2,-493,0]]){
      travel({x,z,yaw});s.quiet=true;students.update(t,.05,s);s.quiet=false
      const dt=.05
      for(let i=0;i<120;i++){
        t+=dt
        students.update(t,dt,s);riders.update(t,dt,s);crowd.update(t,s,null,dt);security.update(t,s);named.update(t,dt)
        if(i%5===0||i===119){
          hero.animate(t,0,0,false,0);sky(t,s.pos,0,s,yaw);follow(dt);shadows.update(t,camera)
          counts={};groups={};r.render(scene,camera)
        }
      }
      const active=students.people.filter(p=>p.root.visible)
      const walkers=active.map(p=>({id:p.id,range:+p.range.toFixed(2),seat:!!p.seat,skinned:p.skinned,detail:p.detail,...groups[p.id]}))
      results.push({place,x,z,nearby:students.stats.nearby,seated:walkers.filter(p=>p.seat).length,rigs:walkers.filter(p=>p.skinned).length,
        shadowOnly:walkers.filter(p=>p.depth&&!p.color).length,triangles:r.info.render.triangles,calls:r.info.render.calls,counts,walkers})
      counts=null
    }
    return results
  })
  assert.deepEqual(errors,[])
  mkdirSync(dir,{recursive:true})
  const hash=file=>createHash('sha256').update(readFileSync(`${root}/src/${file}`)).digest('hex')
  const model=hash(modular?'actors/assets/hero-toon.glb':'hero-toon.glb')
  const runtime=hash(modular?'actors/avatar/avatar-runtime.js':'avatar-runtime.js')
  writeFileSync(`${dir}/overdraw-${label}.json`,JSON.stringify({model,runtime,cases},null,2)+'\n')
  for(const {place,nearby,rigs,shadowOnly,seated,triangles,calls,counts} of cases)console.log({place,nearby,rigs,shadowOnly,seated,triangles,calls,walkers:counts.walker,instances:counts.instance})
}finally{await browser?.close();await dev.close()}
