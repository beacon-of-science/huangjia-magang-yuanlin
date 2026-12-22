// node tools/world/ground-plants.mjs [--check] from the project root.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js'
import {PNG} from 'pngjs'

const source='../local/treeandflower/',output='src/world/vegetation/ground-plants.json'
const hashes={}
function read(file){
  const bytes=readFileSync(source+file)
  hashes[file]=createHash('sha256').update(bytes).digest('hex')
  return bytes
}
const license=read('License_Standard.txt').toString()
assert(license.includes('CC0 1.0 Universal')&&license.includes('@Quaternius'))

// Only the UV islands used by these five meshes. Bottom-left origin throughout.
// Zero is transparent. The other 15 values retain shading for seasonal tints.
const width=128,height=256,atlas=Buffer.alloc(width*height/2)
const tiles={Leaves:[0,0,96,256,0,0,.39,1],Flowers:[96,0,32,64,.31,.28,.72,.68],Grass:[96,64,8,192,.17,0,.22,1],
  Flowers4:[104,64,24,96,.59,0,1.04,.42],Leaves4:[104,160,24,96,.74,.41,.99,.7]}
const textures={}
for(const [tile,[x,y,w,h,u0,v0,u1,v1]] of Object.entries(tiles)){
  const material=tile.replace(/4$/,'')
  const image=textures[material]??=PNG.sync.read(read(`Textures/${material}.png`))
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    let alpha=0,value=0
    for(let b=0;b<4;b++)for(let a=0;a<4;a++){
      const u=u0+(u1-u0)*(i+(a+.5)/4)/w,v=v0+(v1-v0)*(j+(b+.5)/4)/h
      const offset=4*(Math.floor((1-v)*image.height)*image.width+Math.floor((u%1)*image.width))
      const opacity=image.data[offset+3]/255
      alpha+=opacity;value+=opacity*image.data[offset+(material==='Flowers'?0:1)]
    }
    const pixel=(y+j)*width+x+i
    if(alpha>=7)atlas[pixel>>1]|=Math.max(1,Math.round(value/alpha/17))<<((pixel&1)*4)
  }
}

const loader=new OBJLoader()
function convert(name,mm,suffix=''){
  const obj=loader.parse(read(`OBJ/${name}.obj`).toString())
  assert.equal(obj.children.length,1)
  const {geometry:g,material}=obj.children[0],{position:p,uv}=g.attributes
  g.computeBoundingBox()
  const base=g.boundingBox.min.y,scale=mm/(g.boundingBox.max.y-base)
  const vertices=[],indices=[],seen=new Map()
  for(const {start,count,materialIndex} of g.groups.length?g.groups:[{start:0,count:p.count,materialIndex:0}]){
    const tile=[material].flat()[materialIndex].name+suffix
    const [x,y,w,h,u0,v0,u1,v1]=tiles[tile]
    for(let i=start;i<start+count;i++){
      const u=(uv.getX(i)-u0)/(u1-u0),v=(uv.getY(i)-v0)/(v1-v0)
      assert(u>=0&&u<=1&&v>=0&&v<=1,name+' UV outside atlas')
      const vertex=[p.getX(i)*scale,(p.getY(i)-base)*scale,p.getZ(i)*scale,
        (x+u*w)*4096/width,(y+v*h)*4096/height].map(Math.round)
      // Quantising before welding can merge two neighbouring petal tips.
      const key=[p.getX(i),p.getY(i),p.getZ(i),u,v].join(',')
      if(!seen.has(key)){seen.set(key,seen.size);vertices.push(...vertex)}
      indices.push(seen.get(key))
    }
  }
  assert.equal(indices.length,p.count)
  console.log(name,vertices.length/5,'vertices',indices.length/3,'triangles')
  return {vertices,indices}
}
const plants={grass:convert('Grass_Common_Short',265),flower:convert('Flower_3_Single',410),
  fern:convert('Fern_1',250),broadleaf:convert('Plant_1',340)}
// Flower 4 has sixteen distinct curved petals with identical connectivity.
// Keep every vertex but store one index pattern and byte-sized mm / 2 mm / UV.
const {vertices,indices}=convert('Flower_4_Single',446,'4')
const petal=indices.slice(486,576).map(i=>i-99)
assert.equal(vertices.length,5*(99+16*25))
for(let i=0;i<16;i++)assert.deepEqual(indices.slice(486+i*90,576+i*90),petal.map(n=>n+99+i*25))
function packed(bytes){
  assert(bytes.every(n=>n>=0&&n<256))
  return Buffer.from(bytes).toString('base64')
}
plants.cluster={points:packed(vertices.map((n,i)=>i%5>=3?Math.round(n/16):i%5===1?Math.round(n/2):128+n)),
  stem:packed(indices.slice(0,486)),petal:packed(petal)}
const data=JSON.stringify({source:'Quaternius Stylized Nature MegaKit / CC0 1.0',hashes,width,height,atlas:atlas.toString('base64'),plants})+'\n'
assert(Buffer.byteLength(data)<50000)
if(process.argv.includes('--check'))assert.equal(readFileSync(output,'utf8'),data)
else writeFileSync(output,data)
console.log(output,Buffer.byteLength(data),'bytes')
