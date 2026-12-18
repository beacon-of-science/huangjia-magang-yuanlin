import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {kit} from '../../src/shared/utils/draw.js'
import {entryCrossing,gardenCenters,gateway,ground,lanes,mixPoint,nearPath,screenWall,walkable,wet} from '../../src/world/map/layout.js'
import {routeBetween} from '../../src/world/map/routes.js'
import {parkingOutline,parkingView,parkingLanes,inParking,parkingBlocked,buildParking} from '../../src/world/roads/north-parking.js'

function geometry(){
  const scene=new T.Scene(),k=kit(scene),walls=[],cars=[]
  const {point,yaw,pitch}=parkingView
  assert(inParking(...point)&&!parkingBlocked(...point,1.5)&&walkable(...point))
  assert([yaw,pitch].every(Number.isFinite))
  assert(!inParking(screenWall.x,screenWall.z,8))
  assert(!inParking(180,-60,3)&&inParking(180,-56,1))
  assert(!inParking(189,-44)&&inParking(189,-44,2))
  for(const [x,z] of parkingOutline)assert(x>0&&z<0&&inParking(x,z)&&!wet(x,z)&&walkable(x,z))
  const avenue=lanes.find(l=>l.id===441600904)
  const path=lanes.find(l=>l.foot&&nearPath(l,174,-81))
  assert.equal(parkingLanes.filter(l=>nearPath(avenue,...l.points[0])).length,2)
  assert(parkingLanes.some(l=>nearPath(path,...l.points[0])))
  buildParking({...k,
    local(x,z,w,h,d,create,yaw,name){
      if(name==='WestSquare_Cars')cars.push([x,z,yaw])
      k.local(x,z,w,h,d,create,yaw,name)
    },
    wall(...params){walls.push(params);k.wall(...params)}
  })
  const world=k.finish()
  const hits=(x,z)=>!!world.capsuleIntersect(new Capsule(new T.Vector3(x,.35,z),new T.Vector3(x,1.52,z),.335))
  assert(cars.length>30&&cars.length<85)
  assert(!hits(...point))
  for(const [x,z,w,d,,,a] of walls){
    assert(parkingBlocked(x,z)&&inParking(x,z))
    for(const u of [-w/2,w/2])for(const v of [-d/2,d/2]){
      const p=[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)]
      assert(!wet(...p)&&walkable(...p)&&inParking(...p),`Off lot ${p}`)
      assert(!nearPath(avenue,...p,.5)&&!nearPath(path,...p,1),`Obstructed through route ${p}`)
    }
  }
  const lengths=new Set()
  for(const [x,z,yaw] of cars){
    const wall=walls.find(([u,v])=>x===u&&z===v)
    assert(wall&&wall[6]===-yaw)
    const [,,w,d]=wall
    lengths.add(w)
    for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
      const r=(Math.abs(Math.sin(angle))>.5?d:w)/2+.16
      const p=[x+r*Math.cos(yaw+angle),z+r*Math.sin(yaw+angle)]
      assert(hits(...p)&&parkingBlocked(...p,.17),`Missing vehicle contact ${p}`)
    }
  }
  assert.equal(lengths.size,5)
  for(const {width,points} of parkingLanes)for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.23)
    for(let j=0;j<=n;j++){
      const p=mixPoint(a,b,j/n)
      assert(!parkingBlocked(...p,width/2)&&!hits(...p),`Blocked lane ${p}`)
      assert(walkable(...p)&&!wet(...p)&&ground(...p)===0)
    }
  }
  // Exercise the campus graph in this test process before shared integration.
  const origins=[[gateway.x,29],entryCrossing,gardenCenters[7],gardenCenters[43]]
  const original=lanes.length
  try{
    for(const l of parkingLanes)if(!lanes.some(r=>r.points===l.points))lanes.push({...l,foot:true})
    for(const origin of origins){
      const route=routeBetween(origin,point)
      assert.deepEqual(route[0],origin);assert.deepEqual(route.at(-1),point)
      for(let i=1;i<route.length;i++){
        const a=route[i-1],b=route[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.23)||1
        for(let j=0;j<=n;j++)assert(!parkingBlocked(...mixPoint(a,b,j/n),.59),`Blocked approach from ${origin}`)
      }
    }
  }finally{lanes.length=original}
  return {cars:cars.length,lanes:parkingLanes.length,approaches:origins.length,obstacles:walls.length,meshes:scene.children.length}
}

