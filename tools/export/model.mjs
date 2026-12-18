import {mkdirSync} from 'node:fs'
import {build} from 'vite'
import {chromium} from 'playwright'
mkdirSync('local/exports/campus',{recursive:true})
const result=await build({configFile:false,build:{write:false,lib:{entry:'tools/export/scene-export.js',formats:['iife'],name:'Model'},minify:false}})
const js=(Array.isArray(result)?result[0]:result).output.find(o=>o.type==='chunk')
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  await page.addScriptTag({content:js.code})
  for(const [action,file] of [['rooms','Chunfeng-Rooms.glb'],['rider','Rider.glb'],['save','Shunde-Campus.glb']]){
    if(process.argv.includes('--rooms')&&action!=='rooms')continue
    const [download,report]=await Promise.all([
      page.waitForEvent('download',{timeout:90000}),
      page.evaluate(key=>Model[key](),action)
    ])
    await download.saveAs('local/exports/campus/'+file)
    console.log(file,report)
  }
}finally{await browser.close()}
