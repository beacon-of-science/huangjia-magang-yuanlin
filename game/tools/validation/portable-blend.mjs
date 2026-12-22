import {win32} from 'node:path'
import {zstdDecompressSync} from 'node:zlib'

// Work on decoded copies only. The shipped Blender 5.3 files use 32-byte
// block headers and retain a second path inside each packed image record.
export function blendData(bytes){
  if(bytes.toString('ascii',0,7)==='BLENDER')return Buffer.from(bytes)
  return zstdDecompressSync(bytes,{maxOutputLength:256*1024*1024})
}

export function clearEditorPaths(data){
  if(data.toString('ascii',0,17)!=='BLENDER17-01v0503')throw Error('Unsupported Blender layout')
  let changes=0
  for(let pos=17;pos+32<=data.length;){
    const code=data.toString('ascii',pos,pos+4),type=data.readUInt32LE(pos+4)
    const size=data.readUInt32LE(pos+16),next=pos+32+size
    if(code==='ENDB'&&next===data.length)return changes
    if(next>data.length)throw Error('Invalid Blender block length')
    if(code==='DATA'&&data.readUInt32LE(pos+24)===1){
      const packed=type===238&&size===1056
      const browser=type===854&&size===2280
      if(packed||browser){
        const start=pos+(packed?64:128),end=data.indexOf(0,start)
        if(end<start||end>=start+1024)throw Error('Invalid Blender path field')
        const original=data.toString('utf8',start,end)
        if(!original.startsWith('//')&&win32.isAbsolute(original)){
          let replacement=''
          if(packed){
            // Only reuse the adjoining Image's relative path to the same texture.
            const offset=start-1424,terminator=data.indexOf(0,offset)
            if(offset<0||terminator<offset||terminator>=offset+1024)throw Error('Missing image path')
            replacement=data.toString('utf8',offset,terminator)
            if(!replacement.startsWith('//..')||win32.basename(replacement)!==win32.basename(original)||
                Buffer.byteLength(replacement)>end-start)throw Error('Cannot match packed image to its relative path')
          }
          data.fill(0,start,end)
          data.write(replacement,start,'utf8')
          changes++
        }
      }
    }
    pos=next
  }
  throw Error('Missing Blender end block')
}
