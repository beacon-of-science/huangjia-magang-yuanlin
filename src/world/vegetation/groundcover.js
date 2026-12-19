import * as T from 'three'
import {boundary,limits,fields,footprints,parks,water} from '../map/layout.js'
import {axisLawn,centerLawn} from '../map/official-plan.js'
import {paint} from '../../shared/utils/draw.js'
import {plantRandom} from './foliage-textures.js'
import plants from './ground-plants.json' with {type:'json'}

// Guide-evidence.md, East/West plazas and wetland planting. Small-scale plant
// placement, plumes, fern clusters and seasonal density are artistic estimates.
const tau=2*Math.PI
const greens=[0xb1d673,0x96bf5c,0xc1b760,0x9fb373]
const turf=[0xcce4b6,0xa8c8ad,0xe1cea4,0xc7c6af]

// Rasterise the actual paving triangles once. The compact mask stores the three
// different grass surface elevations from garden.js and holes for hard surfaces.
function lawnMap(scene,beds){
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
  // The bridge approaches flare beyond the path centreline. Project their
  // finished meshes so the adjoining grass returns keep their curved edges.
  const slabs=new Set(['Mudan_BrickWalk','Hongqiao_TowerLanding','Deyue_BankWalk',
    'Hongqiao_SteppedDeck','Deyue_BlueStone','East_Jinghu_Granite','West_Jinghu_Granite',
    'Library stair granite','Lingyun terrace - SMU 2019','Lingyun stair apron','Zijing circular terrace'])
  const p=new T.Vector3()
  c.fillStyle=c.strokeStyle='#000';c.lineWidth=.26;c.lineJoin='round'
  for(const m of scene.children){
    // Project the existing avenue planting, including the long sections
    // between the round ends. Only the end caps seed a flowering border.
    if(m.isInstancedMesh&&m.userData.zone==='Nanfang_Avenue_Parterre'){
      const matrix=new T.Matrix4()
      m.updateMatrixWorld()
      c.beginPath()
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix);matrix.premultiply(m.matrixWorld)
        const e=matrix.elements
        if(m.geometry.type==='CylinderGeometry')beds.push([e[12],e[14],matrix.getMaxScaleOnAxis()])
        c.save();c.transform(e[0],e[2],e[8],e[10],e[12],e[14])
        c.moveTo(1,0);c.arc(0,0,1,0,tau);c.restore()
      }
      c.fill()
      continue
    }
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
    if(!m.geometry||!paved.test(m.name)&&!slabs.has(m.name))continue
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
  return (x,z,radius=0)=>{
    const i=Math.floor((x-limits.left)*scale),j=Math.floor((z-limits.top)*scale)
    if(i<0||i>=w||j<0||j>=h)return 0
    const value=pixels[j*w+i]
    // Check every raster cell covered by the rotating silhouette, not just its stem.
    if(!value)return 0
    if(radius){
      const left=Math.floor((x-radius-limits.left)*scale),right=Math.floor((x+radius-limits.left)*scale)
      const top=Math.floor((z-radius-limits.top)*scale),bottom=Math.floor((z+radius-limits.top)*scale)
      if(left<0||right>=w||top<0||bottom>=h)return 0
      for(let v=top;v<=bottom;v++)for(let u=left;u<=right;u++)if(pixels[v*w+u]!==value)return 0
    }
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
        const a=i+random(),b=j+random(),size=random()
        const lush=.5+.23*Math.sin(.59*a+.38*b)+.19*Math.cos(.91*b-.32*a)+.08*Math.cos(a*4+b*1.8)
        if(size<.22-lush*.21)continue
        const height=(.056+.101*size)*(.69+lush*.94)*(q<density?1:-.65)
        // Rest radius 1.47, plus gust and foot deflection in the shader.
        const y=floor(a,b,Math.abs(height)*3.2)
        if(y)data.setXYZW(n++,a,y-.005,b,height)
      }
    }
    g.instanceCount=n;data.clearUpdateRanges();data.addUpdateRange(0,n*4);data.needsUpdate=true
  }
}

