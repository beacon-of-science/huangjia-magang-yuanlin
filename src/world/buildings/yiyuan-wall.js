import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {paint} from '../../shared/utils/draw.js'
import {plantRandom} from '../vegetation/foliage-textures.js'

// SMU, 南医秋色 (info/1140/29399.htm), photograph above 在怡园.
// Garden study only. Dimensions, lattice patterns and side gate colours are inferred.
const pi=Math.PI, sides=[-1,1], plaster=0xf1f1e9, slate=0x434c50, stone=0x808b88
const point=([u,y])=>new T.Vector2(u,y)
const outline=points=>new T.Shape(points.map(point))
const hole=points=>new T.Path(points.map(point))
const moonCentre=1.72,lintel=3.86,chamfer=.54

function polygon(x,y,r,n){
  return Array.from({length:n},(_,i)=>{
    const a=(i+.5)*2*pi/n
    return [x+Math.cos(a)*r,y+Math.sin(a)*r]
  })
}

// Clip each concentric moulding independently at grade. No bottom chord or sill.
function opening(gap,moon,offset){
  if(!moon){
    const w=gap+offset, h=lintel+offset, cut=chamfer+offset*(2-Math.SQRT2)
    return [[-w,0],[-w,h-cut],[-w+cut,h],[w-cut,h],[w,h-cut],[w,0]]
  }
  const r=Math.hypot(gap,moonCentre)+offset,end=Math.acos(-moonCentre/r)
  return Array.from({length:81},(_,i)=>{
    const a=end*(i/40-1)
    return [r*Math.sin(a),moonCentre+r*Math.cos(a)]
  })
}

// Use one stone inscription for both faces of all four gates. On the east side
// the whole tablet, including the characters, follows the radius of the reveal.
function tablet(faces,solid,at,yaw,crown,moon){
  const r=crown-moonCentre+.62
  function edge(u,h){
    return moon?[(r+h)*Math.sin(u/r),moonCentre+(r+h)*Math.cos(u/r)]:[u,crown+.62+h]
  }
  const steps=moon?20:1
  const curve=h=>Array.from({length:steps+1},(_,i)=>edge(.9*(2*i/steps-1),h))
  solid(outline([...curve(-.304),...curve(.304).reverse()]),.414,0x525f63)
  for(const s of sides){
    const plane=new T.PlaneGeometry(1.74,.548,steps),p=plane.attributes.position
    for(let i=0;i<p.count;i++)p.setXY(i,...edge(p.getX(i),p.getY(i)))
    faces.push(plane.rotateY(yaw+(s<0?pi:0)).translate(...at(0,0,s*.21)))
  }
}

function inscription(){
  const map=paint(512,162,(c,w,h)=>{
    c.fillStyle='#98aaa9';c.fillRect(0,0,w,h)
    c.strokeStyle='#536565';c.lineWidth=4;c.strokeRect(8,8,w-16,h-16)
    c.font='bold 126px STKaiti,KaiTi,DFKai-SB,serif';c.textAlign='center';c.textBaseline='middle'
    for(const [i,ch] of ['怡','园'].entries()){
      const x=w*(.311+i*.378)
      c.fillStyle='#c8d1c7';c.fillText(ch,x+2,89)
      c.fillStyle='#233635';c.fillText(ch,x,86)
    }
  })
  map.name='Yiyuan_Inscription'
  return map
}

function batch(k,name){
  const positions=[],colors=[],indices=[],tint=new T.Color()
  function quad(color,a,b,c,d){
    const i=positions.length/3
    tint.setHex(color)
    for(const p of [a,b,c,d]){positions.push(...p);colors.push(tint.r,tint.g,tint.b)}
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices);g.computeVertexNormals()
    k.mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0).name=name
  }
  return {quad,finish}
}

