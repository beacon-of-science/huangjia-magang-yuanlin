import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'

// Use the actual scene builders and collision kit without touching the distributable.
export async function check(capture){
  const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('https://garden.test/**',route=>{
      const path=new URL(route.request().url()).pathname
      if(path==='/')return route.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style>
        <script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js",
        "three/addons/":"/node_modules/three/examples/jsm/"}}</script>`})
      if(!path.startsWith('/node_modules/three/')&&!/^\/src\/(?:[a-z-]+\/)*[a-z-]+\.(js|json)$/.test(path))return route.abort()
      return route.fulfill({path:fileURLToPath(new URL('../..'+path,import.meta.url)),contentType:path.endsWith('.json')?'application/json':'text/javascript'})
    })
    await page.goto('https://garden.test/')
    const metrics=await page.evaluate(async()=>{
      const T=await import('three'),{kit}=await import('/src/shared/utils/draw.js')
      const {Capsule}=await import('three/addons/math/Capsule.js')
      const {gardenCenters,ground,lanes,nearPath,wet}=await import('/src/world/map/layout.js')
      const {guideGardens}=await import('/src/world/map/guide-gardens.js')
      const {hill,wishTree,setWishText}=await import('/src/world/vegetation/wish-tree.js')
      const {foliage}=await import('/src/world/vegetation/foliage-trees.js')
      const scene=new T.Scene(),k=kit(scene),trees=[]
      for(let i=-2;i<=2;i++)trees.push([i*6,0,7.5+i*.4,[false,true,false,'gold',false][i+2],true])
      for(let i=-8;i<=8;i++)trees.push([i*6,-12,8+Math.cos(i),false,false])
      const beds=Array.from({length:12},(_,i)=>({x:i*.55-3,y:.36,z:3,a:i*2.4,
        petals:[{dx:0,dz:.1,height:.34,yaw:i,size:.21,color:0xff819d}]}))
      foliage(k,trees,beds);guideGardens(k);wishTree(k)
      const world=k.finish(),stats={canopy:0,planting:0,wish:0,rocks:0,tiles:0,clear:0}
      scene.updateMatrixWorld(true)
      const atlas=scene.getObjectByName('Canopy_0_0').material.map
      scene.traverse(m=>{
        if(!m.isMesh)return
        const g=m.geometry,n=(g.index||g.attributes.position).count/3
        if(m.name.startsWith('Canopy_')){stats.canopy+=n;stats.tiles++}
        if(m.name.endsWith('_Planting'))stats.planting+=n
        if(m.name==='WishTree_Leaves')stats.wish=n
        if(m.name.endsWith('_Rockery'))stats.rocks+=n
        if(m.name.endsWith('_Planting')||m.name==='WishTree_Leaves'){
          if(!atlas||m.material.map!==atlas||!m.material.alphaTest||m.material.transparent)throw Error('Unexpected leaf material '+m.name)
        }
        if(!m.name||!g.attributes.color)return
        for(const attr of Object.values(g.attributes))if(!attr.array.every(Number.isFinite))throw Error(m.name+' invalid attribute')
      })
      function clear(x,z){
        const y=ground(x,z)
        if(world.capsuleIntersect(new Capsule(new T.Vector3(x,y+.346,z),new T.Vector3(x,y+1.42,z),.335)))throw Error(`Blocked at ${x}, ${z}`)
        stats.clear++
      }
      for(const id of [15,31]){
        const [x,z]=gardenCenters[id],r=id===15?18:14
        const rocks=scene.getObjectByName(`Guide_${id}_Rockery`),plants=scene.getObjectByName(`Guide_${id}_Planting`)
        const paths=lanes.filter(l=>nearPath(l,x,z,r)),point=new T.Vector3()
        const positions=rocks.geometry.attributes.position
        let peak=0
        for(let i=0;i<positions.count;i++){
          point.fromBufferAttribute(positions,i).applyMatrix4(rocks.matrixWorld)
          peak=Math.max(peak,point.y-ground(point.x,point.z))
          if(wet(point.x,point.z)||paths.some(l=>nearPath(l,point.x,point.z,.5))||Math.abs(point.x-x)<2)throw Error('Rock outside dry verge '+id)
        }
        if(peak<2.6||peak>4)throw Error('Rockery height '+id)
        const sx=x+(id===15?-3.45:3.45),sz=z-4.3
        const target=new T.Vector3(sx,ground(sx,sz)+1.24,sz)
        for(const distance of [0,5,9]){
          const eye=new T.Vector3(x,ground(x,z+distance)+1.6,z+distance)
          const ray=new T.Raycaster(eye,target.clone().sub(eye).normalize(),0,target.distanceTo(eye))
          if(ray.intersectObjects([rocks,plants]).length)throw Error('Marker obscured '+id)
        }
        for(let v=-r+.5;v<r;v+=.2)for(const side of [-1,0,1]){
          const u=v<0?.55*Math.sin(-v*.48/.97)+side*.58:side*(id===15?1.25:1.6)+v*(id===31?.024:0)
          clear(x+u,z+v)
        }
      }
      for(let d=2;d<19;d+=.2)clear(hill.x,hill.z+d)
      if(!setWishText(scene,'Garden')||!setWishText(scene,''))throw Error('Wish plaque unavailable')
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),sun=new T.DirectionalLight(0xffedcf,2.45)
      document.body.append(renderer.domElement);sun.position.set(-42,57,34)
      scene.background=new T.Color(0xcfe7f4);scene.add(sun,new T.HemisphereLight(0xfffcfa,0xc6bfc4,2.02))
      k.mesh(new T.PlaneGeometry(2000,2000).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x88ab56}),0,-.075,0,false)
      window.view=(key)=>{
        const [x,z]=key==='wish'?[hill.x,hill.z]:gardenCenters[key]||[0,0],y=ground(x,z)
        const [eye,target,fov]=({near:[[2,2,15],[0,4,0],48],far:[[0,14,145],[0,5,-5],18],above:[[6,23,3],[0,0,-3],54],
          wish:[[0,1,15],[0,4,0],54],15:[[0,1.5,6],[4.6,1,-1.7],52],31:[[0,1.8,10],[-4.9,.8,3.5],51],
          37:[[1,1.5,1],[5.8,1,-4],53],43:[[0,1.7,11],[5,3,1],54]})[key]
        const camera=new T.PerspectiveCamera(fov+(innerWidth<innerHeight?21:0),innerWidth/innerHeight,.05,240)
        camera.position.set(x+eye[0],y+eye[1],z+eye[2]);camera.lookAt(x+target[0],y+target[1],z+target[2])
        renderer.setSize(innerWidth,innerHeight);renderer.render(scene,camera)
        const ctx=document.createElement('canvas').getContext('2d')
        ctx.drawImage(renderer.domElement,0,0,240,144)
        const pixels=new Uint32Array(ctx.getImageData(0,0,240,144).data.buffer)
        if(new Set(pixels).size<180)throw Error('Blank '+key)
        return scene.getObjectByName('Canopy_Sprays_0_0').visible
      }
      return stats
    })
    assert.equal(metrics.tiles,4)
    assert(metrics.canopy<=4200&&metrics.planting<46000&&metrics.wish>0&&metrics.wish<=2500&&metrics.rocks<=7000)
    console.log(metrics)
    for(const [width,height] of [[960,540],[390,844]]){
      await page.setViewportSize({width,height})
      for(const key of ['near','far','above','wish','15','31','37','43']){
        const detail=await page.evaluate(key=>window.view(key),key)
        if(key==='near'||key==='far'||key==='above')assert.equal(detail,key!=='far')
        if(capture)await capture(page,key,width)
      }
      console.log(width,'garden views and LOD passed')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}

if(process.argv[1]===fileURLToPath(import.meta.url))await check()
