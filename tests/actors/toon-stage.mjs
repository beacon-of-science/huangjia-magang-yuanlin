import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'

const dir='local/renders/toon/stage'
mkdirSync(dir,{recursive:true})
// Match small textured regions by normalized cross correlation. Ignore global
// shifts in illumination. Only the two pupils are used to register the crops.
function registerFace(female){
  function luminance(path){
    const {data,width}=PNG.sync.read(readFileSync(path))
    const at=i=>.299*data[i]+.587*data[i+1]+.114*data[i+2]
    return (x,y)=>{
      const i=4*(Math.floor(y)*width+Math.floor(x)),u=x%1,v=y%1
      return (1-v)*((1-u)*at(i)+u*at(i+4))+v*((1-u)*at(i+4*width)+u*at(i+4*width+4))
    }
  }
  const ref=luminance('art/characters/references/TOON.png'),shot=luminance(`local/renders/toon/head-${female?'female':'male'}.png`)
  const x0=female?475:477,y0=female?707:232,ry=female?373:332
  function match(x,y,r=9){
    const points=[]
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)points.push([i*1.25,j*1.25,ref(x+i,y+j)])
    const mean=points.reduce((s,p)=>s+p[2],0)/points.length
    let rms=0
    for(const p of points){p[2]-=mean;rms+=p[2]**2}
    let best={score:-1}
    function search(cx,cy,d,step){
      for(let u=-d;u<=d;u+=step)for(let v=-d;v<=d;v+=step){
        let sum=0,sq=0,prod=0
        for(const [dx,dy,q] of points){const b=shot(cx+u+dx,cy+v+dy);sum+=b;sq+=b*b;prod+=b*q}
        const score=prod/Math.sqrt(rms*(sq-sum*sum/points.length))
        if(score>best.score)best={score,x:cx+u,y:cy+v,refX:x,refY:y}
      }
    }
    search(322+1.25*(x-x0),ry+1.25*(y-y0),10,1);search(best.x,best.y,1,.125)
    return best
  }
  const left=match(female?434:437,y0,11),right=match(female?516:518,y0,11)
  const scale=(right.x-left.x)/(right.refX-left.refX)
  assert(left.score>.90&&right.score>.90&&scale>1.15&&scale<1.36)
  const ex=left.x+(x0-left.refX)*scale,ey=(left.y+right.y)/2
  const other=female?[match(475,753),match(445,785),match(505,785)]:[match(477,280),match(447,313),match(509,313)]
  for(const p of other){
    p.errorInReferencePixels=Math.hypot((p.x-ex)/scale-(p.refX-x0),(p.y-ey)/scale-(p.refY-y0))
  }
  return {template:female?'B':'A',scale,ex,ey,left,right,nose:other[0],leftLip:other[1],rightLip:other[2]}
}
const probe={name:'portrait-check',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/core/main.js'))return code.replace('renderer.setAnimationLoop(frame)',`
    window.stage={renderer,scene,hero,state,T,camera,sky,shadows,plants,travel,frame,gender,lookData,applyLook,openStop,garage,car,ride,gaitPhase,changeMode,keys}
    document.body.classList.add('playing');load.hidden=true`)
}}
const server=await createServer({configFile:false,cacheDir:'node_modules/.vite-toon-stage',plugins:[probe],server:{host:'127.0.0.1',port:0,watch:null,hmr:false,forwardConsole:false},logLevel:'error'})
let browser
try{
  await server.listen();browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
  await page.goto(server.resolvedUrls.local[0]+'#guard');await page.waitForFunction(()=>!!window.stage,null,{timeout:90000})
  await page.evaluate(async()=>{
    const {state:s,renderer:r,scene,hero,camera:c,travel,sky,plants,shadows,gender,T,lookData,ride,garage,gaitPhase}=stage
    Object.assign(s,{hour:15.45,quality:2,night:0,rain:0,weather:0,timeScale:0,syncClock:false})
    travel({x:60,z:-239,yaw:0});r.setSize(1280,800,false);r.setPixelRatio(1)
    const pos=s.pos;hero.root.visible=true
    const base=new T.Vector3(),focus=new T.Vector3()
    window.draw=({female,view,activity})=>{
      gender(female);Object.assign(lookData,{layer:0,lower:0,access:2,hair:0,outer:activity.startsWith('coat')?4:0,bag:activity.startsWith('coat')?4:0})
      const bike=activity==='bike'||activity==='coat-bike',electric=activity==='scooter',run=activity==='coat-run'
      ride.hide();s.mode=bike?'bike':electric?'scooter':'walk';s.bike=bike;hero.root.rotation.y=.15
      hero.avatar.reset();s.speed=run?5.175:bike||electric?5.865:0
      const t=6.21
      for(let j=0;j<18;j++){
        const time=t+j/60,u=time*4.9
        hero.animate(time,bike?u:gaitPhase(j*s.speed/60,s.speed),s.speed,bike,0,false,false,false,null,electric?null:{forward:1})
        if(electric)ride.update('scooter',time,s.speed,j*.07,0,0,false,{throttle:1})
        sky(time,pos,0,s,0);plants(time,1/60,s);shadows.update(time,c)
      }
      hero.root.updateMatrixWorld(true)
      const y=female?1.516:1.61,close=activity==='portrait'
      focus.copy(pos);focus.y+=close?y-.026:.91
      const dist=close?1.7:3.91
      c.position.set(dist*Math.sin(view-.15),close?y-focus.y+pos.y:.38,-dist*Math.cos(view-.15)).add(focus)
      c.lookAt(focus);c.fov=close?16.2:35;c.aspect=1.6;c.updateProjectionMatrix()
      r.render(scene,c)
      return r.domElement.toDataURL('image/png').split(',')[1]
    }
  })
  for(const female of [false,true])for(const [activity,view] of [['portrait',0],['portrait',Math.PI/4],['portrait',Math.PI/2],['body',.48],['bike',1.26],['scooter',1.39],['coat-run',.75],['coat-bike',-1.23]]){
    const data=Buffer.from(await page.evaluate(p=>draw(p),{female,activity,view}),'base64')
    const name=`${female?'B':'A'}-${activity}-${Math.round(view*180/Math.PI)}.png`
    assert(new Set(PNG.sync.read(data).data).size>90);writeFileSync(`${dir}/${name}`,data)
  }
  const sources=['art/characters/references/TOON.png','local/renders/toon/head-male.png','local/renders/toon/head-female.png'].map(path=>'data:image/png;base64,'+readFileSync(path).toString('base64'))
  const alignment=[registerFace(false),registerFace(true)]
  writeFileSync(`${dir}/alignment.json`,JSON.stringify(alignment,null,2))
  const shots=await page.evaluate(async ({files,alignment})=>{
    const images=await Promise.all(files.map(async src=>{const i=new Image();i.src=src;await i.decode();return i}))
    function sheet(frontal){
      const canvas=document.createElement('canvas');canvas.width=frontal?1240:2120;canvas.height=frontal?1374:894
      const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.fillStyle='#fff4e9';ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.fillStyle='#163e3c';ctx.font='600 28px Microsoft YaHei';ctx.textAlign='center'
      ctx.fillText('03 / TOON   ·   參考原圖',canvas.width*.25,45);ctx.fillText('Three.js   ·   模型渲染',canvas.width*.75,45)
      for(let n=0;n<2;n++){
        const top=frontal?64+655*n:64+415*n
        const refs=n?[[475,707],[863,707],[1269,707]]:[[477,232],[866,232],[1265,232]]
        for(let i=0;i<(frontal?1:3);i++){
          const [x,y]=refs[i],width=frontal?600:348,h=frontal?644:402
          // One uniform scale per template. Anchor on pupil centre height.
          const refW=frontal?380:394,refH=refW*h/width,{scale,ey}=alignment[n],dx=i*350+8
          const above=frontal?.468:.416
          ctx.drawImage(images[0],x-refW/2,y-refH*above,refW,refH,dx,top,width,h)
          const ex=i*640+alignment[n].ex
          const sy=ey-refH*above*scale,fh=refH*scale,fw=refW*scale
          ctx.drawImage(images[n+1],ex-fw/2,sy,fw,fh,dx+canvas.width/2,top,width,h)
        }
      }
      ctx.fillStyle='#d7bba0';ctx.fillRect(canvas.width/2-1,65,2,canvas.height-85)
      return canvas.toDataURL().split(',')[1]
    }
    return [sheet(true),sheet(false)]
  },{files:sources,alignment})
  for(const [i,id] of ['front','angles'].entries())writeFileSync(`${dir}/compare-${id}.png`,Buffer.from(shots[i],'base64'))
  assert.deepEqual(errors,[]);console.log('Campus portraits, full body, riding, coats and source comparisons saved')
}finally{await browser?.close();await server.close()}