// Quaternius CC0 meshes and cutout atlas, rebuilt by tools/world/ground-plants.mjs.
function plantAtlas(){
  const {width,height,atlas}=plants,packed=atob(atlas),data=new Uint8Array(width*height*4)
  for(let i=0;i<width*height;i++){
    const shade=(packed.charCodeAt(i>>1)>>((i&1)*4))&15
    data[4*i]=data[4*i+1]=data[4*i+2]=shade*17
    data[4*i+3]=shade?255:0
  }
  const map=new T.DataTexture(data,width,height)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

function clusterData({points,stem,petal}){
  const bytes=text=>Array.from(atob(text),c=>c.charCodeAt(0))
  const vertices=bytes(points).map((n,i)=>i%5>=3?n*16:i%5===1?n*2:n-128)
  const indices=bytes(stem),pattern=bytes(petal)
  // The stem has 99 vertices followed by sixteen 25-vertex petals.
  for(let start=99;start<vertices.length/5;start+=25)for(const index of pattern)indices.push(start+index)
  return {vertices,indices}
}

// Flower_3 ends in a 15-triangle corolla. Turn that fan into two offset
// whorls around a pollen dome, sharing the same leaf rosette and UV island.
function flowerSpray({vertices,indices}){
  const fan=indices.slice(-45),first=Math.min(...fan),points=vertices.slice(0,first*5)
  const faces=indices.slice(0,-45),tiers=Array(first).fill(0)
  for(let i=0;i<points.length;i+=5){
    points[i]*=1.42;points[i+1]*=.84;points[i+2]*=1.42
  }
  function vertex(x,y,z,tier,u=3596,v=477){
    points.push(x,y,z,u,v);tiers.push(tier);return tiers.length-1
  }
  function bloom(x,y,z,size,yaw){
    if(x){
      // Two crossed strips keep the branching stem visible from either side.
      for(const [a,b] of [[4,0],[0,4]]){
        const n=vertex(-a,64,-b,0,2350,3056)
        vertex(a,64,b,0,2350,3056);vertex(x-a,y,z-b,0,2350,3056);vertex(x+a,y,z+b,0,2350,3056)
        faces.push(n,n+1,n+2,n+1,n+3,n+2)
      }
    }
    for(const tier of [1,2]){
      const start=tiers.length,angle=yaw+(tier===2?.61:0),spread=size*(tier===1?1.43:.91)
      for(let i=first*5;i<vertices.length;i+=5){
        const u=vertices[i]+1,v=vertices[i+2]-4,h=vertices[i+1]-352
        const dx=spread*(u*Math.cos(angle)-v*Math.sin(angle)),dz=spread*(v*Math.cos(angle)+u*Math.sin(angle))
        const rise=tier===1?h*.57:8+h*.95
        vertex(x+dx,y+rise*size+.17*dx-.1*dz,z+dz,tier,vertices[i+3],vertices[i+4])
      }
      for(const i of fan)faces.push(start+i-first)
    }
    const center=vertex(x,y+36*size,z,3)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      vertex(x+26*size*Math.cos(a),y+20*size,z+26*size*Math.sin(a),3)
      faces.push(center,center+1+(i+1)%8,center+1+i)
    }
  }
  bloom(0,296,0,1,.12);bloom(-135,227,-42,.78,2.4);bloom(103,245,99,.83,4.3)
  return {vertices:points,indices:faces,tiers}
}

