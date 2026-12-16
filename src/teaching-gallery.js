import * as T from 'three'
import {footprints,lanes,nearPath,mixPoint,insideBlock} from './layout.js'
import {archive} from './building-references.js'
import {galleries,deckHeight} from './teaching-access.js'

const granite=0xb6afa2,brick=0x9c4837,cream=0xe6d9bf,bronze=0x594237
const slab=new T.MeshStandardMaterial({color:0xc6b8a4,roughness:.88})
const coping=new T.MeshStandardMaterial({color:0x374457,roughness:.68})

// The endpoints are shared with the registered wings. Leave those faces open and preserve
// the bends instead of bridging the blocks with their bounding rectangles.
export function teachingGallery(k,b,shape,sites){
  const spring=b.box.x>0,zone=spring?'Chunhua_Galleries':'Qiushi_Galleries'
  const body=(y,depth,mat,label)=>{
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).rotateX(-Math.PI/2)
    const mesh=k.mesh(g,mat,0,y,0);mesh.name=label+'_'+b.id;mesh.userData.zone=zone
    return mesh
  }
  const gallery=galleries.find(g=>g.id===b.id)
  const deck=body(deckHeight-.32,.32,slab,'Raised walkway')
  deck.userData={zone,osmId:b.id,levels:b.levels,source:archive[spring?'spring':'autumn'][1],scope:'Mapped perimeter, estimated columns and railing'}
  k.obstacle(deck.geometry.clone().translate(0,deckHeight-.32,0))
  body(7.41,.25,slab,'Soffit');body(7.66,.23,coping,'Coping');body(-.068,.065,slab,'Passage paving')
  for(const door of gallery.exits)k.local(...door.point,1,1,1,()=>{
    const y=deckHeight
    k.box(bronze,0,y+1.36,.37,2.82,2.72,.32)
    k.wall(0,.37,2.82,.41,2.72,y)
    for(const s of [-1,1]){
      k.box(0x2d505d,s*.64,y+1.29,.55,1.22,2.49,.07)
      k.box(0xd6b589,s*.12,y+1.13,.63,.05,.6,.08)
      k.box(cream,s*1.42,y+1.43,.36,.13,2.86,.52)
    }
    k.sign(sites[door.site].name,0,y+2.94,.57,2.9,.47)
  },door.yaw,zone)
  const pillars=[]
  const shared=(a,c)=>footprints.some(block=>!block.link&&block.ring.some((p,i)=>{
    const q=block.ring[(i+1)%block.ring.length]
    return (p===a&&q===c)||(p===c&&q===a)||[a,c].every(v=>[p,q].some(w=>Math.hypot(v[0]-w[0],v[1]-w[1])<.12))
  }))
  k.local(0,0,1,1,1,()=>{
    b.ring.forEach((a,i)=>{
      const c=b.ring[(i+1)%b.ring.length],length=Math.hypot(c[0]-a[0],c[1]-a[1])
      if(gallery.exits.some(door=>door.edge===i)||shared(a,c)||length<.5)return
      const angle=Math.atan2(a[1]-c[1],c[0]-a[0]),rot=[0,angle,0],n=Math.max(1,Math.round(length/4.52))
      const [x,z]=mixPoint(a,c,.5)
      k.wall(x,z,length+.06,.36,1.15,deckHeight,angle)
      for(const [y,dy,d,color] of [[3.7,.24,.65,brick],[4.15,.18,.39,cream],[5.1,.093,.174,bronze],[7.21,.42,.58,brick],[7.42,.08,.88,cream],[7.79,.24,1.05,0x2f3740]]){
        k.box(color,x,y,z,length+.09,dy,d,rot)
      }
      for(let j=0;j<n;j++){
        const [px,pz]=mixPoint(a,c,j/n)
        const free=!lanes.some(l=>nearPath(l,px,pz,.56))&&!footprints.some(f=>!f.link&&insideBlock(f,px,pz))
        if(!pillars.some(([u,v])=>Math.hypot(u-px,v-pz)<.51)){
          pillars.push([px,pz])
          if(free){
            k.box(brick,px,1.91,pz,.48,3.83,.48,rot);k.wall(px,pz,.53,.53,3.83,0,angle)
            k.box(granite,px,.39,pz,.68,.78,.68,rot)
            k.box(cream,px,3.39,pz,.79,.25,.79,rot)
          }
          k.box(brick,px,5.78,pz,.38,3.42,.42,rot)
          k.box(cream,px,6.87,pz,.68,.19,.65,rot)
        }
        const width=length/n
        for(let q=0;q<Math.ceil(width/.29);q++){
          const [u,v]=mixPoint(a,c,(j+(q+.5)/Math.ceil(width/.29))/n)
          k.box(spring?brick:bronze,u,4.67,v,.048,.84,.053,rot,false)
        }
        if(width>2.5){
          const [u,v]=mixPoint(a,c,(j+.5)/n)
          k.box(0xeee3c9,u,3.52,v,1.02,.065,.21,rot,false)
        }
      }
    })
  },0,zone)
}
