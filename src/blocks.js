import * as T from 'three'
import {paint} from './draw.js'
import {footprints,bridges,hong,bridgeHeight,mixPoint,archSoffit,spans,chunfengSites,terraces,isTeachingLink} from './layout.js'
import {teachingGallery} from './teaching-gallery.js'
import {residenceKit} from './chunfeng.js'
import {frontSteps,rotunda,pavilions} from './landmarks.js'
import {libraryBuilding,administrationBuilding,academicGlazing,arenaBuilding} from './academic.js'
import {chunhuaBuilding} from './chunhua.js'
import {qiushiBuilding} from './qiushi.js'
import {clinicFront,flagCourt,towerCourt} from './courts.js'
import {archive,buildingRecord} from './building-references.js'
import {facultyBuilding} from './faculty.js'
import {shopFront} from './convenience.js'
import {lifeEntrance,residenceCourt} from './life-entrances.js'
import {guideBuilding} from './guide-buildings.js'

export function polygonShape({ring,holes=[]}){
  const ring2d=points=>points.map(([x,z])=>new T.Vector2(x,-z))
  const outline=new T.Shape(ring2d(ring))
  outline.holes=holes.map(h=>new T.Path(ring2d(h)))
  return outline
}

function facade(dorm,brick=false){
  const map=paint(512,512,c=>{
    c.fillStyle=dorm?'#e6cfb3':brick?'#ac5141':'#e8ddc9';c.fillRect(0,0,512,512)
    const bond=brick?12:32
    for(let j=0;j<512;j+=bond){
      c.fillStyle=brick?'#e7bd9c72':'#533d351a';c.fillRect(0,j,512,1.5)
      for(let i=(j%(bond*2)?bond*1.5:0);i<512;i+=bond*3)c.fillRect(i,j,1.5,bond)
    }
    c.fillStyle='#553f36';c.fillRect(59,62,394,339)
    const sky=c.createLinearGradient(0,65,0,370)
    sky.addColorStop(0,'#6c9baf');sky.addColorStop(.56,'#3e6470');sky.addColorStop(1,'#1f3c42')
    for(let i=0;i<4;i++){
      c.fillStyle=sky;c.fillRect(68+i*96,70,89,321)
      c.fillStyle='#e9f8ef88';c.fillRect(69+i*96,72,3,319)
    }
    c.fillStyle='#654739';c.fillRect(58,161,394,8)
    const shade=c.createLinearGradient(0,0,0,153)
    shade.addColorStop(0,'#321c17b9');shade.addColorStop(1,'#321c1700');c.fillStyle=shade;c.fillRect(0,0,512,153)
    c.fillStyle='#a44730';c.fillRect(0,0,24,512);c.fillRect(488,0,24,512)
    c.fillStyle='#722c21';c.fillRect(0,0,512,29)
    c.fillStyle='#b2906b';c.fillRect(50,399,414,13)
    if(dorm){
      c.fillStyle='#f3e4bd';c.fillRect(0,346,512,146)
      c.fillStyle='#925039';for(let j=0;j<18;j++)c.fillRect(j*28,358,13,80)
      c.fillRect(0,341,512,12)
    }
  });map.wrapS=map.wrapT=T.RepeatWrapping
  const lights=paint(1024,1024,c=>{
    c.fillStyle='#000';c.fillRect(0,0,1024,1024)
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const n=(i*23+j*11+i*j*3)%17
      if(n>6)continue
      c.fillStyle=['#fdb479','#ffeaba','#d7ebf2','#dfb482','#fff4cf','#fdc692','#e8bb80'][n]
      for(let k=0;k<4;k++){
        c.fillRect(i*128+17+k*24,j*128+18,22,21)
        c.fillRect(i*128+17+k*24,j*128+43,22,dorm?41:55)
      }
    }
  })
  lights.wrapS=lights.wrapT=T.RepeatWrapping;lights.repeat.set(1/8,1/8)
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.77,emissive:0xffffff,emissiveMap:lights,emissiveIntensity:0})
  mat.name='CampusWindows';return mat
}