// The outer edge of each tiled run extends into a 45 degree mitre at the corners.
function coping(quad,at,half,count,top){
  const roof=(u,v,h)=>at(u+Math.sign(u)*v*Math.max(0,1-(half-Math.abs(u))/1.4),top(u)+h,v)
  const profile=[[-.17,-.16],[-.22,-.11],[-.22,-.035],[-.4,.005],[-.4,.082],
    [-.08,.234],[-.08,.292],[.08,.292],[.08,.234],[.4,.082],[.4,.005],[.22,-.035],[.22,-.11],[.17,-.16]]
  const tones=[0x95a09e,0xd2d8d3,0x323a41,slate,0x465058,0x303b42,0x606b6f,
    0x303b42,0x465058,slate,0x323a41,0xd2d8d3,0x95a09e]
  const tiles=[0x475258,0x414b54,0x4e5962,0x454f55,0x49545e]
  for(let i=0;i<count;i++){
    const u=half*(2*i/count-1),step=2*half/count
    for(let j=0;j<tones.length;j++){
      const [v,h]=profile[j],[w,b]=profile[j+1]
      quad(j===4||j===8?tiles[i%tiles.length]:tones[j],roof(u,v,h),roof(u+step,v,h),roof(u+step,w,b),roof(u,w,b))
    }
    for(const sign of sides){
      const rib=(a,v,y)=>roof(u+step*(.5+.29*Math.cos(a)),v*sign,y+.061*Math.sin(a))
      for(let j=0;j<4;j++){
        const a=j*pi/4,b=a+pi/4
        quad(tiles[(i+2)%tiles.length],rib(a,.06,.24),rib(b,.06,.24),rib(b,.425,.072),rib(a,.425,.072))
      }
    }
  }
}

function fretwork(k,at,solid,u,round){
  const y=1.47,n=round?32:8,r=round?.69:.738
  function rim(x,b,outer,inner,splits,depth,tone){
    const frame=outline(polygon(x,b,outer,splits))
    frame.holes.push(hole(polygon(x,b,inner,splits)))
    solid(frame,depth,tone)
  }
  rim(u,y,r+.05,r-.04,n,.39,stone)
  rim(u,y,r-.04,r-.105,n,.435,0xb7c4be)
  rim(u,y,r-.105,r-.14,n,.32,slate)
  const bar=(a,b)=>k.beam(0x586a66,at(u+a[0],y+a[1],0),at(u+b[0],y+b[1],0),.054,true)
  if(round){
    for(const s of sides){
      rim(u+s*.267,y,.293,.245,20,.087,0x576a66)
      rim(u,y+s*.267,.293,.245,20,.076,0x576a66)
    }
  }else{
    const inner=polygon(0,0,.255,8),outer=polygon(0,0,.62,8)
    for(let i=0;i<8;i++){
      const a=inner[i],b=inner[(i+1)%8],tip=[(a[0]+b[0])*1.12,(a[1]+b[1])*1.12]
      bar(a,b);bar(a,outer[i]);bar(a,tip);bar(b,tip)
    }
  }
  return hole(polygon(u,y,r,n))
}

