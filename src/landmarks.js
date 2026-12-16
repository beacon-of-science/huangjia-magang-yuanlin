import * as T from 'three'
import {altar,terraces,pavilion,locationOf,guixin,libraryArcade} from './layout.js'

const granite=0xcac6ba,white=0xeee7d5,red=0x9c3926,rose=0xc15d38,dark=0x552e29,glaze=0x2b554e,brass=0xc49754

// Offset along the facade's local tangent and outward normal, preserving the measured skew.
export function frontSteps(k,id){
  const {x,z,c,s,w,rise,steps,tread,landing,h,yaw,rest=0}=terraces[id]
  const rotation=[0,-yaw,0]
  const at=(u,y,v)=>[x+u*c-v*s,y,z+u*s+v*c]
  function box(color,u,y,v,width,dy,d){k.box(color,...at(u,y,v),width,dy,d,rotation)}
  box(white,0,h/2,landing/2,w,h,landing+.24)
  for(let j=0;j<steps;j++){
    const top=h-j*rise,d=landing+tread*(j+.5)+(j>=steps/2?rest:0)
    box(id===1?0xaaa9a6:granite,0,top/2,d,w,top,tread+.004)
    box(id===1?0xd4d2c9:white,0,top-.018,d+tread*.5,w,.036,.056)
  }
  const mid=landing+tread*steps/2
  if(rest)box(granite,0,h/4,mid+rest/2,w,h/2,rest+.02)
  for(const sign of [-1,1]){
    for(const [edge,half] of id===1?libraryArcade.beds:[[w/2-.19],[w/2-4]]){
      if(id===1){
        // The planted strips on the stair are bounded by sloped stone copings.
        const u=sign*edge,run=steps*tread,stone=0xdcdad2
        for(let j=0;j<steps;j++){
          const d=landing+tread*(j+.5),y=h-j*rise+.44
          const [px,,pz]=at(u,0,d)
          k.wall(px,pz,half*2+.26,tread+.004,y+.58,0,-yaw)
          box(granite,u,y/2,d,half*2,y,tread+.007)
          box(0x4c612d,u,y+.18,d,half*2-.33,.39,tread+.01)
          for(const side of [-1,1]){
            const col=[0x5f7f34,0x435f2d,0x78953c,0x526e33][(j*3+side+sign+4)%4]
            k.blob(col,...at(u+side*half*.32,y+.34+.05*Math.sin(5*j+side),d),half*.61,.31,.42,[0,j,0])
          }
        }
        for(const side of [-1,1]){
          const centre=u+half*side
          for(const [dy,width] of [[.43,.26],[.63,.31]])k.beam(stone,at(centre,h+dy,landing),at(centre,dy,landing+run),width,true)
          for(let j=0;j<=steps;j+=6){
            const d=landing+tread*j,y=h-rise*j
            box(stone,centre,y+.54,d,.35,1.07,.41)
            box(white,centre,y+1.06,d,.41,.11,.46)
          }
        }
        for(const j of [0,steps])box(stone,u,h-rise*j+.38,landing+j*tread,half*2,.75,.23)
        continue
      }
      for(let j=0;j<=steps;j+=2){
        const d=landing+tread*j+(j>steps/2?rest:0),y=h-j*rise
        box(white,edge*sign,y+.43,d,.24,1.05,.24)
        k.orb(granite,...at(edge*sign,y+1,d),.15,.18,.15)
      }
      for(const y of [.31,.84]){
        const line=[[landing,h],[mid,h/2],[mid+rest,h/2],[landing+steps*tread+rest,0]]
        for(let i=1;i<line.length;i++)k.beam(granite,...line.slice(i-1,i+1).map(([v,r])=>at(edge*sign,r+y,v)),.135,true)
      }
    }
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
  for(const [name,[x,z],r] of [['牡丹亭',pavilion,4.35],['芙蓉亭',locationOf('芙蓉亭'),3.8],['荷亭',locationOf('荷亭'),3.4],['桂馨亭',guixin,3.7]]){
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
    const south=name==='桂馨亭'
    k.sign(name,x,3.31,z+r*.72*(south?-1:1),2.34,.68,south?Math.PI:0)
    if(south)for(const s of [-1,1]){
      for(let j=0;j<4;j++)k.box(0x8d5333,x+s*(2.29+j*.124),.46,z,.112,.091,2.31)
      for(const d of [-.87,.87])k.box(0x827a70,x+s*2.47,.215,z+d,.37,.43,.21)
    }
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