// Playwright serves only the local module graph, with no build, dev server,
// output directory or campus entry point. Screenshots stay in memory.
async function views(){
  const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const files=['src/world/roads/north-parking.js','src/world/vegetation/foliage-textures.js','src/shared/utils/draw.js','node_modules/three/build/three.module.js',
      'node_modules/three/build/three.core.js','node_modules/three/examples/jsm/math/Octree.js','node_modules/three/examples/jsm/math/Capsule.js']
    await page.route('**/*',route=>{
      const name=new URL(route.request().url()).pathname.slice(1)
      if(!name)return route.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style>
        <script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`})
      if(!files.includes(name))return route.abort()
      return route.fulfill({contentType:'text/javascript',path:fileURLToPath(new URL('../../'+name,import.meta.url))})
    })
    await page.goto('http://parking.test/')
    await page.evaluate(async()=>{
      const T=await import('three'),{kit}=await import('/src/shared/utils/draw.js')
      const {buildParking,parkingView}=await import('/src/world/roads/north-parking.js')
      const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
      document.body.append(r.domElement)
      const scene=new T.Scene(),k=kit(scene),cam=new T.PerspectiveCamera(54,1,.05,900)
      scene.background=new T.Color(0xcfe7f4);scene.fog=new T.FogExp2(0xcfe7f4,.0036)
      const sun=new T.DirectionalLight(0xffedcf,2.45)
      sun.position.set(180,57,-25);sun.target.position.set(227,0,-66)
      scene.add(sun,sun.target,new T.HemisphereLight(0xfffcfa,0xc6bfc4,2.02))
      sun.castShadow=true;sun.shadow.mapSize.setScalar(2048)
      Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:.8,far:175})
      sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.033;sun.shadow.bias=-.0003
      k.mesh(new T.PlaneGeometry(1000,1000).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x8ca654}),227,-.075,-50,false)
      k.box(0x797d80,227,-.09,-36.3,300,.152,9)
      buildParking(k);k.finish()
      window.renderParking=([eye,target])=>{
        const {point:[x,z],yaw,pitch}=parkingView
        r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight
        cam.fov=cam.aspect<.83?68:54;cam.updateProjectionMatrix()
        if(eye){cam.position.set(...eye);cam.lookAt(...target)}
        else{
          const dir=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)+.51/5.5,Math.cos(yaw)*Math.cos(pitch))
          cam.position.set(x,1.49,z).addScaledVector(dir.normalize(),5.5);cam.rotation.set(-pitch,-yaw,0,'YXZ')
        }
        r.render(scene,cam)
        const c=document.createElement('canvas').getContext('2d')
        c.drawImage(r.domElement,0,0,128,96)
        return new Set(new Uint32Array(c.getImageData(0,0,128,96).data.buffer)).size
      }
    })
    for(const [width,height] of [[1200,750],[390,844]]){
      await page.setViewportSize({width,height})
      let previous
      for(const [name,...args] of [['view'],['entry',[192,1.68,-37],[197,1.56,-46]],
        ['detail',[200,1.5,-60],[205.9,.78,-58.75]],['plan',[219,66,-30],[227,0,-65]]]){
        assert(await page.evaluate(args=>window.renderParking(args),args)>200,`Empty scene ${name}`)
        const frame=await page.screenshot(),{data}=PNG.sync.read(frame)
        assert(!previous||!data.equals(previous));previous=data
        if(process.argv.includes('--frames'))console.log(`${width}-${name} ${frame.toString('base64')}`)
      }
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}

const summary=geometry()
await views()
console.log('North parking OK',summary)
