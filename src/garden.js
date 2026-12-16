import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, pick,rand } from './draw.js'
import { boundary,footprints,fields,wet,contains,treesClear,lanes,parks,gateway,tower,clearVista } from './layout.js'
import { sites } from './places.js'
import {polygonShape} from './blocks.js'
import {gardens,foliage} from './landscape.js'
import {trackBoundary} from './courts.js'
import {sportsFields} from './sports.js'
import {axisLawn,centerLawn} from './official-plan.js'
import {wishTree} from './wish-tree.js'

const pi=Math.PI
function surface(kind) {
  const texture=paint(1024,1024,(c,W,H)=>{
    c.fillStyle=({grass:'#8eb750',stone:'#908e84',road:'#797d80'})[kind];c.fillRect(0,0,W,H)
    if(kind==='stone'){
      for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
        const x=i*128+(j%2)*64,y=j*64
        const v=192+Math.floor(rand()*19)
        c.fillStyle=`rgb(${v+6},${v+3},${v-6})`;c.fillRect(x+1,y+1,126.7,62.7)
        c.fillStyle='#e7e3db';c.fillRect(x+1,y+1,126,1.25)
      }
    }
    if(kind==='grass')for(let i=0;i<1800;i++){
      c.fillStyle=pick(['#cfde6518','#568a3c1a','#ffea7219','#306f631b']);c.beginPath();c.arc(rand()*W,rand()*H,rand()*43,0,pi*2);c.fill()
    }
    const data=c.getImageData(0,0,W,H)
    for(let i=0;i<data.data.length;i+=4){
      const v=(rand()-.5)*(kind==='grass'?44:17)
      for(let j=0;j<3;j++)data.data[i+j]+=v
    }
    c.putImageData(data,0,0)
  })
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  return new T.MeshLambertMaterial({map:texture})
}

function groundMesh(k){
  const floor=new T.PlaneGeometry(2800,2400).rotateX(-pi/2)
  const tile=(geo,scale)=>{
    const {uv,position:p}=geo.attributes
    for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/scale,-p.getZ(i)/scale)
    return geo
  }
  const grass=surface('grass');grass.color.set(0xc0ddc1)
  k.mesh(tile(floor,43),grass,152,-.084,-433,false).name='Surroundings'
  const stone=surface('stone'),road=surface('road')
  const lawn=new T.MeshLambertMaterial({color:0x7da75d})
  const turf=surface('grass');turf.color.set(0xb9d4cd)
  k.mesh(tile(new T.ShapeGeometry(polygonShape({ring:boundary})).rotateX(-pi/2),25),turf,0,-.075,0,false).name='Campus_202121397'
  for(const area of parks)k.mesh(new T.ShapeGeometry(polygonShape(area)).rotateX(-pi/2),lawn,0,-.068,0,false)
  for(const [i,ring] of [axisLawn,centerLawn].entries()){
    const g=new T.ShapeGeometry(polygonShape({ring})).rotateX(-pi/2)
    k.mesh(tile(g,13),grass,0,-.033,0,false).name=i?'CentralGreen':'SouthAvenueGreen'
  }
  for(const foot of [false,true]){
    const planes=[]
    for(const lane of lanes.filter(r=>!!r.foot===foot&&!r.bridge)){
      for(let i=1;i<lane.points.length;i++){
        const [x,z]=lane.points[i-1],[u,v]=lane.points[i],len=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x)
        planes.push(new T.PlaneGeometry(len+.24,lane.width).rotateX(-pi/2).rotateY(a).translate((x+u)/2,0,(z+v)/2))
        if(i>1)planes.push(new T.CircleGeometry(lane.width/2,12).rotateX(-pi/2).translate(x,0,z))
        if(!foot&&lane.name)for(let n=3;n<len-2;n+=7)k.box(0xf5d897,x+(u-x)*n/len,.001,z+(v-z)*n/len,2.9,.012,.14,[0,a,0],false)
      }
    }
    if(foot){
      for(const [x,z,w,d] of [[gateway.x,20,61,61],[1,-19,43,31],[1,-469,65,76],[0,-45,48,13],[3.4,-392,125,25],[212.2,-599,42,21],[2.2,-555,79,39]])planes.push(new T.PlaneGeometry(w,d).rotateX(-pi/2).translate(x,0,z))
      for(const site of sites)planes.push(new T.PlaneGeometry(14,12).rotateX(-pi/2).rotateY(-site.yaw).translate(site.x,0,site.z))
    }
    k.mesh(tile(mergeGeometries(planes),10),foot?stone:road,0,foot?-.029:-.014,0,false).name=foot?'Footways':'Roads'
  }
  for(let j=1;j<5;j++){
    const ring=new T.RingGeometry(j*5-.48,j*5,96).rotateX(-pi/2)
    k.mesh(ring,new T.MeshLambertMaterial({color:0xaa6951}),1,-.006,-467,false)
  }
  trackBoundary(k)
  sportsFields(k)
}

