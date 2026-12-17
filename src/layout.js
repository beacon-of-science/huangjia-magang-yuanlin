import data from './campus.json' with {type:'json'}
import {hill,hillHeight} from './wish-tree.js'
import {calibratedBlocks,planTower,axisPaths,avenueCrossings,standBoxes,fromPlan,axisCentre,flagSquare,libraryCanopy,planRing,zijing} from './official-plan.js'

export const {boundary,gate,water,parks,roads,points}=data
export const fields=[...data.fields]
// The east sports courts are shown on the visitor map but have no individual OSM polygons.
for(const [kind,x,z,w,d] of [['basketball',-320,-549,15,28],['volleyball',-301,-550,9,18],['tennis',-269,-552,10.97,23.77],['badminton',-256,-552,6.1,13.4]]){
  fields.push({kind,estimated:true,id:'east-'+kind,ring:[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]})
}
export const plaza=flagSquare
export const footprints=calibratedBlocks(data.footprints)
// The later engineering complex is a separate reconstruction, not an OSM feature.
export const engineeringId='bme-estimate'
const engPoint=([u,v])=>[-355+u*Math.cos(.31)-v*Math.sin(.31),-250+u*Math.sin(.31)+v*Math.cos(.31)]
footprints.push({id:engineeringId,name:'医工楼',type:'university',levels:6,estimated:true,
  ring:[[22.5,47.5],[-22.5,47.5],[-22.5,-47.5],[22.5,-47.5]].map(engPoint),
  holes:[-24,24].map(v=>[[-9.5,v+10.75],[9.5,v+10.75],[9.5,v-10.75],[-9.5,v-10.75]].map(engPoint))})
// Keep new visitor-map sites separate from surveyed polygons and calibration controls.
const guideBlocks=[
  ['canteen-estimate','第二食堂',266,-677,41,24,2],
  ['housing-estimate','教职工周转房',716,-812,75,25,7],
  ['students-estimate','学生宿舍',594,-632,54,24,7]
]
for(const [id,name,x,z,w,d,levels] of guideBlocks){
  const a=w/2,b=d/2
  const outline=id==='canteen-estimate'?[[a,b],[a,-b],[-a,-b],[-a,b],[-13,b],[-13,b-3],[13,b-3],[13,b]]:
    [[a,b],[a,-b],[a-7,-b],[a-7,-b+2],[-a+7,-b+2],[-a+7,-b],[-a,-b],[-a,b],[-a+7,b],[-a+7,b-1],[a-7,b-1],[a-7,b]]
  footprints.push({id,name,levels,estimated:true,type:id==='canteen-estimate'?'university':'dormitory',ring:outline.map(([u,v])=>[x+u,z+v]),holes:[]})
}
const shopBay=fromPlan([2946,3430])
export const shopDoor={x:shopBay[0],z:shopBay[1]-3.75,yaw:Math.PI,name:'如意坊 7-Eleven',point:shopBay}
export const wishPoint={x:hill.x,z:hill.z+3,yaw:0,name:'许愿树'}
export const wetlandTrails=[
  [[111,-634],[83,-649],[67,-665],[71,-686],[85,-702],[109,-707],[122,-714]],
  [[111,-634],[130,-640],[139,-657],[139,-675],[127,-692],[109,-707]],
  [[-211,-629],[-199,-637],[-194,-650],[-198,-660],[-205,-677],[-200,-698],[-182,-717]]
].map(controls=>{
  const points=[]
  for(let i=0;i<controls.length-1;i++){
    const a=controls[Math.max(0,i-1)],b=controls[i],c=controls[i+1],d=controls[Math.min(i+2,controls.length-1)]
    for(let n=0;n<12;n++){
      const t=n/12
      points.push(b.map((v,j)=>v+.5*t*(c[j]-a[j]+t*(2*a[j]-5*v+4*c[j]-d[j]+t*(3*(v-c[j])+d[j]-a[j])))))
    }
  }
  points.push(controls.at(-1))
  return {points,width:3,wetland:true}
})
export const locationOf=name=>points.find(p=>p.name===name).point
export const gardenCenters={6:[-131,-203],7:[141,-203],15:locationOf('冬岭'),31:locationOf('香山'),35:[525,-789],37:[378,-294],38:[157,-659],39:[-96,-654],40:[-153,-732],41:[-188,-154],42:[-210,-18],43:[178,-15]}
// The university published the garden area but not its boundary. The ellipse is
// a proxy contained in the southwest park and does not enter the calibration fit.
const [gx,gz]=gardenCenters[35],gardenArea=21353,segments=96,rx=93
const rz=2*gardenArea/(segments*rx*Math.sin(2*Math.PI/segments))
const rim=f=>Array.from({length:segments+1},(_,n)=>{
  const a=n%segments*2*Math.PI/segments
  return [gx+f*rx*Math.sin(a),gz+f*rz*Math.cos(a)]
})
export const apricotPark={x:gx,z:gz,rx,rz,area:gardenArea,ring:rim(1).slice(0,-1)}
export const guixin=[374,-422]
const knolls=[[...gardenCenters[15],18,3.8],[...gardenCenters[31],14,3.2]]
export const pathTo=id=>roads.find(r=>r.id===id)
export const bounds=ring=>{
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
  return {left,right,top,bottom,x:(left+right)/2,z:(top+bottom)/2,w:right-left,d:bottom-top}
}
export const gateway=bounds(gate),limits=bounds(boundary)
export const tower=planTower
export const culture=locationOf('校区文化广场')
// The entrance road crosses the axis before the inscription wall. Its exact
// setback is inferred from the first paved island beyond Zhujiang Avenue.
export const entryCrossing=pathTo(441600904).points.find(([x,z])=>Math.abs(x)<3&&z>-45)
export const screenWall={x:gateway.x,z:entryCrossing[1]-17.65,half:8.5,depth:1.42}
export const flagBase={x:axisCentre[0],z:axisCentre[1],half:4.76,depth:1.92}
export const trackRing=fields.find(f=>f.id===1580045776).ring
const [northEast,northWest,southWest]=trackRing
export const stadium={x:(northEast[0]+southWest[0])/2,z:(northEast[1]+southWest[1])/2,
  yaw:Math.atan2(northEast[1]-northWest[1],northEast[0]-northWest[0]),halfStraight:42.2,radius:50.6}
