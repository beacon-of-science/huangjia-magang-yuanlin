import {mkdirSync} from 'node:fs'
import {build} from 'vite'
import {chromium} from 'playwright'
mkdirSync('../local/exports/campus',{recursive:true})
const result=await build({configFile:false,build:{write:false,lib:{entry:'tools/export/scene-export.js',formats:['es']},minify:false}})
const js=(Array.isArray(result)?result[0]:result).output.find(o=>o.type==='chunk')
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  // Avatar textures and GLBs need a valid import.meta.url even when the files are inlined.
  await page.evaluate(async code=>{
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    try{window.Model=await import(url)}finally{URL.revokeObjectURL(url)}
  },js.code)
  for(const [action,file] of [['rooms','Chunfeng-Rooms.glb'],['rider','Rider.glb'],['save','Shunde-Campus.glb']]){
    if(process.argv.includes('--rooms')&&action!=='rooms')continue
    const [download,report]=await Promise.all([
      page.waitForEvent('download',{timeout:90000}),
      page.evaluate(key=>Model[key](),action)
    ])
    await download.saveAs('../local/exports/campus/'+file)
    console.log(file,report)
  }
}finally{await browser.close()}
