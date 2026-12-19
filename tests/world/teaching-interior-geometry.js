import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'

// Serve only the isolated scene and Three modules to Playwright. No Vite build or files on disk.
export async function check(capture){
  const browser=await chromium.launch({headless:true,channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('https://room.test/**',route=>{
      const path=new URL(route.request().url()).pathname
      if(path==='/')return route.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><script type="importmap">{"imports":{
        "three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`})
      if(!path.startsWith('/node_modules/three/')&&!['/src/shared/utils/draw.js','/src/shared/utils/static-mesh.js','/src/world/interiors/teaching-interiors.js'].includes(path))return route.abort()
      return route.fulfill({path:fileURLToPath(new URL('../..'+path,import.meta.url)),contentType:'text/javascript'})
    })
    await page.goto('https://room.test/')
    await page.evaluate(async()=>{
      const T=await import('three'),{kit}=await import('/src/shared/utils/draw.js'),{bake}=await import('/src/shared/utils/static-mesh.js')
      const {teachingInterior}=await import('/src/world/interiors/teaching-interiors.js')
      const {Capsule}=await import('three/addons/math/Capsule.js')
      const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js')
      const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
      for(const room of ['',null,'教师办公室','2208 教室管理中心','计算机实验室办公室','自习室','讨论室']){
        if(teachingInterior(null,{room})!==false)throw Error('Unexpected match '+room)
      }
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      document.body.append(renderer.domElement)
      window.makeRoom=async(room,kind)=>{
        const width=9.8,depth=kind==='lecture'?12.8:11.8,ceiling=kind==='lecture'?5.1:4.8
        const scene=new T.Scene(),k=kit(scene),doors=[]
        const solid=(c,x,z,w,d,h)=>{k.box(c,x,h/2,z,w,h,d);k.wall(x,z,w,d,h)}
        const windowPane=(x,y,z,w,h,a)=>k.box(0xb8e2f1,x,y,z,w,h,.03,[0,a,0])
        const plant=(x,z)=>k.cyl(0x45965e,x,.6,z,.28,1.2)
        const locations=[]
        const ok=teachingInterior(k,{room,width,depth,ceiling,solid,windowPane,plant,doors,locations})
        if(kind==='anatomy'||kind==='lab'){
          const stools=locations.filter(p=>p.kind==='seat'&&p.label==='实验凳')
          if(new Set(stools.map(p=>p.x+','+p.z)).size!==(kind==='anatomy'?36:48))throw Error('Stool registration '+room)
          if(!stools.every(p=>p.y===.584&&(p.yaw===0||p.yaw===Math.PI)))throw Error('Stool pose '+room)
        }
        if(ok!==true||doors.length)throw Error('Routing '+room)
        const world=k.finish(),bounds=new T.Box3().setFromObject(scene,true)
        if(!new T.Box3(new T.Vector3(-width,-.001,-depth),new T.Vector3(width,ceiling,depth)).containsBox(bounds))throw Error('Bounds '+room)
        const clear=(x,z)=>{
          if(world.capsuleIntersect(new Capsule(new T.Vector3(x,.346,z),new T.Vector3(x,1.56,z),.335)))throw Error(`Blocked ${room} at ${x}, ${z}`)
        }
        clear(0,depth-.17);clear(0,depth-3.85);clear(-1.65,1.35)
        for(const x of [-1,0,1])for(let z=depth-.17;z>-depth+.7;z-=.1)clear(x,z)
        for(let x=-8.33;x<8.34;x+=.1)clear(x,1.35)
        const marker={computer:'Workstation display',anatomy:'Skeleton chart',dance:'Studio mirror',lecture:'Teaching screen',lab:'Teaching screen'}[kind]
        if(!scene.getObjectByName(marker))throw Error('Missing '+marker+' in '+room)
        const baked=new T.Scene(),matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.74})
        for(const item of scene.children)baked.add(item.isInstancedMesh?bake(item,matte):item.clone())
        const glb=await new GLTFExporter().parseAsync(baked,{binary:true})
        const loaded=(await new GLTFLoader().parseAsync(glb,'')).scene
        const box=new T.Box3().setFromObject(loaded,true)
        if(box.min.distanceTo(bounds.min)>.001||box.max.distanceTo(bounds.max)>.001||!loaded.children.some(m=>m.material.map))throw Error('GLB '+room)

        const shell=kit(scene),key=new T.DirectionalLight(0xfff2d4,1.8)
        key.position.set(5,10,5);scene.add(key,new T.HemisphereLight(0xf0f9ff,0xffe8c8,2.34))
        shell.box(0xe0d7c8,0,-.061,0,width*2,.12,depth*2)
        shell.box(0xf4eee5,0,ceiling+.02,0,width*2,.17,depth*2)
        for(const s of [-1,1]){
          shell.box(0xf2ede1,s*width,ceiling/2,0,.16,ceiling,depth*2)
          shell.box(0xf2ede1,0,ceiling/2,s*depth,width*2,ceiling,.16)
          shell.box(0x276561,s*(width-.1),.5,0,.09,1,depth*2)
          shell.box(0x276561,0,.5,s*(depth-.1),width*2,1,.09)
        }
        shell.sign(room,0,3.92,-depth+.32,4.33,.66,0,true);shell.finish()
        window.renderRoom=(advance=0)=>{
          renderer.setSize(innerWidth,innerHeight)
          const camera=new T.PerspectiveCamera(innerWidth<innerHeight?68:64,innerWidth/innerHeight,.03,70)
          camera.position.set(0,2.09,depth-.37-advance);camera.rotation.x=-.065
          renderer.render(scene,camera)
          const ctx=document.createElement('canvas').getContext('2d')
          ctx.drawImage(renderer.domElement,0,0,160,100)
          const pixels=new Uint32Array(ctx.getImageData(0,0,160,100).data.buffer)
          if(new Set(pixels).size<80)throw Error('Blank '+room)
          return pixels.reduce((a,b)=>Math.imul(a^b,16777619),0)
        }
        return glb.byteLength
      }
    })
    for(const [room,kind] of [['4102 教室','lecture'],['2F 计算机实验室','computer'],['5F 数字语音室','computer'],['3F 化学实验室','lab'],['电子电工示教室','lab'],['2F 局解实验室','anatomy'],['舞蹈教室','dance']]){
      const bytes=await page.evaluate(([room,kind])=>window.makeRoom(room,kind),[room,kind])
      for(const [width,height] of [[960,540],[390,844]]){
        await page.setViewportSize({width,height})
        const start=await page.evaluate(()=>window.renderRoom())
        if(capture)await capture(page,room,width)
        assert.notEqual(await page.evaluate(()=>window.renderRoom(5)),start,room)
      }
      console.log(room,bytes,'GLB bytes')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}

if(process.argv[1]===fileURLToPath(import.meta.url))await check()
