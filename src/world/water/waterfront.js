import * as T from 'three'
import {water,waterLevel,lakeSteps,hong,mudanTurn,mixPoint} from '../map/layout.js'
import {paint} from '../../shared/utils/draw.js'
import {waterStairs,mooredCraft} from './lake-landing.js'
import {brickPlaza,fromAerial} from '../map/aerial-registration.js'

export function buildBanks(k){
  bridgeWalk(k)
  const stone=paint(768,384,(c,w,h)=>{
    c.fillStyle='#665f56';c.fillRect(0,0,w,h)
    for(let j=0;j<6;j++)for(let i=-1;i<=4;i++){
      const x=(i+(j%2)*.5)*192,y=j*64,t=127+((i+4)*13+j*17)%32
      c.fillStyle=`rgb(${t+9},${t+6},${t})`;c.fillRect(x+1,y+1,190,62)
      c.fillStyle='#fff4';c.fillRect(x+1,y+1,190,2)
    }
    const tide=c.createLinearGradient(0,0,0,h)
    tide.addColorStop(0,'#25402700');tide.addColorStop(.65,'#25402722');tide.addColorStop(.91,'#203c33bb');tide.addColorStop(1,'#11261ee0')
    c.fillStyle=tide;c.fillRect(0,0,w,h)
  })
  stone.wrapS=T.RepeatWrapping
  const vertices=[],uv=[],ix=[]
  for(const w of water){
    let d=0
    w.ring.forEach(([x,z],j)=>{
      const [a,b]=w.ring[(j+1)%w.ring.length],n=vertices.length/3,next=d+Math.hypot(a-x,b-z)/4
      vertices.push(x,-.064,z,a,-.064,b,a,waterLevel-.26,b,x,waterLevel-.26,z)
      uv.push(d,1,next,1,next,0,d,0);ix.push(n,n+1,n+2,n,n+2,n+3);d=next
    })
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
  k.mesh(g,new T.MeshStandardMaterial({map:stone,roughness:.96,side:T.DoubleSide}),0,0,0,false).name='Lake_StoneBanks'
  for(const s of lakeSteps)waterStairs(k,s)
  mooredCraft(k)
}

// The red paved apron broadens on the teaching bank and branches off to the
// pavilion. Its far edge sits below the first stone cross-course on the bridge.
function bridgeWalk(k){
  const brick=paint(768,768,c=>{
    c.fillStyle='#c2a89a';c.fillRect(0,0,768,768)
    const colors=['#ad7869','#b48073','#ae786b','#bb8977','#ac7363','#b88472']
    for(let j=0;j<24;j++)for(let i=-1;i<12;i++){
      const x=i*64+(j%2)*32,y=j*32
      c.fillStyle=colors[(i*37+j*41+i*j*3+120)%colors.length];c.fillRect(x+1,y+1,62,30)
      c.fillStyle='#4d1b1130';c.fillRect(x+1,y+30,62,1)
    }
  })
  brick.wrapS=brick.wrapT=T.RepeatWrapping
  const mat=new T.MeshStandardMaterial({map:brick,roughness:.92})
  // Follow the two grass returns into the small court. The neck covers the
  // surveyed 3.4 m footway, including its bend behind the seats.
  const curve=points=>new T.SplineCurve(points.map(p=>new T.Vector2(...fromAerial(...p))))
    .getPoints((points.length-1)*4).map(p=>p.toArray())
  const court=curve([[1310,675],[1321,665],[1327,649],[1329,638],[1345,640],[1359,646],
    [1373,653],[1389,652],[1401,641],[1400,625],[1391,610],[1374,602],[1359,606],
    [1346,622],[1328,619],[1323,613],[1342,570],[1350,552]])
  const verge=curve([[1315,539],[1284,585],[1254,626],[1238,645],[1212,659],[1211,671],
    [1227,678],[1225,687],[1211,694]])
  const outline=[brickPlaza[1],...court,...verge]
  const mesh=new T.ShapeGeometry(new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))).rotateX(-Math.PI/2)
  const {position,uv}=mesh.attributes
  for(let j=0;j<position.count;j++){
    const x=position.getX(j),z=position.getZ(j)
    uv.setXY(j,(x*.91+z*.414)/4.7,(z*.91-x*.414)/4.7)
  }
  k.mesh(mesh,mat,0,-.012,0,false).name='Mudan_BrickWalk'
  function edging(points,width,color,top){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i]
      k.box(color,(x+u)/2,top-.05,(z+v)/2,Math.hypot(u-x,v-z)+.018,.1,width,[0,Math.atan2(z-v,u-x),0],false)
    }
  }
  edging(court,.17,0xb7a594,.035)
  edging(verge,.15,0xb7a594,.035)
  edging(curve([[1250,631],[1269,635],[1293,648],[1316,670]]),.096,0xc9ad98,-.004)
  edging(curve([[1349,620],[1347,630],[1345,640]]),.14,0x975f50,-.003)
  const a=mudanTurn,b=hong.points[0]
  for(const [j,left,right] of [[.17,8.96,6.42],[.48,7.38,4.86],[.77,6.11,4.85]]){
    const [x,z]=mixPoint(a,b,j),d=(right-left)/2
    k.box(0xc9ae98,x+d*Math.cos(.46),-.008,z+d*Math.sin(.46),left+right,.01,.087,[0,-.46,0],false)
  }
  // A short slab on the bridge side and a longer one along the outer bend.
  for(const [u,v,len] of [[1320,615,2.16],[1321,652,3.51]]){
    const [x,z]=fromAerial(u,v),yaw=1.17,rot=[0,yaw,0]
    for(const d of [-1,1]){
      const t=d*(len/2-.43),px=x+t*Math.cos(yaw),pz=z-t*Math.sin(yaw)
      k.box(0x9a9185,px,.036,pz,.43,.1,.61,rot)
      k.box(0xbab1a4,px,.218,pz,.32,.29,.53,rot)
    }
    k.box(0x918a7e,x,.345,z,len-.16,.045,.56,rot)
    k.box(0xd8d2c5,x,.416,z,len,.11,.69,rot)
    k.box(0xe5dfd1,x,.478,z,len-.035,.016,.655,rot,false)
    k.bench(x,.486,z,len,-yaw)
    k.wall(x,z,len,.69,.49,0,yaw)
  }
  // Keep the planting independent of the campus-wide random sequence.
  const greens=[0x325934,0x477338,0x608835,0x809c3f,0x9eaf47]
  const tips=[],shades=[],tint=new T.Color()
  function tuft(x,y,z,r,h,phase,tone){
    k.blob(greens[tone],x,y,z,r,h,r*.92,[.14,phase,.08])
    for(let i=0;i<10;i++){
      const t=phase+i*2.4,f=i/10,d=r*.81*Math.sqrt(f),s=.31+.11*Math.sin(4*t)
      const u=x+d*Math.cos(t),v=z+d*Math.sin(t),top=y+h*(.78-f)
      k.blob(greens[tone+(i%3?1:2)],u,top,v,r*s,h*.46,r*.38,[.25,t,.32])
      if(r<.4)continue
      // Small, solid leaf fans break up the silhouette without another texture.
      const px=u+r*s*.65*Math.cos(t),pz=v+r*.23*Math.sin(t),py=top+h*.28
      for(let j=0;j<7;j++){
        const angle=t+j*2.4,dx=Math.cos(angle),dz=Math.sin(angle),len=r*(.21+.07*Math.sin(3*angle))
        const mx=px+dx*len*.47,mz=pz+dz*len*.47,my=py+len*.54,w=len*.23
        const end=[px+dx*len,py+len*(.63+.37*Math.cos(5*angle)),pz+dz*len]
        tips.push(px,py,pz,mx-dz*w,my,mz+dx*w,...end,px,py,pz,...end,mx+dz*w,my,mz-dx*w)
        tint.set(greens[tone+1+j%2]).multiplyScalar(1.12-.32*f)
        for(const light of [.6,1,1.35,.6,1.35,1])shades.push(tint.r*light,tint.g*light,tint.b*light)
      }
    }
  }
  for(const [u,v,h] of [[1253,651,2.46],[1218,666,2.74]]){
    const [x,z]=fromAerial(u,v),rot=[0,-.35,0]
    k.box(0xbfb4a2,x,.138,z,2.32,.3,2.32,rot)
    k.box(0x584733,x,.293,z,2.06,.045,2.06,rot)
    for(let i=0;i<4;i++){
      const t=i*Math.PI/2-.35
      k.box(0xded5c4,x+Math.sin(t)*1.1,.326,z+Math.cos(t)*1.1,i%2?2:2.4,.092,.2,[0,t,0])
      tuft(x+.59*Math.cos(t),.36,z+.59*Math.sin(t),.42,.17,t,0)
    }
    k.wall(x,z,2.4,2.4,1.2,0,-.35)
    const fork=[x+.07,h-.83,z-.04]
    k.beam(0x625039,[x,.29,z],fork,.091)
    for(let i=0;i<7;i++){
      const t=u+i*2.4,d=i?.58+.14*Math.cos(3*t):0
      const tip=[x+d*Math.sin(t),h+(i?.23*Math.sin(2*t):.49),z+d*Math.cos(t)]
      k.beam(0x70553c,fork,tip,.043)
      tuft(...tip,.71+.11*Math.sin(t),.64,t,i%3?1:2)
    }
  }
  for(const [u,v,r] of [[1220,650,.68],[1235,641,.84],[1244,631,.6],[1251,619,.85],[1267,595,.98],
    [1275,586,.79],[1282,578,.83],[1287,571,.65],[1306,546,.91],[1356,560,.76],[1342,583,.85],
    [1332,605,.62],[1330,613,.78],[1337,611,1.04],[1343,616,.72],[1350,611,.83],[1355,604,.92],
    [1367,598,.71],[1387,601,.84],[1399,611,1.05],[1405,625,.69],[1404,644,.8],[1393,655,.92],
    [1372,657,.73],[1356,650,.76],[1348,649,.92],[1342,645,.68],[1331,648,.89],[1327,662,.74]]){
    const [x,z]=fromAerial(u,v)
    for(let i=0;i<4;i++){
      const t=u+i*2.4,s=i?r*(.42+.15*Math.cos(t)):r,d=i?r:0
      tuft(x+d*Math.cos(t),s*.34,z+d*Math.sin(t),s,s*.62,t,(v+i)%2)
    }
  }
  const leaves=new T.BufferGeometry()
  leaves.setAttribute('position',new T.Float32BufferAttribute(tips,3))
  leaves.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  leaves.computeVertexNormals()
  k.mesh(leaves,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0,false).name='Mudan_LeafTips'
  const far=hong.points[1]
  k.mesh(new T.PlaneGeometry(8.4,14.4).rotateX(-Math.PI/2).rotateY(-.48),mat,far[0]+3.3,-.009,far[1]-6.2,false).name='Hongqiao_TowerLanding'
  for(let i=0;i<8;i++){
    const x=far[0]+6.28+2*i,z=far[1]-3.5-i*4.45
    k.cyl(0x69543b,x,.858,z,.095,1.77)
    for(let j=0;j<17;j++)k.blob(j%3?0x6d9630:0x97ad39,x+.67*Math.cos(j*2.4),2.19+.6*Math.sin(j*.85),z+.67*Math.sin(j*2.4),.594,.67,.629,[.2,j,.15])
  }
}
