import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,statSync} from 'node:fs'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import data from '../../src/world/vegetation/ground-plants.json' with {type:'json'}

assert(statSync('src/world/vegetation/ground-plants.json').size<50000)
assert.equal(Buffer.from(data.atlas,'base64').length*2,data.width*data.height)
assert.equal(Buffer.from(data.plants.cluster.points,'base64').length,499*5)
assert.equal(Buffer.from(data.plants.cluster.stem,'base64').length,162*3)
assert.equal(Buffer.from(data.plants.cluster.petal,'base64').length,30*3)
for(const [kind,triangles] of Object.entries({grass:155,flower:285,fern:288,broadleaf:120})){
  const {vertices,indices}=data.plants[kind]
  assert.equal(vertices.length%5,0)
  assert.equal(indices.length,triangles*3)
  assert(indices.every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length/5))
}

const out='local/test-output/ground-a'
mkdirSync(out,{recursive:true})
const server=await createServer({configFile:false,appType:'custom',cacheDir:'local/temp/ground-a/vite',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,exclude:['three']}})
let browser
try{
  server.middlewares.use('/plants',(_,res)=>{
    res.setHeader('Content-Type','text/html');res.end('<link rel="icon" href="data:,"><body style="margin:0">')
  })
  await server.listen()
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(server.resolvedUrls.local[0]+'plants')
  const stats=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {kit}=await import('/src/shared/utils/draw.js')
    const {garden}=await import('/src/world/vegetation/garden.js')
    const {groundcover}=await import('/src/world/vegetation/groundcover.js')
    const {wet,water,fields,contains,bounds,mudanTurn,hong,mixPoint}=await import('/src/world/map/layout.js')
    const scene=new T.Scene(),k=kit(scene),trees=garden(k)
    // A known strip across the avenue lawn tests both roots and overhanging tips.
    const strip=k.mesh(new T.PlaneGeometry(1.6,14).rotateX(-Math.PI/2),new T.MeshLambertMaterial(),14,0,-99,false)
    strip.name='Footways_probe';k.finish()
    const update=groundcover(scene,trees),pos=new T.Vector3(10,0,-96),state={pos,quality:2,season:0,wind:.7}
    const meshes=['Understory ferns','Understory broadleaf','Meadow clumps','Verge flowers','Tiered flowers'].map(n=>scene.getObjectByName(n))
    const [fern,broad,,flowers,clusters]=meshes,tufts=scene.getObjectByName('Campus grass').geometry
    const matrix=new T.Matrix4(),v=new T.Vector3(),require=(condition,label)=>{if(!condition)throw Error(label)}
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),camera=new T.PerspectiveCamera(55,1,.025,60)
    document.body.append(renderer.domElement)
    scene.background=new T.Color(0xcbe0ec);scene.add(new T.HemisphereLight(0xffffff,0xdec8ac,2.1))
    const sun=new T.DirectionalLight(0xffefda,2);sun.position.set(-4,8,-2);scene.add(sun)
    const versions=()=>meshes.map(m=>m.instanceMatrix.version).join(',')
    let vertices=0,peak=0
    function inspect(){
      update(1,.016,state)
      let triangles=0
      for(const mesh of meshes){
        const p=mesh.geometry.attributes.position
        require(mesh.count<=mesh.instanceMatrix.count&&mesh.material.map===fern.material.map,'Instance/atlas budget')
        triangles+=mesh.count*mesh.geometry.index.count/3
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,matrix)
          for(let j=0;j<p.count;j++){
            v.fromBufferAttribute(p,j).applyMatrix4(matrix);vertices++
            require(!wet(v.x,v.z)&&Number.isFinite(v.y),mesh.name+' on water')
            require(Math.abs(v.x-14)>.8||Math.abs(v.z+99)>7,mesh.name+' on paving')
          }
        }
      }
      peak=Math.max(peak,triangles)
      require(triangles<41000&&tufts.instanceCount<=30000,'Triangle/grass budget')
    }
    inspect()
    const counts=meshes.map(m=>m.count)
    require(counts.every(n=>n>0),'Missing avenue layer '+counts)
    const budget=meshes.reduce((total,m)=>total+m.geometry.index.count/3*m.instanceMatrix.count,0)
    require(budget<41000,'Combined mesh capacity exceeds budget')
    const tier=flowers.geometry.attributes.tier.array
    require(tier.filter(x=>x===1).length===48&&tier.filter(x=>x===2).length===48&&tier.filter(x=>x===3).length===27,
      'Expected three blooms with two whorls and a pollen dome each')
    const stems=Array.from({length:flowers.count},(_,i)=>{
      flowers.getMatrixAt(i,matrix);return new T.Vector3().setFromMatrixPosition(matrix)
    })
    const grouped=stems.filter(p=>stems.some(q=>p!==q&&p.distanceTo(q)<.4)).length
    require(grouped>=stems.length*.6,'Flower border has reverted to isolated stems')
    require(clusters.geometry.index.count===642*3&&clusters.geometry.index.array.every(n=>n<499),'Cluster topology')
    const clusterSpring=clusters.instanceMatrix.array.slice(0,clusters.count*16)
    const spring=flowers.instanceMatrix.array.slice(),initial=versions(),dry=broad.material.color.r
    state.weather=7;state.rain=.9;update(2,.016,state)
    require(broad.material.color.r<dry&&versions()===initial,'Rain should shade without scattering')
    state.weather=0;state.rain=0;update(3,60,state)
    require(broad.material.color.r===dry,'Drying')
    const blooms=[]
    for(let season=0;season<4;season++){state.season=season;inspect();blooms.push(flowers.count)}
    require(blooms[0]>blooms[2]&&blooms[1]>blooms[3],'Seasonal bloom '+blooms)
    require(clusters.count<counts[4],'Winter flower clusters not thinned')
    const court=fields.find(f=>f.kind==='basketball'),center=bounds(court.ring)
    pos.set(center.x,0,center.z);inspect()
    for(const mesh of meshes)for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix)
      require(!contains(court.ring,v.x,v.z),'Plant on court')
    }
    for(const [x,z] of water[0].ring.filter((_,i)=>i%25===0).slice(0,6)){pos.set(x,0,z);inspect()}
    // Independently project the actual indexed paving, including its curved
    // returns and the rotated tower landing. Check full plant radii at max wind.
    const paving={},closest=new T.Vector3(),tuft=tufts.attributes.tuft
    const layers=[...meshes,...['Fallen leaves','Root gravel','Root soil'].map(n=>scene.getObjectByName(n))]
    state.season=0;state.wind=1
    for(const name of ['Mudan_BrickWalk','Hongqiao_TowerLanding','Deyue_BankWalk','East_Jinghu_Granite','West_Jinghu_Granite']){
      const surface=scene.getObjectByName(name),triangles=[]
      require(surface?.isMesh,'Missing '+name);surface.updateMatrixWorld(true)
      const {index,attributes:{position}}=surface.geometry
      const point=i=>new T.Vector3().fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(surface.matrixWorld).setY(0)
      for(let i=0;i<(index?.count??position.count);i+=3){
        const tri=new T.Triangle(point(i),point(i+1),point(i+2))
        if(tri.getArea()>1e-6)triangles.push(tri)
      }
      require(triangles.length>0,'Empty '+name)
      const samples=[0,.25,.5,.75,.99].map(f=>triangles[Math.floor(f*triangles.length)].getMidpoint(new T.Vector3()))
      if(name==='Mudan_BrickWalk')for(const t of [0,.35,.7,1]){
        const [x,z]=mixPoint(mudanTurn,hong.points[0],t);samples.push(new T.Vector3(x,0,z))
      }
      let tested=0,hits=0
      function verify(x,z,r){
        v.set(x,0,z);tested++
        if(triangles.some(tri=>tri.closestPointToPoint(v,closest).distanceToSquared(v)<=r*r))hits++
      }
      for(const quality of [0,1,2,3])for(const sample of samples){
        pos.copy(sample);state.quality=quality;update(2,.016,state)
        for(let i=0;i<tufts.instanceCount;i++)verify(tuft.getX(i),tuft.getZ(i),Math.abs(tuft.getW(i))*3.2)
        for(const mesh of layers)for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,matrix)
          const size=mesh.geometry.userData.radius,extent=size?size+.05:mesh.name==='Root soil'?.5:1
          const e=matrix.elements
          verify(e[12],e[14],extent*Math.hypot(e[0],e[2]))
        }
      }
      require(tested>0&&hits===0,`${name} ${hits}/${tested} groundcover overlaps`)
      paving[name]={tested,hits}
    }
    state.quality=2;state.wind=.7
    pos.set(10,0,-96);state.season=0;inspect()
    require(spring.slice(0,counts[3]*16).every((n,i)=>n===flowers.instanceMatrix.array[i]),'Flower positions drifted')
    require(clusterSpring.every((n,i)=>n===clusters.instanceMatrix.array[i]),'Cluster positions drifted')
    const start=performance.now()
    for(let i=0;i<32;i++){pos.z=i%2?-96:-104;update(4+i/60,.016,state)}
    const tileMs=(performance.now()-start)/32
    const old=versions(),buffer=tufts.attributes.tuft.version
    for(let i=0;i<120;i++)update(5+i/60,.016,state)
    require(old===versions()&&buffer===tufts.attributes.tuft.version,'Unnecessary buffer uploads')
    for(const key of ['inside','aerial','swim','boat','deck','lookout']){
      state[key]=true;update(4,.016,state);require(meshes.every(m=>!m.visible),'Visible in '+key);state[key]=false
    }
    window.capture=(tiered=false)=>{
      state.quality=innerWidth<500?1:2;update(5,.016,state)
      renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
      flowers.getMatrixAt(0,matrix);v.setFromMatrixPosition(matrix);v.y+=.22
      camera.position.copy(v).add(new T.Vector3(1.8,.71,1.1));camera.lookAt(v)
      if(tiered){
        require(clusters.count>=2,'No cluster pair')
        clusters.getMatrixAt(0,matrix);v.setFromMatrixPosition(matrix);v.y+=.24
        camera.position.copy(v).add(new T.Vector3(.82,.34,.75));camera.lookAt(v)
      }
      const ctx=document.createElement('canvas').getContext('2d')
      function pixels(){
        renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0,300,150)
        return new Uint32Array(ctx.getImageData(0,0,300,150).data.buffer)
      }
      const subject=tiered?clusters:flowers
      subject.visible=false;const without=pixels();subject.visible=true;const withPlants=pixels()
      const changed=withPlants.reduce((n,p,i)=>n+(p!==without[i]),0)
      require(changed>20&&new Set(withPlants).size>300,'Flowers missing from rendered canvas')
      return changed
    }
    // Same world-space camera across revisions, independent of scatter order.
    window.border=(close)=>{
      pos.set(10,0,-96);state.quality=innerWidth<500?1:2;update(5,.016,state)
      renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
      if(close){
        camera.position.set(9.48,.68,-94.94);camera.lookAt(8.71,.21,-95.38)
      }else{
        camera.position.set(10.75,.93,-93.75);camera.lookAt(8.54,.22,-95.37)
      }
      renderer.render(scene,camera)
    }
    window.bank=()=>{
      pos.set(mudanTurn[0],0,mudanTurn[1]);state.quality=3;update(7,.016,state)
      renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
      camera.position.set(pos.x-4,1.5,pos.z+6);camera.lookAt(hong.points[0][0],.4,hong.points[0][1])
      renderer.render(scene,camera)
    }
    return {counts,grouped,blooms,budget,peak,vertices,tileMs,paving}
  })
  const pixels=[]
  for(const [width,height] of [[960,540],[390,844]]){
    await page.setViewportSize({width,height});pixels.push(await page.evaluate(()=>window.capture()))
    await page.screenshot({path:`${out}/flowers-${width}.jpg`,quality:92})
    pixels.push(await page.evaluate(()=>window.capture(true)))
    await page.screenshot({path:`${out}/clusters-${width}.jpg`,quality:92})
    for(const view of ['border','detail']){
      await page.evaluate(close=>window.border(close),view==='detail')
      await page.screenshot({path:`${out}/${view}-${width}.png`})
    }
  }
  await page.setViewportSize({width:1088,height:612});await page.evaluate(()=>window.bank())
  await page.screenshot({path:`${out}/hongqiao-bank.jpg`,quality:92})
  // Optional visual report uses real pre-change captures only. Normal test
  // runs need neither local reference files nor the original model pack.
  if(process.argv.includes('--compare')){
    const report=await browser.newPage()
    for(const [view,width] of [['border',960],['detail',960],['detail',390]]){
      const panels=['before-mass/',''].map((folder,i)=>{
        const bytes=readFileSync(`${out}/${folder}${view}-${width}.png`)
        return `<figure><figcaption>${i?'調整後':'調整前'}</figcaption><img src="data:image/png;base64,${bytes.toString('base64')}"></figure>`
      })
      await report.setContent(`<style>
        body,figure{margin:0}main{display:flex;flex-direction:${width===390?'row':'column'};gap:4px;width:max-content;background:#fff}
        img{display:block}figcaption{font:600 18px/38px 'Microsoft JhengHei',sans-serif;padding-left:14px;background:#193b34;color:white}
        </style><main>${panels.join('')}</main>`)
      await report.locator('main').screenshot({path:`${out}/compare-${view}-${width}.png`})
    }
    await report.close()
  }
  assert.deepEqual(errors,[]);console.log({...stats,pixels})
}finally{await browser?.close();await server.close()}
