import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const qiushiOnly=process.argv.includes('--qiushi')
const capture=process.argv.includes('--capture'),output=qiushiOnly?'local/test-output/qiushi-rooms':tmpdir()
if(qiushiOnly&&capture)mkdirSync(output,{recursive:true})
const server=await createServer({configFile:false,appType:'custom',logLevel:'error',cacheDir:'node_modules/.vite-room-directory',
  optimizeDeps:{entries:['src/world/interiors/interior.js','src/actors/player/people.js'],include:['three','three/addons/math/Capsule.js']},
  server:{host:'127.0.0.1',port:0,hmr:false,open:false}})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await page.route('**/room-test',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}</style><body>'}))
  await page.goto(server.resolvedUrls.local[0]+'room-test')
  const ids=await page.evaluate(async qiushiOnly=>{
    const {sites,danceRoom,teachingFloor}=await import('/src/world/map/places.js')
    const {autumnWings,springWings}=await import('/src/world/map/layout.js')
    const {interior,roomNames}=await import('/src/world/interiors/interior.js')
    const {linksFrom}=await import('/src/world/interiors/teaching-access.js')
    const {classroomState}=await import('/src/world/interiors/teaching-interiors.js')
    const {studySeats}=await import('/src/world/buildings/library.js')
    const {student}=await import('/src/actors/player/people.js')
    const {Capsule}=await import('/node_modules/three/examples/jsm/math/Capsule.js')
    const T=await import('/node_modules/three/build/three.module.js')
    const capsule=new Capsule(new T.Vector3(),new T.Vector3(),.335),ray=new T.Ray()
    window.checkSite=id=>{
      const site=sites[id],rooms=[],issues=[]
      const qiushi=autumnWings.includes(id)||id===34,academic=qiushi||springWings.includes(id)
      const floors=site.type==='dorm'||qiushi?site.block.levels:academic?Math.max(2,...site.rooms.map(teachingFloor)):1
      if(qiushi){
        if(floors!==(id===34?4:7))issues.push(site.name+' model floors')
        const names=roomNames(site,1)
        if(names.includes(danceRoom)||new Set(names).size!==names.length)issues.push(site.name+' duplicate listing')
        for(const name of names){
          const level=teachingFloor(name)
          if(!Number.isInteger(level)||level<1||level>floors)issues.push(site.name+' unassigned '+name)
        }
        const stale=interior(site,danceRoom,id===3?2:1)
        if(stale.room||stale.scene.getObjectByName('Studio mirror'))issues.push(site.name+' stale studio')
        stale.dispose()
      }
      for(let f=1;f<=floors;f++){
        rooms.push(['',f])
        if(site.type==='dorm'||f===1)for(const name of roomNames(site,f))rooms.push([name,academic?teachingFloor(name)??1:f])
      }
      if(site.type==='dorm')rooms.push(['卫浴',2])
      if(id===3)rooms.push([danceRoom,1])
      if(id===1)for(let n=1;n<=7;n++)rooms.push(['研讨室 '+n,2])
      let anchors=0
      for(const [room,floor] of rooms){
        const report=msg=>issues.push(`${site.name} ${floor} ${room} ${msg}`)
        const h=interior(site,room,floor)
        try{
          const {world,spawnZ,width,depth,ceiling,controls}=h
          const blocked=(x,z)=>{
            capsule.start.set(x,.346,z);capsule.end.set(x,1.42,z)
            return !!world.capsuleIntersect(capsule)
          }
          if(blocked(0,spawnZ))report('blocked spawn')
          if(blocked(0,depth-.72))report('blocked exit')
          if((!h.seats.length||room==='4102 教室')&&room!=='卫浴'&&blocked(...h.guidePos))report('blocked guide')
          for(const [x,y,z] of [[0,0,1],[1,0,0],[-1,0,0],[0,0,-1],[0,1,0]]){
            ray.origin.set(0,1.37,spawnZ);ray.direction.set(x,y,z)
            const hit=world.rayIntersect(ray)
            if(!hit||hit.distance>(y?ceiling:x?width:depth-z*spawnZ)+.05)report('open camera boundary')
          }
          if(new Set(controls.map(c=>c.id)).size!==controls.length)report('duplicate control')
          for(const c of controls){
            const value=c.value
            c.toggle();if(c.value===value)report('inert '+c.id)
            c.set(value);if(c.value!==value)report('restore '+c.id)
          }
          h.tick(1,.033,{night:.6,weather:1,pos:{x:0,z:spawnZ}})
          if(site.type==='library'&&JSON.stringify(h.seats)!==JSON.stringify(studySeats(room)))report('study seats')
          if(id===1&&room==='自习室'&&!h.card)report('missing story card')
          if(room===danceRoom&&!h.scene.getObjectByName('Studio mirror'))report('missing dance mirror')
          if(qiushi){
            if(h.floor!==floor||h.room!==room||h.site!==site)report('wrong destination')
            if(room!==danceRoom&&h.scene.getObjectByName('Studio mirror'))report('unexpected dance mirror')
            if(!room){
              const names=site.rooms.filter(name=>teachingFloor(name)===floor)
              if(names.length<(id===34?1:2))report('missing rooms')
              if(id===3&&floor===1)names.push(danceRoom)
              const actual=h.doors.filter(d=>!d.levels&&!d.gallery).map(d=>d.name)
              if(JSON.stringify(names)!==JSON.stringify(actual))report('door mismatch '+JSON.stringify(actual))
              if(h.doors.filter(d=>d.levels).length!==1)report('stair door count')
              const links=floor===2?linksFrom(id):[],doors=h.doors.filter(d=>d.gallery)
              if(links.length!==doors.length||links.some(g=>!doors.some(d=>d.gallery===g)))report('gallery mismatch')
              for(const [i,d] of h.doors.entries())for(const other of h.doors.slice(i+1)){
                if(Math.hypot(d.x-other.x,d.z-other.z)<2.54)report('overlapping door signs')
              }
            }else{
              if(id!==34&&room!==danceRoom&&room!=='心理咨询室'&&!classroomState(h)?.actions.length)report('missing classroom controls')
              if(new Set(h.seats.map(s=>s.id)).size!==h.seats.length)report('duplicate study seat')
              if(id===3&&room==='2F 计算机实验室'&&h.seats.length!==60)report('row seating')
              if(id===3&&room==='3F 计算机实验室'&&h.seats.length!==48)report('group seating')
              if(room.endsWith('资料室')&&!h.locations.some(p=>p.kind==='book'))report('empty archive')
              if(room.endsWith('展室')&&!h.locations.some(p=>p.label==='观展长凳'))report('missing exhibit benches')
              if(room.includes('工坊')&&!h.locations.some(p=>p.kind==='seat'))report('missing work seats')
              for(const x of [-.68,0,.68])for(let z=depth-.81;z>1-depth;z-=.18){
                if(blocked(x,z)){report(`blocked central aisle ${x},${z}`);break}
              }
            }
          }
          if(room==='主球场'&&(!h.scene.getObjectByName('Arena_CentreCourt')||blocked(7.9,0)))report('basketball court')
          if(room==='健身房'&&blocked(0,3.5))report('fitness practice area')
          if(room==='羽毛球室'&&(!blocked(4.22,.24)||blocked(4.22,4.65)))report('badminton net or start')
          if(room==='卫浴'&&!blocked(.35,-1))report('bath divider')
          if(room.endsWith('宿舍')&&controls.filter(c=>c.colors).length!==8)report('bed/desk colors')
          for(const seat of h.seats)if(blocked(seat.exitX??seat.x,seat.exitZ??seat.z+(room==='单人学习舱'?1.62:.83)))report(`stand up ${seat.id}`)
          for(const p of [...h.doors,...h.locations]){
            if(!Number.isFinite(p.x+p.z)||Math.abs(p.x)>width||Math.abs(p.z)>depth)report('invalid '+JSON.stringify(p))
            if(p.kind&&!Number.isFinite(p.y+p.yaw))report('invalid pose '+p.kind)
          }
          anchors+=h.locations.length
          // Flood from the spawn through capsule-clear cells to every portal.
          if(h.doors.length||qiushi){
            const goals=[...h.doors,{x:0,z:depth}],queue=[[0,0]],seen=new Set(),step=.32
            if(qiushi){
              goals.push({x:h.guidePos[0],z:h.guidePos[1],name:'guide'})
              for(const p of classroomState(h)?.actions??[])goals.push({...p,name:p.label})
              for(const p of h.locations)goals.push({...p,name:p.label})
              for(const seat of h.seats)goals.push({x:seat.exitX,z:seat.exitZ,name:'exit '+seat.id})
            }
            for(let n=0;n<queue.length&&goals.length;n++){
              const [i,j]=queue[n],x=i*step,z=spawnZ+j*step
              for(let m=goals.length-1;m>=0;m--)if(Math.hypot(goals[m].x-x,goals[m].z-z)<1.13)goals.splice(m,1)
              for(const [u,v] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){
                const hash=u*4096+v
                if(seen.has(hash))continue
                seen.add(hash)
                if(Math.abs(u*step)<width&&Math.abs(spawnZ+v*step)<depth&&!blocked(u*step,spawnZ+v*step))queue.push([u,v])
              }
            }
            for(const g of goals)report('unreachable '+(g.name??'exit'))
          }
        }finally{h.dispose()}
      }
      return {issues,count:rooms.length,anchors}
    }
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.shadowMap.enabled=true;document.body.append(renderer.domElement)
    window.showRoom=async(id,room,floor)=>{
      window.current?.dispose()
      const h=window.current=interior(sites[id],room,floor)
      const camera=new T.PerspectiveCamera(innerWidth<innerHeight?68:64,innerWidth/innerHeight,.04,100)
      camera.position.set(0,Math.min(h.ceiling-.43,2.06),Math.min(h.depth-.56,h.spawnZ+3.47));camera.rotation.x=-.09
      renderer.setSize(innerWidth,innerHeight)
      const maps=new Set()
      h.scene.traverse(o=>{if(o.material?.map)maps.add(o.material.map)})
      const unloaded=()=>[...maps].some(m=>!m.image?.width)
      for(let i=0;unloaded()&&i<150;i++)await new Promise(r=>setTimeout(r,20))
      if(unloaded())throw Error('unloaded texture '+room)
      window.drawRoom=night=>{
        h.controls.find(c=>c.id==='lights').set(!night)
        h.tick(5,.2,{night,pos:{x:0,z:h.spawnZ}});renderer.render(h.scene,camera)
      }
      window.drawRoom(0)
      if(id===9)window.restView=(num,open)=>{
        const bed=h.locations.find(p=>p.id==='bed'+num)
        const curtain=h.scene.getObjectByName('Bed curtain '+num)
        const control=h.controls.find(c=>c.id==='bedCurtains')
        if(!h.hero){
          if(!control.active)throw Error('Bed curtains should start open')
          h.hero=student(h.scene,0xfff9ea,0x244357,true)
          for(let i=0;i<=60;i++)h.hero.animate(i/45,0,0,false,0,false,false,false,null,{pose:'lie',support:{height:0}})
        }
        const {x,y,z}=bed,angle=-Math.sign(x)*1.46
        h.hero.root.position.set(x,y,z)
        camera.position.set(x+1.72*Math.sin(angle),y+.64,z+1.72*Math.cos(angle))
        camera.lookAt(x,y+.17,z)
        control.set(open)
        for(let i=0;i<40;i++)h.tick(i/30,1/30,{})
        renderer.render(h.scene,camera)
        const head=h.hero.root.getObjectByName('Head').getWorldPosition(new T.Vector3())
        const line=new T.Raycaster(camera.position,head.clone().sub(camera.position).normalize(),0,head.distanceTo(camera.position))
        const covered=line.intersectObject(curtain).length>0
        if(covered===open)throw Error(`Bed ${num} curtain open=${open} head covered=${covered}`)
      }
    }
    return qiushiOnly?[...autumnWings,34]:sites.map(s=>s.id)
  },qiushiOnly)
  let rooms=0,anchors=0
  const issues=[]
  if(!process.argv.includes('--views'))for(const i of ids){
    const result=await page.evaluate(id=>window.checkSite(id),i)
    rooms+=result.count;anchors+=result.anchors;issues.push(...result.issues)
    if(result.issues.length)console.error(result.issues.slice(0,8))
  }
  console.log({count:ids.length,rooms,anchors,issues:issues.length})
  const samples=[[3,'',1],[3,'一楼舞房'],[3,'3F 计算机实验室',3],[4,'5F 医学工程工坊',5],
    [19,'心理咨询室'],[19,'6F 病案资料室',6],[20,'1F 解剖模型展室'],[20,'5F 医学绘图工坊',5],
    [21,'6F 图谱讨论室',6],[21,'7F 教师休息室',7],[34,'',2],[34,'4F 景湖阅览室',4]]
  if(!qiushiOnly)samples.push([1,'自习室'],[36,'环形阅览室'],[9,'303 宿舍',3],[14,'一楼自选餐厅'],[7,'羽毛球室'],[25,'候诊区'],[0,'综合办'],[7,'主球场'],[35,'圆厅'],[1,''],[7,'社团活动室'],[24,'一楼饼屋'])
  if(!process.argv.includes('--geometry'))for(const [width,height] of [[960,540],[390,844]]){
    await page.setViewportSize({width,height})
    for(const [id,room,floor=1] of samples){
      await page.evaluate(args=>window.showRoom(...args),[id,room,floor])
      const image=PNG.sync.read(await page.screenshot({path:capture?join(output,`room-${id}-${room||floor+'F'}-${width}.png`):undefined}))
      if(id===9){
        const change=await page.evaluate(()=>{
          const h=window.current,change=id=>h.controls.find(c=>c.id===id).toggle()
          const frame=()=>document.querySelector('canvas').toDataURL()
          const unique=new Set([frame()])
          for(const id of ['bed1','desk2','fan','windows','curtains']){
            change(id);window.drawRoom(0);unique.add(frame())
            if(id==='fan'){change(id);for(let i=0;i<8;i++)h.tick(7,1,{})}
          }
          return unique.size
        })
        assert.equal(change,6,`dorm controls ${width}`)
      }
      await page.evaluate(()=>window.drawRoom(1))
      const dark=PNG.sync.read(await page.screenshot()),colors=new Set()
      let changed=0
      for(let i=0;i<image.data.length;i+=48){
        colors.add(image.data.readUInt32BE(i))
        if(image.data[i]-dark.data[i]>18)changed++
      }
      assert(colors.size>150&&changed>width*height/80,`${room} ${width} blank or static`)
      if(id===9)for(const n of [1,2,3,4]){
        await page.evaluate(n=>{window.restView(n,true);window.restView(n,false);window.restView(n,true)},n)
        if(process.argv.includes('--capture'))await page.screenshot({path:join(tmpdir(),`rest-${n}-${width}.png`)})
      }
    }
    console.log('Rendered and checked',width,height)
  }
  assert.deepEqual(errors,[]);assert.deepEqual(issues.slice(0,16),[])
}finally{await browser?.close();await server.close()}
