import * as T from 'three'
import {paint} from './draw.js'
import {chunfengSites} from './layout.js'
import {archive,buildingRecord} from './building-references.js'

const vermilion=0xa65c4e,red=0xae513a,wood=0x57362f,dark=0x352725,ochre=0xce9960
const granite=0xb9b3a9,stone=0xe6dece,rail=0x56544a
const lobby=4.55,storey=3.22,eaves=lobby+5*storey

export function residenceKit(k,tiles){
  const pane=paint(512,512,c=>{
    const gradient=c.createLinearGradient(0,0,0,512)
    gradient.addColorStop(0,'#213333');gradient.addColorStop(.54,'#527276');gradient.addColorStop(1,'#24372f')
    c.fillStyle=gradient;c.fillRect(0,0,512,512)
    for(let u=0;u<2;u++){
      c.fillStyle='#74837b';c.fillRect(13+u*250,10,3,483)
      c.fillStyle='#172324';c.fillRect(243+u*250,0,13,512)
    }
    c.fillStyle='#2b2f2e';c.fillRect(0,121,512,12);c.fillRect(0,493,512,19)
    c.lineWidth=18;c.strokeStyle='#443b35';c.strokeRect(0,0,512,512)
  })
  const lit=paint(512,512,c=>{
    c.fillStyle='#000';c.fillRect(0,0,512,512)
    for(let j=0;j<5;j++)for(let i=0;i<6;i++)if((i*5+j*3)%7<3){
      c.fillStyle=(i+j)%3?'#ffdb9c':'#cde4df'
      c.fillRect(i*512/6+3,512-(j+1)*512/5+4,78,95)
    }
  })
  pane.wrapS=pane.wrapT=lit.wrapS=lit.wrapT=T.RepeatWrapping;lit.repeat.set(1/6,1/5)
  const glass=new T.MeshStandardMaterial({map:pane,roughness:.32,metalness:.15,emissiveMap:lit,emissive:0xffffff,emissiveIntensity:0,side:T.DoubleSide})
  glass.name='CampusWindows'
  const masonry=new T.MeshStandardMaterial({color:0xded2be,roughness:.9,side:T.DoubleSide})

  function board(text,x,y,z,w,h,vertical=false){
    const tex=paint(vertical?176:1280,vertical?896:224,(c,W,H)=>{
      c.fillStyle=vertical?'#3d2924':'#291f1c';c.fillRect(0,0,W,H)
      c.strokeStyle='#aa8355';c.lineWidth=3;c.strokeRect(8,8,W-16,H-16)
      c.textBaseline='middle';c.textAlign='center'
      c.font=`bold ${Math.floor((vertical?W:H)*.76)}px STKaiti,KaiTi,DFKai-SB,serif`
      Array.from(text).forEach((char,i)=>{
        const u=vertical?W/2:W*(.162+.676*(i+.5)/text.length)
        const v=vertical?H*(.08+.84*(i+.5)/text.length):H*.545
        c.fillStyle='#6a4e27';c.fillText(char,u+2,v+4);c.fillStyle='#e8c588';c.fillText(char,u,v)
      })
    })
    const mesh=k.mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:.62,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.21}),x,y,z,false)
    mesh.name='Inscription_'+text
  }
  function entrance(site){
    // Front photograph: opening x=312..518, principal piers x=232..311 and 519..601.
    const {box,cyl,wall}=k
    for(const s of [-1,1]){
      for(const [u,rise,width,mat] of [[2.82,3.96,1.57,vermilion],[3.785,3.98,.3,stone],[4.27,4.04,.58,red]]){
        box(mat,s*u,rise/2,1.18,width,rise,2.56);wall(s*u,1.18,width,2.56,rise)
        box(granite,s*u,.165,1.21,width+.046,.34,2.67)
      }
      box(dark,s*3.11,2.22,2.484,.065,3.6,.05)
      for(let i=0;i<3;i++){
        const u=s*(5.2+i*2.22)
        box(red,u,2.06,1.43,.42,4.1,1.43);wall(u,1.43,.42,1.43,4.1)
        box(wood,u,3.87,1.43,.81,.34,1.82)
        box(stone,u,.24,1.45,.56,.49,1.53)
      }
      for(let i=0;i<3;i++)box(wood,s*(2.24+i*.17),3.11+i*.197,2.52,.49+i*.31,.19,.48)
      for(let i=0;i<10;i++)box(0xa75a4d,s*(2.16+i*.14),2.13,2.461,.012,3.45,.006)
      box(0x70422e,s*1.94,1.48,.165,.12,2.9,.34)
    }
    for(const [y,w,h,d,z,mat] of [[3.91,21,.45,3.18,1.27,vermilion],[4.24,22.14,.28,4.24,1.71,wood],[4.47,22.76,.18,4.36,1.78,stone],[4.66,23.12,.23,4.6,1.78,granite]])box(mat,0,y,z,w,h,d)
    box(0x4a2e2b,0,4.72,1.7,21.96,.92,3.88)
    box(granite,0,5.22,1.7,22.4,.13,4.15)
    for(let i=-31;i<=31;i++)box(0x6e3930,i*.348,4.078,2.23,.142,.117,3.13)
    box(granite,0,4.04,3.83,4.24,.82,.54)
    box(0x42312e,0,4.02,4.16,3.79,.63,.14)
    board('春风园',0,4.02,4.24,3.76,.58)
    if(site.id===9){
      board('德风书院',2.79,2.11,2.535,.48,2.45,true)
      box(0xa2937d,-2.76,1.56,2.53,.92,.58,.08)
      k.sign('春风园',-2.76,1.56,2.58,.85,.45,0,true)
    }
    for(let j=0;j<3;j++){
      const z=3.05+j*.39
      box(j%2?granite:stone,0,.028-j*.012,z,9.56,.09-j*.023,.39)
    }
    for(const s of [-1,1]){
      box(granite,s*6.59,.29,3.09,3.67,.58,1.46);box(stone,s*6.59,.59,3.09,3.75,.095,1.57)
      wall(s*6.59,3.09,3.72,1.43,.85)
      for(let j=0;j<13;j++){
        const x=s*(4.95+j*.264)
        k.blob([0x4c813b,0x648b3f,0x477138][j%3],x,.87,3.15,.42,.41,.6,[.18,j,0])
        for(let n=0;n<4;n++)k.blob([0xc53555,0xe66576,0xefac9b][(j+n)%3],x+.11*Math.sin(n+j),1.16+.1*Math.cos(j*n),3.25+.32*Math.cos(n+j),.106,.104,.095,[0,j,n])
      }
      for(const z of [-1.8,-7.2,-12.55,-17.8,-23.2]){
        cyl(0x7b3026,1.85*s,1.9,z,.135,3.8);wall(1.85*s,z,.26,.26,3.8)
        if(s>0){
          box(wood,0,3.84,z,4.38,.22,.24)
          box(0xede5d0,0,3.695,z,1.24,.07,.18)
        }
        box(granite,1.85*s,.17,z,.35,.34,.35)
        box(0x793d32,2.082*s,.43,z,.09,.86,5.32)
        box(stone,2.03*s,.91,z,.14,.1,5.32)
      }
    }
  }

  function residence(site){
    const {block,yaw,point}=site,[x,z]=point,zone=`Chunfeng_${block.id}`
    const span=Math.hypot(block.ring[0][0]-block.ring[1][0],block.ring[0][1]-block.ring[1][1])
    const depth=Math.hypot(block.ring[2][0]-block.ring[1][0],block.ring[2][1]-block.ring[1][1])
    const half=span*.5,count=Math.round((half-3.65)/3.65),bay=(half-3.65)/count
    const surface=(positions,indices,uv,material,name)=>{
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals()
      const mesh=k.mesh(geo,material,0,0,0);mesh.name=name;return mesh
    }
    const corners=block.ring.flatMap(([u,v])=>[u,lobby,v,u,eaves,v])
    const envelope=surface(corners,[0,1,2,2,1,3,2,3,4,4,3,5,4,5,6,6,5,7,6,7,0,0,7,1],Array(16).fill(0),masonry,zone+'_structure')
    const source=buildingRecord(block)
    envelope.userData={osmId:block.id,zone,levels:6,source:source.refs.map(key=>archive[key][1]).join(' '),scope:source.uncertainty}
    k.local(x,z,1,1,1,()=>{
      const {box,wall}=k
      wall(0,-depth/2,span,depth,eaves-lobby,lobby)
      box(0xc7bda7,0,lobby-.15,-depth/2,span,.3,depth)
      box(0xbfb5a2,0,.006,-depth/2,span,.036,depth)
      for(const s of [-1,1]){
        const mid=s*(half+2.105)/2
        wall(mid,-depth/2,half-2.105,depth,lobby)
        box(0xe2d5bb,mid,2.17,-depth/2,half-2.105,4.34,depth)
        for(const v of [0,-depth]){
          const face=v===0?1:-1
          for(let j=0;j<count;j++){
            const bx=s*(3.65+bay*(j+.5)),bz=v+face*.224
            if(j>=2||face<0){
              box(wood,bx,2.13,bz,bay-.5,2.64,.38)
              box(0x455963,bx,2.12,bz+face*.22,bay-.72,2.37,.09)
              for(const u of [-.84,0,.84])box(0x67432f,bx+u,2.13,bz+face*.28,.051,2.48,.075)
              box(red,bx+s*bay*.5,2.2,bz,.49,4.4,.66)
              box(granite,bx,.39,bz,bay,.81,.7)
            }
            box(0xd4b99b,bx+s*bay*.5,12.45,v+face*.16,.2,16.13,.39)
            for(let floor=0;floor<5;floor++){
              const y=lobby+storey*floor,offset=v+face*1.52
              box(0xeedec4,bx,y+.54,offset,bay-.12,.84,.16)
              box(0xa85437,bx,y+1.02,offset,bay,.113,.21)
              box(0x99442c,bx+s*bay*.5,y+storey/2,offset,.25,storey,.245)
              box(0xa16449,bx,y+.22,offset+face*.094,bay-.39,.074,.037)
              if((j+floor+site.id)%3===1){
                box(0xd5c9b6,bx+s*.93,y+2.32,v+face*.51,.81,.55,.43)
                for(let l=0;l<4;l++)box(rail,bx+s*.93,y+2.17+l*.096,v+face*.751,.67,.03,.035)
              }
              if((j+floor)%4===2){
                box(rail,bx,y+2.48,v+face*1.2,2.18,.032,.04)
                box([0x648aa6,0xdb9b75,0x97b5a8,0xe2dad0][(floor+site.id)%4],bx-.39,y+2.05,v+face*1.19,.53,.87,.034)
              }
            }
          }
          for(let floor=0;floor<=5;floor++){
            const y=lobby+storey*floor
            box(stone,s*(half+3.65)/2,y,v+face*.83,half-3.56,.22,1.81)
            box(wood,s*(half+3.65)/2,y-.116,v+face*1.68,half-3.59,.072,.11)
          }
          const edges=[s*3.68,s*(half-.14)]
          surface([edges[0],lobby,v+face*.11,edges[1],lobby,v+face*.11,edges[1],eaves,v+face*.11,edges[0],eaves,v+face*.11],
            [0,1,2,0,2,3],[0,0,count,0,count,5,0,5],glass,zone+'_windows')
        }
        for(let j=0;j<5;j++){
          const y=lobby+j*storey
          box(granite,s*(half+.09),y,-depth/2,.41,.21,depth+.8)
          for(const d of [.19,.4,.6,.81]){
            box(wood,s*(half+.08),y+1.76,-d*depth,.24,1.94,1.59)
            box(0x526b6b,s*(half+.23),y+1.76,-d*depth,.094,1.77,1.4)
            box(stone,s*(half+.33),y+2.79,-d*depth,.64,.12,1.97)
          }
        }
        for(const d of [0,-depth]){
          const f=d===0?1:-1
          box(stone,3.49*s,12.61,d+f*.76,.22,16.12,.38)
          if(s<0)continue
          box(red,0,12.61,d+f*.26,7.25,16.13,.45)
          for(let j=0;j<5;j++){
            box(dark,0,lobby+1.61+j*storey,d+f*.51,5.02,2.3,.18)
            for(let l=-5;l<=5;l++)box(stone,l*.45,lobby+1.61+j*storey,d+f*.66,.1,2.29,.16)
          }
        }
      }
      entrance(site)
      box(0x733426,0,eaves+.24,-depth/2,span+2.35,.49,depth+4.43)
      box(0xb86142,0,eaves+.54,-depth/2,span+2.66,.15,depth+4.71)
      const end=half+1.49,y=eaves+.6,ridge=half-8.83,top=eaves+4.84
      const a=[-end,y,2.44],b=[end,y,2.44],c=[end,y,-depth-2.44],d=[-end,y,-depth-2.44],p=[-ridge,top,-depth/2],q=[ridge,top,-depth/2]
      for(const [i,tri] of [[a,b,p,p,b,q],[b,c,q],[c,d,q,q,d,p],[d,a,p]].entries()){
        const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(tri.flat(),3))
        geo.setAttribute('uv',new T.Float32BufferAttribute(tri.flatMap(([u,,v])=>i%2?[v/1.4,u/1.9]:[u/1.4,v/1.9]),2));geo.computeVertexNormals()
        k.mesh(geo,tiles,0,0,0).name=zone+'_tiles'
      }
      for(const [a1,b1] of [[a,p],[b,q],[c,q],[d,p],[p,q]])k.beam(0x713527,a1,b1,.315,true)
      for(const s of [-1,1])for(let j=0;j<3;j++)box(j===1?ochre:wood,0,eaves-.13-j*.16,s>0?1.84:-depth-1.84,span+.86,.1,.34)
    },yaw,zone)
  }
  return sites=>{for(const id of chunfengSites)residence(sites[id])}
}
