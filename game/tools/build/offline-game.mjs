import {createHash} from 'node:crypto'
import {lstatSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync,gzipSync} from 'node:zlib'

export const root=fileURLToPath(new URL('../../',import.meta.url))
export const repoRoot=fileURLToPath(new URL('../../../',import.meta.url))
export const gameName='MGCollege.html', archiveName='MGCollege.zip'
export const htmlLimit=100_000_000
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex')
const compressed=['hero-toon','herd','felines']
export const modelPaths={
  ...Object.fromEntries(compressed.map(name=>[name,`src/actors/assets/${name}.glb`])),
  'residence-night':'src/world/interiors/residence-night.glb'
}
const libraries=['three','lucide','ngraph.graph','ngraph.path','ngraph.events','cannon-es']
const modelBytes=name=>readFileSync(join(root,modelPaths[name]))

export function assertOutputDirectory(dir){
  const stat=lstatSync(join(root,dir),{throwIfNoEntry:false})
  if(stat&&!stat.isDirectory())throw Error(`Refusing linked or non-directory output: ${dir}`)
}

export function licenseNotices(labelled=false){
  // The decoder bundled with Three's addons shares the MIT terms below.
  const decoder='fflate 0.8.3 (MIT)\nCopyright (c) 2023 Arjun Barrett\nhttps://github.com/101arrowz/fflate/blob/v0.8.3/LICENSE\n'
  return decoder+libraries.map(name=>{
    const text=readFileSync(join(root,'node_modules',name,'LICENSE'),'utf8').replace(/\r+\n/g,'\n')
    if(!text.trim())throw Error('Empty license for '+name)
    return labelled?`\n${name}\n${text}`:text
  }).join('\n')
}

export function compressModels(source){
  let html=source.toString().replace(/\r+\n/g,'\n')
  // Only actorBytes() consumers decode gzip. GLTFLoader reads the night window directly.
  for(const name of compressed){
    const bytes=modelBytes(name),raw='data:model/gltf-binary;base64,'+bytes.toString('base64')
    if(!html.includes(raw))throw Error(`GLB not embedded: ${name}`)
    html=html.replace(raw,'data:application/gzip;base64,'+gzipSync(bytes,{level:9}).toString('base64'))
  }
  return html
}

export function validateOfflineHtml(bytes){
  if(!bytes.length||bytes.length>=htmlLimit)throw Error(`Expected an HTML file under ${htmlLimit} bytes, got ${bytes.length}`)
  const html=bytes.toString('utf8'),models={},pending=new Map()
  for(const name of Object.keys(modelPaths)){
    const src=modelBytes(name)
    if(src.length<20||src.toString('ascii',0,4)!=='glTF'||src.readUInt32LE(4)!==2||src.readUInt32LE(8)!==src.length){
      throw Error(`Invalid source GLB: ${name}`)
    }
    models[name]=sha256(src)
    pending.set(models[name],name)
  }
  if(pending.size!==4)throw Error('Expected four distinct source models')
  for(const [,type,payload] of html.matchAll(/data:(application\/gzip|model\/gltf-binary);base64,([\w+/=]+)/g)){
    const data=Buffer.from(payload,'base64'),gzip=type==='application/gzip'
    const hash=sha256(gzip?gunzipSync(data,{maxOutputLength:htmlLimit}):data)
    const name=pending.get(hash)
    if(!name||compressed.includes(name)!==gzip)throw Error(`Unknown, duplicate or wrongly encoded embedded model: ${hash}`)
    pending.delete(hash)
  }
  if(pending.size)throw Error(`Missing embedded models: ${[...pending.values()].join(', ')}`)
  if(!html.includes(licenseNotices()))throw Error('Missing runtime license notices')
  return {bytes:bytes.length,sha256:sha256(bytes),models}
}
