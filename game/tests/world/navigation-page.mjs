import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {compressModels} from '../../tools/build/offline-game.mjs'
import {pressHud} from '../presentation/hud-helper.mjs'
import {tower,culture,clinicDoor,towerWalk,towerWalkLength,gateway,screenWall} from '../../src/world/map/layout.js'

export const navigationOutput='local/test-output/phase2/navigation'
export const legacySurvey=process.argv.includes('--legacy-survey')
export const fromSource=process.argv.includes('--source')
mkdirSync(navigationOutput,{recursive:true})

// Build once per suite. Playwright serves the single page without a server or files on disk.
export async function navigationPage({probe,offline}={}){
  if(offline&&!fromSource)return async()=>pathToFileURL(offline).href
  const {output}=await build({configFile:false,logLevel:'error',cacheDir:`${navigationOutput}/vite`,
    plugins:[probe,viteSingleFile()],build:{write:false,emptyOutDir:false,outDir:navigationOutput}})
  const html=compressModels(output.find(f=>f.fileName==='index.html').source)
  const url='https://campus.test/'
  return async page=>{
    await page.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:html}):r.abort())
    return url
  }
}

export function surveyDistances(){
  const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v).toFixed(1)
  assert.equal(distance([gateway.x,gateway.z],[screenWall.x,screenWall.z]),'58.4')
  assert.equal(distance(tower,culture),'45.5')
  assert.equal(distance(culture,clinicDoor),'77.8')
  assert.equal(distance(tower,clinicDoor),'122.2')
  assert.equal(towerWalkLength.toFixed(1),'115.1')
  assert.equal(towerWalk.length-1,9)
}

export async function checkOverview(page,mobile){
  const click=pressHud(page,mobile)
  await click('#open3D')
  await page.waitForSelector('#ov-stage .ov-pin:visible')
  await click('#ov-search');await page.fill('#ov-query','图书馆')
  await page.locator('#ov-results button').first().click()
  assert.match(await page.innerText('#ov-title'),/图书馆/)
  await click('#ov-close');await page.waitForSelector('#ov-stage',{state:'hidden'})
}
