// Sample only the active outfit, after the very same IK and wardrobe pass used by the game.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const cases=[['default',{}],['lab',{layer:5}],['hoodie',{layer:3}],['bob',{hair:3}],['long',{hair:4}],['curl',{hair:5}],['helmet',{hair:0}],['wave',{layer:1}],['ride',{layer:2}],['crouch',{outer:2}],['sit',{lower:3}],['run',{bag:3}],['jump',{layer:4,lower:4}]]
const tmp='local/test-output/garment-bvh',out='local/renders/sculpt/fit'
for(const dir of [tmp,out])mkdirSync(dir,{recursive:true})
const server=await createServer({configFile:false,cacheDir:'node_modules/.vite-fit',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{entries:['src/actors/player/people.js','src/vehicles/scooter/board-scooter.js']},plugins:[{name:'fit',configureServer(s){s.middlewares.use('/__fit',(_,r)=>{r.setHeader('Content-Type','text/html');r.end('<link rel="icon" href="data:,">')})}}]})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const files=[],errors=[]
try{
  await server.listen()
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0]+'__fit')
  await page.evaluate(async()=>{
    const {student,prepareAvatar}=await import('/src/actors/player/people.js'),{boardScooter}=await import('/src/vehicles/scooter/board-scooter.js'),{fields}=await import('/src/actors/wardrobe/character-look.js')
    const T=await import('/node_modules/three/build/three.module.js')
    await prepareAvatar()
    const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    const camera=new T.PerspectiveCamera(31,1,.01,100),sun=new T.DirectionalLight(0xfff2e7,2.5)
    scene.background=new T.Color(0xe1ede9);sun.position.set(3,4,-5);scene.add(sun,new T.HemisphereLight(0xfffaf6,0xf8e3cc,1.93))
    renderer.setSize(350,350)
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1050;canvas.height=700
    function encode(data){
      const bytes=new Uint8Array(data.buffer);let s=''
      for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return btoa(s)
    }
    let hero,gear,model
    window.sample=([sex,id,changes,step])=>{
      if(!step){
        if(hero)scene.remove(hero.root)
        hero=student(scene,0xfffbef,0x22475b,true);gear=boardScooter(hero);model=hero.avatar.model
        const look=hero.root.getObjectByName('Portrait').userData
        look.setGender(sex==='F');Object.assign(look,fields,changes)
        hero.animate(0,0,0,false,0,false,false,false,null,{})
        model.getObjectByName('StudentM').skeleton.pose()
      }
      if(step)for(let i=step===1?1:10;i<=(step===1?9:37);i++){
        const t=i/60,bike=id==='ride',helmet=id==='helmet',jump=id==='jump'
        const pose=['sit','crouch','wave'].includes(id)?id:null
        hero.animate(t,i*.21,bike||helmet?4:id==='run'?5.38:jump?1:0,bike,jump?.38*Math.sin(t*3):0,false,false,false,()=>0,bike||helmet?null:{pose,support:{height:.45}})
        if(helmet)gear.update('scooter',t,4,4*t,.02,0,false,{signedSpeed:4,throttle:1})
      }
      const head=['helmet','bob','long','curl'].includes(id),back=['hoodie','bob','long','curl'].includes(id)
      const mid=head?1.42:id==='sit'||id==='crouch'?.87:1.17
      for(let close=0;close<2;close++){
        const d=close?1.72:4.2
        camera.position.set(d*(close?.73:.4),close?mid+.18:1.22,d*(close&&back?.69:close?-.69:-.916));camera.lookAt(0,close?mid:.92,0)
        renderer.render(scene,camera);ctx.drawImage(renderer.domElement,350*step,350*close)
      }
      const meshes=[],v=new T.Vector3()
      hero.root.traverseVisible(o=>{
        if(!o.isMesh||!(o.isSkinnedMesh||o.name==='RidingHelmet')||!o.layers.test(camera.layers))return
        if(!/^(Layer|Student|Arms|Hands|Neckline|Hair|RidingHelmet|Satchel|Sling|Jeans|Pleats|Sport|Shorts|Casual)/.test(o.name))return
        const g=o.geometry,p=new Float32Array(g.attributes.position.count*3)
        for(let j=0;j<p.length/3;j++)o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).toArray(p,j*3)
        const ix=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:p.length/3},(_,j)=>j)
        meshes.push({name:o.name,p:encode(p),ix:encode(ix)})
      })
      return {meshes,jpg:step===2?canvas.toDataURL('image/jpeg',.93).split(',')[1]:null}
    }
  })
  for(const sex of ['M','F'])for(const [id,opts] of cases){
    if(sex==='M'&&['bob','long','curl'].includes(id))continue
    for(let i=0;i<3;i++){
      const {meshes,jpg}=await page.evaluate(options=>window.sample(options),[sex,id,opts,i])
      assert(meshes.length>=5);assert(meshes.some(m=>m.name.startsWith('Hair'+sex)))
      if(id==='helmet'&&i)assert(meshes.some(m=>m.name==='RidingHelmet'))
      const path=`${tmp}/${sex}-${id}-${i}.json`;files.push(path);writeFileSync(path,JSON.stringify(meshes))
      if(jpg)writeFileSync(`${out}/${sex}-${id}.jpg`,Buffer.from(jpg,'base64'))
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
writeFileSync(tmp+'/inputs.json',JSON.stringify(files))
execFileSync(process.env.BLENDER||'E:/tools/blender/blender.exe',['-b','--factory-startup','--python-exit-code','1','-P','tests/actors/garment-bvh.py'],{stdio:'inherit'})