// Keep the bamboo roots inside the wall. Slender sprays lean along the run.
function planting(k,at,stem,quad,random,half,nx,nz){
  const greens=[0x365d42,0x426f45,0x698c46,0x88a34e,0x547b3c]
  function spray(u,y,v,reach,depth,rise){
    const along=t=>at(u+reach*t,y+rise*t+.105*Math.sin(pi*t),v+depth*t)
    stem(0x556936,along(0),along(.47),.012)
    stem(0x607438,along(.47),along(1),.009)
    for(let j=0;j<13;j++){
      const t=.23+.062*j,s=j%2?1:-1
      const a=along(t),len=.39+random()*.32,du=Math.sign(reach)*len*(.23+random()*.62)
      const dv=s*len*.4,dy=(.4-t-random()*.54)*len,w=.018+random()*.021
      const mid=d=>at(u+reach*t+du*.43,a[1]+dy*.43+.053+d*w,v+depth*t+dv*.43+d*w*.6*s)
      quad(greens[Math.floor(random()*greens.length)],a,mid(1),at(u+reach*t+du,a[1]+dy,v+depth*t+dv),mid(-1))
    }
  }
  for(const s of sides){
    const centres=nx?[half*.485]:[half*.33,half*.67]
    for(const centre of centres){
      const height=(nx===-1?6.7:4.5)+random()*1.45
      for(let i=0;i<7;i++){
        const u=s*centre+(random()-.5)*1.25,v=-1.3+random()*.47
        const h=height*(.59+random()*.47),lean=(random()-.5)*1.15,dv=(random()-.5)*.29
        const r=.033+random()*.025,stalk=t=>at(u+lean*t,h*t,v+dv*t)
        stem(i%2?0x647939:0x445f38,stalk(-.02),stalk(1),r)
        const steps=Math.round(h/.53)
        for(let j=1;j<=steps;j++){
          const t=j/steps
          stem(0x96a359,stalk(t-.006),stalk(t),r*(1.27-.22*t))
          if(j<steps-4)continue
          spray(u+lean*t,h*t,v+dv*t,((i+j)%2?1:-1)*(.54+random()*.62),random()*.52-.26,random()*.84-.29)
          if(j===steps)spray(u+lean*t,h*t,v+dv*t,((i+j)%2?-1:1)*.69,.24,.54)
        }
      }
    }
    for(let j=0;3.72+j*.94<=half-4;j++){
      const u=s*(3.72+j*.94),v=-.68-random()*.34,h=.19+random()*.32
      k.blob(j%3?0x52763d:0x769344,...at(u,h*.64,v),nx?.44:.78,h,nz?.44:.78,[.08,0,.09],false)
      for(let i=0;i<3;i++){
        const d=u+random()-.5,b=.1+random()*.19
        k.blob(greens[(j+i)%5],...at(d,b,v-.38),.34,b,.32,[0,random()*pi,.21],false)
      }
    }
  }
}