export function garden(k){
  const {box,orb,cyl,beam,wall,blob}=k
  groundMesh(k)
  wishTree(k)
  const treePositions=[]
  const greens=[[0x326847,0x4f933e,0x75ad3c,0xaacb42],[0x255b46,0x41804b,0x52983a,0x8aba43],[0x42652b,0x769833,0x9fbc3d,0xcad94e]]
  const pink=[0x95435a,0xd65074,0xf5829a,0xffafbb]
  const trunk=0x624435
  function tree(x,z,h,flowers=false,near=false){
    treePositions.push([x,z,h,flowers,true]);const colors=flowers==='gold'?[0x98703e,0xd69726,0xffba24,0xffe26d]:flowers?pink:pick(greens)
    const a=rand()*pi*2,r=h*.023
    const branch=[x+Math.sin(a)*.35,h*.52,z+Math.cos(a)*.35]
    beam(trunk,[x,-.1,z],branch,r);cyl(0x684737,x,.35,z,r*1.26,.93)
    wall(x,z,r*2,r*2,h*.58)
    for(let j=0;j<(near?9:5);j++){
      const angle=a+j*2.4, reach=(j===0?0:(.14+rand()*.18))*h
      const px=x+reach*Math.cos(angle),pz=z+reach*Math.sin(angle),py=h*(j===0?.95:.64+rand()*.27)
      const size=h*(.21+.082*rand())
      beam(trunk,[branch[0],branch[1]-.1*h*rand(),branch[2]],[px,py,pz],r*.49,true)
      blob(colors[0],px,py-size*.21,pz,size*.79,size*.68,size*.74,[rand(),a,rand()])
      for(let s=0;s<(near?10:4);s++){
        const az=s*2.4,ay=rand()*1.45-.38,rad=size*.84*Math.cos(ay),v=size*(rand()*.24+.41)
        const xx=px+Math.cos(az)*rad,yy=py+size*ay*.64,zz=pz+Math.sin(az)*rad
        blob(colors[Math.min(3,Math.floor((ay+.58)*1.81+rand()*.75))],xx,yy,zz,v,v*.78,v,[rand(),az,rand()])
        if(near)for(let m=0;m<6;m++){
          const dx=rand()-.5,dy=rand()-.42,dz=rand()-.5
          blob(pick(colors.slice(1)),xx+dx*v*2,yy+dy*v*1.5,zz+dz*v*2,.09+rand()*.18,.037,.144,[rand()*2,az,rand()*2],false)
        }
      }
    }
  }
  function border(x,z,len,wide){
    const w=wide?len:2,d=wide?2:len
    box(0xb4afa2,x,.24,z,w,.5,d);box(0xe4d6bc,x,.51,z,w+.17,.13,d+.17)
    wall(x,z,w,d,.78)
    for(let i=0;i<len*2.7;i++){
      const a=rand()*len-len/2,px=x+(wide?a:rand()-.5),pz=z+(wide?rand()-.5:a)
      blob(pick([0x41742b,0x5a902e,0x689b2f]),px,.79,pz,.65,.43,.68,[0,rand(),0])
      for(let j=0;j<4;j++){
        const off=rand()-.5
        blob(pick([0xffc517,0xf46a48,0xfff2d3,0xed3762,0xffbab5]),px+off,1.14+rand()*.16,pz+rand()-.5,.11,.106,.126,[rand(),0,rand()],false)
      }
    }
  }
  const flag=paint(160,600,(c,w,h)=>{
    c.fillStyle='#b42026';c.fillRect(0,0,w,h);c.strokeStyle='#ffc969';c.lineWidth=5;c.strokeRect(8,8,w-16,h-16)
    c.textAlign='center';c.font='bold 90px KaiTi,serif';c.fillStyle='#fff6dd'
    Array.from('博学笃行').forEach((ch,i)=>c.fillText(ch,80,160+i*115))
  })
  const banner=new T.MeshLambertMaterial({map:flag,side:T.DoubleSide})
  function lamp(x,z,festive){
    cyl(0x304441,x,2.44,z,.07,5);cyl(0x29403d,x,.4,z,.16,.86)
    cyl(0xe8af5c,x,4.9,z,.13,.13);orb(0xfff4ca,x,5.23,z,.31,.34,.31)
    cyl(0x293d39,x,5.56,z,.26,.09);wall(x,z,.27,.27,5.4)
    if(festive){
      const s=Math.sign(x)
      for(const h of [2.08,4.49])box(0x3b392b,x-.41*s,h,z,1.05,.043,.043)
      k.mesh(new T.PlaneGeometry(.69,2.36),banner,x-.42*s,3.28,z)
    }
  }
  for(const s of [-1,1]){
    const x=gateway.x+28*s
    border(x,28,15,false);border(gateway.x+17*s,-17,14,false)
    tree(gateway.x+33*s,21,8,false,true);tree(gateway.x+39*s,30,10,false,true)
    tree(gateway.x+34*s,13,8,false,true);tree(gateway.x+19*s,-15,8,false,true)
    lamp(gateway.x+26*s,21,false);lamp(gateway.x+26*s,35,false)
    for(let z=-54;z>-232;z-=10){
      tree(12*s,z,8+rand()*2,false);tree(36*s,z+3,9+rand()*3,z%3===0)
      if((z+54)%30===0)lamp(16*s,z,true)
    }
  }
  gardens(k,tree)
  for(const [x,z] of [[314,-535],[341,-535],[302,-539],[353,-539],[309,-520],[346,-520],[338,-593],[399,-596],[363,-644],[403,-644]])tree(x,z,7.8+rand()*2.7,false)
  for(const x of [316.5,345.8]){
    border(x,-538,8.5,false);lamp(x,-531,false)
  }
  const reserved=[...sites,{x:tower[0],z:tower[1]}]
  function allowed(x,z){
    if(clearVista(x,z)||x>288&&x<367&&z> -550&&z< -502)return false
    if(!contains(boundary,x,z)||Math.abs(x)<42&&z>-243||Math.abs(x)<42&&z<-307&&z>-598)return false
    if(x>389&&x<643&&z>-326&&z<-98)return false
    if(reserved.some(p=>Math.hypot(p.x-x,p.z-z)<8))return false
    if(footprints.some(({box:b})=>x>b.left-4&&x<b.right+4&&z>b.top-4&&z<b.bottom+4))return false
    return !wet(x,z)&&treesClear(x,z)&&!fields.some(f=>contains(f.ring,x,z))
  }
  const occupied=new Set()
  function grove(x,z){
    const id=`${Math.round(x/6)}:${Math.round(z/6)}`
    if(occupied.has(id)||!allowed(x,z))return
    occupied.add(id)
    // Keep the sightlines across the two teaching forecourts clear. Use the same random
    // draws for the understory so the planting elsewhere stays in place.
    const front=Math.abs(Math.abs(x)-60)<Math.min(23,15+(-z-220)*.19)&&z< -211&&z> -280
    const court=(Math.abs(x-146)<8&&z< -294&&z> -322)||(x< -155&&x> -186&&Math.abs(z+292)<7)
    const arena=z> -6&&z<39&&Math.abs(x-471)<16
    const low=front||court||arena,h=low?.78+rand()*.4:5+rand()*8,flowers=rand()<.045,colors=flowers?pink:pick(greens)
    treePositions.push([x,z,h,flowers])
    if(!low)box(trunk,x,h*.31,z,.29,h*.63,.29)
    for(let j=0;j<3;j++){
      const r=h*((low?.57:.17)+rand()*.12),angle=j*2.4,spread=j?(low?.51:.14)*h:0
      blob(colors[j===0?3:1+j%3],x+spread*Math.cos(angle),h*(j===0?.88:.66+rand()*.16)*(low?.5:1),z+spread*Math.sin(angle),r,r*.9,r,[rand(),rand(),rand()])
    }
  }
  for(const lane of lanes.filter(r=>!r.foot&&!r.bridge))for(let i=1;i<lane.points.length;i++){
    const [x,z]=lane.points[i-1],[u,v]=lane.points[i],d=Math.hypot(u-x,v-z)
    for(let t=4;t<d;t+=12)for(const s of [-1,1]){
      const offset=s*(lane.width/2+3.4)
      grove(x+((u-x)*t+(v-z)*offset)/d,z+((v-z)*t-(u-x)*offset)/d)
    }
  }
  for(let i=0;i<9100;i++)grove(rand()*1300-480,rand()*970-920)
  for(let i=0;i<300;i++){
    const x=gateway.x+(i%2?1:-1)*(4.5+rand()*9)
    blob(pick([0xe8818a,0xffb6bf,0xf8c269]),x,.013,rand()*39,.046,.012,.083,[0,rand()*pi,0],false)
  }
  foliage(k,treePositions)
  return treePositions
}
