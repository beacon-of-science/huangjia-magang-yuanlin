import * as T from 'three'
import {footprints,lanes,nearPath,mixPoint,insideBlock} from './layout.js'
import {archive} from './building-references.js'
import {galleries,deckHeight} from './teaching-access.js'
import {buildingPalette} from './building-palette.js'

const granite=0xb6afa2,bronze=0x594237
const {trim:cream,roofColor:slate}=buildingPalette(2)
const slab=new T.MeshStandardMaterial({color:0xc6b8a4,roughness:.88})
const coping=new T.MeshStandardMaterial({color:slate,roughness:.68})

// Separate face vertices preserve sharp edges when the static mesh recomputes normals.
function relief(draw){
  const positions=[],indices=[]
  draw((a,b,c,d)=>{
    const i=positions.length/3
    positions.push(...a,...b,...c,...d)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setIndex(indices);geometry.computeVertexNormals()
  return geometry
}

// One bay follows the CampusWindows UV tile. The panes remain on the shell so
// the shared glass and night lights show through the projecting frame.
export const teachingWindow=relief(quad=>{
  const rect=(x,b,t,z)=>[[-x,b,z],[x,b,z],[x,t,z],[-x,t,z]]
  const outer=rect(.399,.211,.89,0),lip=rect(.368,.236,.862,.139),inner=rect(.368,.236,.862,0)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    quad(outer[i],outer[j],lip[j],lip[i])
    quad(lip[i],lip[j],inner[j],inner[i])
  }
  // The two secondary divisions are already in the glass texture.
  quad([-.014,.236,0],[0,.236,.087],[0,.862,.087],[-.014,.862,0])
  quad([0,.236,.087],[.014,.236,0],[.014,.862,0],[0,.862,.087])
  quad([-.368,.665,0],[.368,.665,0],[.368,.678,.098],[-.368,.678,.098])
  quad([-.368,.678,.098],[.368,.678,.098],[.368,.691,0],[-.368,.691,0])
})

// Half-round stone moulding, open at the back against the brickwork.
export const archTrim=relief(quad=>{
  const point=(i,r,z)=>[Math.cos(i*Math.PI/16)*r,Math.sin(i*Math.PI/16)*r,z]
  for(let i=0;i<16;i++){
    const j=i+1
    quad(point(i,1,1),point(j,1,1),point(j,.88,1),point(i,.88,1))
    quad(point(i,1,0),point(j,1,0),point(j,1,1),point(i,1,1))
    quad(point(i,.88,1),point(j,.88,1),point(j,.88,0),point(i,.88,0))
  }
})

// The sill and coping close the ends of these uprights. Batch a full bay at once.
function railing(count,fill){
  return relief(quad=>{
    for(let i=0;i<count;i++){
      const x=(i+.5)/count-.5,r=fill/(2*count)
      const corners=[[x-r,.5],[x+r,.5],[x+r,-.5],[x-r,-.5]]
      corners.forEach(([a,b],j)=>{
        const [c,d]=corners[(j+1)%4]
        quad([a,0,b],[c,0,d],[c,1,d],[a,1,b])
      })
    }
  })
}
export const brickScreen=railing(10,.6)
const balusters=railing(14,.18)

// The endpoints are shared with the registered wings. Leave those faces open and preserve
// the bends instead of bridging the blocks with their bounding rectangles.
export function teachingGallery(k,b,shape,sites){
  const spring=b.box.x>0,zone=spring?'Chunhua_Galleries':'Qiushi_Galleries'
  const {wall:brick}=buildingPalette(spring?2:3)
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
      for(const [y,dy,d,color] of [[3.7,.24,.65,brick],[3.84,.09,.79,cream],[4.15,.18,.39,cream],
        [5.02,.17,.26,spring?brick:bronze],[5.145,.08,.34,spring?cream:bronze],
        [7.16,.33,.58,brick],[7.36,.09,.76,bronze],[7.5,.19,.95,cream],[7.72,.29,1.17,slate]]){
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
          k.box(bronze,px,7.02,pz,.92,.16,.84,rot)
        }
        const width=length/n
        const [u,v]=mixPoint(a,c,(j+.5)/n)
        k.instance(spring?brickScreen:balusters,spring?brick:bronze,u,4.23,v,width,.72,spring?.2:.065,rot,false)
        if(width>2.5){
          k.box(0xeee3c9,u,3.52,v,1.02,.065,.21,rot,false)
        }
      }
    })
  },0,zone)
}