function blockShell(k,b,height,material,lecture){
  const pos=[],uv=[],ix=[]
  const base=b.link?4.1:0
  const library=b.id===22070478
  for(const ring of [b.ring,...b.holes])ring.forEach(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(x-u,z-v)
    const cols=Math.max(1,Math.round(length/(b.site===0?3.98:library||b.site===36?4.12:3.65)))
    const floors=b.link?1:b.site===0||library?4:b.levels
    const angle=Math.atan2(z-v,u-x)
    const ax=b.court?b.court.local([x,z])[0]:x-terraces[1].x
    const bx=b.court?b.court.local([u,v])[0]:u-terraces[1].x
    const opens=(b.court||library&&Math.max(z,v)>terraces[1].z-17.5)&&ax*bx<0
    function section(start,end,low){
      const n=pos.length/3,[a,c]=mixPoint([x,z],[u,v],start),[d,e]=mixPoint([x,z],[u,v],end)
      pos.push(a,low,c,d,low,e,d,height,e,a,height,c)
      const bottom=(low-base)*floors/(height-base)
      uv.push(cols*start,bottom,cols*end,bottom,cols*end,floors,cols*start,floors)
      ix.push(n,n+1,n+2,n,n+2,n+3)
      if(library&&low===0){
        const geo=new T.BoxGeometry(length*(end-start),6.6,.23).rotateY(angle).translate((a+d)/2,3.3,(c+e)/2)
        k.obstacle(geo)
      }
    }
    if(opens){
      const half=(b.court?.half??3.25)*Math.sign(ax),first=(half-ax)/(bx-ax),last=(-half-ax)/(bx-ax)
      section(0,first,0);section(first,last,b.court?height/floors:6.5);section(last,1,0)
    }else section(0,1,base)
    if(b.court||lecture||b.id===1580039823||[0,1,23,36,40].includes(b.site))return
    for(let j=0;j<=floors;j++){
      k.box(j===0?0x817d77:0xe3d4b9,(x+u)/2,base+j*(height-base)/floors,(z+v)/2,length+.08,j===0?.53:.19,b.type==='dormitory'?1.23:.67,[0,angle,0])
    }
    if(length>5)for(let j=0;j<cols;j++){
      const t=j/cols
      const px=x+(u-x)*t,pz=z+(v-z)*t
      k.box(0x9f422d,px,(height+base)/2,pz,.39,height-base,.4,[0,angle,0])
      if(b.link&&j%2===0){
        k.box(0x9d4531,px,2.1,pz,.5,4.2,.51,[0,angle,0]);k.wall(px,pz,.5,.5,4.2)
        k.box(0xb9aa91,px,.35,pz,.68,.7,.68,[0,angle,0])
      }
    }
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals()
  const facadeMesh=k.mesh(geo,material,0,0,0)
  facadeMesh.name=`${b.name||'Building'}_${b.id}`
  const source=buildingRecord(b)
  facadeMesh.userData={...(b.estimated?{modelId:b.id}:{osmId:b.id}),levels:b.levels,source:source.refs.map(key=>archive[key][1]).join(' '),scope:source.uncertainty}
  if(lecture)facadeMesh.userData.zone=(source.kind==='lab'?'Qiushi_':'Chunhua_')+b.site
  const shape=polygonShape(b)
  const bottom=library?6.5:b.court?height/b.levels:base
  const volume=new T.ExtrudeGeometry(shape,{depth:height+.7-bottom,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,bottom,0)
  k.obstacle(volume)
  if(b.link)k.mesh(new T.ExtrudeGeometry(shape,{depth:.32,bevelEnabled:false}).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x9e8466}),0,base-.2,0)
  return shape
}