export function buildYiyuanWall(k,plan){
  const {x,z,halfX,halfZ,open}=plan
  // Allow a .335 m player capsule to travel along the edge of the specified lane.
  const gap=Math.max(2.4,open+.38),random=plantRandom(38,29399)
  const masonry=[],tablets=[],eaves=batch(k,'Yiyuan_TileCoping'),leaves=batch(k,'Yiyuan_BambooLeaves')
  const culm=new T.CylinderGeometry(.79,1,1,6,1,true)
  const up=new T.Vector3(0,1,0),axis=new T.Vector3(),turn=new T.Quaternion()
  function stem(color,a,b,r){
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const length=axis.length()
    turn.setFromUnitVectors(up,axis.normalize())
    k.instance(culm,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,length,r,turn)
  }

  // Positive local v faces outwards. West is +X and the lake gate is on -X.
  function side(nx,nz,trim){
    const moon=nx===-1,half=nx?halfZ:halfX,yaw=Math.atan2(nx,nz)
    const cx=x+nx*halfX,cz=z+nz*halfZ
    const at=(u,y,v)=>[cx+nz*u+nx*v,y,cz-nx*u+nz*v]
    const box=(color,u,y,v,w,h,d)=>k.box(color,...at(u,y,v),nx?d:w,h,nx?w:d)
    function wall(a,b,base,h){
      const [px,,pz]=at((a+b)/2,0,0)
      k.wall(px,pz,nx?.42:b-a,nx?b-a:.42,h,base)
    }
    function solid(shape,depth,color){
      const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
      g.deleteAttribute('uv')
      g.translate(0,0,-depth/2).rotateY(yaw).translate(cx,0,cz)
      const colors=new Float32Array(g.attributes.position.count*3),c=new T.Color(color)
      for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
      g.setAttribute('color',new T.BufferAttribute(colors,3));masonry.push(g)
    }
    const radius=Math.hypot(gap,moonCentre),crown=moon?moonCentre+radius:lintel,span=gap+3.85
    const top=u=>2.48+(crown+1.22-2.48)*(.5+.5*Math.cos(pi*Math.min(1,Math.abs(u)/span)))
    const count=2*Math.round(half/.23)
    const contour=[[-half,0],...opening(gap,moon,.245),[half,0]]
    for(let i=0;i<=count;i++){
      const u=half*(1-2*i/count)
      contour.push([u,top(u)])
    }
    const face=outline(contour)
    tablet(tablets,solid,at,yaw,crown,moon)
    for(const [a,b,depth,color] of [[0,.055,.49,0x9baaa7],[.055,.218,.45,trim],[.218,.255,.39,slate]]){
      solid(outline([...opening(gap,moon,a),...opening(gap,moon,b).reverse()]),depth,color)
    }
    for(const s of sides){
      const windows=nx?[half*.715]:[half*.342,half*.571,half*.8]
      for(const [i,u] of windows.entries()){
        face.holes.push(fretwork(k,at,solid,s*u,i%2===0))
        if(i===0)continue
        const mid=s*(u+windows[i-1])/2
        box(plaster,mid,1.33,0,.31,2.08,.407)
        box(stone,mid,.302,0,.39,.43,.49)
        box(0xcbd0c8,mid,2.29,0,.39,.114,.46)
      }
      const start=moon?Math.sqrt((radius+.235)**2-(moonCentre-.46)**2):gap+.23
      const run=half-start,blocks=Math.ceil(run/1.04)
      box(slate,s*(half+start)/2,.143,0,run,.43,.41)
      box(0xb2bab4,s*(half+start)/2,.409,0,run,.102,.462)
      for(let j=0;j<blocks;j++){
        box([0x7d8989,0x8b9390,0x84908d][j%3],s*(start+(j+.5)*run/blocks),.191,0,run/blocks-.013,.31,.434)
      }

      // A solid run behind the fretwork, then shallow steps following the arch.
      const shoulder=moon?radius:gap
      const segment=(a,b,base,h)=>wall(s<0?-b:a,s<0?-a:b,base,h)
      segment(shoulder,half,0,2.48)
      for(let i=0;i<5;i++){
        const a=shoulder+(span-shoulder)*i/5,b=a+(span-shoulder)/5
        segment(a,b,2.48,top((a+b)/2)-2.48)
      }
      if(moon){
        for(let i=0;i<4;i++){
          const h=moonCentre/4,y=i*h
          segment(Math.sqrt(radius**2-(moonCentre-y)**2),radius,y,h)
        }
      }
      for(let i=0;i<(moon?12:3);i++){
        const w=moon?radius/12:chamfer/3,b=shoulder-i*w,a=b-w
        const base=moon?moonCentre+Math.sqrt(radius**2-((a+b)/2)**2):lintel-chamfer+(i+.5)*w
        segment(a,b,base,top((a+b)/2)-base)
      }
      if(nx){
        box(plaster,s*half,1.39,0,.388,1.948,.388)
        box(stone,s*half,.164,0,.46,.464,.46)
        box(0xb2bab4,s*half,.415,0,.49,.105,.49)
      }
    }
    if(!moon)wall(-gap+chamfer,gap-chamfer,crown,top(0)-crown)
    solid(face,.34,plaster)
    coping(eaves.quad,at,half,count,top)
    planting(k,at,stem,leaves.quad,random,half,nx,nz)
  }
  side(-1,0,0x526473);side(1,0,0x9f5946)
  side(0,1,0x42776c);side(0,-1,0xb7874c)
  const walls=mergeVertices(mergeGeometries(masonry))
  k.mesh(walls,new T.MeshLambertMaterial({vertexColors:true}),0,0,0).name='Yiyuan_PlasterAndCarving'
  if(typeof document!=='undefined'){
    k.mesh(mergeGeometries(tablets),new T.MeshLambertMaterial({map:inscription()}),0,0,0,false).name='Yiyuan_Tablets'
  }
  eaves.finish();leaves.finish()
}
