import {chromium} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const quick=process.argv.includes('--sculpt'),out=quick?'local/test-output':'local/renders/sculpt'
mkdirSync(out,{recursive:true})
const old=process.env.BEFORE_GLB||'../local/test-output/sculpt-original/src/hero-toon.glb'
const files={after:quick?'local/test-output/sculpt-head.glb':'src/actors/assets/hero-toon.glb',before:old}
const hashes=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,createHash('sha256').update(readFileSync(v)).digest('hex')]))
assert.notEqual(hashes.before,hashes.after)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',r=>{
    const url=new URL(r.request().url()),file=url.pathname.slice(1)
    if(url.origin!=='https://sculpt.test')return r.abort()
    if(!file)return r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,">'})
    if(files[file])return r.fulfill({path:files[file],contentType:'model/gltf-binary'})
    if(!/^(node_modules\/three|src|art\/references\/characters)\/[\w./-]+\.(js|webp|png)$/.test(file))return r.abort()
    return r.fulfill({path:file})
  })
  await page.goto('https://sculpt.test/')
  await page.addScriptTag({type:'importmap',content:JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js','three/addons/':'/node_modules/three/examples/jsm/'}})})
  await page.evaluate(async quick=>{
    const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
    const loader=new GLTFLoader(),scene=new T.Scene(),models={}
    const camera=new T.OrthographicCamera(-.18,.18,.18,-.18,.05,10)
    const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    render.setSize(420,420);camera.position.z=-2;camera.lookAt(0,0,0)
    scene.background=new T.Color(0xf3ede6)
    const sun=new T.DirectionalLight(0xfff4ed,2.38),rim=new T.DirectionalLight(0xffeacd,2.4)
    sun.position.set(4,6,-6);rim.position.set(-3,3,4)
    scene.add(sun,rim,new T.HemisphereLight(0xffffff,0xffeae5,1.68))
    const board=new Image();board.src='/art/characters/references/TOON.png';await board.decode()
    for(const k of quick?['after']:['before','after']){
      const model=models[k]=(await loader.loadAsync('/'+k)).scene
      scene.add(model)
      model.traverse(o=>{
        if(!o.isSkinnedMesh)return
        o.userData.color=o.material
        const ink=/^(Gaze|Lids|Lips|Brow)/.test(o.name)
        o.userData.clay=new T.MeshStandardMaterial({color:ink?0xffffff:0xbcbaba,side:T.DoubleSide,vertexColors:ink})
        if(ink)o.userData.clay.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.21,.72,.07)));`)}
        o.userData.wire=new T.MeshBasicMaterial({color:0x355955,wireframe:true})
      })
    }
    const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')
    function draw(sex,angle,mode,k='after',style=0,frame=0,pitch=0){
      const f=sex==='F',full=mode==='body',model=models[k],hair=mode==='color'||full||mode==='movie'
      const parts=['Face','Neckline','Brow','Gaze','Lids','Lips','Student','Jeans','Arms','Soles','Sneakers','Cuff','Satchel','Zip','Bottle','Watch'].map(p=>p+sex)
      if(hair)parts.push(k==='before'?(f?'Hair10':'Hair00'):'Hair'+sex+'0'+(style+1))
      for(const m of Object.values(models))m.visible=m===model
      const h=full?.9:1.622+(f&&!quick?.0043:0)
      camera.position.y=h;camera.zoom=full?.19:mode==='movie'||mode==='color'?.86:1;camera.updateProjectionMatrix()
      model.rotation.set(pitch,angle*Math.PI/180,0,'YXZ')
      model.position.set(0,h,0).sub(new T.Vector3(0,h,0).applyQuaternion(model.quaternion))
      model.traverse(o=>{
        if(!o.isSkinnedMesh)return
        o.visible=parts.includes(o.name)
        if(!o.visible)return
        o.material=o.userData[mode]||o.userData.color
        if(o.morphTargetDictionary)for(const [name,i] of Object.entries(o.morphTargetDictionary)){
          o.morphTargetInfluences[i]=name==='Blink'?Math.max(0,1-Math.abs(frame-24)/5):name==='Smile'?Math.max(0,Math.sin((frame-66)/48*Math.PI))*Number(frame>66&&frame<114):0
        }
      })
      const jaw=model.getObjectByName('JawControl')
      if(jaw){jaw.userData.rest??=jaw.quaternion.clone();jaw.quaternion.copy(jaw.userData.rest);jaw.rotateX(-.13*Math.max(0,Math.sin((frame-36)/32*Math.PI))*Number(frame>36&&frame<68))}
      render.render(scene,camera);return render.domElement
    }
    window.image=(kind,frame=0)=>{
      const movie=kind==='movie',compare=kind==='compare',hair=kind==='hair',body=kind==='body'
      const angles=kind==='clay'?[0,45,90,-45,-90,180,0,0]:kind==='wire'?[0,45,90]:body?[0,45,90,180]:[0,45,90,-45,-90,180]
      const paired=!quick&&!compare&&!hair&&!movie
      const cols=movie?2:compare?3:angles.length,rows=movie?1:compare?6:paired?4:2
      sheet.width=cols*420;sheet.height=rows*(movie?420:450)
      ctx.fillStyle='#f3ede6';ctx.fillRect(0,0,sheet.width,sheet.height);ctx.fillStyle='#243d3a';ctx.font='bold 17px Arial'
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const sex=(movie?i:Math.floor(j*2/rows))?'F':'M',x=i*420,y=j*(movie?420:450)
        const k=compare&&i===1||paired&&j%2===0?'before':'after'
        const angle=movie?frame<120?360*frame/120:35*Math.sin((frame-120)*Math.PI/60):compare?j%3*45:hair?0:angles[i]
        if(compare&&i===0){
          const mid=sex==='F'?[475,885,1350]:[477,868,1280]
          ctx.drawImage(board,mid[j%3]-210,sex==='F'?504:26,420,420,x,y,420,420)
        }else ctx.drawImage(draw(sex,angle,hair||compare?'color':kind,k,hair?i:0,movie?Math.max(0,frame-120):0,i===6?.18:i===7?-.18:0),x,y)
        if(!movie)ctx.fillText(sex+'    '+(compare&&i===0?'TOON':hair?sex+'0'+(i+1):k+'    '+angle+' deg'+(i===6?'  up':i===7?'  down':'')),x+14,y+440)
      }
      const pixels=ctx.getImageData(0,0,sheet.width,sheet.height).data
      let dark=0;for(let i=0;i<pixels.length;i+=16)if(pixels[i]<170)dark++
      if(dark<1000)throw Error('Blank frame')
      return sheet.toDataURL('image/jpeg',.96).split(',')[1]
    }
  },quick)
  for(const kind of quick?['clay','color']:['clay','wire','compare','color','hair','body']){
    const data=await page.evaluate(k=>window.image(k),kind)
    writeFileSync(`${out}/${kind}.jpg`,Buffer.from(data,'base64'))
  }
  if(!quick&&!process.argv.includes('--stills')){
    const encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','-','-pix_fmt','yuv420p','-crf','17',out+'/turntable.mp4'],{stdio:['pipe','ignore','inherit']})
    const done=once(encoder,'exit')
    try{for(let n=0;n<240;n++){
      const data=await page.evaluate(n=>window.image('movie',n),n)
      if(!encoder.stdin.write(Buffer.from(data,'base64')))await once(encoder.stdin,'drain')
    }}finally{encoder.stdin.end();assert.equal((await done)[0],0)}
  }
  assert.deepEqual(errors,[]);writeFileSync(out+'/stage.json',JSON.stringify(hashes,null,2));console.log(hashes)
}finally{await browser.close()}
