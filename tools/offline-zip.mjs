import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {buffer} from 'node:stream/consumers'
import {unzipSync} from 'three/addons/libs/fflate.module.js'
import {gameName,htmlLimit,sha256} from './offline-game.mjs'

// The locked Playwright bundle supplies the writer. Use the synchronous
// reader shipped with Three so the repo checker can compare Buffers directly.
export async function createGameZip(files){
  const {yazl}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
  const zip=new yazl.ZipFile()
  const bytes=buffer(zip.outputStream)
  // A fixed DOS timestamp avoids changing the download on an identical rebuild.
  const options={mtime:new Date(2000,0,1),forceDosTimestamp:true,compressionLevel:9}
  for(const [name,data] of files)zip.addBuffer(data,name,options)
  zip.end()
  return bytes
}

function unpack(path,expected){
  const seen=new Set(),archive=readFileSync(path)
  if(archive.length<22)throw Error('Truncated ZIP archive')
  let gameSize
  const files=unzipSync(archive,{filter({name,originalSize}){
    if(seen.has(name))throw Error(`Duplicate ZIP entry: ${name}`)
    seen.add(name)
    if(expected){
      if(!expected.has(name)||originalSize!==expected.get(name).length)throw Error(`Unexpected ZIP entry or size: ${name}`)
    }else if(name!==gameName){
      if(/\.html?$/i.test(name))throw Error(`Unexpected game HTML in ZIP: ${name}`)
      return false
    }
    if(!originalSize||originalSize>=htmlLimit)throw Error(`Invalid ZIP member size: ${name}`)
    if(name===gameName)gameSize=originalSize
    return true
  }})
  if(!seen.has(gameName))throw Error(`Missing ${gameName} in ZIP`)
  if(files[gameName].length!==gameSize)throw Error(`Incorrect extracted size for ${gameName}`)
  if(expected)for(const [name,src] of expected){
    if(!seen.has(name)||sha256(files[name])!==sha256(src))throw Error(`ZIP verification failed: ${name}`)
  }
  return Buffer.from(files[gameName])
}

export function readGameFromZip(path){return unpack(path)}
export function verifyGameZip(path,files){return unpack(path,files)}
