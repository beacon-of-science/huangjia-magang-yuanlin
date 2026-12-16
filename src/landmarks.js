import * as T from 'three'
import {altar,terraces,pavilion,locationOf} from './layout.js'

const granite=0xcac6ba,white=0xeee7d5,red=0x9c3926,rose=0xc15d38,dark=0x552e29,glaze=0x2b554e,brass=0xc49754

// Offset along the facade's local tangent and outward normal, preserving the measured skew.
export function portico(k,site,height,roof){
  const {x,z,c,s,w,rise,steps,tread,landing,h,yaw}=terraces[site.id]
  const library=site.id===1,rotation=[0,-yaw,0]
  const at=(u,y,v)=>[x+u*c-v*s,y,z+u*s+v*c]
  function box(color,u,y,v,width,dy,d){k.box(color,...at(u,y,v),width,dy,d,rotation)}
  function column(u,v,top,r){
    const [a,,b]=at(u,0,v)
    k.cyl(red,a,(h+top)/2,b,r,top-h)
    box(granite,u,h+.22,v,r*3,.44,r*3)
    for(const [y,q,mat] of [[h+.49,1.36,white],[h+.62,1.16,dark],[top-1.12,1.04,brass],[top-.92,1.12,glaze]])k.cyl(mat,a,y,b,r*q,.115)
    for(let i=0;i<3;i++)box([dark,glaze,rose][i],u,top-.69+i*.25,v,r*(2.6+i*1.5),.24,r*(2.8+i*.86))
    k.wall(a,b,r*2.8,r*2.8,top)
  }
  box(white,0,h/2,landing/2,w,h,landing+.24)
  for(let j=0;j<steps;j++){
    const top=h-j*rise,d=landing+tread*(j+.5)
    box(granite,0,top/2,d,w,top,tread+.004)
    box(white,0,top-.018,d+tread*.5,w,.036,.056)
  }
  for(const sign of [-1,1]){
    for(const edge of [w/2-.19,w/2-4]){
      for(let j=0;j<=steps;j+=2){
        const d=landing+tread*j,y=h-j*rise
        box(white,edge*sign,y+.43,d,.24,1.05,.24)
        k.orb(granite,...at(edge*sign,y+1,d),.15,.18,.15)
      }
      for(const y of [.31,.84])k.beam(granite,at(edge*sign,h+y,landing),at(edge*sign,y,landing+steps*tread),.135,true)
    }
  }
  // Recessed entry glazing, screen mullions, stone sills and a two-storey covered threshold.
  const breadth=library?22:18,top=library?12.1:10.4
  const lintel=library?6.5:h
  if(library){
    const arch=new T.Shape();arch.moveTo(-3.4,7.9);arch.lineTo(-3.4,3.12)
    arch.absarc(0,3.12,3.4,Math.PI,0,true);arch.lineTo(3.4,7.9);arch.closePath()
    const surround=new T.ExtrudeGeometry(arch,{depth:.48,bevelEnabled:false})
    k.mesh(surround,new T.MeshLambertMaterial({color:granite}),x,.04,z+.76)
    for(let i=0;i<=32;i++){
      const a=i*Math.PI/32
      k.box(i===16?rose:0xc6a576,...at(3.41*Math.cos(a),3.16+3.41*Math.sin(a),1.25),.34,.39,.16,[0,-yaw,a])
    }
  }
  box(dark,0,(lintel+top)/2,.45,breadth+.4,top-lintel,.55)
  for(let i=-7;i<=7;i++){
    const u=i*breadth/15
    if(library&&Math.abs(i)<=2)continue
    box(i%3===0?0x234247:0x375862,u,(h+top)/2,.79,breadth/15-.096,top-h-.55,.093)
    box(0x784535,u,h+3.7,.85,breadth/15,.12,.09)
    if(Math.abs(i)<3)box(brass,u+.52,h+1.5,.94,.04,.92,.09)
  }
  for(const sign of [-1,1]){
    for(const dist of [3.8,7.65,11.04])column(dist*sign,3.25,top,.41)
    if(library)column(13.5*sign,3.25,top,.36)
  }
  const span=library?29:24
  for(let i=0;i<4;i++)box([dark,glaze,brass,red][i],0,top-.59+i*.19,2.43,span+i*.34,.19,4.64+i*.14)
  for(let i=-18;i<=18;i++)box(i%2?glaze:rose,span*i/37,top+.13,4.78,.27,.36,1.78)
  box(dark,0,top-1.52,3.53,8.4,1.82,.34)
  k.sign(library?'图书馆':'行政楼',...at(0,top-1.5,3.74),7.78,1.64,-yaw)
  roof(x,top+.38,z+1.12,span+2.45,9.37,2.23,true)
  k.wall(x,z+2.6,span,5.7,2.01,top-1)
  for(const sign of [-1,1]){
    const length=library?35:45,centre=sign*(length/2+span/2)
    const rows=library?[2,4,6]:[1,3]
    for(const j of rows){
      const y=j*height/site.block.levels
      box(granite,centre,y,.77,length,.36,1.92)
      box(white,centre,y+.41,1.61,length,.69,.17)
      box(red,centre,y+.83,1.61,length,.12,.22)
      for(let n=0;n<length;n+=2.4)box(white,centre+n-length*.5,y+.39,1.62,.21,1.02,.28)
    }
    for(let i=0;i<=8;i++){
      const u=centre+length*(i/8-.5)
      box(library?0xa54a32:0xb55337,u,height*.49,1.07,.6,height*.98,.75)
      box(granite,u,.69,1.07,.76,1.38,.92)
      const [a,,b]=at(u,0,1.07);k.wall(a,b,.63,.75,height)
    }
    box(dark,centre,height-.39,.68,length,.8,2.72)
    box(rose,centre,height-.1,1.95,length,.17,.27)
  }
  if(!library){
    box(0x924331,0,height+1.92,-12.53,27,4.76,22)
    for(let i=-5;i<=5;i++)box(0x3a5859,i*2.3,height+2.47,-1.4,1.66,2.43,.2)
    roof(x,height+4.42,z-12.45,35,27,3.8,true)
    for(const sign of [-1,1])roof(x+sign*51,height+1.26,z-12.65,23.76,26.6,3.56)
  }
}

