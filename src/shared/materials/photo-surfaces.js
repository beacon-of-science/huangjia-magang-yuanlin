import * as T from 'three'
import {paint} from '../utils/draw.js'

const grain={},clamp=T.MathUtils.clamp
let shoreline

// Each quadrilateral is a separate, solid part of an elevation. Share one image
// per entrance and keep the opening, open doors and the view through it in 3D.
const elevations=new WeakMap()
export function photoFace(k,photo,name,[x,y,z,w,h],[l,t,r,b,dr=0,dl=0,slant=0]){
  if(!elevations.has(photo)){
    const map=new T.Texture(photo)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.needsUpdate=true
    map.name='SMU_'+name
    elevations.set(photo,new T.MeshStandardMaterial({name:'Photographic masonry',map,roughness:.84,
      emissiveMap:map,emissive:0xffffff,emissiveIntensity:.34}))
  }
  const geo=new T.PlaneGeometry(w,h,6,6),uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i)
    const col=l+(r-l)*u+v*(dl+(dr-dl)*u),row=t+v*(b-t)+slant*u
    uv.setXY(i,col/photo.naturalWidth,1-row/photo.naturalHeight)
  }
  const part=k.mesh(geo,elevations.get(photo),x,y,z,false)
  part.name='Photo_'+name
  return part
}

// Extract fine relief only. Remove the cast shadows and uneven lighting in a
// small photographic patch, then mirror at the boundary to make it periodic.
function sample(photo,x,y,w,h){
  const c=document.createElement('canvas').getContext('2d')
  c.canvas.width=w;c.canvas.height=h;c.drawImage(photo,-x,-y)
  const data=c.getImageData(0,0,w,h).data
  const luminance=Float32Array.from({length:w*h},(_,i)=>.25*data[4*i]+.6*data[4*i+1]+.15*data[4*i+2])
  const residual=luminance.map((p,i)=>{
    const a=i%w,b=Math.floor(i/w)
    let total=0
    for(let j=-3;j<=3;j++)for(let u=-3;u<=3;u++)total+=luminance[clamp(b+j,0,h-1)*w+clamp(a+u,0,w-1)]
    return p-total/49
  })
  const rms=Math.max(1,Math.sqrt(residual.reduce((s,p)=>s+p*p,0)/residual.length))
  const mirror=(x,n)=>n-.5-Math.abs((x%(2*n))-(n-.5))
  return (i,j)=>clamp(residual[Math.floor(mirror(j,h))*w+Math.floor(mirror(i,w))]/rms,-2.2,2.2)
}

export function prepareSurfaces(dorm,gate,arena,lake){
  grain.brick=sample(dorm,243,185,48,44)
  grain.clay=sample(dorm,557,187,33,76)
  grain.stone=sample(dorm,65,409,123,44)
  grain.amber=sample(gate,253,192,180,17)
  grain.slate=sample(arena,298,241,91,14)
  shoreline=lake
}

// Apply two differently scaled samples. The field is periodic in both axes
// even where a piece of masonry wraps several times around a corner.
export function patina(ctx,kind,strength=5){
  const f=grain[kind]
  if(!f)return
  const {width:w,height:h}=ctx.canvas,image=ctx.getImageData(0,0,w,h),data=image.data
  const detail=kind==='brick'?grain.clay:f
  const mirror=(x,n)=>Math.min(x,n-1-x)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=mirror(i,w),v=mirror(j,h),offset=4*(j*w+i)
    const value=strength*(.73*f(u,v)+.54*detail((u>>1)+15,(v>>1)+9))
    for(let k=0;k<3;k++)data[offset+k]+=value
  }
  ctx.putImageData(image,0,0)
}

export function reflectedTrees(c,x,y,w,h,variant,opacity=.2){
  if(!shoreline)return
  c.save();c.globalAlpha=opacity;c.globalCompositeOperation='soft-light'
  c.drawImage(shoreline,35+(variant*71)%495,130,172,180,x,y,w,h);c.restore()
}