function hip(k,block,y,mat){
  // Use the dominant footprint edge for local eave/ridge axes, including rotated halls.
  const ring=block.ring
  let longest=0,angle=0
  ring.forEach(([x,z],i)=>{
    const [a,b]=ring[(i+1)%ring.length],len=Math.hypot(a-x,b-z)
    if(len>longest){longest=len;angle=Math.atan2(b-z,a-x)}
  })
  const s=Math.sin(angle),c=Math.cos(angle),xs=ring.map(([x,z])=>x*c+z*s),zs=ring.map(([x,z])=>z*c-x*s)
  const l=Math.min(...xs),r=Math.max(...xs),n=Math.min(...zs),f=Math.max(...zs)
  const area=Math.abs(T.ShapeUtils.area(ring.map(p=>new T.Vector2(...p))))
  if(area<(r-l)*(f-n)*.94||block.holes.length||block.link)return
  const peak=Math.min(5.4,(f-n)*.15),inset=Math.min((r-l)*.47,(f-n)*.39)
  const pt=(u,v,h=0)=>[u*c-v*s,y+h,u*s+v*c]
  const a=pt(l-1,n-1),b=pt(r+1,n-1),d=pt(l-1,f+1),e=pt(r+1,f+1),p=pt(l+inset,(n+f)/2,peak),q=pt(r-inset,(n+f)/2,peak)
  const geo=new T.BufferGeometry(),vertices=[a,p,b,b,p,q,b,q,e,e,q,d,d,q,p,d,p,a]
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(vertices.flatMap(([x,,z])=>[(x*c+z*s)/2,(z*c-x*s)/2]),2));geo.computeVertexNormals()
  k.mesh(geo,mat,0,0,0)
  for(const [u,v] of [[a,p],[d,p],[p,q],[b,q],[e,q],[a,b],[b,e],[e,d],[d,a]])k.beam(mat.name==='SlateTile'?0x28354a:0x733b30,u,v,.34,true)
}

function exteriorDetails(k,b,h,kind){
  const burgundy=0x92412e,stone=0xd9cdb6,shade=0x624538
  const housing=kind==='residence'||kind==='staff'
  const teaching=kind==='teaching'||kind==='lab'||kind==='faculty'
  if(!housing&&!teaching&&!['dining','service','arena','meeting','sport'].includes(kind))return
  const clockwise=T.ShapeUtils.area(b.ring.map(p=>new T.Vector2(...p)))<0
  for(const [j,a] of b.ring.entries()){
    const end=b.ring[(j+1)%b.ring.length],dx=end[0]-a[0],dz=end[1]-a[1],len=Math.hypot(dx,dz)
    if(len<12)continue
    const angle=Math.atan2(dz,dx)+(clockwise?0:Math.PI),floors=b.levels,high=h/floors
    k.local((a[0]+end[0])/2,(a[1]+end[1])/2,1,1,1,()=>{
      const {box}=k
      const bays=Math.round(len/(kind==='arena'?6.2:kind==='lab'?4.08:3.65)),pitch=len/bays
      const deep=housing&&len>38
      for(let n=1;n<floors;n++){
        const y=n*high
        box(stone,0,y,.58,len,.18,deep?2.02:1.46)
        box(shade,0,y-.117,deep?1.52:1.24,len,.09,.1)
        if(deep){
          box(0xe6d9c1,0,y+.49,1.46,len,.78,.14)
          box(burgundy,0,y+.94,1.46,len,.116,.2)
        }
        if(kind==='service'||kind==='dining'){
          box(0x4c5352,0,y+1.05,1.22,len,.076,.076)
          box(0x668588,0,y+.59,1.19,len,.82,.045)
        }
      }
      for(let n=0;n<bays;n++){
        const u=-len/2+(n+.5)*pitch
        if(deep){
          box(burgundy,u-pitch/2,h/2+high/2,1.45,.206,h-high,.26)
          for(let i=1;i<floors;i++)if((i+n+b.site)%4===0){
            box(0xd1cdbd,u+.94,i*high+high*.71,.34,.81,.5,.52)
            box(0x64685e,u+.94,i*high+high*.71,.611,.59,.29,.02)
          }
        }else if(teaching){
          for(let i=1;i<floors;i++){
            const y=(i+.8)*high
            box(kind==='lab'?0xbaa586:stone,u,y,.48,pitch-.15,.125,.97)
            box(burgundy,u-pitch*.47,y-high*.29,.38,.176,high*.64,.81)
          }
        }else if(!housing){
          const broad=kind==='arena'||kind==='meeting'
          box(broad?burgundy:stone,u,(h+3.7)/2,1.06,broad?.57:.3,h-3.7,.59)
          if(broad)box(0xe4d5ba,u,h-.7,1.24,.89,.82,.81)
        }
      }
      box(burgundy,0,h-.34,.83,len+.46,.44,1.88)
      box(stone,0,h-.04,1.76,len+.55,.14,.173)
    },angle)
  }
}