function plantGeometry(kind){
  const data=plants.plants[kind]
  const {vertices,indices,tiers}=kind==='cluster'?clusterData(data):kind==='flower'?flowerSpray(data):data
  const g=new T.BufferGeometry(),positions=[],uv=[]
  let radius=0
  for(let i=0;i<vertices.length;i+=5){
    const x=vertices[i]/1000,z=vertices[i+2]/1000
    positions.push(x,vertices[i+1]/1000,z);uv.push(vertices[i+3]/4096,vertices[i+4]/4096)
    radius=Math.max(radius,Math.hypot(x,z))
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(tiers)g.setAttribute('tier',new T.Float32BufferAttribute(tiers,1))
  g.setIndex(indices);g.computeVertexNormals();g.userData.radius=radius
  return g
}

function undergrowth(scene,trees,floor,beds){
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
  const leaves={map:plantAtlas(),alphaTest:.42,side:T.DoubleSide}
  const ferns=batch('Understory ferns',plantGeometry('fern'),leaves,32)
  const broad=batch('Understory broadleaf',plantGeometry('broadleaf'),leaves,26)
  const clumps=batch('Meadow clumps',plantGeometry('grass'),leaves,48)
  const flowers=batch('Verge flowers',plantGeometry('flower'),leaves,32)
  const clusters=batch('Tiered flowers',plantGeometry('cluster'),leaves,13)
  flowers.material.defines={FLOWER_SPRAY:1};clusters.material.defines={TIERED_FLOWER:1}
  const growing=[ferns,broad,clumps,flowers,clusters]
  const wind={value:0},time={value:0}
  for(const mesh of growing)mesh.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{plantTime:time,plantWind:wind})
    shader.vertexShader=`uniform float plantTime,plantWind;
      #ifdef FLOWER_SPRAY
        attribute float tier;
      #endif
    `+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float phase=dot(instanceMatrix[3].xz,vec2(.81,.46))+plantTime*1.9;
        transformed.xz+=position.y*position.y*plantWind*.24*vec2(sin(phase),.4*cos(phase));`)
      .replace('#include <color_vertex>',`#include <color_vertex>
        #if defined(FLOWER_SPRAY) && defined(USE_INSTANCING_COLOR)
          if(tier<.5) vColor.rgb=mix(vec3(.095,.27,.05),vec3(.37,.67,.13),position.y*3.);
          else if(tier>2.5) vColor.rgb=vec3(1.3,.56,.025);
          else if(tier>1.5) vColor.rgb=mix(instanceColor.rgb,vec3(1.,.88,.64),.39);
          else vColor.rgb*=vec3(1.06,.8,.87);
        #elif defined(TIERED_FLOWER) && defined(USE_INSTANCING_COLOR)
          if(uv.y>.625) vColor.rgb=vec3(.21,.48,.095);
          else vColor.rgb=mix(instanceColor.rgb,vec3(1.,.87,.52),smoothstep(.28,.45,position.y)*.46);
        #endif`)
  }
  const stones=batch('Root gravel',new T.IcosahedronGeometry(1),{},700)
  const layers=[bare,litter,stones,...growing]
  function place(mesh,x,y,z,w,h,d,a,color){
    if(mesh.count>=mesh.instanceMatrix.count)return
    dummy.position.set(x,y,z);dummy.rotation.set(0,a,0);dummy.scale.set(w,h,d);dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count,dummy.matrix);mesh.setColorAt(mesh.count++,tint.set(color))
  }
  function plant(mesh,x,z,size,angle,color){
    if(mesh.count>=mesh.instanceMatrix.count)return
    const y=floor(x,z,(mesh.geometry.userData.radius+.05)*size)
    if(y)place(mesh,x,y-.003,z,size,size,size,angle,color)
  }
  const petals=[0xf35a8a,0xff9850,0xffedd5,0xef4c51]
  const bells=[0xffbe43,0xff9162,0xffdf94,0xf69fbd]
  function cluster(x,z,angle,size,tone){
    const seed=plantRandom(x,z),a=angle+.25+seed()*.48
    function offset(mesh,dir,d,height,color){
      plant(mesh,x+d*Math.cos(dir),z+d*Math.sin(dir),size*height,dir+seed()*tau,color)
    }
    plant(flowers,x,z,size,a,petals[tone])
    offset(flowers,a+1.12,.25,.74+seed()*.19,petals[tone])
    offset(flowers,a-1.45,.29,.65+seed()*.18,petals[tone===2?0:2])
    offset(clusters,a+3.1,.26,1.03,bells[tone])
    offset(broad,a-.27,.17,.56,0x76a840)
  }
  let lastX,lastZ,lastSeason,lastQuality
  return (t,state,season,wet)=>{
    const {pos,quality=2}=state,active=!state.inside&&!state.boat&&!state.swim&&!state.aerial&&!state.deck&&!state.lookout&&pos.y<4
    for(const layer of layers)layer.visible=active
    if(!active)return
    bare.material.color.setScalar(1-.43*wet)
    wind.value=Math.min(1,state.wind??.23);time.value=t
    for(const m of growing)m.material.color.setScalar(1-.31*wet)
    if(season===lastSeason&&quality===lastQuality&&Math.abs(pos.x-lastX)<4&&Math.abs(pos.z-lastZ)<4)return
    lastX=pos.x;lastZ=pos.z;lastSeason=season;lastQuality=quality
    for(const layer of layers)layer.count=0
    const range=12+quality*6,near=8+quality*3,bloom=[1,.76,.32,.11][season]
    // Follow the planted perimeter, leaving the raised bed and its hedge intact.
    for(const [x,z,r] of beds){
      if((x-pos.x)**2+(z-pos.z)**2>(near+r+1)**2)continue
      const rand=plantRandom(x,z)
      for(let i=0;i<42;i++){
        const a=(i+rand()*.57)*tau/42,d=r+.48+rand()*.38,size=.72+rand()*.37
        const u=x+Math.cos(a)*d,v=z+Math.sin(a)*d
        if(rand()>=bloom||i%3!==1||(u-pos.x)**2+(v-pos.z)**2>=near*near)continue
        cluster(u,v,a,size+.12,(i>>2)%4)
      }
    }
    // Sparse accent grasses use a separate seed so the dense interactive lawn
    // keeps exactly the same sampling order and GPU buffer across seasons.
    const reach=5+quality*1.5
    for(let i=Math.floor(pos.x-reach);i<=pos.x+reach;i++)for(let j=Math.floor(pos.z-reach);j<=pos.z+reach;j++){
      const rand=plantRandom(i+.71,j+.12)
      if(rand()>.23)continue
      const x=i+rand(),z=j+rand()
      if((x-pos.x)**2+(z-pos.z)**2>=reach*reach)continue
      if(rand()<.28*bloom&&clusters.count<10&&floor(x,z,.42)&&!floor(x,z,1.65)){
        cluster(x,z,tau*rand(),.66+.25*rand(),Math.floor(rand()*4))
      }else plant(clumps,x,z,.76+.55*rand(),tau*rand(),greens[season])
    }
    for(const [x,z,h,flower] of trees){
      if(h<3||(x-pos.x)**2+(z-pos.z)**2>range*range)continue
      const y=floor(x,z)
      if(!y)continue
      const rand=plantRandom(x,z),r=Math.min(2.3,h*.23)
      const yaw=rand()*tau
      if(floor(x,z,r*.5))place(bare,x,y+.006,z,r,1,r*.86,yaw,0xffffff)
      const close=(x-pos.x)**2+(z-pos.z)**2<near*near
      if(close){
        const seed=plantRandom(x+.37,z+.61)
        for(let i=0;i<3;i++){
          const a=yaw+i*2.4,d=.76+seed()*.54,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d
          plant(i===1?broad:ferns,u,v,.69+.39*seed(),a,i===1?0x53975e:season===2?0x9eae51:0x75ac46)
          if(flower&&seed()<bloom)plant(flowers,u+.56*Math.cos(a),v+.56*Math.sin(a),.9,a,flower==='gold'?petals[1]:petals[0])
        }
        const a=yaw+1.14
        if(clusters.count<6+quality*3&&seed()<bloom*(flower?.85:.42)){
          cluster(x+1.41*Math.cos(a),z+1.41*Math.sin(a),a,.75+.23*seed(),flower==='gold'?0:3)
        }
      }
      for(let i=0;i<14;i++){
        const a=rand()*tau,d=.19+rand()*r*.47,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d
        const size=.018+rand()*.032,b=floor(u,v,size)
        if(b)place(stones,u,b+.006,v,size,size*.51,size*.76,a,i%2?0x9b8a6a:0x726e56)
      }
      const fallen=season===2?48:season===0&&flower?31:11
      for(let i=0;i<fallen;i++){
        const a=rand()*tau,d=.27+rand()*r,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d
        const size=.032+rand()*.05,b=floor(u,v,size),petal=flower&&season===0&&i%3
        if(!b)continue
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
  const beds=[],floor=lawnMap(scene,beds),grass=meadow(scene,floor)
  const roots=undergrowth(scene,trees,floor,beds)
  const canopies=new Set(),lawns=new Set()
  scene.traverse(m=>{
    const season=m.material?.userData?.leafSeason
    if(season)canopies.add(season)
    if(['SouthAvenueGreen','CentralGreen','Campus_202121397'].includes(m.name))lawns.add(m.material)
  })
  let moisture=0
  return function update(t,dt,state){
    const season=state.season??1
    const rain=state.raining||[2,4,5,7].includes(state.weather)?state.rain??.58:0
    moisture=Math.max(rain,moisture-dt/52)
    for(const u of canopies)u.value=season
    for(const m of lawns)m.color.set(turf[season]).multiplyScalar(1-moisture*.27)
    grass(t,state,moisture,season)
    roots(t,state,season,moisture)
  }
}
