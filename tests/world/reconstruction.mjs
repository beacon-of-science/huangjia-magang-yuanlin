import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../../tools/build/offline-game.mjs'
import {PNG} from 'pngjs'

// Reproject only the actual model. The frames below are named after the
// matching 720yun stations. No source image is drawn by the test harness.
const probe={name:'model-camera',enforce:'pre',transform(code,id){
  if(!id.endsWith('/src/core/main.js'))return
  return code.replace('openStop(firstStop)',`openStop(firstStop)
    window.still=(key,override)=>{
      if(key==='overhead'){
        sky(t,pos,0,{...state,aerial:true})
        const half=212,dh=half*innerHeight/innerWidth
        const view=new T.OrthographicCamera(-half,half,dh,-dh,.1,1500)
        view.position.set(30,770,-407);view.up.set(0,0,-1);view.lookAt(30,0,-407)
        renderer.render(scene,view)
      }else{
        openStop(key);sky(t,pos,0,state,state.yaw);state.first=true;follow(.1)
        if(override){
          const [x,y,z,u,h,v,fov]=override
          camera.position.set(x,y,z);camera.lookAt(u,h,v);camera.fov=fov;camera.updateProjectionMatrix()
        }
        renderer.render(scene,camera)
      }
      return canvas.toDataURL('image/png').split(',')[1]
    }`)
}}
const {output}=await build({configFile:false,plugins:[probe,viteSingleFile()],build:{write:false},logLevel:'error'})
const html=compressModels(output.find(f=>f.fileName==='index.html').source)
assert(!/panoSelect|openPano|panoramaView|www\.720yun\.com/.test(html))
const scenes=[['01','arena',[392,1.8,-36.65,436,11.4,-36.9,53]],['02','screen',[1.885,1.65,-36.8,1.885,2.76,-54.67,48]],
  ['03','flag',[3.42,1.75,-327,3.42,9.75,-382,49]],['04','chunhua',[60,1.7,-250,60,7.3,-280,51]],
  ['05','zijing',[2.88,1.7,-479,3,10,-435,58]],['06','deyueLake'],['07','lingyun'],['08','ruyi'],['09','chunlinGate'],['10','overhead'],
  ['05b','library',[2.52,1.7,-476,2.3,10.6,-518,52]],['06b','deyue',[235,1.68,-343.4,267,1.19,-350.9,51]],
  ['10b','hongqiao',[127,2.67,-355,158,5.4,-410,61]],['10c','mudan'],['10d','dragon'],['10e','westSteps'],['10f','eastSteps']]
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
mkdirSync('local/test-output/model',{recursive:true})
try{
  for(const [width,height] of [[1440,900],[390,844]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width===390,isMobile:width===390})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||m.text().includes('Stale Blender bake'))errors.push(m.text())})
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}))
    await page.goto('http://model.test/#walk');await page.locator('#load').waitFor({state:'hidden'})
    for(const [number,key,coords] of scenes){
      const image=Buffer.from(await page.evaluate(([key,view])=>window.still(key,view),[key,width===390?null:coords]),'base64')
      const {data}=PNG.sync.read(image),colors=new Set()
      for(let i=0;i<data.length;i+=284)colors.add(data.readUInt32BE(i))
      assert(colors.size>300,`Blank ${key} at ${width}`)
      writeFileSync(`local/test-output/model/${number}-${width}.png`,image)
    }
    console.log(`${width}: ${scenes.length} model frames with nonblank canvas`)
    await page.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
