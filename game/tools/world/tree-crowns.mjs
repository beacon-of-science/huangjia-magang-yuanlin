// Bake CC0 canopy distributions from the local glTF sources. No texture or
// authoring file is loaded by the player. Run with node tools/world/tree-crowns.mjs.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Vector3} from 'three'

const dir=new URL('../../../local/treeandflower/',import.meta.url)
const output=new URL('../../src/world/vegetation/crown-shapes.json',import.meta.url)
const shapes={}
const sources={
  spreading:'PolyHaven_Vegetation/island_tree_01/island_tree_01_1k',
  arching:'PolyHaven_Vegetation/jacaranda_tree/jacaranda_tree_1k',
  rounded:'glTF/CommonTree_1',upright:'glTF/CommonTree_3',
  hedge:'glTF/Bush_Common_Flowers'
}
function points(path){
  const file=new URL(path+'.gltf',dir),source=readFileSync(file),g=JSON.parse(source)
  const p=g.meshes[0].primitives.find(p=>/leaves/i.test(g.materials[p.material].name))
  const a=g.accessors[p.attributes.POSITION],view=g.bufferViews[a.bufferView]
  if(a.type!=='VEC3'||a.componentType!==5126||a.sparse||g.nodes.length!==1||g.nodes[0].mesh!==0||
    ['matrix','translation','rotation','scale'].some(key=>key in g.nodes[0]))throw Error('Unexpected glTF layout '+path)
  const bin=readFileSync(new URL(g.buffers[view.buffer].uri,file))
  const hash=createHash('sha256').update(source).update(bin).digest('hex')
  console.log(path,a.count,hash)
  const samples=[],stride=view.byteStride??12,offset=(view.byteOffset??0)+(a.byteOffset??0)
  const width=Math.max(a.max[0]-a.min[0],a.max[2]-a.min[2])*.5
  const height=a.max[1]-a.min[1]
  for(let i=0;i<a.count;i+=Math.ceil(a.count/14000)){
    const j=offset+i*stride
    samples.push(new Vector3((bin.readFloatLE(j)-(a.min[0]+a.max[0])*.5)/width,
      (bin.readFloatLE(j+4)-a.min[1])/height,(bin.readFloatLE(j+8)-(a.min[2]+a.max[2])*.5)/width))
  }
  return samples
}

// Fit leaf clusters to the original silhouette. Seed with the most distant
// leaf each time so narrow hanging branches survive the reduction.
function clusters(points,n){
  const centers=[points[0].clone()],d2=new Float64Array(points.length).fill(Infinity)
  while(centers.length<n){
    let far=0
    for(const [i,p] of points.entries()){
      d2[i]=Math.min(d2[i],p.distanceToSquared(centers.at(-1)))
      if(d2[i]>d2[far])far=i
    }
    centers.push(points[far].clone())
  }
  const groups=centers.map(()=>[])
  for(let pass=0;pass<18;pass++){
    for(const group of groups)group.length=0
    for(const p of points){
      let closest=0,d=Infinity
      for(let j=0;j<n;j++){
        const r=p.distanceToSquared(centers[j])
        if(r<d){closest=j;d=r}
      }
      groups[closest].push(p)
    }
    centers.forEach((c,i)=>{
      c.setScalar(0)
      for(const p of groups[i])c.add(p)
      c.divideScalar(groups[i].length)
    })
  }
  return centers.map((c,i)=>{
    const size=Math.sqrt(groups[i].reduce((sum,p)=>sum+p.distanceToSquared(c),0)/groups[i].length)
    return [...c.toArray(),size].map(x=>Number(x.toFixed(4)))
  }).sort((a,b)=>b[1]-a[1])
}
for(const [name,path] of Object.entries(sources))shapes[name]=clusters(points(path),name==='hedge'?8:14)
const data=JSON.stringify(shapes,null,2).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+),\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g,'[$1, $2, $3, $4]')+'\n'
if(process.argv.includes('--check')){
  if(readFileSync(output,'utf8')!==data)throw Error('Rebuild crown-shapes.json')
}else writeFileSync(output,data)
