import assert from 'node:assert/strict'

// Join reviewed source metadata to measured values only after the file hashes match.
export function reviewedSource(register,relative,hash){
  const item=register.assets[hash]
  assert(item?.binaryFBX===true&&item.review==='confirmed'&&Array.isArray(item.paths)&&item.paths.includes(relative),'Review the source register: '+relative)
  for(const key of ['name','character','settings','url','acquired']){
    assert(typeof item[key]==='string'&&item[key].trim(),'Missing '+key+' for '+relative)
  }
  const url=new URL(item.url)
  assert(url.protocol==='https:'&&['mixamo.com','www.mixamo.com'].includes(url.host)&&!url.username&&!url.password&&!url.search,'Use a public Mixamo URL')
  assert(/^\d{4}-\d{2}-\d{2}$/.test(item.acquired)&&new Date(item.acquired).toISOString().startsWith(item.acquired),'Invalid acquisition date')
  return {name:item.name,character:item.character,url:item.url,acquired:item.acquired,settings:item.settings,sha256:hash}
}

export function clipInventory(name,extras,record,duration,source,reference){
  assert.equal(record.clip,name)
  assert.notEqual(extras.sourceSha256,extras.referenceSha256,'Calibration file used as an animation')
  for(const key of ['origin','sourceSha256','referenceSha256','targetSha256'])assert.equal(record[key],extras[key],name+' '+key)
  if(!extras.origin.startsWith('NON-MIXAMO')){
    assert(source&&reference,'Missing source registration')
    assert.equal(source.character,reference.character,'Use one source skeleton')
    assert.equal(source.sha256,extras.sourceSha256)
    assert.equal(reference.sha256,extras.referenceSha256)
  }
  const {fps,sourceFrames,originalTravel}=record
  assert(Array.isArray(sourceFrames)&&sourceFrames.length===2&&sourceFrames.every(Number.isFinite))
  assert(Number.isFinite(fps)&&fps>0&&duration>0&&Math.abs((sourceFrames[1]-sourceFrames[0])/fps-duration)<1e-5,'Inconsistent FBX timebase')
  assert(Number.isFinite(record.duration)&&Math.abs(record.duration-duration)<1e-5&&Math.abs(record.keys-1-record.duration*30)<=.50001,'Stale bake duration')
  assert(Array.isArray(originalTravel)&&originalTravel.length===3&&originalTravel.every(Number.isFinite))
  return {name,origin:extras.origin,source:source??{sha256:extras.sourceSha256},reference:reference??{sha256:extras.referenceSha256},
    sourceFrames,fps,duration:record.duration,loop:record.loop??true,rootMotion:'in-place',originalTravelMeters:originalTravel,clipSha256:record.sha256}
}
