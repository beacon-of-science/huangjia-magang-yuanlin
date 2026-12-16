import data from './campus.json' with {type:'json'}
import {calibratedBlocks,planTower,axisPaths,avenueCrossings,standBoxes,fromPlan} from './official-plan.js'

export const {boundary,gate,plaza,water,fields,parks,roads,points}=data
export const footprints=calibratedBlocks(data.footprints)
export const locationOf=name=>points.find(p=>p.name===name).point
export const pathTo=id=>roads.find(r=>r.id===id)
export const bounds=ring=>{
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
  return {left,right,top,bottom,x:(left+right)/2,z:(top+bottom)/2,w:right-left,d:bottom-top}
}
export const gateway=bounds(gate),limits=bounds(boundary)
export const tower=planTower
export const culture=locationOf('校区文化广场')
export const screenWall={x:1.43,z:-19.4,half:8.5,depth:1.42}
export const flagBase={x:.86,z:-348.3,half:2.12,depth:1.96}
export const trackRing=fields.find(f=>f.id===1580045776).ring
const [northEast,northWest,southWest]=trackRing
export const stadium={x:(northEast[0]+southWest[0])/2,z:(northEast[1]+southWest[1])/2,
  yaw:Math.atan2(northEast[1]-northWest[1],northEast[0]-northWest[0]),halfStraight:42.2,radius:50.6}