export function buildBlocks(k,roof,tiles,sites,chunfeng,slate,dormSigns){
  flagCourt(k);towerCourt(k);shopFront(k)
  pavilions(k,tiles)
  residenceKit(k,chunfeng,roof)(sites)
  const walls=[facade(false),facade(true),facade(false,true)],admin=academicGlazing(false),library=academicGlazing(true)
  slate.name='SlateTile'
  const cap=new T.MeshLambertMaterial({color:0x914b34})
  for(const b of footprints){
    if(chunfengSites.includes(b.site))continue
    if(isTeachingLink(b)){teachingGallery(k,b,polygonShape(b),sites);continue}
    const h=b.site===0?15.6:b.site===1?16.8:b.site===36?28.7:b.id===1580039823?6.12:b.height||b.levels*(b.link?3.78:b.site===7?5.7:b.type==='dormitory'?3.32:3.72)
    const source=buildingRecord(b),lecture=['teaching','lab'].includes(source.kind),coolRoof=lecture||b.site===7
    const shape=blockShell(k,b,h,b.site===0?admin:b.site===1||b.site===36?library:walls[coolRoof?2:+(b.type==='dormitory')],lecture)
    if(b.id===1580039823){rotunda(k,tiles);continue}
    const roofSlab=k.mesh(new T.ExtrudeGeometry(shape,{depth:.53,bevelEnabled:false}).rotateX(-Math.PI/2),cap,0,h,0)
    roofSlab.name=`Roof_${b.id}`
    if(lecture)roofSlab.userData.zone=(source.kind==='lab'?'Qiushi_':'Chunhua_')+b.site
    if(b.court){
      residenceCourt(k,sites[b.site],roof,h,dormSigns[b.site])
      if(b.site===11)lifeEntrance(k,sites[11],roof)
      continue
    }
    if(b.site===0||b.site===1)frontSteps(k,b.site)
    if(b.site===1||b.site===36){libraryBuilding(k,b,h,roof);continue}
    if(b.site===0){administrationBuilding(k,b,h,roof);continue}
    if(b.site===23||b.site===40){facultyBuilding(k,b,sites[b.site],roof);continue}
    if([41,42,43].includes(b.site)){guideBuilding(k,b,sites[b.site],h,roof);continue}
    if(source.kind==='teaching'){chunhuaBuilding(k,b,sites[b.site],h,roof);continue}
    if(source.kind==='lab'){qiushiBuilding(k,b,sites[b.site],h,roof);continue}
    if(b.site===14){
      const {x,z}=b.box
      roof(x+30.7,h+.63,z,19.64,62.13,3.53)
      roof(x-2,h+.69,z-5.65,51.46,34.12,4.53)
      for(const side of [-1,1])roof(x-28.12,h+1.16,z+side*23.72,24.27,23.62,4.41)
    }
    if(b.site===7)arenaBuilding(k,b,h,roof)
    else hip(k,b,h+.54,tiles)
    if(b.site<0)continue
    if(b.site===25){clinicFront(k,sites[b.site],h);continue}
    if(b.site!==14)exteriorDetails(k,b,h,source.kind)
    if(b.site===14){lifeEntrance(k,sites[b.site],roof);continue}
    const {name,point:[x,z],yaw}=sites[b.site],rot=[0,-yaw,0],sn=Math.sin(yaw),cs=Math.cos(yaw)
    const front=(u,v)=>[x+u*cs-v*sn,z+u*sn+v*cs]
    for(let i=-3;i<=3;i++){
      const [a,d]=front(i*.97,.37)
      k.box(0x203937,a,1.98,d,.92,3.96,.18,rot)
      k.box(0xe9c882,a,1.85,d+.12,.051,3.35,.09,rot)
    }
    for(const s of [-1,1]){
      const [a,d]=front(s*4.15,2.5);k.cyl(0xa33e26,a,2.47,d,.32,4.94);k.wall(a,d,.61,.61,5)
    }
    const [a,d]=front(0,1.86);k.box(0x963821,a,4.83,d,10.5,.66,4.55,rot)
    const [u,v]=front(0,4.18)
    if(!/^学生公寓 [A-Z]$/.test(name)&&![37,38,39].includes(b.site))k.sign(name,u,4.73,v,6.76,1.36,-yaw)
    if(b.type==='dormitory'||b.site===24||b.site===38){
      k.box(0xf1dcc2,a,5.32,d,11.08,.28,5.14,rot)
      k.box(0x735a47,a,5.58,d,10.94,.23,5.03,rot)
    }else if(['arena','meeting','dining'].includes(source.kind)){
      const width=source.kind==='arena'?28.5:source.kind==='meeting'?31.5:21
      for(const s of [-1,1])for(const offset of [.27,.44]){
        const [qx,qz]=front(s*width*offset,3.19)
        k.cyl(0x953824,qx,4.24,qz,.41,8.48);k.wall(qx,qz,.88,.88,8.48)
        k.box(0xb7ae9e,qx,.47,qz,1.12,.94,1.12,rot)
      }
      k.box(0x704033,a,8.17,d,width,.4,6.62,rot)
      k.box(0xdbcdb6,a,8.5,d,width+.76,.28,6.96,rot)
      if(source.kind!=='dining')k.box(0x9e4830,a,8.84,d,width+1.3,.46,7.29,rot)
    }else roof(a,5.25,d,11.46,5.3,1.28)
  }
}

