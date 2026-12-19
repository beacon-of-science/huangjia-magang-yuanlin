import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {PNG} from 'pngjs'
import {Color,DataTexture,SRGBColorSpace,Triangle} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {matchSkinTone} from '../../src/actors/wardrobe/skin-tone.js'

const hash=data=>createHash('sha256').update(data).digest('hex')
const bytes=readFileSync('src/actors/assets/hero-toon.glb')
const offset=28+bytes.readUInt32LE(12)
const loader=new GLTFLoader().register(({json})=>({
  name:'PortraitPNG',
  async loadTexture(index){
    const image=json.images[json.textures[index].source],view=json.bufferViews[image.bufferView]
    const start=offset+view.byteOffset
    const {data,width,height}=PNG.sync.read(bytes.subarray(start,start+view.byteLength))
    const texture=new DataTexture(data,width,height)
    texture.colorSpace=SRGBColorSpace
    return texture
  }
}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')

// Decode the runtime WebPs in memory. Without FFmpeg, only the measured mean
// for these exact assets is valid, and the output explicitly identifies it.
let sampling='UV'
function textile(name,digest,mean){
  const input=readFileSync(`src/actors/assets/textiles/${name}-base.webp`)
  const result=spawnSync('ffmpeg',['-v','error','-i','pipe:0','-f','image2pipe','-vcodec','png','pipe:1'],{input,maxBuffer:4e6})
  if(result.error?.code==='ENOENT'){
    assert.equal(hash(input),digest,`Install FFmpeg to measure the updated ${name} map`)
    sampling='pinned WebP means'
    return {width:1,height:1,data:mean}
  }
  assert.equal(result.status,0,result.stderr?.toString())
  return PNG.sync.read(result.stdout)
}
const skin=textile('skin','f57ec6bd6e32a6802b148f256e4ec975870efa80e8e35c848d5f0cc3d97594ea',[238,236,234])
const fabric=textile('fabric','f5ee9996a75df3f33b881e19093efc38a5b37b5b24c2e4a170418dca68b663ba',[238,237,234])
const parts=[]
scene.traverse(mesh=>{
  if(!mesh.isSkinnedMesh)return
  const {color}=mesh.geometry.attributes
  parts.push({mesh,before:color.clone(),material:mesh.material,map:mesh.material.map})
})
function geometryHash(){
  const digest=createHash('sha256')
  for(const {mesh} of parts){
    const {attributes,morphAttributes,index}=mesh.geometry
    if(index)digest.update(index.array)
    for(const [key,attr] of Object.entries(attributes))if(key!=='color')digest.update(attr.array)
    for(const attr of Object.values(morphAttributes).flat())digest.update(attr.array)
  }
  return digest.digest('hex')
}
const geometry=geometryHash()
matchSkinTone(scene)
assert.equal(geometryHash(),geometry,'Geometry, UV, skin weights or morph targets changed')

// LOD simplification changes vertex density, especially under the chin. Use
// incident triangle area so those extra vertices do not dominate the median.
function surfaceWeights({index,attributes:{position}}){
  const weights=new Float64Array(position.count),tri=new Triangle()
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    const area=tri.setFromAttributeAndIndices(position,a,b,c).getArea()/3
    weights[a]+=area;weights[b]+=area;weights[c]+=area
  }
  return weights
}

const groups={M:{},F:{}},texel=new Color(),rgb=new Color()
function sample(attribute,i,material,uv,map){
  rgb.fromBufferAttribute(attribute,i).multiply(material.color)
  if(map){
    const pixel=(u,size)=>Math.floor((u-Math.floor(u))*size)
    const j=4*(pixel(uv.getY(i),map.height)*map.width+pixel(uv.getX(i),map.width))
    const d=map.data
    rgb.multiply(texel.setRGB(d[j]/255,d[j+1]/255,d[j+2]/255,SRGBColorSpace))
  }
  return rgb.convertLinearToSRGB().toArray().map(x=>Math.round(255*x))
}

let protectedVertices=0,changed=0
for(const {mesh,before,material,map} of parts){
  assert.equal(mesh.material,material)
  assert.equal(mesh.material.map,map)
  assert.equal(material.color.getHex(),0xffffff,mesh.name+' shared material tint')
  const {color,position,skinIndex,uv}=mesh.geometry.attributes
  const sex=mesh.name.slice(-1),name=mesh.name.slice(0,-1)
  const portrait=name==='Face'||name==='Profile',lod=name.startsWith('CampusLOD')
  const legs=name==='Shorts'||name==='Pleats'
  const image=portrait?map.image:legs?fabric:lod?null:skin
  const weights=surfaceWeights(mesh.geometry)
  let edited=0
  for(let i=0;i<color.count;i++){
    const old=rgb.fromBufferAttribute(before,i).convertLinearToSRGB()
    // An independent sRGB mask on the original mixed meshes excludes all
    // cloth, trims, shoes and socks, including decimated colour transitions.
    const exposed=(legs||lod)&&(old.r-old.g)*255>35&&(old.g-old.b)*255>10
    const eligible=portrait||['Neckline','Arms','Hands'].includes(name)||exposed
    const same=before.getX(i)===color.getX(i)&&before.getY(i)===color.getY(i)&&before.getZ(i)===color.getZ(i)
    assert.equal(color.getW(i),before.getW(i),mesh.name+' alpha')
    if(!eligible){
      assert(same,`${mesh.name} protected vertex ${i}`)
      protectedVertices++
      continue
    }
    if(!same)edited++
    if(portrait&&position.getZ(i)>=-.06)continue
    const bone=mesh.skeleton.bones[skinIndex.getX(i)].name
    let region=name
    if(name==='Neckline')region=bone==='Skull'?'Ear':'Neck'
    if(lod)region+=bone==='Skull'?'Ear':['Chest','Neck'].includes(bone)?'Neck':'Arm'
    const group=groups[sex][region]??={before:[],after:[]}
    group.before.push({rgb:sample(before,i,material,uv,image),weight:weights[i]})
    group.after.push({rgb:sample(color,i,material,uv,image),weight:weights[i]})
  }
  if(legs)assert.equal(edited,2480,mesh.name+' bare leg count')
  changed+=edited
}

function quantile(pixels,q){
  const threshold=q*pixels.reduce((sum,p)=>sum+p.weight,0)
  return [0,1,2].map(k=>{
    let total=0
    const sorted=[...pixels].sort((a,b)=>a.rgb[k]-b.rgb[k])
    return sorted.find(p=>(total+=p.weight)>=threshold).rgb[k]
  })
}
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const hex=rgb=>'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('')
const report={}
for(const [sex,parts] of Object.entries(groups)){
  const swatches={},distances={before:[],after:[]}
  const face={before:quantile(parts.Face.before,.5),after:quantile(parts.Face.after,.5)}
  for(const key of ['Face','Profile','Ear','Neck','Hands','Arms','Shorts','Pleats',
    'CampusLOD0Arm','CampusLOD0Neck','CampusLOD0Ear','CampusLOD1Arm','CampusLOD1Neck','CampusLOD1Ear']){
    const region=parts[key]
    assert(region?.after.length>100,`${sex} missing ${key}`)
    swatches[key]=[]
    for(const stage of ['before','after']){
      const median=quantile(region[stage],.5)
      swatches[key].push(hex(median))
      if(key!=='Face')distances[stage].push(distance(median,face[stage]))
    }
    if(['Ear','Neck','Face','Profile'].includes(key)){
      const contrast=p=>distance(quantile(p,.1),quantile(p,.9))
      assert(contrast(region.after)>.45*contrast(region.before),`${sex} flattened ${key} shading`)
    }
  }
  const maxGap=Object.values(distances).map(values=>+Math.max(...values).toFixed(2))
  report[sex]={swatches,maxGap}
  assert(maxGap[1]<9&&maxGap[1]<maxGap[0]*.35,JSON.stringify(report[sex]))
}
const versions=()=>parts.map(({mesh})=>[mesh.geometry.attributes.color.version,hash(mesh.geometry.attributes.color.array)])
const once=versions()
matchSkinTone(scene)
matchSkinTone(scene.clone())
assert.deepEqual(versions(),once,'Recolouring shared templates must be idempotent')
console.log(JSON.stringify({sampling,changed,protectedVertices,report},null,2))
