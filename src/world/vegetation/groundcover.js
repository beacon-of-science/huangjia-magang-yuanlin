import * as T from 'three'
import {boundary,limits,fields,footprints,parks,water} from '../map/layout.js'
import {axisLawn,centerLawn} from '../map/official-plan.js'
import {paint} from '../../shared/utils/draw.js'
import {plantRandom} from './foliage-textures.js'

// Guide-evidence.md, East/West plazas and wetland planting. Small-scale plant
// placement, plumes, fern clusters and seasonal density are artistic estimates.
const tau=2*Math.PI
const greens=[0xb1d673,0x96bf5c,0xc1b760,0x9fb373]
const turf=[0xcce4b6,0xa8c8ad,0xe1cea4,0xc7c6af]

// Rasterise the actual paving triangles once. The compact mask stores the three
// different grass surface elevations from garden.js and holes for hard surfaces.
function lawnMap(scene){
  const canvas=document.createElement('canvas'),scale=2
  const w=canvas.width=Math.ceil(limits.w*scale),h=canvas.height=Math.ceil(limits.d*scale)
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.scale(scale,scale);c.translate(-limits.left,-limits.top)
  function fill(ring,color){
    c.fillStyle=color;c.beginPath()
    for(const [x,z] of ring)c.lineTo(x,z)
    c.closePath();c.fill()
  }
  fill(boundary,'#fff')
  for(const park of parks.slice(1))fill(park.ring,'#aaa')
  for(const ring of [axisLawn,centerLawn])fill(ring,'#555')
  // Erase hard surfaces. Antialiased black on white can otherwise produce
  // exactly #aaa or #555 at the edge and be mistaken for another lawn level.
  c.globalCompositeOperation='destination-out'
  for(const area of [...water,...fields,...footprints])if(!area.link)fill(area.ring,'#000')
  const paved=/^(Roads|Footways|WestSquare_Parking|Administration_Forecourt|CultureSquare_|Library_Jinghu_Plaza|Athletics_|Wetland brick path|Xingyuan_TaijiSquare|Guide_\d+_Ground)/
  const p=new T.Vector3()
  c.fillStyle=c.strokeStyle='#000';c.lineWidth=.26;c.lineJoin='round'
  for(const m of scene.children){
    // kit.finish batches the apron slabs and trim into unnamed instanced
    // boxes. Mask each one in world space, allowing for the wind-bent tips.
    if(m.isInstancedMesh&&m.userData.zone==='Athletics_Aprons'){
      m.updateMatrixWorld()
      const matrix=new T.Matrix4(),box=new T.Box3()
      m.geometry.computeBoundingBox()
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix)
        box.copy(m.geometry.boundingBox).applyMatrix4(matrix.premultiply(m.matrixWorld)).expandByScalar(.9)
        c.fillRect(box.min.x,box.min.z,box.max.x-box.min.x,box.max.z-box.min.z)
      }
      continue
    }
    if(!m.geometry||!paved.test(m.name))continue
    m.updateMatrixWorld()
    const {index,attributes:{position}}=m.geometry
    c.beginPath()
    for(let i=0;i<(index?.count??position.count);i++){
      p.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(m.matrixWorld)
      if(i%3===0)c.moveTo(p.x,p.z)
      else c.lineTo(p.x,p.z)
      if(i%3===2)c.closePath()
    }
    c.fill();c.stroke()
  }
  const pixels=new Uint8Array(w*h)
  for(let y=0;y<h;y+=128){
    const {data}=c.getImageData(0,y,w,Math.min(128,h-y))
    for(let i=0;i<data.length;i+=4)pixels[y*w+i/4]=data[i+3]===255?data[i]:0
  }
  canvas.width=canvas.height=0
  return (x,z)=>{
    const i=Math.floor((x-limits.left)*scale),j=Math.floor((z-limits.top)*scale)
    if(i<0||i>=w||j<0||j>=h)return 0
    const value=pixels[j*w+i]
    return value===255?-.075:value===170?-.068:value===85?-.033:0
  }
}

function grassGeometry(){
  const g=new T.InstancedBufferGeometry(),points=[],colors=[],indices=[]
  for(let i=0;i<6;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a),start=points.length/3
    const length=.52+.48*Math.sin(i*17)**2,root=.13+(i%4)*.31
    for(const [offset,height,width] of [[0,0,-.059],[0,0,.059],[.12,.56,-.038],[.12,.56,.038],[.41,1,0]]){
      points.push(c*(root+offset)-s*width,height*length,s*(root+offset)+c*width)
      colors.push(.49+height*.9,.59+height*.83,.34+height*.45)
    }
    for(const j of [0,1,2,2,1,3,2,3,4])indices.push(start+j)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeVertexNormals()
  g.setAttribute('tuft',new T.InstancedBufferAttribute(new Float32Array(30000*4),4).setUsage(T.DynamicDrawUsage))
  g.instanceCount=0
  return g
}