export function buildBridges(k){
  for(const path of bridges)for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
    const parts=Math.ceil(len/2.85),main=path===hong
    const height=t=>main?bridgeHeight(t):0
    if(main){
      const shape=new T.Shape()
      shape.moveTo(0,-.075)
      for(let i=1;i<=parts;i++)shape.lineTo(i*len/parts,height(i/parts)-.075)
      for(let i=spans*30;i>=0;i--){
        const t=i/(spans*30)
        shape.lineTo(t*len,archSoffit(t))
      }
      shape.closePath()
      const d=path.width-.37
      const arch=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false}).translate(0,0,-d/2).rotateY(Math.atan2(-dz,dx))
      k.mesh(arch,new T.MeshLambertMaterial({color:0xbfb6a3}),a[0],0,a[1]).name='Hongqiao'
      for(const s of [-1,1]){
        const off=s*(d/2+.025)/len
        const at=t=>[a[0]+dx*t+off*dz,archSoffit(t)+.096,a[1]+dz*t-off*dx]
        for(let j=0;j<spans*26;j++)k.beam(0xede6d7,at(j/(spans*26)),at((j+1)/(spans*26)),.145,true)
      }
    }
    for(let j=0;j<parts;j++){
      const [x,z]=mixPoint(a,b,(j+.5)/parts),h=height(j/parts),h2=height((j+1)/parts)
      const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),new T.Vector3(dx,0,dz).normalize())
      rot.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.atan2(h2-h,len/parts)))
      k.box(path.foot?0xddceb0:0x9e9d95,x,(h+h2)/2-.054,z,len/parts+.08,.33,path.width,rot)
      for(const s of [-1,1]){
        const offset=s*(path.width/2-.09)/len,post=t=>{
          const [u,v]=mixPoint(a,b,t);return [u+offset*dz,height(t)+1.12,v-offset*dx]
        }
        const start=post(j/parts),end=post((j+1)/parts)
        k.beam(0xe8dfcf,start,end,.16,true);k.box(0xd4c7ae,start[0],h+.65,start[2],.24,1.35,.24)
        if(main){
          k.orb(0xf6ecd3,start[0],h+1.43,start[2],.19,.22,.19)
          const lower=t=>{const v=post(t);v[1]-=.72;return v}
          k.beam(0xe8dfcf,lower(j/parts),lower((j+1)/parts),.12,true)
          for(let v=1;v<6;v++){
            const p=lower((j+v/6)/parts)
            k.box(0xf0e6cd,p[0],p[1]+.36,p[2],.093,.74,.093)
          }
          if(j<spans){
            const t=j/spans,[px,pz]=mixPoint(a,b,t),pierHeight=bridgeHeight(t)
            k.cyl(0xbdb5a8,px+s*offset*dz,pierHeight*.5-.18,pz-s*offset*dx,.29,Math.max(.24,pierHeight+.11))
          }
        }
      }
    }
  }
}
