import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

const server=await createServer({configFile:false,appType:'custom',logLevel:'error',cacheDir:'node_modules/.vite-fleet',
  optimizeDeps:{entries:['src/vehicles/traffic/rides.js','src/world/buildings/architecture.js','src/world/vegetation/garden.js','src/actors/player/people.js','src/vehicles/scooter/board-scooter.js','src/vehicles/car/player-car.js']},
  server:{host:'127.0.0.1',port:0,hmr:false,open:false}})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/fleet-test',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}</style><body>'}))
  await page.goto(server.resolvedUrls.local[0]+'fleet-test')
  const result=await page.evaluate(async()=>{
    const {prepareFleet,parking,roadsideFleet}=await import('/src/vehicles/traffic/rides.js')
    const {kit}=await import('/src/shared/utils/draw.js'),{architecture}=await import('/src/world/buildings/architecture.js'),{garden}=await import('/src/world/vegetation/garden.js')
    const {student,prepareAvatar}=await import('/src/actors/player/people.js'),{playerCar}=await import('/src/vehicles/car/player-car.js'),{boardScooter}=await import('/src/vehicles/scooter/board-scooter.js')
    const {streets}=await import('/src/world/roads/streets.js')
    const {ground,walkable}=await import('/src/world/map/layout.js')
    const {Capsule}=await import('/node_modules/three/examples/jsm/math/Capsule.js')
    const T=await import('/node_modules/three/build/three.module.js')
    const scene=new T.Scene(),k=prepareFleet(kit(scene))
    await Promise.all([architecture(k),prepareAvatar()]);garden(k)
    const detail=kit(scene),audit=streets(detail),fixtures=detail.finish()
    const world=k.finish(),hero=student(scene,0xfffbef,0x22475b,true),root=hero.root,car=playerCar(hero),ride=boardScooter(hero)
    const garage=parking(scene,root,world),pos=root.position,issues=[],all=roadsideFleet()
    if(scene.getObjectByName('NorthGate_ParkedCars')||scene.getObjectByName('WestSquare_Coachwork'))issues.push('static vehicle mesh')
    const cap=new Capsule(new T.Vector3(),new T.Vector3(),.335)
    const hit=(x,z)=>{
      const y=ground(x,z)
      cap.start.set(x,y+.346,z);cap.end.set(x,y+1.42,z)
      return world.capsuleIntersect(cap)
    }
    const props=audit.filter(p=>['bin','hydrant','parcel','pickup'].includes(p.kind))
    for(const item of props){
      const {kind,x,z,w,d}=item
      if(!walkable(x,z)||ground(x,z)!==0)issues.push(kind+' ground')
      const offsets=[-.5,0,.5]
      if(offsets.some(a=>offsets.some(b=>hit(x+a*w,z+b*d))))issues.push(`${kind} overlaps campus at ${x},${z}`)
      // Octree contacts are triangle surfaces. Check from both outside faces.
      for(const side of [-1,1]){
        hit(x+(w<d?side*w*.5:0),z+(w<d?0:side*d*.5))
        if(!fixtures.capsuleIntersect(cap))issues.push(kind+' no contact')
      }
    }
    for(const item of audit)if(!Number.isFinite(item.x+item.z+item.w+item.d)||item.w<=0||item.d<=0)issues.push('bad street audit')
    function approach(v){
      const s=Math.sin(v.yaw),c=Math.cos(v.yaw)
      for(const gap of [.414,.61,.98])for(const side of [-1,1])for(const [u,w] of [[side*(v.width/2+gap),0],[0,side*(v.length/2+gap)]]){
        const x=v.x+c*u-s*w,z=v.z+s*u+c*w
        pos.set(x,ground(x,z),z)
        if(walkable(x,z)&&!hit(x,z)&&garage.nearest(pos)?.id===v.id)return true
      }
      return false
    }
    const displayed=()=>scene.children.reduce((sum,m)=>sum+(m.name.startsWith('Fleet_')&&m.name.endsWith('_0')?m.count:0),0)
    if(displayed()!==all.length)issues.push('initial draw count '+displayed())
    for(const v of all){
      if(!approach(v)){issues.push(v.id+' approach');continue}
      if(!garage.change('walk',v.mode,pos,0,1,v.id)){issues.push(v.id+' take');continue}
      const name={bike:'Bicycle',scooter:'CampusScooter',car:'PlayerCar'}[v.mode],model=root.getObjectByName(name)
      if(model.userData.vehicleId!==v.id||model.userData.finish!==v.color)issues.push(v.id+' finish')
      if(garage.fleet.has(v.id)||displayed()!==all.length-1)issues.push(v.id+' duplicate')
      if(hit(pos.x,pos.z))issues.push(v.id+' ghost')
      if(!garage.fits(pos.x,pos.z,v.yaw))issues.push(v.id+' clearance')
      if(!garage.change(v.mode,'walk',pos,v.yaw,2)){
        issues.push(v.id+' no exit');pos.set(200,0,-54)
        if(!garage.change(v.mode,'walk',pos,v.yaw,2))throw Error(JSON.stringify(issues))
        continue
      }
      if(hit(pos.x,pos.z)||!walkable(pos.x,pos.z))issues.push(v.id+' exit blocked')
      if(!hit(v.x,v.z)?.vehicle||displayed()!==all.length)issues.push(v.id+' missing after return')
    }
    const camera=new T.PerspectiveCamera(48,1,.05,160),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    const sun=new T.DirectionalLight(0xffedd5,2.26),sky=new T.HemisphereLight(0xf2faff,0xd5d2c0,1.87)
    scene.background=new T.Color(0xb3d5ee);scene.fog=new T.Fog(0xc0dbe7,63,145)
    scene.add(sun,sky);sun.position.set(4,9,5);document.body.append(renderer.domElement)
    window.view=(id,angle,night)=>{
      const v=angle==='street'?props.find(p=>p.kind===id):garage.fleet.get(id)??garage.active
      if(angle==='street'){
        root.visible=false;pos.set(v.x,0,v.z)
        camera.aspect=innerWidth/innerHeight;camera.fov=52;camera.updateProjectionMatrix()
        renderer.setSize(innerWidth,innerHeight)
        camera.position.set(v.x-5,1.93,v.z-4.33);camera.lookAt(v.x+1,.86,v.z-.97)
        garage.animate(7,0);renderer.render(scene,camera);return
      }
      if(!v||v.id!==id)throw Error(id)
      if(angle==='parked'){
        root.visible=false;pos.set(v.x,v.y,v.z)
      }else{
        root.visible=true
        if(!garage.active){
          if(!approach(v)||!garage.change('walk',v.mode,pos,0,0,id))throw Error('mount '+id)
        }
        root.rotation.y=-v.yaw
        const settings={door:angle==='door',signedSpeed:night?-2:0,lights:night}
        for(let frame=1;frame<=36;frame++){
          const t=frame/30
          hero.animate(t,0,0,v.mode==='bike',0,false,false,v.mode==='car')
          if(v.mode==='car')car.update(t,0,0,0,night?1:0,night,settings)
          else ride.update(v.mode,t,0,0,0,night?1:0,false,settings)
          garage.animate(t,v.yaw)
        }
      }
      const small=innerWidth<600
      camera.aspect=innerWidth/innerHeight;camera.fov=small?66:47;camera.updateProjectionMatrix()
      renderer.setSize(innerWidth,innerHeight)
      if(angle==='parked'){
        camera.position.set(v.x+7,small?5:3.9,v.z+6);camera.lookAt(v.x-1,.75,v.z-2)
      }else{
        const scale=(small?1.66:1)*(v.mode==='car'?1:.62)
        camera.position.set(-4.43*scale,1.97,scale*(night?4.67:-4.3)).applyQuaternion(root.quaternion).add(pos)
        camera.lookAt(pos.x,.89,pos.z)
      }
      sun.intensity=night?.17:2.24;sky.intensity=night?.43:1.93
      scene.background.set(night?0x14243b:0xb3d5ee);scene.fog.color.copy(scene.background)
      garage.animate(2,v.yaw);renderer.render(scene,camera)
      return renderer.info.render.calls
    }
    window.leave=()=>{
      const v=garage.active
      if(v&&!garage.change(v.mode,'walk',pos,v.yaw,3))throw Error('exit '+v.id)
      car.hide();ride.hide()
    }
    return {total:all.length,cars:all.filter(v=>v.mode==='car').length,streetItems:audit.length,fixtures:props.length,issues}
  })
  console.log(result)
  if(!process.argv.includes('--geometry'))for(const [id,angle,night,width] of [['parcel','street',false,1152],['west-1','parked',false,1152],['gate-e-1','door',false,1152],['gate-e-1','lights',true,1152],['ruyi-basket','ride',false,390],['shop-touring','ride',false,1152]]){
    await page.setViewportSize({width,height:width===390?844:704})
    await page.evaluate(args=>window.view(...args),[id,angle,night])
    const img=PNG.sync.read(await page.screenshot({path:`local/renders/deep/fleet-${id}-${angle}.png`}))
    const pixels=new Set()
    for(let i=0;i<img.data.length;i+=164)pixels.add(img.data.readUInt32BE(i))
    assert(pixels.size>160,id+' blank')
    await page.evaluate(()=>window.leave())
  }
  assert.deepEqual(result.issues,[]);assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