export const trackPoint=(u,v)=>[stadium.x+u*Math.cos(stadium.yaw)-v*Math.sin(stadium.yaw),stadium.z+v*Math.cos(stadium.yaw)+u*Math.sin(stadium.yaw)]
export const trackGaps=[-32,0,32]
export const stands=standBoxes.map(([a,b,c])=>{
  const depth=Math.hypot(a[0]-b[0],a[1]-b[1]),length=Math.hypot(b[0]-c[0],b[1]-c[1])
  const yaw=Math.atan2(a[1]-b[1],a[0]-b[0]),x=(a[0]+c[0])/2,z=(a[1]+c[1])/2
  const cs=Math.cos(yaw),sn=Math.sin(yaw),blocks=Math.max(3,Math.round(length/14)),section=length/blocks
  const local=(u,v)=>[x+u*cs-v*sn,z+u*sn+v*cs]
  const aisles=Array.from({length:blocks-1},(_,i)=>-length/2+(i+1)*section)
  const rows=10,step=1.09
  return {depth,length,yaw,x,z,cs,sn,local,blocks,section,aisles,rows,step,rearStart:(rows+.5)*step}
})
function standFloor(x,z){
  if(x<616||x>637||z> -139||z< -290)return null
  for(const s of stands){
    const dx=x-s.x,dz=z-s.z,d=dx*s.cs+dz*s.sn+s.depth/2,v=dz*s.cs-dx*s.sn
    if(d<0||d>s.depth||Math.abs(v)>s.length/2)continue
    const rear=d>=s.rearStart,aisle=s.aisles.some(a=>Math.abs(v-a)<.84)
    const blocked=Math.abs(v)>s.length/2-.32||d>s.depth-.75||(!rear&&!aisle&&d>s.step/2)
    const height=rear?4.62:d<s.step/2?.22:.479+Math.floor((d-s.step/2)/(s.step/2))*.211
    return {height,blocked}
  }
  return null
}
export function nearFence(x,z){
  if(Math.abs(x-stadium.x)>54||Math.abs(z-stadium.z)>96)return false
  const dx=x-stadium.x,dz=z-stadium.z,c=Math.cos(stadium.yaw),s=Math.sin(stadium.yaw)
  const u=Math.abs(dx*c+dz*s),v=Math.abs(dz*c-dx*s)
  if(v<stadium.halfStraight&&trackGaps.some(p=>Math.abs(p-v)<1.53))return false
  if(v>stadium.halfStraight&&u<1.65)return false
  return Math.abs(Math.hypot(u,Math.max(0,v-stadium.halfStraight))-stadium.radius)<.62
}
export function civicObstacle(x,z,pad=0){
  return Math.hypot(x-hill.x,z-hill.z)<.93+pad||zijingBarrier(x,z,pad)||libraryObstacle(x,z,pad)||[screenWall,flagBase].some(p=>Math.abs(p.x-x)<p.half+pad&&Math.abs(p.z-z)<p.depth+pad)||
    !!standFloor(x,z)?.blocked
}
export const hong=pathTo(1580045775)
export const pavilion=[142.3,-385.9]
export const spans=17
export const heading=([x,z],[u,v])=>Math.atan2(u-x,z-v)
export const mixPoint=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t]
export const onPath=(point,a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1]
  return Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dz)/(dx*dx+dz*dz||1)))
}
export function segmentDistance(x,z,a,b){
  const u=onPath([x,z],a,b)
  return Math.hypot(x-a[0]-u*(b[0]-a[0]),z-a[1]-u*(b[1]-a[1]))
}
export function contains(ring,x,z){
  let hit=false
  for(let j=ring.length-1,i=0;i<ring.length;j=i++){
    const a=ring[j],b=ring[i]
    if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
export const wet=(x,z)=>water.some(w=>contains(w.ring,x,z))
export const inPassage=(x,z)=>Math.abs(x-terraces[1].x)<3.1&&z>=terraces[1].z-17.4&&z<=terraces[1].z+.1
export function inResidencePassage(x,z){
  return residencePassages.some(t=>Math.abs((x-t.x)*t.c+(z-t.z)*t.s)<1.59&&Math.abs(z-t.z)<t.d/2+.18)
}
export const insideBlock=(block,x,z)=>contains(block.ring,x,z)&&!block.holes.some(h=>contains(h,x,z))
export const bridges=roads.filter(r=>r.bridge)
export function nearPath(line,x,z,pad=0){
  const p=line.points
  for(let j=1;j<p.length;j++)if(segmentDistance(x,z,p[j-1],p[j])<line.width*.5+pad)return true
  return false
}
export const bridgeHeight=t=>3.25*Math.sin(Math.PI*t)
export function archSoffit(t){
  const a=t*spans%1,phase=2*a-1
  return (bridgeHeight(t)-.32)*Math.sqrt(Math.max(0,1-phase**2))-.24
}
const nearZijing=(x,z)=>Math.abs(x-zijing.x)<31&&Math.abs(z-zijing.z)<31
function zijingBarrier(x,z,pad){
  if(!nearZijing(x,z))return false
  const [u,v]=zijing.local(x,z),radius=Math.hypot(u,v)
  for(const f of [zijing.upper,zijing.lower]){
    const edge=Math.sqrt(f.start*f.start-f.half*f.half)
    if(v>edge-pad&&v<f.end+pad&&Math.abs(Math.abs(u)-f.half)<pad+.21)return true
    if((v<0||Math.abs(u)>f.half-pad)&&Math.abs(radius-f.start)<pad+.28)return true
  }
  return false
}
function zijingHeight(x,z){
  const [u,v]=zijing.local(x,z),radius=Math.hypot(u,v)
  for(const f of [zijing.upper,zijing.lower]){
    if(radius<=f.start)return f.h
    if(Math.abs(u)<=f.half&&v>=f.start-1.2&&v<f.end){
      return f.base+Math.min(f.count,Math.ceil((f.end-v)/f.tread))*zijing.rise
    }
  }
  return 0
}
export function ground(x,z){
  const stand=standFloor(x,z)
  if(stand)return stand.height
  const slope=hillHeight(x,z)
  if(slope>0)return slope
  for(const [u,v,r,h] of knolls){
    const d=Math.hypot(x-u,z-v)
    if(d<r)return h*(1+Math.cos(Math.PI*d/r))/2
  }
  if(Math.abs(x-tower[0])<11&&Math.abs(z-tower[1])<11){
    const a=Math.atan2(x-tower[0],z-tower[1])+towerAzimuth
    const edge=Math.hypot(x-tower[0],z-tower[1])*Math.cos(a-Math.round(a/(Math.PI/4))*Math.PI/4)/Math.cos(Math.PI/8)
    return Math.max(0,Math.min(4,Math.ceil((10.58-edge)/.37)))*.144
  }
  if(inPassage(x,z))return terraces[1].h*Math.min(1,Math.max(0,(z-terraces[1].z+17)/13))
  for(const t of terraces){
    const dx=x-t.x,dz=z-t.z
    if(Math.abs(dx)>25||Math.abs(dz)>t.length+1)continue
    const depth=dz*t.c-dx*t.s
    if(depth<-.4||depth>t.length||Math.abs(dx*t.c+dz*t.s)>t.w/2)continue
    return stairHeight(t,depth)
  }
  if(nearZijing(x,z))return zijingHeight(x,z)
  if(nearPath(hong,x,z,.12))return bridgeHeight(onPath([x,z],...hong.points))+.12
  return bridges.some(r=>nearPath(r,x,z))?.115:0
}
// Mapped road surfaces continue over a few short breaks in the shoreline data.
export const walkable=(x,z)=>contains(boundary,x,z)&&(!wet(x,z)||roads.some(b=>nearPath(b,x,z,-.22)))
// Reject a sideways step onto a terrace wall, including while jumping. This
// runs per movement substep, shorter than the shallowest tread in either flight.
export function canStep(x,z,nextX,nextZ){
  if(!walkable(nextX,nextZ))return false
  if(!nearZijing(nextX,nextZ)&&!(Math.abs(nextX-stair.x)<24&&Math.abs(nextZ-stair.z)<27))return true
  return !zijingBarrier(nextX,nextZ,.335)&&Math.abs(ground(nextX,nextZ)-ground(x,z))<.23
}
export function canRow(x,z){
  if(roads.some(b=>b!==hong&&nearPath(b,x,z,1.7)))return false
  if(nearPath(hong,x,z,1.8)){
    const t=onPath([x,z],...hong.points)
    const margin=1.02/Math.hypot(hong.points[1][0]-hong.points[0][0],hong.points[1][1]-hong.points[0][1])
    if(Math.floor((t-margin)*spans)!==Math.floor((t+margin)*spans))return false
    if(Math.min(archSoffit(t-margin),archSoffit(t),archSoffit(t+margin))<1.85)return false
  }
  const shore=water[0].ring
  if(!contains(shore,x,z))return false
  return !shore.some((p,i)=>segmentDistance(x,z,p,shore[(i+1)%shore.length])<1.9)
}
// Door locations are estimates on actual footprint edges. Numbering is distinct from source identities.
// The 2023 and 2024 university diagrams put 1, 5, 4 by Hanlin Road and 2, 3 by Qinghui Road.
export const autumnWings=[3,4,19,20,21]
export const springWings=[2,5,16,17,18]
export const isTeachingLink=b=>b.link&&b.box.z> -360
// Directional names are for navigation only. No public source maps these footprints to room rosters.
export const chunfengSites=[9,29,31]
const matches=[1234356433,22070478,1347352446,1580039809,1580039807,1347352454,
  1234356431,1234356429,1347205831,1347352441,1347453886,1347352438,
  1347352440,1347205841,1234356435,1580069563,1347352453,1347352450,
  1347352448,1580039808,1580039811,1580039810,null,
  22070477,1347205996,1347453885,1347352436,1347352437,1347352439,1347352442,
  1347352443,1347352444,1347352445,1347352451,1580039812,1580039823,1580069533,
  1580069559,1580069560,1580069561,engineeringId,...guideBlocks.map(b=>b[0])]
const axes={[engineeringId]:engPoint([0,49]),1234356431:[-332,14],1580069563:[-269,-470],
  22070477:[-326,-353],1580069560:[579,-12],1580069561:[-297,-449],
  1347205996:fromPlan([3064,3445]),1234356429:fromPlan([3118,1795]),1580069559:fromPlan([2743,1939])}
// The lab directory identifies the building ends. Classroom door positions are
// estimates from the plaza, lanes and gallery ends rather than numbered doors.
const wallDoors={2:[4,.51],5:[3,.5],16:[4,.5],17:[3,.31],18:[3,.32],3:[3,.5],4:[0,.5],19:[4,.5],20:[1,.5],21:[6,.5]}
// SMU phase-one structural storeys, used per complex where individual heights are unavailable.
const storeys={22070477:5,22070478:7,1234356433:5,1234356435:3,1347453886:8,1580069533:7,1580069563:6}
for(const block of footprints){
  block.box=bounds(block.ring)
  if(block.courtBox){
    const [[a,b],[u,v]]=planRing(block.planBox),yaw=Math.atan2(b-v,a-u),c=Math.cos(yaw),s=Math.sin(yaw)
    const {x,z}=block.box
    const local=([px,pz])=>[(px-x)*c+(pz-z)*s,(pz-z)*c-(px-x)*s]
    block.court={yaw,c,s,local,half:1.92,inner:bounds(block.holes[0].map(local)),outer:bounds(block.ring.map(local))}
  }
  block.site=matches.indexOf(block.id)
  block.link=[1347352447,1347352449,1347352452,1347352455,1580039813,1580039814,1580039815,1580039824,1580069562].includes(block.id)
  block.levels??=storeys[block.id]??(block.link?2:block.type==='dormitory'?6:
    [2,5,16,17,18].includes(block.site)?6:[3,4,19,20,21].includes(block.site)?7:block.site===7?3:4)
}
export function entrance(id){
  // The academic hall is indicated at the library's east wing. This is a separate
  // visitor door into the same volume, not a second copy of the library footprint.
  if(id===44){
    const block=footprints.find(b=>b.site===1),[x,z]=mixPoint(block.ring[10],block.ring[11],.5)
    return {x,z:z+3.6,yaw:0,point:[x,z],block,inferred:true}
  }
  const block=footprints.find(b=>b.site===id),{ring,box}=block
  // +X is west and +Z is north. The shared gate faces east across the lane to Ruyi.
  if(id===11){
    const north=footprints.find(b=>b.site===30).ring
    const [x,z]=mixPoint(ring[3],north[2],.5)
    return {x:x-3.6,z,yaw:Math.PI/2,block,point:[x,z],inferred:false}
  }
  if(id===14){
    const [a,b]=ring.slice(16,18),[x,z]=mixPoint(a,b,.5)
    const yaw=Math.PI+Math.atan2(b[1]-a[1],b[0]-a[0])
    return {x:x-Math.sin(yaw)*3.6,z:z+Math.cos(yaw)*3.6,yaw,block,point:[x,z],inferred:false}
  }
  if(block.id===1580039823){
    const [x,z]=zijing.point(0,zijing.body+2.4)
    return {x,z,yaw:Math.PI+zijing.yaw,block,point:zijing.point(0,zijing.body),inferred:true}
  }
  const fixed=wallDoors[id]
  const [x,z]=fixed?mixPoint(ring[fixed[0]],ring[(fixed[0]+1)%ring.length],fixed[1]):axes[block.id]||[box.x,box.bottom+1]
  let nearest=Infinity,edge
  ring.forEach((a,j)=>{
    const b=ring[(j+1)%ring.length],dist=segmentDistance(x,z,a,b)
    if(dist<nearest){edge=[a,b];nearest=dist}
  })
  const [a,b]=edge
  const p=mixPoint(a,b,onPath([x,z],a,b)),angle=Math.atan2(b[1]-a[1],b[0]-a[0])
  const inside=contains(ring,p[0]-.13*Math.sin(angle),p[1]+.13*Math.cos(angle))
  const yaw=inside?angle+Math.PI:angle
  const door={x:p[0]-Math.sin(yaw)*3.6,z:p[1]+Math.cos(yaw)*3.6,yaw,block,point:p}
  door.inferred=!!block.estimated||(!block.name&&!autumnWings.includes(id))||id===5
  return door
}
export const altar=footprints.find(b=>b.id===1580039823).box
const residencePassages=footprints.filter(b=>b.court).map(({box,court})=>({...box,c:court.c,s:court.s})).concat(chunfengSites.map(id=>{
  const {block:{box},yaw}=entrance(id)
  return {...box,c:Math.cos(yaw),s:Math.sin(yaw)}
}))
export const terraces=[
  {id:0,w:23.4,steps:20,rise:.155,tread:.42,landing:4.45,rest:2.18},
  {id:1,w:34.72,steps:24,rise:.16,tread:.422,landing:13.76}
].map(t=>{
  const {point:[x,z],yaw}=entrance(t.id)
  return {...t,x,z,c:Math.cos(yaw),s:Math.sin(yaw),yaw,length:t.landing+t.steps*t.tread+(t.rest||0),h:t.steps*t.rise}
})
export function stairHeight(t,depth){
  const bottom=t.length-depth,half=t.steps/2*t.tread
  const run=bottom-Math.max(0,Math.min(t.rest||0,bottom-half))
  return Math.min(t.steps,Math.ceil(run/t.tread))*t.rise
}
// A frontal student-affairs photo resolves an 84 px opening on a 135.5 px pitch.
// Only the ratio comes from the photograph. The scale comes from the plan.
const canopy=bounds(libraryCanopy),stair=terraces[1],outer=(canopy.w-1.82)/2
export function stairApproach(id){
  if(id===35){
    const [x,z]=zijing.point(0,zijing.lower.end+6.8)
    return {x,z,yaw:Math.PI+zijing.yaw,pitch:-.195}
  }
  if(id===1){
    const d=stair.length+6.5
    return {x:stair.x-stair.s*d,z:stair.z+stair.c*d,yaw:stair.yaw,pitch:-.304}
  }
}
export function onEntranceLanding(id,x,z){
  if(id===35)return ground(x,z)>=zijing.upper.h-.01
  if(id===1)return ground(x,z)>=stair.h-.01
  return true
}
const pitch=outer*.6,radius=pitch*42/135.5,front=canopy.bottom-stair.z-.8
export const libraryArcade={canopy,outer,pitch,radius,front,
  piers:[[-outer,-pitch-radius],[-pitch+radius,-radius],[radius,pitch-radius],[pitch+radius,outer]],
  beds:[[stair.w/6,.66],[stair.w/2-.63,.46]]}
function libraryObstacle(x,z,pad){
  const dx=x-stair.x,dz=z-stair.z
  if(Math.abs(dx)>26||dz<0||dz>stair.length+2)return false
  const u=Math.abs(dx*stair.c+dz*stair.s),v=dz*stair.c-dx*stair.s
  if(v>stair.landing-pad&&v<stair.length+pad&&libraryArcade.beds.some(([a,b])=>Math.abs(u-a)<b+.13+pad))return true
  if(Math.abs(v-front)<.94+pad&&libraryArcade.piers.some(([a,b])=>u>a-pad&&u<b+pad))return true
  if(Math.abs(v-front+8.29)<.94+pad&&[outer/3,outer].some(a=>Math.abs(u-a)<1.07+pad))return true
  return Math.abs(u-19.78)<3.265+pad&&Math.abs(v-front+4.05)<4.565+pad
}
// The landing is a game feature on the western lake, placed off the traced shore.
export const dock={x:62,z:-419.4}
export const mooring=[62,-427.6]
export const clinicDoor=entrance(25).point
export const towerAzimuth=heading(tower,culture)
export const towerLanding=[tower[0]+Math.sin(towerAzimuth)*10.6,tower[1]-Math.cos(towerAzimuth)*10.6]
export const clinicApproach=[clinicDoor[0],clinicDoor[1]+6.2]
export const towerWalk=[towerLanding,culture,[201.56,-554.8],[206.3,-574.42],clinicApproach,clinicDoor]
// Centre lines follow the bends in each registered gallery. Ground paths run below the decks.
export const galleryWalks=[
  [1347352447,[[93.76,-272.4],[91,-288],[91,-296.6],[108.3,-297.6],[109.1,-319.4]]],
  [1347352449,[[137.1,-330],[143.55,-329.64],[143.65,-325.5],[152.8,-326.58]]],
  [1347352452,[[102.15,-263.36],[115.7,-263.7]]],
  [1347352455,[[183.4,-265],[178.1,-265],[176.2,-277],[178.55,-316.5]]],
  [1580039813,[[-90.12,-264.79],[-92.16,-271.42]]],
  [1580039814,[[-95.34,-257.74],[-119,-258.4]]],
  [1580039815,[[-181,-257.3],[-185,-257.3],[-185.54,-274],[-185.98,-307.3]]]
].map(([id,points])=>({id,points,width:2.3,foot:true}))
export function clearVista(x,z){
  if((x-gx)**2/(rx*rx)+(z-gz)**2/(rz*rz)<1.09||Math.hypot(x-guixin[0],z-guixin[1])<6.8)return true
  if(Object.values(gardenCenters).some(([u,v])=>Math.hypot(x-u,z-v)<21))return true
  if(x>332&&x<378&&z< -403&&z> -439||x>465&&x<511&&z< -414&&z> -446)return true
  if(x>85&&x<142&&z< -627&&z> -724||x< -190&&x> -235&&z< -590&&z> -646)return true
  if(Math.hypot(x-hill.x,z-hill.z)<hill.radius+4||x>402&&x<548&&z< -420&&z> -446)return true
  if(x< -291&&x> -400&&z< -180&&z> -368)return true
  if(Math.abs(x)<35&&z>-37&&z<47)return true
  if(Math.abs(x)<38&&z< -310&&z> -382)return true
  if(x<140||x>245||z> -470||z< -606)return false
  return segmentDistance(x,z,tower,clinicDoor)<11||Math.hypot(x-culture[0],z-culture[1])<25||Math.hypot(x-tower[0],z-tower[1])<16
}
export const paths=[
  ...galleryWalks.map(({points,width})=>({points,width})),
  // The door-to-door walks are inferred. Keep them on the same axis as the openings.
  ...footprints.filter(b=>b.court).map(({box:{x,z},court:{c,s,outer}})=>({width:2.6,
    points:[outer.top-3.6,0,outer.bottom+3.6].map(v=>[x-s*v,z+c*v])})),
  {width:2.15,points:[[558.72,-365.54],[576,-365.54],[596,-364.84],[602.14,-365]]},
  {width:3.2,points:[[558.54,-407],[601.84,-407],[601.84,-418.68]]},
  {width:3.3,points:[[521.82,-418.8],[521.59,-431],[521.59,-442.2]]},
  {width:2.9,points:[[521.49,-472.52],[521.4,-481.74],[514.22,-481.74],[514.08,-495.81]]},
  {width:2.9,points:[[514,-526.1],[513.85,-551.23]]},
  {width:2.9,points:[[410.58,-492.84],[410.46,-506.26],[403.32,-506.23],[403.19,-516.6]]},
  {width:15,points:[[gateway.x,48],[gateway.x,entryCrossing[1]],[screenWall.x,screenWall.z+4]]},
  ...axisPaths,...avenueCrossings,
  {width:4.2,points:[fromPlan([4875.5,3110]),[flagBase.x,flagBase.z+4],fromPlan([5083.5,3110])]},
  {width:5,points:[[flagBase.x,flagBase.z-4],entrance(0).point]},
  {width:9,points:[zijing.point(0,zijing.lower.end),[terraces[1].x,-510]]},
  {width:4,points:[[33,-415],[62,-416],[68,-415]]},
  {width:4,points:[hong.points[1],[166,-476],[158,-484],[154,-493]]},
  {width:4,points:[[398,-328],[392,-389]]},
  {width:4,points:[[415,-328],[635,-328]]},
  {width:4,points:[[0,-343],[-70,-343]]},
  {width:4,points:[[0,-343],[67,-343]]},
  {width:4,points:[zijing.body+2.4,zijing.upper.start,zijing.upper.end,zijing.lower.start,zijing.lower.end,zijing.lower.end+3].map(v=>zijing.point(0,v))},
  {width:4,points:[zijing.point(0,zijing.lower.end+3),[terraces[1].x,-507],[terraces[1].x,terraces[1].z-17.8],entrance(36).point]},
  {width:4,points:[[0,-497],[-40,-497],entrance(44).point]},
  {width:4,points:[[60,-273.7],[60,-239]]},
  {width:4,points:[[-60,-267.5],[-60,-237]]},
  ...[2,16,33,34].map(id=>{
    const {x,point}=entrance(id)
    return {width:3.6,points:[point,[x,-238]]}
  }),
  {width:4.1,points:[[67,-311],[80,-311],[99,-311],[122.98,-311],[164,-311],[199,-311],[235,-311]]},
  {width:4.1,points:[[-70,-310],[-76,-305],[-104,-305],[-135,-305],[-173,-304],[-207,-304],[-215,-313]]},
  {width:3.6,points:[entrance(3).point,[-105,-286.3],[-105,-238]]},
  {width:3.6,points:[entrance(4).point,[-70,-327],[-70,-310]]},
  {width:3.6,points:[entrance(5).point,[144.2,-311]]},
  {width:3.6,points:[entrance(17).point,[216,-326],[216,-311],[199,-311]]},
  {width:3.6,points:[entrance(18).point,[76,-329],[76,-311]]},
  {width:3.6,points:[entrance(19).point,[-215,-321],[-215,-313]]},
  {width:3.6,points:[entrance(20).point,[-244,-257],[-244,-237]]},
  {width:3.6,points:[entrance(21).point,[-111,-258.3],[-111,-238]]},
  {width:4,points:[[399,-85],[410,-84],[410,1],[531,1]]},
  {width:4,points:[[409,-462],[409,-432]]},
  {width:5.3,points:[[556,-431],[521.5,-431],entrance(11).point,[486,-431],[shopDoor.x,-431],[shopDoor.x,shopDoor.z]]},
  {width:4.2,points:[[444,-431],entrance(24).point]},
  {width:5.2,points:[[402,-37],entrance(7).point]},
  {width:4,points:[[520,-99],entrance(37).point]},
  {width:6,points:[entrance(14).point,[355,-417],[355,-431]]},
  {width:3.8,points:[[116,-616],[111,-634],[hill.x,hill.z+hill.radius],[wishPoint.x,wishPoint.z]]},
  {width:3.5,points:[[111,-634],[140,-642],[157,-646],gardenCenters[38]]},
  ...wetlandTrails,
  {width:3.3,points:[[-6,-636],[-8.68,-654],gardenCenters[15]]},
  {width:3.4,points:[[-90,-627],[-96,-639],gardenCenters[39],[-102,-698]]},
  {width:3.4,points:[[-178.52,-727.59],[-169,-719],[-153,-719],gardenCenters[40]]},
  {width:4,points:[[234,-554],[246,-588],[258,-635],[266,-653],entrance(41).point]},
  {width:4,points:[[266,-653],[298,-664],[317,-663]]},
  {width:3.5,points:[[505,-705],[gx,-705],[gx,gz+rz*.91],[gx,gz+38],[gx,gz+18],gardenCenters[35]]},
  {width:3.4,points:rim(.91)},
  {width:2.6,points:rim(.53)},
  {width:3.1,points:[[gx-rx*.91,gz],[gx-18,gz]]},
  {width:3.1,points:[[gx+18,gz],[gx+rx*.91,gz],[644,gz]]},
  {width:2.8,points:[[gx,gz-18],[gx,gz-rz*.91]]},
  {width:2.9,points:[[guixin[0],-431],guixin]},
  {width:4,points:[[556,-602],[594,-602],entrance(43).point]},
  {width:4,points:[[708,-775],[716,-779],entrance(42).point]},
  {width:3.5,points:[[378,-328],gardenCenters[37],[378,-271],[373,-223]]},
  {width:4,points:[[399,-85],[373,-85],[349,-88],gardenCenters[31]]},
  {width:3.4,points:[[-131,-238],gardenCenters[6],[-131,-168],[-150,-148],[-188,-148],gardenCenters[41]]},
  {width:3.4,points:[[141,-238],gardenCenters[7],[141,-158],[174,-81],[178,-37],gardenCenters[43]]},
  {width:3.4,points:[[-210,-37],gardenCenters[42]]},
  {width:4.3,points:[[-190,-542],[-220,-530],[-251,-530],[-282,-530],[-310,-530],[-328,-530]]},
  {width:3.8,points:[[-310,-530],[-310,-563],[-288,-570],[-252,-570],[-251,-530]]},
  {width:4.3,points:[[-294,-297],[-317,-308],[-331,-337],entrance(23).point]},
  {width:4.6,points:[[-330,-193],[-342,-193],engPoint([0,59]),engPoint([0,47.5])]},
  {width:4,points:[[206,-667],[184,-645],[184,-600],[199,-579]]},
  {width:4,points:[[-332,17],[-287,17],[-245,-37]]},
  {width:3.8,points:[[214,-600],[199,-579]]},
  {width:6,points:[[328,-506],entrance(9).point]},
  {width:4.5,points:[[329,-588],[371.8,-588],[371.8,-602]]},
  {width:4.5,points:[[412.8,-650.78],[379.8,-650.78],[379.8,-654]]},
  {width:4.5,points:[[371.8,-588],[417,-588],[417,-650],[412.8,-650.78]]},
  ...[-1,1].flatMap(s=>[
    {width:5.6,points:[entryCrossing,[screenWall.x+11.7*s,screenWall.z+7],[screenWall.x+11.7*s,screenWall.z-8],[s>0?27.4:-24.3,screenWall.z-17]]},
    {width:5,points:[fromPlan([4978-s*104,3080]),[flagBase.x+s*7,flagBase.z+5],[flagBase.x+s*7,flagBase.z-4],[flagBase.x,flagBase.z-5.2]]},
    {width:4,points:[trackPoint(s*55,42),trackPoint(s*55,0),trackPoint(s*55,-42)]}
  ]),
  {width:6.2,points:towerWalk},
  {width:4.2,points:[towerLanding,[tower[0]+14,tower[1]],[180.4,-484.3],hong.points[1]]},
  {width:4.4,points:[culture,[201.56,-530.75],[217,-538],[248.59,-539.7]]},
  {width:4.8,points:[[470.76,-1],[429,0],[429,-85],[503,-85],trackPoint(-55,42)]},
  {width:4.2,points:[[503,-328],trackPoint(-55,-42)]},
  {width:4.8,points:[[503,-85],[562,-85],trackPoint(0,78)]},
  {width:4.8,points:[[562,-328],trackPoint(0,-78)]},
  {width:3.5,points:[[616,-328],[616,-285],[616,-145],[616,-85],[562,-85]]},
  ...stands.flatMap(s=>[
    {width:1.66,points:s.aisles.map(v=>s.local(5.17,v))},
    ...s.aisles.map(v=>({width:1.66,points:[s.local(-s.depth/2-2,v),s.local(-s.depth/2,v),s.local(5.17,v)]}))
  ])
]
export const lanes=[...roads,...paths.map(path=>({...path,foot:true}))]
export const treesClear=(x,z)=>lanes.every(r=>!nearPath(r,x,z,1.4))