// A radial roof uses an eased height profile and separate profile rings for the exposed soffit.
function circularRoof(k,mat,x,z,y,r,inner,rise,spokes){
  const verts=[],uvs=[],indices=[],rows=9,segments=spokes*6
  const pt=(u,t)=>{
    const a=u*2*Math.PI,radius=T.MathUtils.lerp(r,inner,t)
    const up=rise*(.48*t+.52*t*t)+.12*(1-t)**3*Math.cos(a*spokes)
    return [x+Math.sin(a)*radius,y+up,z+Math.cos(a)*radius]
  }
  for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
    const u=i/segments,t=j/rows,n=j*(segments+1)+i
    verts.push(...pt(u,t));uvs.push(u*spokes*2.5,t*(r-inner)/1.25)
    if(i<segments&&j<rows)indices.push(n,n+1,n+segments+1,n+1,n+segments+2,n+segments+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals()
  k.mesh(geo,mat,0,0,0).name='Radial glazed roof'
  for(let i=0;i<spokes;i++)for(let j=0;j<rows;j++)k.beam(0x893e29,pt(i/spokes,j/rows),pt(i/spokes,(j+1)/rows),.108,true)
}

export function pavilions(k,tiles){
  for(const [name,[x,z],r] of [['牡丹亭',pavilion,4.35],['芙蓉亭',locationOf('芙蓉亭'),3.8],['荷亭',locationOf('荷亭'),3.4]]){
    const angle=name==='牡丹亭'?.39:0
    const at=(j,y,d)=>[x+Math.sin(angle+j*Math.PI/3)*d,y,z+Math.cos(angle+j*Math.PI/3)*d]
    k.mesh(new T.CylinderGeometry(r+.2,r+.31,.16,48),new T.MeshLambertMaterial({color:granite}),x,-.061,z).name=name
    for(let i=0;i<6;i++){
      const [a,,b]=at(i+.5,0,r*.8)
      k.cyl(red,a,2.03,b,.17,4.07);k.cyl(white,a,.18,b,.26,.36);k.wall(a,b,.35,.35,4.2)
      for(const [h,c] of [[3.65,glaze],[3.89,dark],[4.11,rose]])k.beam(c,at(i+.5,h,r*.82),at(i-.5,h,r*.82),.24,true)
      if(i%3)for(const h of [.54,1.08])k.beam(dark,at(i+.5,h,r*.8),at(i-.5,h,r*.8),.13,true)
    }
    circularRoof(k,tiles,x,z,4.11,r+.65,.21,2.52,6)
    k.mesh(new T.CylinderGeometry(r+.14,r,.16,48),new T.MeshLambertMaterial({color:dark}),x,4.15,z)
    k.orb(brass,x,6.88,z,.27,.46,.27)
    k.sign(name,x,3.31,z+r*.72,2.34,.68)
  }
}

export function rotunda(k,tiles){
  const {x,z,w}=altar,r=w*.5
  function disc(radius,base,h,color){
    k.mesh(new T.CylinderGeometry(radius,radius,h,80),new T.MeshLambertMaterial({color}),x,base+h/2,z)
  }
  for(let j=0;j<7;j++)disc(18.8-j*.41,j*.15,.15,j%2?0xe0d6bf:0xd1c7b5)
  const around=(u,radius,y)=>[x+radius*Math.sin(u),y,z+radius*Math.cos(u)]
  for(let i=0;i<64;i++){
    const a=2*Math.PI*i/64,b=2*Math.PI*(i+1)/64
    if((i+2)%16<4)continue
    const v=around(a,15.4,1.59)
    k.cyl(white,...v,.125,1.14);k.orb(granite,v[0],2.19,v[2],.14,.18,.14)
    k.wall(v[0],v[2],.22,.22,2.24)
    for(const y of [1.27,1.96])k.beam(white,around(a,15.4,y),around(b,15.4,y),.145,true)
  }
  for(const [i,[radius,y,h]] of [[r,1.05,5.28],[r*.783,8.36,3.74],[r*.55,14.3,3.15]].entries()){
    disc(radius+.38,y,.29,dark);disc(radius+.11,y+.29,h-.4,red)
    const n=32-i*8
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n
      const [u,v,b]=around(a,radius+.19,y+h*.49)
      k.box(0x342f32,u,v,b,2*Math.PI*radius/n-.44,h*.78,.17,[0,a,0])
      for(const offset of [-.61,0,.61])k.box(0xaa4c30,u+offset*Math.cos(a)+.1*Math.sin(a),v,b-offset*Math.sin(a)+.1*Math.cos(a),.066,h*.78,.085,[0,a,0])
      k.cyl(rose,...around(a+Math.PI/n,radius+.92,y+h/2),.199,h)
      k.box(glaze,...around(a+Math.PI/n,radius+.95,y+h-.32),.86,.51,1.44,[0,a,0])
    }
    disc(radius+1.79,y+h,.31,dark);disc(radius+1.7,y+h+.3,.14,brass)
    circularRoof(k,tiles,x,z,y+h+.51,radius+2.05,i===2?.43:radius*.7,i===2?5.43:2.73,n)
  }
  k.cyl(brass,x,24.11,z,.29,2.33);k.orb(brass,x,25.48,z,.45,.62,.45)
  disc(.84,23.26,.44,dark)
  k.box(dark,x,3.02,z-r-.33,2.51,3.93,.29)
  for(const side of [-1,1]){
    k.box(0x914330,x+.59*side,2.97,z-r-.54,1.12,3.66,.1)
    k.orb(brass,x+.16*side,2.6,z-r-.63,.073,.073,.073)
  }
  k.sign('紫荆坛',x,5.5,z-r-1.01,3.56,.94,Math.PI)
}