export const trackPoint=(u,v)=>[stadium.x+u*Math.cos(stadium.yaw)-v*Math.sin(stadium.yaw),stadium.z+v*Math.cos(stadium.yaw)+u*Math.sin(stadium.yaw)]
export const trackGaps=[-32,0,32]
export function nearFence(x,z){
  if(Math.abs(x-stadium.x)>54||Math.abs(z-stadium.z)>96)return false
  const dx=x-stadium.x,dz=z-stadium.z,c=Math.cos(stadium.yaw),s=Math.sin(stadium.yaw)
  const u=Math.abs(dx*c+dz*s),v=Math.abs(dz*c-dx*s)
  if(v<stadium.halfStraight&&trackGaps.some(p=>Math.abs(p-v)<1.53))return false
  if(v>stadium.halfStraight&&u<1.65)return false
  return Math.abs(Math.hypot(u,Math.max(0,v-stadium.halfStraight))-stadium.radius)<.62
}
export function civicObstacle(x,z,pad=0){
  return [screenWall,flagBase].some(p=>Math.abs(p.x-x)<p.half+pad&&Math.abs(p.z-z)<p.depth+pad)||
    (x>613&&z< -115&&standBoxes.some(r=>contains(r,x,z)))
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
export const inPassage=(x,z)=>Math.abs(x)<3.1&&z>=-525&&z<=-510.7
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
export function ground(x,z){
  if(Math.abs(x-tower[0])<11&&Math.abs(z-tower[1])<11){
    const a=Math.atan2(x-tower[0],z-tower[1])+towerAzimuth
    const edge=Math.hypot(x-tower[0],z-tower[1])*Math.cos(a-Math.round(a/(Math.PI/4))*Math.PI/4)/Math.cos(Math.PI/8)
    return Math.max(0,Math.min(4,Math.ceil((10.58-edge)/.37)))*.144
  }
  if(inPassage(x,z))return 1.45*Math.min(1,Math.max(0,(z+524.7)/10))
  for(const t of terraces){
    const dx=x-t.x,dz=z-t.z
    if(Math.abs(dx)>25||Math.abs(dz)>20)continue
    const depth=dz*t.c-dx*t.s
    if(depth<-.4||depth>t.length||Math.abs(dx*t.c+dz*t.s)>t.w/2)continue
    return Math.min(t.steps,Math.ceil((t.length-depth)/t.tread))*t.rise
  }
  const radius=Math.hypot(x-altar.x,z-altar.z)
  if(radius<18.8)return Math.min(7,Math.ceil((18.8-radius)/.41))*.15
  if(nearPath(hong,x,z,.12))return bridgeHeight(onPath([x,z],...hong.points))+.12
  return bridges.some(r=>nearPath(r,x,z))?.115:0
}
// Mapped road surfaces continue over a few short breaks in the shoreline data.
export const walkable=(x,z)=>contains(boundary,x,z)&&(!wet(x,z)||roads.some(b=>nearPath(b,x,z,-.22)))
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
// Directional names are for navigation only. No public source maps these footprints to room rosters.
export const chunfengSites=[9,29,31]
const matches=[1234356433,22070478,1347352446,1580039809,1580039807,1347352454,
  1234356431,1234356429,1347205831,1347352441,1347453886,1347352438,
  1347352440,1347205841,1234356435,1580069563,1347352453,1347352450,
  1347352448,1580039808,1580039811,1580039810,null,
  22070477,1347205996,1347453885,1347352436,1347352437,1347352439,1347352442,
  1347352443,1347352444,1347352445,1347352451,1580039812,1580039823,1580069533,
  1580069559,1580069560,1580069561]
const axes={1234356431:[-332,14],1347352440:[604,-365],1347352448:[123,-317],
  1347352450:[163,-312],1347352454:[144,-246],1347352446:[60,-275],1580039809:[-60,-269],1580069563:[-269,-470],
  22070477:[-326,-353],1580069560:[579,-12],1580069561:[-297,-449]}
// SMU phase-one structural storeys, used per complex where individual heights are unavailable.
const storeys={22070477:5,22070478:7,1234356433:5,1234356435:3,1347453886:8,1580069533:7,1580069563:6}
for(const block of footprints){
  block.box=bounds(block.ring)
  block.site=matches.indexOf(block.id)
  block.link=[1347352447,1347352449,1347352452,1347352455,1580039813,1580039814,1580039815,1580039824,1580069562].includes(block.id)
  block.levels??=storeys[block.id]??(block.link?2:block.type==='dormitory'?6:
    [2,5,16,17,18].includes(block.site)?6:[3,4,19,20,21].includes(block.site)?7:block.site===7?3:4)
}
export function entrance(id){
  const block=footprints.find(b=>b.site===id),{ring,box}=block
  if(block.id===1580039823)return {x:box.x,z:box.top-2.81,yaw:Math.PI,block,point:[box.x,box.top],inferred:true}
  const [x,z]=axes[block.id]||[box.x,box.bottom+1]
  let nearest=Infinity,edge
  ring.forEach((a,j)=>{
    const b=ring[(j+1)%ring.length],dist=segmentDistance(x,z,a,b)
    if(dist<nearest){edge=[a,b];nearest=dist}
  })
  const [a,b]=edge
  const p=mixPoint(a,b,onPath([x,z],a,b)),angle=Math.atan2(b[1]-a[1],b[0]-a[0])
  const yaw=Math.cos(angle)<0?angle+Math.PI:angle
  const door={x:p[0]-Math.sin(yaw)*3.6,z:p[1]+Math.cos(yaw)*3.6,yaw,block,point:p}
  door.inferred=(!block.name&&!autumnWings.includes(id))||id===5
  return door
}
export const altar=footprints.find(b=>b.id===1580039823).box
export const terraces=[
  {id:0,w:23.4,steps:7,rise:.15,tread:.42,landing:4.45},
  {id:1,w:28.8,steps:10,rise:.145,tread:.44,landing:4.9}
].map(t=>{
  const {point:[x,z],yaw}=entrance(t.id)
  return {...t,x,z,c:Math.cos(yaw),s:Math.sin(yaw),yaw,length:t.landing+t.steps*t.tread,h:t.steps*t.rise}
})
// The landing is a game feature on the western lake, placed off the traced shore.
export const dock={x:62,z:-419.4}
export const mooring=[62,-427.6]
export const clinicDoor=entrance(25).point
export const towerAzimuth=heading(tower,culture)
export const towerLanding=[tower[0]+Math.sin(towerAzimuth)*10.6,tower[1]-Math.cos(towerAzimuth)*10.6]
export const clinicApproach=[clinicDoor[0],clinicDoor[1]+6.2]
export const towerWalk=[towerLanding,culture,[201.56,-554.8],[206.3,-574.42],clinicApproach,clinicDoor]
export function clearVista(x,z){
  if(Math.abs(x)<35&&z>-37&&z<47)return true
  if(Math.abs(x)<38&&z< -310&&z> -382)return true
  if(x<140||x>245||z> -470||z< -606)return false
  return segmentDistance(x,z,tower,clinicDoor)<11||Math.hypot(x-culture[0],z-culture[1])<25||Math.hypot(x-tower[0],z-tower[1])<16
}
export const paths=[
  {width:15,points:[[gateway.x,48],[gateway.x,-37]]},
  ...axisPaths,...avenueCrossings,
  {width:4.2,points:[fromPlan([4875.5,3240]),[.9,-370],fromPlan([5083.5,3240])]},
  {width:5,points:[[.9,-370],[.9,-377]]},
  {width:9,points:[[0,-452],[0,-510]]},
  {width:4,points:[[33,-415],[62,-416],[68,-415]]},
  {width:4,points:[hong.points[1],[166,-476],[158,-484],[154,-493]]},
  {width:4,points:[[398,-328],[392,-389]]},
  {width:4,points:[[415,-328],[635,-328]]},
  {width:4,points:[[0,-343],[-70,-343]]},
  {width:4,points:[[0,-343],[67,-343]]},
  {width:4,points:[[0,-451],[0,-464],[0,-507],[0,-529]]},
  {width:4,points:[[60,-273.7],[60,-239]]},
  {width:4,points:[[-60,-267.5],[-60,-237]]},
  {width:4,points:[[399,-85],[410,-84],[410,1],[531,1]]},
  {width:4,points:[[409,-462],[409,-432]]},
  {width:4,points:[[495,-438],[556,-438]]},
  {width:4,points:[[206,-667],[184,-645],[184,-600],[199,-579]]},
  {width:4,points:[[-332,17],[-287,17],[-245,-37]]},
  {width:3.8,points:[[214,-600],[199,-579]]},
  {width:6,points:[[328,-506],entrance(9).point]},
  {width:4.5,points:[[329,-588],[371.8,-588],[371.8,-602]]},
  {width:4.5,points:[[412.8,-650.78],[379.8,-650.78],[379.8,-654]]},
  {width:4.5,points:[[371.8,-588],[417,-588],[417,-650],[412.8,-650.78]]},
  ...[-1,1].flatMap(s=>[
    {width:5.6,points:[[gateway.x,1],[1.5,-7],[1.5+11.5*s,-12],[1.5+11.5*s,-26],[1,-33],[1,-37]]},
    {width:5,points:[[0,-337],[s*5,-345],[s*5,-352],[0,-359]]},
    {width:4,points:[trackPoint(s*55,42),trackPoint(s*55,0),trackPoint(s*55,-42)]}
  ]),
  {width:6.2,points:towerWalk},
  {width:4.2,points:[towerLanding,[tower[0]+14,tower[1]],[180.4,-484.3],hong.points[1]]},
  {width:4.4,points:[culture,[201.56,-530.75],[217,-538],[248.59,-539.7]]},
  {width:4.8,points:[[470.76,-1],[429,0],[429,-85],[503,-85],trackPoint(-55,42)]},
  {width:4.2,points:[[503,-328],trackPoint(-55,-42)]},
  {width:4.8,points:[[503,-85],[562,-85],trackPoint(0,78)]},
  {width:4.8,points:[[562,-328],trackPoint(0,-78)]}
]
export const lanes=[...roads,...paths.map(path=>({...path,foot:true}))]
export const treesClear=(x,z)=>lanes.every(r=>!nearPath(r,x,z,1.4))
