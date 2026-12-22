import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {Vector3,Raycaster} from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'
import {stairwell} from '../../src/world/interiors/stairwell.js'
import {autumnWings,entrance} from '../../src/world/map/layout.js'
import {deckHeight} from '../../src/world/interiors/teaching-access.js'

const site={name:'春华堂四栋',type:'class',id:17}
for(const [from,to] of [[1,2],[3,2]]){
  const h=stairwell(site,from,to),up=to>from
  assert.equal(h.room,'楼梯间');assert.equal(h.site,site);assert.equal(h.floor,from)
  for(const key of ['doors','seats','windows','controls','locations'])assert.deepEqual(h[key],[])
  assert(h.spawnZ>0&&h.spawnZ<h.depth&&h.endZ<0&&h.endZ>-h.depth)
  assert.equal(h.heightAt(0,h.spawnZ),up?0:4.1);assert.equal(h.heightAt(0,h.endZ),up?4.1:0)
  for(const z of [-.8,0,.8])assert.equal(h.heightAt(0,z),2.05)
  const ray=new Raycaster(),capsule=new Capsule(new Vector3(),new Vector3(),.335)
  const hit=(x,z)=>{
    const y=h.heightAt(x,z)
    capsule.start.set(x,y+.346,z);capsule.end.set(x,y+1.42,z)
    return h.world.capsuleIntersect(capsule)
  }
  h.scene.updateMatrixWorld(true)
  let changes=0,previous=h.heightAt(0,h.spawnZ)
  for(let i=0;i<=400;i++){
    const z=h.spawnZ+(h.endZ-h.spawnZ)*i/400,y=h.heightAt(0,z)
    if(y!==previous){
      assert(Math.abs((y-previous)*(up?1:-1)-4.1/24)<1e-6)
      previous=y;changes++
    }
    for(const x of [-1.06,0,1.06])assert(!hit(x,z),`blocked at ${x}, ${z}`)
    for(const s of [-1,1]){
      const rail=hit(s*1.31,z)
      assert(rail&&1.31+s*rail.normal.x*rail.depth+.335<=1.479,`rail penetration ${s} at ${z}`)
    }
    // Offset from seams so the ray hits a single visible tread.
    if(i%4===0){
      ray.set(new Vector3(.27,y+.5,z+.0001),new Vector3(0,-1,0))
      const top=ray.intersectObjects(h.scene.children)[0]
      assert(top&&Math.abs(top.point.y-h.heightAt(.27,z+.0001))<.01,`tread mismatch ${z}`)
    }
  }
  assert.equal(changes,24)
  for(const s of [-1,1])assert(hit(0,s*(h.depth-.45)))
  h.dispose();assert.equal(h.scene.children.length,0);assert.equal(h.world.subTrees.length,0)
}

// Cross every adjacent pair in both directions, including the tower's gallery floor.
let crossings=0
for(const id of [...autumnWings,34]){
  const building={id,type:'lab',block:entrance(id).block}
  for(let n=1;n<building.block.levels;n++)for(const [from,to] of [[n,n+1],[n+1,n]]){
    const h=stairwell(building,from,to),capsule=new Capsule(new Vector3(),new Vector3(),.335)
    assert.equal(h.site,building);assert.equal(h.floor,from)
    assert.equal(h.heightAt(0,h.endZ)-h.heightAt(0,h.spawnZ),(to-from)*deckHeight)
    for(let i=0;i<=100;i++){
      const z=h.spawnZ+(h.endZ-h.spawnZ)*i/100,y=h.heightAt(0,z)
      capsule.start.set(0,y+.346,z);capsule.end.set(0,y+1.42,z)
      assert(!h.world.capsuleIntersect(capsule),`Qiushi ${id} ${from} to ${to} blocked at ${z}`)
    }
    crossings++;h.dispose()
  }
}
assert.equal(crossings,66)

// Isolate this scene and its existing campus photo. Keep screenshots in memory.
export async function check(capture){
  const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('https://stairs.test/**',route=>{
      const path=new URL(route.request().url()).pathname
      if(path==='/')return route.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style>
        <script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`})
      if(!path.startsWith('/node_modules/three/')&&!['/src/shared/utils/draw.js','/src/world/interiors/stairwell.js','/src/world/map/photos/lake.jpg'].includes(path))return route.abort()
      return route.fulfill({path:fileURLToPath(new URL('../..'+path,import.meta.url)),contentType:path.endsWith('.jpg')?'image/jpeg':'text/javascript'})
    })
    await page.goto('https://stairs.test/')
    await page.evaluate(async site=>{
      const T=await import('three'),{stairwell}=await import('/src/world/interiors/stairwell.js')
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      document.body.append(renderer.domElement)
      window.show=async up=>{
        window.room?.dispose()
        const ready=new Promise(resolve=>T.DefaultLoadingManager.onLoad=resolve)
        window.room=stairwell(site,up?1:2,up?2:1)
        await ready
        if(!room.scene.getObjectByName('Stairwell window').material.map.image?.width)throw Error('Missing campus photo')
        if(room.scene.children.filter(m=>m.material?.map?.isCanvasTexture).length<5)throw Error('Missing signs')
      }
      window.view=(z,night)=>{
        const camera=new T.PerspectiveCamera(innerWidth<500?68:64,innerWidth/innerHeight,.05,45)
        camera.position.set(0,room.heightAt(0,z)+1.59,z)
        camera.lookAt(0,room.heightAt(0,z-4)+1.1,z-4)
        room.tick(0,.016,{night});renderer.setSize(innerWidth,innerHeight);renderer.render(room.scene,camera)
        const ctx=document.createElement('canvas').getContext('2d')
        ctx.drawImage(renderer.domElement,0,0,160,96)
        const pixels=new Uint32Array(ctx.getImageData(0,0,160,96).data.buffer)
        if(new Set(pixels).size<100)throw Error('Blank stairwell')
        return pixels.reduce((a,v)=>Math.imul(a^v,16777619),0)
      }
    },site)
    for(const up of [true,false]){
      await page.evaluate(up=>show(up),up)
      for(const [width,height] of [[960,540],[390,844]]){
        await page.setViewportSize({width,height})
        const start=await page.evaluate(()=>view(room.spawnZ,0))
        const shot=await page.screenshot()
        if(capture)await capture(shot,up,width)
        assert.notEqual(start,await page.evaluate(()=>view(0,0)))
        assert.notEqual(start,await page.evaluate(()=>view(room.spawnZ,1)))
      }
    }
    await page.evaluate(()=>room.dispose());assert.deepEqual(errors,[])
  }finally{await browser.close()}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  await check();console.log('Stairwell ascent, descent, rails, treads, lighting and desktop/mobile renders passed, Qiushi crossings:',crossings)
}
