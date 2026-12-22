import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

// Native ES modules, intercepted locally. No app entry point, server or generated files.
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async route=>{
    const {origin,pathname}=new URL(route.request().url())
    if(origin!=='http://teaching.test')return route.abort()
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"></body>'})
    if(!/^\/(src|node_modules\/three)\//.test(pathname))return route.abort()
    const contentType=pathname.endsWith('.json')?'application/json':pathname.endsWith('.jpg')?'image/jpeg':'text/javascript'
    let body=await readFile(new URL('../..'+pathname,import.meta.url))
    if(pathname==='/src/world/buildings/blocks.js')body=body.toString()+'\nexport {blockShell,facade}'
    await route.fulfill({body,contentType})
  })
  await page.goto('http://teaching.test/')
  const summary=await page.evaluate(async()=>{
    const imports={three:'/node_modules/three/build/three.module.js','three/addons/':'/node_modules/three/examples/jsm/'}
    const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports});document.head.append(map)
    const [T,{kit},{entrance,contains,mixPoint,segmentDistance,springWings,autumnWings},
      {teachingFrame,wallFrame},{galleries,labSideDoors,labAlternates,onDeck},{chunhuaBuilding},
      {prepareQiushi,qiushiBuilding},{teachingGallery,chunhuaPortico},{Capsule},{blockShell,facade,polygonShape},{buildingPalette}]=await Promise.all([
      import('three'),import('/src/shared/utils/draw.js'),import('/src/world/map/layout.js'),import('/src/world/interiors/teaching-orientation.js'),
      import('/src/world/interiors/teaching-access.js'),import('/src/world/buildings/chunhua.js'),import('/src/world/buildings/qiushi.js'),
      import('/src/world/interiors/teaching-gallery.js'),import('three/addons/math/Capsule.js'),import('/src/world/buildings/blocks.js'),import('/src/world/buildings/building-palette.js')])
    const check=(ok,msg)=>{if(!ok)throw new Error(msg)}
    const image=new Image();image.src='/src/world/map/photos/teaching.jpg';await image.decode();prepareQiushi(image)
    const ends={3:3,4:0,19:4,20:1,21:6},proposals={2:[4,.51],5:[3,.5],16:[4,.5],17:[3,.31],18:[3,.32]}
    const oldNorth={3:[-59.977,-273.743],4:[-103.960,-315.418],19:[-173.364,-309.810],20:[-212.468,-245.895],21:[-150.106,-245.235]}
    const ids=[...springWings,...autumnWings,33,34],sites=[]
    const walls=new Map()
    const front=({point:[x,z],yaw},d,h=1.62,u=0)=>new T.Vector3(x-d*Math.sin(yaw)+u*Math.cos(yaw),h,z+d*Math.cos(yaw)+u*Math.sin(yaw))
    const camera=new T.PerspectiveCamera(54,1,.075,500),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    document.body.append(renderer.domElement)
    const counts=[]
    check(labSideDoors.length===5,'five north alternatives')
    for(const variant of ['north-first','layout']){
      const scene=new T.Scene(),k=kit(scene),plaques=[],doors=[],roofs=[]
      const sign=k.sign
      k.sign=(name,...args)=>{
        sign(name,...args)
        const mesh=scene.children.at(-1)
        mesh.userData.text=name;plaques.push(mesh)
      }
      for(const id of ids){
        const s=entrance(id),b=s.block,{ring}=b,axis=teachingFrame(b)
        const spring=springWings.includes(id)||id===33,tower=id===33||id===34
        const name=(spring?'春华堂':'秋实堂')+(tower?'塔楼':'一二三四五'[(spring?springWings:autumnWings).indexOf(id)]+'栋')
        if(!tower){
          const [edge,t]=proposals[id]||[ends[id],.5]
          const [x,z]=mixPoint(ring[edge],ring[(edge+1)%ring.length],t)
          check(Math.hypot(s.point[0]-x,s.point[1]-z)<.01&&Math.cos(s.yaw-wallFrame(ring,edge).yaw)>.999,`main wall ${id}`)
        }
        if(variant==='north-first'&&oldNorth[id]){
          const north=labSideDoors.find(d=>d.site===id)
          Object.assign(s,{point:north.point,yaw:north.yaw,x:north.x,z:north.z})
        }
        const site=sites[id]={...s,id,name},others=labAlternates(id,site)
        if(variant==='layout')check(JSON.stringify(others)===JSON.stringify(labSideDoors.filter(d=>d.site===id)),`trigger ${id}`)
        const entry=[site,...others]
        if(ends[id]!==undefined){
          const i=ends[id],a=ring[i],b=ring[(i+1)%ring.length]
          const mapped=entry.filter(d=>segmentDistance(...d.point,a,b)<.05)
          check(mapped.length===1&&Math.sin(mapped[0].yaw)*([4,21].includes(id)?-1:1)>.98,`mapped end ${id}`)
          const north=entry.find(d=>Math.cos(d.yaw)>.99),[x,z]=oldNorth[id]
          check(entry.length===2&&north&&Math.hypot(north.point[0]-x,north.point[1]-z)<.01,`north door ${id}`)
          if(variant==='layout')check(north.inferred&&front(north,3.6,0).distanceTo(new T.Vector3(north.x,0,north.z))<.001,`north landing ${id}`)
        }
        for(const d of entry){
          const outer=front(d,.2),inner=front(d,-.2)
          check(!contains(ring,outer.x,outer.z)&&contains(ring,inner.x,inner.z),`outward ${id}`)
          doors.push({...d,id,name})
        }
        const h=b.height||b.levels*3.72
        const {wall,roofColor}=buildingPalette(id)
        if(!walls.has(wall))walls.set(wall,facade(false,wall))
        const shape=blockShell(k,b,h,walls.get(wall),true)
        k.mesh(new T.ExtrudeGeometry(shape,{depth:.53,bevelEnabled:false}).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:roofColor}),0,h,0)
        const roof=(x,y,z,w,d,rise,detail,slate)=>{
          check(tower&&slate&&w>axis.w&&d>axis.d&&w<axis.w*1.5&&d<axis.d*1.5,`tower roof ${id}`)
          roofs.push(id)
        }
        const build=spring?chunhuaBuilding:qiushiBuilding
        build(k,b,site,h,roof)
        if(id===2){
          check(!plaques.some(m=>m.userData.text===name),'duplicate wing sign behind Chunhua portico')
          chunhuaPortico(k,b,site,h,(x,y,z,w,d,rise,detail,slate)=>{
            check(slate&&x===0&&y>h/b.levels&&w>8.4&&d>4&&z>=d/2&&rise>0,'Chunhua porch roof')
            roofs.push(id)
          })
          const faces=scene.children.filter(m=>m.name==='Portico_春华堂')
          check(faces.length===1,'single Chunhua plaque')
          plaques.push(faces[0])
        }
        if(!tower){
          const roof=scene.children.findLast(m=>m.name==='Teaching_SlateHips'&&m.userData.zone.endsWith('_'+id))
          const box=new T.Box3().setFromObject(roof),size=box.getSize(new T.Vector3())
          check(axis.w>axis.d*1.7&&size.x>axis.w&&size.z<axis.d+6,`roof axis ${id}`)
          check(roof.geometry.attributes.normal.array.every((v,i)=>i%3!==1||v>.55),`slopes ${id}`)
        }
      }
      check(plaques.length===doors.length&&roofs.length===3&&roofs.includes(2),`door/roof count ${variant}`)
      check(scene.children.filter(m=>m.name==='Qiushi_Directory').length===1,'missing directory')
      check(galleries.length===7&&galleries.flatMap(g=>g.exits).length===17,'gallery count')
      k.sign=sign
      for(const g of galleries){
        teachingGallery(k,g.block,polygonShape(g.block),sites)
        for(const e of g.exits){
          const r=sites[e.site].block.ring
          check(onDeck(g,e.x,e.z)&&r.some((a,i)=>segmentDistance(...e.point,a,r[(i+1)%r.length])<.21),`joint ${g.id}/${e.site}`)
        }
      }
      const world=k.finish();scene.updateMatrixWorld(true)
      for(const m of scene.children){
        check(m.matrixWorld.elements.every(Number.isFinite)&&(!m.isInstancedMesh||m.instanceMatrix.array.every(Number.isFinite)),`matrix ${m.name}`)
        if(m.name!=='Teaching_SlateHips')continue
        const {w,d}=teachingFrame(sites[Number(m.userData.zone.split('_')[1])].block)
        const fromAbove=(x,z)=>new T.Raycaster(m.localToWorld(new T.Vector3(x,50,z)),new T.Vector3(0,-1,0)).intersectObjects(scene.children,false)[0]
        const centre=fromAbove(0,0)
        check(centre.object.isInstancedMesh&&centre.face.normal.y>.99,'flat centre')
        for(const s of [-1,1]){
          const inner=fromAbove(s*w*.28,s*d*.2)
          check(inner.object===centre.object&&inner.instanceId===centre.instanceId,'central deck span')
          // Sample clear of the middle dormer on three-bay roofs and the pair on shorter roofs.
          const u=m.userData.zone.startsWith('Qiushi_')&&w>54?w*.13:0
          check(fromAbove(s*(w/2-1),d*.26).object===m&&fromAbove(u,s*(d/2-1)).object===m,`tile skirt ${m.userData.zone} ${s}`)
        }
      }
      const guides=scene.children.filter(m=>m.name==='Chunhua_Plan_2')
      check(guides.length===1&&guides[0].position.distanceTo(front(sites[2],.962,1.61,3.6))<.01,'Chunhua directory position')
      const eye=front(sites[2],7.6)
      for(const u of [-.5,.5])for(const v of [-.31,.31]){
        const target=guides[0].localToWorld(new T.Vector3(u,v,0))
        const hit=new T.Raycaster(eye,target.sub(eye).normalize(),0,9).intersectObjects(scene.children,false)[0]
        check(hit?.object===guides[0],'Chunhua directory obstructed')
      }
      // The old flat canopy and its sign used to fill the gap behind the front beam.
      const gap=new T.Raycaster(front(sites[2],1.24,4.1),new T.Vector3(0,-1,0),0,1.35)
      check(!gap.intersectObjects(scene.children,false).length,'old Chunhua canopy')
      for(const door of doors){
        const normal=front(door,1).sub(front(door,0))
        const main=door.id===2
        const matches=plaques.filter(m=>(main?m.name==='Portico_春华堂':m.userData.text===door.name)&&m.getWorldDirection(new T.Vector3()).dot(normal)>.999&&m.position.distanceTo(front(door,0))<4)
        check(matches.length===1,`plaque ${variant} ${door.id}`)
        const plaque=matches[0],{width,height}=plaque.geometry.parameters
        check(width>=(main?2.2:3.5)&&height>=.7,`small sign ${door.id}`)
        const eyes=[front(door,5),front(door,8)]
        if(main)eyes.push(front(door,9,1.62,-4.6),front(door,9,1.62,4.6))
        for(const eye of eyes)for(const u of [-.43,0,.43])for(const v of [-.37,.37]){
          const target=plaque.localToWorld(new T.Vector3(u*width,v*height,0))
          const ray=new T.Raycaster(eye,target.sub(eye).normalize(),0,12)
          const hit=ray.intersectObjects(scene.children,false)[0]
          check(hit?.object===plaque,`obstruction ${variant} ${door.id} ${u} ${v} ${hit?.object.userData.zone}`)
        }
        for(const u of [-.55,0,.55])for(let d=.93;d<4.8;d+=.17){
          const body=new Capsule(front(door,d,.35,u),front(door,d,1.52,u),.335)
          check(!world.capsuleIntersect(body),`entry blocked ${variant} ${door.id}`)
        }
      }
      counts.push([variant,doors.length,plaques.length,galleries.flatMap(g=>g.exits).length])
      if(variant==='layout'){
        scene.background=new T.Color(0xb8d4e1)
        const sun=new T.DirectionalLight(0xffefd9,1.8);sun.position.set(-50,80,40)
        scene.add(sun,new T.HemisphereLight(0xffffff,0xd8bfaa,2))
        window.drawTeaching=(id,shift)=>{
          const porch=id==='portico',s=porch?sites[2]:id<0?labSideDoors.find(door=>door.site===-id):sites[id]
          const height=id===2?47:1.7,d=id===2?52:innerWidth<500?14:10
          camera.position.copy(front(s,d,height,porch?shift*6:shift));camera.lookAt(front(s,id===2?-10:porch?2:.5,id===2?18:3))
          camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
          renderer.setSize(innerWidth,innerHeight);renderer.render(scene,camera)
          const gl=renderer.getContext(),pixels=new Uint8Array(64*64*4)
          gl.readPixels(Math.floor(innerWidth/2)-32,Math.floor(innerHeight/2)-32,64,64,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return [gl.getError(),new Set(new Uint32Array(pixels.buffer)).size]
        }
      }
    }
    return counts
  })
  console.log('variant, doors, plaques, gallery exits',summary)
  for(const [width,height] of [[1280,720],[390,844]]){
    await page.setViewportSize({width,height})
    for(const id of [2,'portico',3,21,17,-3,-4,-19,-20,-21]){
      let previous
      for(const shift of [0,1]){
        const [error,colors]=await page.evaluate(([id,shift])=>window.drawTeaching(id,shift),[id,shift])
        assert.equal(error,0);assert(colors>1,`flat centre ${id}/${width}`)
        const png=PNG.sync.read(await page.screenshot()),pixels=[]
        for(let i=0;i<png.data.length;i+=148)pixels.push(png.data.readUInt32BE(i))
        assert(new Set(pixels).size>100,`empty ${id}/${width}`)
        if(previous)assert(pixels.some((v,i)=>v!==previous[i]),`static ${id}/${width}`)
        previous=pixels
      }
    }
    console.log(`Teaching views ${width}x${height} passed`)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