function meadow(scene,floor){
  const g=grassGeometry(),mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const mesh=new T.Mesh(g,mat),data=g.attributes.tuft
  mesh.name='Campus grass';mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh)
  const u={walker:{value:new T.Vector2()},gust:{value:0},clock:{value:0},wetGrass:{value:0},extent:{value:12}}
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u)
    shader.vertexShader=`attribute vec4 tuft;
      uniform vec2 walker;
      uniform float gust,clock,extent,wetGrass;
      varying float glint;
    `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 delta=tuft.xz-walker;
      float d=length(delta),tip=position.y;
      float wave=dot(tuft.xz,vec2(.81,.46))+clock*1.9;
      float phase=dot(tuft.xz,vec2(13.73,17.61));
      float ripple=sin(wave)+.38*sin(wave*2.15+phase*.04);
      float flatten=1.-smoothstep(.09,.68,d);
      float size=abs(tuft.w)*(1.-smoothstep(.69*extent,extent,d));
      if(tuft.w<0.)size*=1.-smoothstep(2.,4.8,d);
      transformed.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*position.xz;
      transformed.xz+=tip*tip*(vec2(.49,.2)*gust*ripple+delta/max(d,.01)*flatten*.98);
      transformed.y*=1.-flatten*.81-.13*wetGrass;
      transformed=tuft.xyz+size*transformed;
      vColor.rgb*=mix(.89,1.34,.5+.5*sin(phase))*(1.-wetGrass*.29);
      glint=wetGrass*tip*pow(max(0.,cos(phase+ripple)),12.);
    `)
    shader.fragmentShader='varying float glint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight+=glint*vec3(.34,.39,.41)*reflectedLight.indirectDiffuse;\n#include <opaque_fragment>')
  }
  // A fixed seed per square metre keeps surviving tufts still across tile boundaries.
  let previousX,previousZ,previousQuality
  return (t,state,wet,season)=>{
    const {pos,quality=2}=state
    mesh.visible=!state.inside&&!state.boat&&!state.swim&&!state.aerial&&!state.deck&&!state.lookout&&pos.y<3
    if(!mesh.visible)return
    const x=Math.round(pos.x/4)*4,z=Math.round(pos.z/4)*4
    u.walker.value.set(pos.x,pos.z);u.gust.value=state.wind??.23;u.clock.value=t;u.wetGrass.value=wet
    mat.color.set(greens[season])
    if(previousX===x&&previousZ===z&&previousQuality===quality)return
    previousX=x;previousZ=z;previousQuality=quality
    const r=u.extent.value=[6,9,12,15][quality],density=[7,11,16,20][quality]
    let n=0
    for(let i=x-r-2;i<x+r+2;i++)for(let j=z-r-2;j<z+r+2;j++){
      if((i-x)**2+(j-z)**2>(r+4)**2)continue
      const random=plantRandom(i+.37,j-.25)
      // A short, dense second layer fades out within five metres. Negative heights
      // identify it to the shader without another attribute or draw call.
      const close=(i-x)**2+(j-z)**2<81,extra=close?[5,10,16,24][quality]:0
      for(let q=0;q<density+extra;q++){
        const a=i+random(),b=j+random(),y=floor(a,b),size=random()
        if(!y)continue
        const lush=.5+.23*Math.sin(.59*a+.38*b)+.19*Math.cos(.91*b-.32*a)+.08*Math.cos(a*4+b*1.8)
        if(size<.22-lush*.21)continue
        const height=(.056+.101*size)*(.69+lush*.94)
        data.setXYZW(n++,a,y-.005,b,q<density?height:-height*.65)
      }
    }
    g.instanceCount=n;data.clearUpdateRanges();data.addUpdateRange(0,n*4);data.needsUpdate=true
  }
}

function fernGeometry(){
  const positions=[],colors=[],g=new T.BufferGeometry()
  for(let i=0;i<8;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a),length=.26+.19*Math.sin(a*2)**2
    const point=(t,w)=>[t*length*c+s*w,length*(1.52*t-1.19*t*t)+Math.abs(w)*.35,t*length*s-c*w]
    for(let j=0;j<10;j++){
      const t=j/10,w=(.014+.062*Math.sin(Math.PI*t))*(1-t*.47)
      for(const side of [-1,1]){
        positions.push(...point(t,-.005*side),...point(t+.12,.001*side),...point(t+.15,w*side))
        colors.push(.46,.53,.36,.87,.94,.64,.98,1,.79)
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  return g
}

function undergrowth(scene,trees,floor){
  const random=plantRandom(89,225),dummy=new T.Object3D(),tint=new T.Color()
  const soil=paint(128,128,c=>{
    const gradient=c.createRadialGradient(64,64,5,64,64,64)
    gradient.addColorStop(0,'#60432d');gradient.addColorStop(.46,'#866642dc');gradient.addColorStop(1,'#7d643900')
    c.fillStyle=gradient;c.fillRect(0,0,128,128)
    c.globalCompositeOperation='source-atop'
    for(let i=0;i<1700;i++){
      c.fillStyle=i%2?'#4b362654':'#e6d19838';c.fillRect(random()*128,random()*128,random()*3,random()*2)
    }
  })
  function batch(name,geo,options,capacity){
    const m=new T.InstancedMesh(geo,new T.MeshLambertMaterial(options),capacity)
    m.name=name;m.receiveShadow=true;m.frustumCulled=false;m.count=0;scene.add(m)
    return m
  }
  const bare=batch('Root soil',new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),{map:soil,transparent:true,depthWrite:false},128)
  const litter=batch('Fallen leaves',new T.CircleGeometry(1,6).rotateX(-Math.PI/2),{side:T.DoubleSide},2200)
  const ferns=batch('Understory ferns',fernGeometry(),{side:T.DoubleSide,vertexColors:true},180)
  const stones=batch('Root gravel',new T.IcosahedronGeometry(1),{},700)
  const layers=[bare,litter,ferns,stones]
  function place(mesh,x,y,z,w,h,d,a,color){
    if(mesh.count>=mesh.instanceMatrix.count)return
    dummy.position.set(x,y,z);dummy.rotation.set(0,a,0);dummy.scale.set(w,h,d);dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count,dummy.matrix);mesh.setColorAt(mesh.count++,tint.set(color))
  }
  let lastX,lastZ,lastSeason,lastQuality
  return (state,season,wet)=>{
    const {pos,quality=2}=state,active=!state.inside&&!state.boat&&!state.aerial&&!state.deck&&!state.lookout&&pos.y<4
    for(const layer of layers)layer.visible=active
    if(!active)return
    bare.material.color.setScalar(1-.43*wet)
    if(season===lastSeason&&quality===lastQuality&&Math.abs(pos.x-lastX)<4&&Math.abs(pos.z-lastZ)<4)return
    lastX=pos.x;lastZ=pos.z;lastSeason=season;lastQuality=quality
    for(const layer of layers)layer.count=0
    const range=12+quality*6
    for(const [x,z,h,flower] of trees){
      if(h<3||(x-pos.x)**2+(z-pos.z)**2>range*range)continue
      const y=floor(x,z)
      if(!y)continue
      const rand=plantRandom(x,z),r=Math.min(2.3,h*.23)
      place(bare,x,y+.006,z,r,1,r*.86,rand()*tau,0xffffff)
      for(let i=0;i<14;i++){
        const a=rand()*tau,d=.19+rand()*r*.47,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d,b=floor(u,v)
        if(!b)continue
        const size=.018+rand()*.032
        if(i<3&&rand()>.36)place(ferns,u,b,v,size*23,size*24,size*24,a,rand()>.5?0x659238:0x549058)
        else place(stones,u,b+.006,v,size,size*.51,size*.76,a,i%2?0x9b8a6a:0x726e56)
      }
      const fallen=season===2?48:season===0&&flower?31:11
      for(let i=0;i<fallen;i++){
        const a=rand()*tau,d=.27+rand()*r,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d,b=floor(u,v)
        if(!b)continue
        const size=.032+rand()*.05,petal=flower&&season===0&&i%3
        const color=petal?(flower==='gold'?0xfaca49:0xe48797):[0x985a30,0xc78c34,0x918143,0xb7813f][i%4]
        place(litter,u,b+.009+rand()*.003,v,size,1,size*(petal?.74:.42),a,color)
      }
    }
    for(const layer of layers){
      layer.instanceMatrix.needsUpdate=true
      if(layer.instanceColor)layer.instanceColor.needsUpdate=true
    }
  }
}

// Call once after garden(k) and k.finish(), then update(t,dt,state) with seconds.
export function groundcover(scene,trees){
  const floor=lawnMap(scene),grass=meadow(scene,floor)
  const roots=undergrowth(scene,trees,floor)
  const canopies=new Set(),lawns=new Set()
  scene.traverse(m=>{
    const season=m.material?.userData?.leafSeason
    if(season)canopies.add(season)
    if(['SouthAvenueGreen','CentralGreen','Campus_202121397'].includes(m.name))lawns.add(m.material)
  })
  let moisture=0
  return function update(t,dt,state){
    const season=state.season??1
    const rain=state.raining||[2,4,5].includes(state.weather)?state.rain??.58:0
    moisture=Math.max(rain,moisture-dt/52)
    for(const u of canopies)u.value=season
    for(const m of lawns)m.color.set(turf[season]).multiplyScalar(1-moisture*.27)
    grass(t,state,moisture,season)
    roots(state,season,moisture)
  }
}
