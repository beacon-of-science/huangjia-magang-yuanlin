// node tests/actors/toon-ear-check.mjs  (no build, textures, renderer or image writes)
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const file=new URL('../../src/actors/assets/hero-toon.glb',import.meta.url)
const out=new URL('../../local/renders/toon/jaw/ears.json',import.meta.url)
const bytes=readFileSync(file), sha256=data=>createHash('sha256').update(data).digest('hex')
const loader=new GLTFLoader()
loader.register(()=>({name:'GeometryOnly',loadTexture:()=>Promise.resolve(new T.Texture())}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
scene.updateMatrixWorld(true)
const round=v=>Math.round(v*10000)/10000
const pct=(n,total)=>total?round(100*n/total):null
function distribution(values){
  if(!values.length)return null
  const v=values.slice().sort((a,b)=>a-b),q=f=>round(v[Math.round((v.length-1)*f)])
  return {min:q(0),p05:q(.05),median:q(.5),p95:q(.95),max:q(1)}
}
const limits={maxMirrorMm:.1,minRootOverlapMm:2,minRootCoveragePct:65,minTempleCoveragePct:40,
  minLobeCoveragePct:35,minVisibleRimPct:55,minRimAboveBowlMm:2,minMedianThicknessMm:6,
  minOuterPlaneResidualMm:1,minNeckTopEmbeddedPct:85}
const report={file:'src/actors/assets/hero-toon.glb',sha256:sha256(bytes),units:'mm, GLB bind pose before gameplay scale',
  axes:'Y up, +Z posterior, left = -X, right = +X (rig labels)',limits,
  method:{
    sampling:'Double-sided triangle intersections along X on a 0.5 mm YZ grid. Pixel centres, no lighting or texture tests.',
    root:'Central and anterior ear-base patch. Coverage is the percentage of its projected area with >=2 mm of shared ear/head chord. Flush points and air gaps do not count.',
    zones:'Normalized ear bounding box, h = vertical, p = posterior, centre 0, extremes +/-1. Root -0.72<p<0.15 and |h|<0.48. Temple -0.55<p<0.12 and 0.38<h<0.77. Lobe p<0 and h<-0.57.',
    rim:'Upper/posterior annular band, 0.72<radius<0.96 and h>0.48 or p>0.52. Visible if nearer than head, throat and default hair by 0.1 mm. Hair is treated as opaque geometry.',
    relief:'Fit |X| = aY+bZ+c on visible skin excluding hair occlusion. Subtract tilt before comparing the rim and bowl (radius<0.30). RMS is measured along X. Thickness is the front-to-back ear chord along X.',
    symmetry:'Maximum bidirectional nearest-vertex distance after reflecting one ear across X=0. Hair excluded.',
    connection:'Neckline and face are separate surfaces. Test top neck ring points inside the actual face, with vertical Y rays. Sagittal sections give the underside height from chin to occiput.',
    limits:'Project regression tolerances for neutral templates. Hair coverage and surface joins are geometry estimates, not clinical or animation measurements.'
  },templates:{},failures:[]}
function check(ok,message){if(!ok)report.failures.push(message)}

function readMesh(name){
  const mesh=scene.getObjectByName(name)
  assert(mesh?.isSkinnedMesh,`Missing skinned mesh ${name}`)
  const {index,attributes:{position,skinWeight,skinIndex}}=mesh.geometry
  const points=Array.from({length:position.count},(_,i)=>{
    const p=mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld).multiplyScalar(1000)
    assert(Number.isFinite(p.x+p.y+p.z),`Non-finite ${name} vertex ${i}`)
    p.skull=0
    for(let j=0;j<4;j++)if(mesh.skeleton.bones[skinIndex.getComponent(i,j)]?.name==='Skull')p.skull+=skinWeight.getComponent(i,j)
    return p
  })
  const triangles=[]
  for(let i=0;i<(index?.count??points.length);i+=3)triangles.push([i,i+1,i+2].map(j=>points[index?index.getX(j):j]))
  return {name,points,triangles,morphs:mesh.morphTargetInfluences??[]}
}

// Weld only exported UV splits at coincident points. Resolve components by
// triangle adjacency so a new strip resolution cannot change ear identity.
function components(mesh){
  const weld=new Map(),parent=[]
  const find=i=>parent[i]===i?i:(parent[i]=find(parent[i]))
  for(const p of mesh.points){
    const key=p.toArray().map(round).join(',')
    if(!weld.has(key)){weld.set(key,parent.length);parent.push(parent.length)}
    p.id=weld.get(key)
  }
  for(const [a,b,c] of mesh.triangles){parent[find(b.id)]=find(a.id);parent[find(c.id)]=find(a.id)}
  const parts=new Map()
  for(const p of mesh.points){
    const id=find(p.id)
    if(!parts.has(id))parts.set(id,{points:[],triangles:[],bounds:new T.Box3()})
    const part=parts.get(id);part.points.push(p);part.bounds.expandByPoint(p)
  }
  for(const triangle of mesh.triangles)parts.get(find(triangle[0].id)).triangles.push(triangle)
  return [...parts.values()]
}

function topology(mesh){
  const edges=new Map(),normal=new T.Vector3(),origin=mesh.points[0]
  let volume=0,degenerate=0
  for(const tri of mesh.triangles){
    const [a,b,c]=tri
    normal.crossVectors(b.clone().sub(a),c.clone().sub(a))
    if(normal.lengthSq()<1e-12)degenerate++
    volume+=normal.dot(a.clone().sub(origin))/6
    for(let i=0;i<3;i++){
      const x=tri[i].id,y=tri[(i+1)%3].id,key=x<y?x+':'+y:y+':'+x
      const e=edges.get(key)??{n:0,balance:0};e.n++;e.balance+=x<y?1:-1;edges.set(key,e)
    }
  }
  return {vertices:mesh.points.length,triangles:mesh.triangles.length,degenerate,
    badEdges:[...edges.values()].filter(e=>e.n!==2||e.balance!==0).length,signedVolumeMm3:round(volume),
    minSkullWeight:round(Math.min(...mesh.points.map(p=>p.skull)))}
}

// Bin projected triangle bounds, then interpolate actual ray hits, including
// both sides of the pinna. Collapsed projections carry no area.
function rays(mesh,vertical=false){
  const u=vertical?'x':'y',v='z',d=vertical?'y':'x',cells=new Map()
  const bin=x=>Math.floor(x/4),key=(a,b)=>a*10000+b
  for(const [a,b,c] of mesh.triangles){
    const x=a[u],z=a[v],bx=b[u]-x,bz=b[v]-z,cx=c[u]-x,cz=c[v]-z,det=bx*cz-cx*bz
    if(Math.abs(det)<1e-10)continue
    const tri={x,z,h:a[d],p:b[d]-a[d],q:c[d]-a[d],xx:cz/det,xz:-cx/det,zx:-bz/det,zz:bx/det}
    const endX=bin(Math.max(x,b[u],c[u])),endZ=bin(Math.max(z,b[v],c[v]))
    for(let i=bin(Math.min(x,b[u],c[u]));i<=endX;i++)for(let j=bin(Math.min(z,b[v],c[v]));j<=endZ;j++){
      const id=key(i,j)
      if(!cells.has(id))cells.set(id,[])
      cells.get(id).push(tri)
    }
  }
  return (x,z,sign=1)=>{
    const bucket=cells.get(key(bin(x),bin(z)))
    if(!bucket)return null
    let near=-Infinity,far=Infinity
    for(const t of bucket){
      const dx=x-t.x,dz=z-t.z,alpha=t.xx*dx+t.xz*dz,beta=t.zx*dx+t.zz*dz
      if(alpha< -1e-8||beta< -1e-8||alpha+beta>1.00000001)continue
      const hit=sign*(t.h+alpha*t.p+beta*t.q)
      far=Math.min(far,hit);near=Math.max(near,hit)
    }
    return far<=near?{near,far}:null
  }
}

function mirrorError(a,b){
  let maximum=0
  for(const p of a.points){
    let best=Infinity
    for(const q of b.points){
      const d=(p.x+q.x)**2+(p.y-q.y)**2+(p.z-q.z)**2
      best=Math.min(best,d)
      if(best===0)break
    }
    maximum=Math.max(maximum,best)
  }
  return Math.sqrt(maximum)
}

function plane(samples){
  const sum=fn=>samples.reduce((s,p)=>s+fn(p),0)
  const y=sum(p=>p.y)/samples.length,z=sum(p=>p.z)/samples.length,x=sum(p=>p.x)/samples.length
  const yy=sum(p=>(p.y-y)**2),zz=sum(p=>(p.z-z)**2),yz=sum(p=>(p.y-y)*(p.z-z))
  const xy=sum(p=>(p.x-x)*(p.y-y)),xz=sum(p=>(p.x-x)*(p.z-z)),det=yy*zz-yz*yz
  assert(det>0,'Insufficient area for a surface fit')
  const a=(xy*zz-xz*yz)/det,b=(xz*yy-xy*yz)/det
  for(const p of samples)p.residual=p.x-x-a*(p.y-y)-b*(p.z-z)
  return {samples:samples.length,rmsMm:round(Math.sqrt(sum(p=>p.residual**2)/samples.length)),
    slopeY:round(a),slopeZ:round(b),residualMm:distribution(samples.map(p=>p.residual))}
}

function earProbe(ear,sign,head,neck,hair){
  const cast=rays(ear),size=ear.bounds.getSize(new T.Vector3()),mid=ear.bounds.getCenter(new T.Vector3())
  const area=[],topo=topology(ear)
  for(let y=Math.floor(ear.bounds.min.y)+.25;y<ear.bounds.max.y;y+=.5){
    for(let z=Math.floor(ear.bounds.min.z)+.25;z<ear.bounds.max.z;z+=.5){
      const shell=cast(y,z,sign)
      if(!shell)continue
      const skin=head(y,z,sign),surface=Math.max(skin?.near??-Infinity,neck(y,z,sign)?.near??-Infinity)
      const overlap=skin?Math.max(0,Math.min(shell.near,skin.near)-Math.max(shell.far,skin.far)):0
      const h=(y-mid.y)*2/size.y,p=(z-mid.z)*2/size.z,r=Math.hypot(h,p)
      const exposed=shell.near>surface+.1,occluded=(hair(y,z,sign)?.near??-Infinity)>=shell.near-.1
      area.push({y,z,h,p,r,x:shell.near,overlap,exposed,occluded,thickness:shell.near-shell.far,
        gap:skin?Math.max(0,shell.far-skin.near):null})
    }
  }
  const zone=filter=>{
    const sample=area.filter(filter),connected=sample.filter(p=>p.overlap>=limits.minRootOverlapMm)
    return {samples:sample.length,projectedAreaMm2:sample.length*.25,embeddedPct:pct(connected.length,sample.length),
      overlapMm:distribution(sample.map(p=>p.overlap)),airGapMm:distribution(sample.map(p=>p.gap).filter(x=>x!==null)),
      missingHeadRays:sample.filter(p=>p.gap===null).length,
      exposedPct:pct(sample.filter(p=>p.exposed).length,sample.length),
      visibleWithHairPct:pct(sample.filter(p=>p.exposed&&!p.occluded).length,sample.length)}
  }
  const outer=area.filter(p=>p.exposed),outerFit=outer.length>=3?plane(outer):null
  const rim=p=>p.r>.72&&p.r<.96&&(p.h>.48||p.p>.52)
  const ridge=distribution(outer.filter(rim).map(p=>p.residual))
  const bowl=distribution(outer.filter(p=>p.r<.30).map(p=>p.residual))
  return {topology:topo,boundsMm:{min:ear.bounds.min.toArray().map(round),max:ear.bounds.max.toArray().map(round)},
    thicknessMm:distribution(area.map(p=>p.thickness)),outerFit,
    rimAboveBowlMm:ridge&&bowl?round(ridge.median-bowl.median):null,
    root:zone(({p,h})=>p>-.72&&p<.15&&Math.abs(h)<.48),temple:zone(({p,h})=>p>-.55&&p<.12&&h>.38&&h<.77),
    lobe:zone(({p,h})=>p<0&&h<-.57),rim:zone(rim),whole:zone(()=>true)}
}

for(const sex of ['M','F']){
  const face=readMesh('Face'+sex),skin=readMesh('Neckline'+sex),hair=rays(readMesh('Hair'+sex+'01'))
  const parts=components(skin),throat=parts.find(p=>p.bounds.min.y<1450)
  const ears=parts.filter(p=>p!==throat).sort((a,b)=>a.bounds.min.x-b.bounds.min.x)
  assert.equal(ears.length,2);assert(throat)
  const head=rays(face),neck=rays(throat),vertical=rays(face,true)
  const mirrorMm=Math.max(mirrorError(...ears),mirrorError(...ears.slice().reverse()))
  const ring=throat.points.filter(p=>p.y>=1576.9)
  const embedded=ring.filter(p=>{const hit=vertical(p.x,p.z);return hit&&p.y>hit.far&&p.y<hit.near})
  const neckTopEmbeddedPct=pct(embedded.length,ring.length)
  const probes=ears.map((ear,i)=>earProbe(ear,i?1:-1,head,neck,hair))
  report.templates[sex]={mirrorMm,neckTopEmbeddedPct,probes}
  check(mirrorMm<=limits.maxMirrorMm,sex+' asymmetry '+mirrorMm)
  check(neckTopEmbeddedPct>=limits.minNeckTopEmbeddedPct,sex+' neck '+neckTopEmbeddedPct)
  for(const [i,p] of probes.entries()){
    const key=sex+['L','R'][i]
    check(p.topology.badEdges===0&&p.topology.degenerate===0&&p.topology.signedVolumeMm3>0&&p.topology.minSkullWeight>.999,key+' topology')
    for(const zone of ['root','temple','lobe']){
      const threshold=limits['min'+zone[0].toUpperCase()+zone.slice(1)+'CoveragePct']
      check(p[zone].embeddedPct>=threshold,key+' '+zone+' '+p[zone].embeddedPct)
    }
    check(p.rim.visibleWithHairPct>=limits.minVisibleRimPct,key+' exposed rim '+p.rim.visibleWithHairPct)
    check(p.rimAboveBowlMm>=limits.minRimAboveBowlMm,key+' relief '+p.rimAboveBowlMm)
    check(p.thicknessMm.median>=limits.minMedianThicknessMm,key+' thickness '+p.thicknessMm.median)
    check(p.outerFit.rmsMm>=limits.minOuterPlaneResidualMm,key+' plane '+p.outerFit.rmsMm)
  }
  console.log({sex,mirrorMm,neckTopEmbeddedPct,visibleRim:probes.map(p=>p.rim.visibleWithHairPct)})
}
mkdirSync(new URL('./',out),{recursive:true})
writeFileSync(out,JSON.stringify(report,null,2))
assert.deepEqual(report.failures,[])
