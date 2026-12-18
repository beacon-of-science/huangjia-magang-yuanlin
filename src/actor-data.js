// Keep the editable GLBs uncompressed. Only the single-file distribution uses gzip.
export async function actorBytes(url){
  if(url.protocol==='file:'&&typeof process!=='undefined'){
    const b=await process.getBuiltinModule('node:fs').promises.readFile(url)
    return b.byteLength===b.buffer.byteLength?b.buffer:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
  }
  if(url.protocol==='data:'&&url.href.startsWith('data:application/gzip;base64,')&&Uint8Array.fromBase64){
    const packed=Uint8Array.fromBase64(url.href.slice(url.href.indexOf(',')+1))
    return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }
  const data=await fetch(url)
  if(!data.ok)throw Error('Actor asset unavailable')
  if(!url.href.startsWith('data:application/gzip'))return data.arrayBuffer()
  return new Response(data.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