// Generate a linear tangent-space normal map so both the game and the GLB
// carry the same joint relief. Colour values aren't used as surface heights.
export function surfaceNormal(size,height,name){
  const map=paint(size,size,c=>{
    const a=c.createImageData(size,size),p=a.data
    const field=Float32Array.from({length:size*size},(_,i)=>height(i%size,Math.floor(i/size)))
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const off=j*size+i
      const dx=field[j*size+(i+size-1)%size]-field[j*size+(i+1)%size]
      const dy=field[((j+1)%size)*size+i]-field[((j+size-1)%size)*size+i]
      const scale=127/Math.hypot(dx,dy,1)
      p[4*off]=128+dx*scale;p[4*off+1]=128+dy*scale;p[4*off+2]=128+scale;p[4*off+3]=255
    }
    c.putImageData(a,0,0)
  })
  map.name=name;map.colorSpace=T.NoColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

let relief
export function wallRelief(){
  return relief??=surfaceNormal(768,(x,y)=>{
    const j=y%16,i=(x+(Math.floor(y/16)%2)*24)%48
    return .32*Math.min(1,i,j)+.033*(grain.brick?.(x,y)||0)
  },'SMU_Brick_Joints')
}

export function brickSurface(color){
  const map=paint(768,768,c=>{
    c.fillStyle='#c29883';c.fillRect(0,0,768,768)
    const base=new T.Color(color)
    const shades=[.93,1.07,.89,.98,1.04,1,.97,1.1,.96].map(t=>'#'+base.clone().multiplyScalar(t).getHexString())
    for(let j=0;j<48;j++)for(let i=0;i<=16;i++){
      const x=i*48-(j%2)*24,y=j*16,n=i%16
      c.fillStyle=shades[(n*103+j*37+n*j*3+n*n+3*j*j)%shades.length];c.fillRect(x+1,y+1,47,15)
      c.fillStyle='#3f150f32';c.fillRect(x+1,y+1,47,1.1)
    }
    patina(c,'brick',6)
  })
  map.name='SMU_Clay_'+color.toString(16);map.wrapS=map.wrapT=T.RepeatWrapping
  return new T.MeshStandardMaterial({name:'CampusBrick',map,normalMap:wallRelief(),roughness:.89,side:T.DoubleSide})
}

let tileNormal
export function glazedTile(color,slate){
  const size=512,step=64
  const map=paint(size,size,(c,w,h)=>{
    const base=new T.Color(color)
    for(let i=0;i<8;i++)for(let j=0;j<4;j++){
      const x=i*step,y=j*128,g=c.createLinearGradient(x,0,x+step,0)
      const tint=.91+.16*((29*i+41*j+i*j*7)%17)/16
      ;[.55,.7,1,1.31,1.09,.78,.56,.67,.77].forEach((k,n)=>g.addColorStop(n/8,'#'+base.clone().multiplyScalar(tint*k).getHexString()))
      c.fillStyle=g;c.fillRect(x,y,step,128)
      c.fillStyle='#1b171569';c.fillRect(x,y,step,5);c.fillStyle='#fff5e166';c.fillRect(x,y+5,step,2)
    }
    patina(c,slate?'slate':'amber',5)
  })
  map.name=slate?'SMU_Slate':'SMU_Amber';map.wrapS=map.wrapT=T.RepeatWrapping
  tileNormal??=surfaceNormal(size,(x,y)=>{
    const u=x%step/step,v=y%128
    return 5.4*Math.cos((u-.38)*Math.PI*2)+.8*Math.min(1,Math.abs(v-2)/3)
  },'SMU_Tile_Ribs')
  return new T.MeshStandardMaterial({name:slate?'SlateTile':'AmberTile',map,normalMap:tileNormal,roughness:.52,side:T.DoubleSide})
}
