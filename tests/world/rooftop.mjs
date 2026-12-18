import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Compare the decks with the real roof meshes, including their surrounding tile skirts.
export async function check(capture){
  const server=await createServer({configFile:false,appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false},
    cacheDir:'node_modules/.vite-rooftop',optimizeDeps:{noDiscovery:true,exclude:['three']}})
  let browser
  try{
    server.middlewares.use('/roof-test',(req,res)=>{
      res.setHeader('Content-Type','text/html');res.end('<!doctype html><link rel="icon" href="data:,"><body id="roof-test" style="margin:0">')
    })
    await server.listen()
    browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
    const page=await browser.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(server.resolvedUrls.local[0]+'roof-test')
    assert.equal(await page.locator('body').getAttribute('id'),'roof-test')
    const ids=await page.evaluate(async()=>{
      const T=await import('/node_modules/three/build/three.module.js')
      const {Capsule}=await import('/node_modules/three/examples/jsm/math/Capsule.js')
      const {kit}=await import('/src/shared/utils/draw.js'),{architecture}=await import('/src/world/buildings/architecture.js')
      const {garden}=await import('/src/world/vegetation/garden.js'),{atmosphere}=await import('/src/presentation/lighting/sky.js')
      const {rooftops,buildRooftops}=await import('/src/world/interiors/rooftop.js')
      const scene=new T.Scene(),sky=atmosphere(scene,true),k=kit(scene)
      await architecture(k);garden(k);buildRooftops(k)
      const world=k.finish(),down=new T.Vector3(0,-1,0)
      scene.updateMatrixWorld(true)
      for(const [id,{x,y,z,half}] of rooftops){
        const roof=scene.children.filter(o=>o.userData.zone===`${id===4?'Qiushi':'Chunhua'}_${id}`)
        const deck=scene.children.filter(o=>o.userData.zone===`Rooftop_${id}`)
        const blocked=(u,v)=>world.capsuleIntersect(new Capsule(new T.Vector3(x+u,y+.346,z+v),new T.Vector3(x+u,y+1.42,z+v),.335))
        for(const u of [-3.24,0,3.24])for(const v of [-3.24,0,3.24]){
          const ray=new T.Raycaster(new T.Vector3(x+u,y+3,z+v),down)
          const support=ray.intersectObjects(roof)[0]
          if(!support||Math.abs(support.point.y-y+.48)>.002)throw Error(`Roof mismatch ${id} ${u},${v}`)
          if(!u&&!v&&Math.abs(ray.intersectObjects(deck)[0].point.y-y)>.002)throw Error('Deck height '+id)
        }
        for(const u of [-half,0,half])for(const v of [-half,0,half])if(blocked(u,v))throw Error('Blocked square '+id)
        for(const s of [-1,1])if(!blocked(3*s,0)||!blocked(0,3*s))throw Error('Missing rail '+id)
      }
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      document.body.append(renderer.domElement)
      window.renderView=(id,turn)=>{
        const {x,y,z,yaw}=rooftops.get(id),camera=new T.PerspectiveCamera(innerWidth<500?68:60,innerWidth/innerHeight,.075,330)
        camera.position.set(x,y+1.59,z);camera.rotation.set(-.13,-yaw-turn,0,'YXZ')
        renderer.setSize(innerWidth,innerHeight);sky(1,camera.position,0,{night:0,weather:0,quality:1})
        renderer.render(scene,camera)
        const ctx=document.createElement('canvas').getContext('2d')
        ctx.drawImage(renderer.domElement,0,0,160,90)
        const pixels=new Uint32Array(ctx.getImageData(0,0,160,90).data.buffer)
        if(new Set(pixels).size<200)throw Error('Blank rooftop '+id)
        return pixels.reduce((a,b)=>Math.imul(a^b,16777619),0)
      }
      return [...rooftops.keys()]
    })
    assert(ids.length>=3&&ids.length<=4)
    for(const [width,height] of [[960,540],[390,844]]){
      await page.setViewportSize({width,height})
      for(const id of ids){
        const original=await page.evaluate(id=>renderView(id,0),id)
        const shot=await page.screenshot({type:'jpeg',quality:86})
        if(capture)await capture(shot,id,width)
        assert.notEqual(original,await page.evaluate(id=>renderView(id,Math.PI/2),id))
      }
    }
    assert.deepEqual(errors,[])
  }finally{await browser?.close();await server.close()}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  await check();console.log('Rooftop support, walkway clearance, rails and panoramas passed')
}
