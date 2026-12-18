import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {createServer} from 'vite'
import {chromium} from 'playwright'

const server=await createServer({configFile:false,appType:'custom',cacheDir:'node_modules/.vite-vegetation',
  server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{noDiscovery:true,exclude:['three']}})
let browser
try{
  mkdirSync('local/renders/deep',{recursive:true})
  server.middlewares.use('/vegetation',(req,res)=>{
    res.setHeader('Content-Type','text/html');res.end('<!doctype html><link rel="icon" href="data:,"><body style="margin:0">')
  })
  await server.listen()
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1160,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,1200))}})
  await page.goto(server.resolvedUrls.local[0]+'vegetation')
  const info=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {kit}=await import('/src/shared/utils/draw.js'),{architecture}=await import('/src/world/buildings/architecture.js')
    const {garden}=await import('/src/world/vegetation/garden.js'),{atmosphere}=await import('/src/presentation/lighting/sky.js')
    const {groundcover}=await import('/src/world/vegetation/groundcover.js')
    const {leafMaterial}=await import('/src/world/vegetation/foliage-textures.js')
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.debug.onShaderError=(gl,program,vs,fs)=>{
      throw Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'))
    }
    // Compile the raw material before sky.js wraps its shader for wind.
    const probe=new T.Scene(),leaf=leafMaterial(true),plane=new T.PlaneGeometry(1,1)
    plane.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12).fill(.5),3))
    probe.add(new T.Mesh(plane,leaf),new T.AmbientLight(0xffffff,1))
    renderer.render(probe,new T.OrthographicCamera(-1,1,1,-1,-1,1))
    plane.dispose();leaf.dispose()
    const scene=new T.Scene(),sky=atmosphere(scene,true),k=kit(scene)
    await architecture(k);const trees=garden(k);k.finish()
    const start=performance.now(),update=groundcover(scene,trees)
    const pos=new T.Vector3(10,0,-96),state={pos,quality:2,wind:.65,weather:0,night:0,season:0,hour:10.5}
    update(0,.016,state);const setup=performance.now()-start
    const grass=scene.getObjectByName('Campus grass'),g=grass.geometry,buffer=g.attributes.tuft
    document.body.append(renderer.domElement)
    const camera=new T.PerspectiveCamera(64,1,.045,330)
    window.snap=({season=0,t=1,quality=2,wind=.65,rain=0,close=false,walk=0})=>{
      Object.assign(state,{season,quality,wind,rain,weather:rain?4:0})
      pos.set(10+walk,0,close?-102:-96)
      update(t,.016,state);sky(t,pos,0,state)
      camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
      if(close){camera.position.set(9.63,.51,-101.17);camera.lookAt(11.51,.22,-103.85)}
      else{camera.position.set(8.41,1.48,-94);camera.lookAt(12,2.52,-108)}
      renderer.setSize(innerWidth,innerHeight);renderer.render(scene,camera)
      const c=document.createElement('canvas').getContext('2d');c.drawImage(renderer.domElement,0,0,240,140)
      const data=new Uint32Array(c.getImageData(0,0,240,140).data.buffer)
      if(new Set(data).size<300)throw Error('Blank vegetation view')
      return {hash:data.reduce((a,b)=>Math.imul(a^b,16777619),0),tufts:g.instanceCount,leaves:scene.getObjectByName('Fallen leaves').count}
    }
    window.verify=()=>{
      const counts=[]
      for(let quality=0;quality<4;quality++){
        pos.set(10,0,-96);state.quality=quality;update(1,.01,state);counts.push(g.instanceCount)
        if(buffer!==g.attributes.tuft||g.instanceCount>buffer.count)throw Error('Instance budget')
      }
      pos.set(1.8,0,4);update(2,.01,state)
      for(let i=0;i<g.instanceCount;i++)if(Math.abs(buffer.getX(i)-1.8)<10&&Math.abs(buffer.getZ(i)-4)<10)throw Error('Grass on entrance paving')
      state.inside={};update(2,.01,state);if(grass.visible)throw Error('Indoor vegetation')
      return counts
    }
    return {setup,trees:trees.length}
  })
  const capture=async(label,settings)=>{
    const result=await page.evaluate(s=>snap(s),settings)
    await page.screenshot({path:`local/renders/deep/vegetation-${label}.jpg`,quality:91})
    return result
  }
  const seasons=[]
  for(const [season,label] of ['spring','summer','autumn','winter'].entries())seasons.push(await capture(label,{season}))
  assert.equal(new Set(seasons.map(s=>s.hash)).size,4)
  assert(seasons[2].leaves>seasons[1].leaves)
  const dry=await capture('grass',{close:true,season:2})
  assert.notEqual(dry.hash,await page.evaluate(()=>snap({close:true,season:2,walk:1.2}).hash))
  assert.notEqual(dry.hash,await page.evaluate(()=>snap({close:true,season:2,wind:0}).hash))
  assert.notEqual(dry.hash,(await capture('rain',{close:true,season:2,rain:.88})).hash)
  await page.setViewportSize({width:390,height:844});await capture('mobile',{season:1,quality:1})
  const counts=await page.evaluate(()=>verify())
  assert(counts.every((n,i)=>n>(counts[i-1]||0)));assert.deepEqual(errors,[])
  console.log('Season, moisture, interaction, wind and paving checks passed',info,counts)
}finally{await browser?.close();await server.close()}
