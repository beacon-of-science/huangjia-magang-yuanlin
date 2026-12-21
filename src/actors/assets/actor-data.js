import {gunzipSync} from 'three/addons/libs/fflate.module.js'

// Decode in small groups on browsers without Uint8Array.fromBase64. Fetching a
// large data URL can create several full-size copies in a mobile web view.
function decodeModel(text){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text)
  const padding=text.endsWith('==')?2:text.endsWith('=')?1:0
  const bytes=new Uint8Array(text.length/4*3-padding)
  for(let start=0;start<text.length;start+=65536){
    const chunk=atob(text.slice(start,start+65536)),offset=start/4*3
    for(let j=0;j<chunk.length;j++)bytes[offset+j]=chunk.charCodeAt(j)
  }
  return bytes
}

// Keep the editable GLBs uncompressed. Only the single-file distribution uses gzip.
export async function actorBytes(url){
  if(url.protocol==='file:'&&typeof process!=='undefined'){
    const b=await process.getBuiltinModule('node:fs').promises.readFile(url)
    return b.byteLength===b.buffer.byteLength?b.buffer:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
  }
  const prefix='data:application/gzip;base64,'
  if(url.protocol==='data:'&&url.href.startsWith(prefix)){
    const packed=decodeModel(url.href.slice(prefix.length))
    return gunzipSync(packed).buffer
  }
  const data=await fetch(url)
  if(!data.ok)throw Error('Actor asset unavailable')
  return data.arrayBuffer()
}
