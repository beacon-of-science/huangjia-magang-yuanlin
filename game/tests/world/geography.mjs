import assert from 'node:assert/strict'
import {footprints,roads,bridges,water,gateway,entrance,canRow,mooring,walkable,insideBlock,mixPoint,tower,terraces,ground,hong,spans,autumnWings} from '../../src/world/map/layout.js'
import {accessible,routeBetween} from '../../src/world/map/routes.js'
import {ShapeGeometry,ShapeUtils,Vector2} from 'three'
import {polygonShape} from '../../src/world/buildings/blocks.js'
import {chunfengSites,contains,plaza,flagBase,stands,treesClear,trackLocal,trackPoint,trackRails,stadium} from '../../src/world/map/layout.js'
import {fromPlan,toPlan,plan,centerLawn,zijing,hallAxes,residenceLinks} from '../../src/world/map/official-plan.js'
import {fromAerial,aerialControls,brickPlaza} from '../../src/world/map/aerial-registration.js'
import {towerBase,towerWalk,clinicDoor,clinicCrossing,towerWalkLength,collegeGardens} from '../../src/world/map/layout.js'
import {streetEntrances,lanes,nearPath,wet,lakeSteps,waterLevel,pavilion,guixin,yiCourt} from '../../src/world/map/layout.js'
import {screenWall,entryCrossing,canStep,onEntranceLanding,stairApproach,shopDoor,segmentDistance,ruyiPassage} from '../../src/world/map/layout.js'
import {guide} from '../../src/world/map/guide.js'
import {hill} from '../../src/world/vegetation/wish-tree.js'
import {parks,fields,wetlandTrails,apricotPark,libraryArcade} from '../../src/world/map/layout.js'
import original from '../../src/world/map/campus.json' with {type:'json'}
import occlusion from '../../src/world/buildings/chunfeng-ao.json' with {type:'json'}
import {crankAngle,wheelRadius,gearRatio,legPose,thigh,shin,hipY,hipZ,pedalHalf,soleOffset,crankRadius,hubHeight} from '../../src/vehicles/bicycle/cycling.js'

const residences=chunfengSites.map(id=>entrance(id).block)
assert.equal(guide.length,46)
assert.equal(new Set(guide.map(p=>p.key)).size,46)
for(let i=1;i<=43;i++)assert.equal(guide.filter(p=>p.number===i).length,[16,28,29].includes(i)?2:1)
assert(contains(parks[0].ring,hill.x,hill.z))
for(const trail of wetlandTrails)for(const p of trail.points)assert(walkable(...p),'Submerged wetland trail '+p)
assert.equal(fields.filter(f=>f.estimated).length,4)
const eastGate=entrance(11),southDoor=entrance(14)
assert(eastGate.point[1]>eastGate.block.box.bottom&&eastGate.point[1]<entrance(30).block.box.top)
assert(eastGate.x<eastGate.point[0]&&Math.sin(eastGate.yaw)>.999)
assert(southDoor.z<southDoor.point[1]&&southDoor.point[1]<southDoor.block.box.z&&Math.cos(southDoor.yaw)<-.999)
for(const p of guide){
  assert(accessible(p.x,p.z)&&routeBetween([gateway.x,37],[p.x,p.z]).length>1,`Unreachable guide marker ${p.key}`)
}
console.log('43 guide numbers, 46 walkable destinations, both dorm blocks and south canteen door verified')
assert.deepEqual(residences.map(b=>b.id),[1347352441,1347352442,1347352444])
assert(residences[0].box.z>residences[1].box.z&&residences[1].box.z>residences[2].box.z)
for(const b of residences){
  assert.equal(b.levels,6)
  const ao=Buffer.from(occlusion['Chunfeng_'+b.id].occlusion,'base64')
  assert.equal(ao.length,[51288,50808,41304][residences.indexOf(b)])
  assert.equal(b.holes.length,1)
  assert(contains(b.holes[0],b.box.x,b.box.z)&&!insideBlock(b,b.box.x,b.box.z))
  for(let z=b.box.top;z<=b.box.bottom;z+=.2)assert(accessible(b.box.x,z),`Dorm passage ${b.id}`)
  assert(ao.length%24===0&&ao.some(v=>v>200)&&ao.some(v=>v<10))
}
const additionalCourts=footprints.filter(b=>b.court)
assert.equal(additionalCourts.length,7)
for(const {court,box,site,holes,courtBox} of additionalCourts){
  const {x,z}=box
  assert(contains(holes[0],x,z))
  const pixels=holes[0].map(toPlan),us=pixels.map(p=>p[0]),vs=pixels.map(p=>p[1])
  assert.deepEqual([Math.min(...us),Math.min(...vs),Math.max(...us),Math.max(...vs)].map(Math.round),courtBox)
  assert(routeBetween([gateway.x,37],[x,z]).length>1,'No route to courtyard '+site)
  for(let v=court.outer.top-2;v<=court.outer.bottom+2;v+=.15)assert(accessible(x-v*court.s,z+v*court.c),'Blocked passage '+site)
}
console.log('All ten residence courtyards checked, including seven new inner plan boundaries')

const lap=wheelRadius*gearRatio*2*Math.PI
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`)
assert.equal(spans,17)
assert.equal(plan.samples.filter(s=>s.adjusted).length,26)
assert.equal(entrance(1).block.ring.length,22)
const stair=terraces[1]
const inArcade=(u,v)=>accessible(stair.x+stair.c*u-stair.s*v,stair.z+stair.s*u+stair.c*v)
near(2*libraryArcade.radius/libraryArcade.pitch,84/135.5)
for(const lane of [-1,0,1])for(let v=2;v<=stair.length+1;v+=.2)assert(inArcade(lane*libraryArcade.pitch,v),'Stair lane blocked')
for(const [a,b] of libraryArcade.piers)assert(!inArcade((a+b)/2,libraryArcade.front))
for(const [u] of libraryArcade.beds)for(const s of [-1,1])assert(!inArcade(u*s,stair.landing+4))
assert.equal(entrance(0).block.ring.length,22)
assert.equal(entrance(40).block.levels,6)
assert.equal(entrance(40).block.holes.length,2)
assert(entrance(40).z>entrance(23).z)
for(const s of [-1,1])for(const t of [-1,1]){
  const pos=[flagBase.x+s*flagBase.half,flagBase.z+t*flagBase.depth]
  assert(contains(plaza,...pos)&&!contains(centerLawn,...pos))
}
assert(flagBase.z-flagBase.depth>terraces[0].z+terraces[0].length)
const [axisPixel]=toPlan([flagBase.x,flagBase.z])
near(axisPixel,4978)
assert(Math.abs(toPlan([terraces[0].x,terraces[0].z])[0]-axisPixel)<.51)
const residuals=aerialControls.map(([u,v,x,z])=>{const [a,b]=fromAerial(u,v);return Math.hypot(a-x,b-z)})
assert(Math.max(...residuals)<2.7)
assert(Math.hypot(...fromAerial(803,847).map((q,i)=>q-[flagBase.x,flagBase.z][i]))<2)
assert(brickPlaza.every(p=>!wet(...p))&&hong.points.every(p=>!wet(...p)))
assert(contains(brickPlaza,...pavilion))
const ruyiRoute=routeBetween(ruyiPassage.at(0,13),ruyiPassage.at(0,-28))
assert(ruyiRoute.length>3&&ruyiRoute.every(p=>Math.abs(ruyiPassage.across(...p))<2.5))
assert(!roads.filter(r=>r.name==='清辉路').some(r=>nearPath(r,flagBase.x,-349.8)))
assert.equal(plan.samples.filter(s=>s.check).length,9)
const errors=[]
for(const s of plan.samples){
  const block=footprints.find(f=>f.id===s.id)
  const [l,t,r,b]=s.sourceBox
  const [x,z]=fromPlan([(l+r)/2,(t+b)/2])
  const [i,j]=toPlan([x,z]);near(i,(l+r)/2);near(j,(t+b)/2)
  if(s.check)errors.push(Math.hypot(x-s.originalCenter[0],z-s.originalCenter[1]))
  if(!s.adjusted)continue
  const uv=block.ring.map(toPlan)
  const bounds=({0:[4708,3294,5247,3390],37:[2687,1670,2818,1925]})[block.site]||s.sourceBox
  for(const axis of [0,1]){
    near(Math.min(...uv.map(p=>p[axis])),bounds[axis]);near(Math.max(...uv.map(p=>p[axis])),bounds[axis+2])
  }
  assert.notDeepEqual(block.ring,original.footprints.find(f=>f.id===s.id).ring)
  for(const [u,v] of block.ring)assert(walkable(u,v)&&!footprints.some(f=>f!==block&&!f.link&&insideBlock(f,u,v)),`Collision ${s.name}`)
}
near(+Math.sqrt(errors.reduce((sum,v)=>sum+v*v,0)/errors.length).toFixed(2),plan.stats.rms)
for(const s of stands){
  for(const aisle of s.aisles){
    assert(!accessible(...s.local(0,aisle+s.section/2)))
    assert(routeBetween([gateway.x,37],s.local(5.17,aisle)).length>2,'No route to the stands')
    const start=s.approach(aisle),front=s.local(-s.depth/2,aisle)
    const [u,v]=trackLocal(...start),radius=Math.hypot(u,Math.max(0,Math.abs(v)-stadium.halfStraight))
    assert(radius>45.04&&radius<46.26,'Approach starts on lane eight')
    assert(routeBetween(start,s.local(5.17,aisle)).length>1,'No route from track to aisle '+aisle)
    let level=0,last=start
    for(let d=-Math.hypot(front[0]-start[0],front[1]-start[1]);d<s.depth-1;d+=.07){
      const p=s.local(d-s.depth/2,aisle),height=ground(...p)
      if(d<0)assert(!treesClear(...p))
      assert(accessible(...p)&&height>=level&&height-level<.27,'Blocked track approach '+[aisle,d])
      assert(canStep(...last,...p)&&canStep(...p,...last))
      level=height;last=p
    }
    near(level,4.62)
  }
}
console.log('Plan registration: 26 building bounds, 9 independent map checks, flag plaza, courts and stands verified')
near(crankAngle(0),0);near(crankAngle(lap),2*Math.PI)
const right=d=>legPose(crankAngle(d),1)
near(right(0).pedalY,hubHeight+crankRadius)
near(right(lap/4).pedalZ,-crankRadius)
near(right(lap/2).pedalY,hubHeight-crankRadius)
near(right(3*lap/4).pedalZ,crankRadius)
for(let step=0;step<=360;step++){
  const phase=crankAngle(lap*step/360)
  const a=legPose(phase,1),b=legPose(phase,-1)
  near(a.pedalZ,-b.pedalZ);near(a.pedalY+b.pedalY,2*hubHeight)
  for(const {hip,knee,ankle,pedalY,pedalZ} of [a,b]){
    near(hip+knee+ankle,0)
    near(hipY-thigh*Math.cos(hip)-shin*Math.cos(hip+knee)-soleOffset,pedalY+pedalHalf)
    near(hipZ-thigh*Math.sin(hip)-shin*Math.sin(hip+knee)-.055,pedalZ)
  }
}
console.log('Three Blender bakes, forward rotation and 722 leg poses verified')

const area=r=>Math.abs(ShapeUtils.area(r.map(([x,y])=>new Vector2(x,y))))
assert(Math.abs(area(apricotPark.ring)-apricotPark.area)<.01)
assert(apricotPark.ring.every(p=>contains(parks[1].ring,...p)&&walkable(...p)))
const autumn=autumnWings.map(id=>entrance(id).block.box)
assert.deepEqual(autumn.map(b=>b.z> -300?1:2),[1,2,2,1,1])
assert(autumn[0].x>autumn[4].x&&autumn[4].x>autumn[3].x&&autumn[1].x>autumn[2].x)
for(const p of [...footprints,...water]){
  const g=new ShapeGeometry(polygonShape(p)).toNonIndexed(),pos=g.attributes.position
  let triangles=0
  for(let i=0;i<pos.count;i+=3)triangles+=area([i,i+1,i+2].map(j=>[pos.getX(j),pos.getY(j)]))
  const expected=area(p.ring)-p.holes.reduce((s,r)=>s+area(r),0)
  assert(Math.abs(triangles-expected)/expected<.0001,`Polygon ${p.id} area mismatch`)
}
for(let i=0;i<45;i++){
  const {x,z}=i===22?{x:tower[0],z:tower[1]+10}:entrance(i)
  const overhead=footprints.filter(b=>insideBlock(b,x,z))
  assert(walkable(x,z)&&overhead.every(b=>i===21&&b.id===1580039814&&b.link),`Entrance ${i} blocked`)
  if(i!==22){
    const {block,link,point:[a,b],yaw}=entrance(i),sn=Math.sin(yaw),cs=Math.cos(yaw),ring=link?.ring||block.ring
    assert(!contains(ring,a-.2*sn,b+.2*cs)&&contains(ring,a+.2*sn,b-.2*cs),`Door ${i} faces into the wall`)
  }
  const route=routeBetween([gateway.x,37],[x,z])
  assert(route.length>1,`No route to ${i}`)
  for(let j=1;j<route.length;j++)for(let t=0;t<1;t+=.05)assert(accessible(...mixPoint(route[j-1],route[j],t)),`Route ${i} crosses a wall or lake`)
}
for(const link of residenceLinks){
  const {north,south,site,point:[x,z],at}=link
  assert(z<entrance(north).block.box.top&&z>entrance(south).block.box.bottom)
  for(let v=-8;v<=8;v+=.1)assert(accessible(...at(0,v)),'No passage at link '+north)
  for(const side of [-1,1])assert(!accessible(...at(side*5,0)))
  if(site){
    const door=entrance(site),sign=site===9?1:-1
    assert((door.x-x)*sign>5&&Math.abs(door.z-z)<.1&&Math.sin(door.yaw)*sign<-.999)
    assert(routeBetween([gateway.x,37],[door.x,door.z]).length>1)
  }
}
assert.deepEqual(residenceLinks.filter(l=>l.mark).map(l=>l.site),[8,9,11])
for(const g of collegeGardens)assert(accessible(...g.point)&&routeBetween([gateway.x,37],g.point).length>1,g.name)
const yi=collegeGardens.find(g=>g.key==='yiyuan').point
assert(yi[1]>entrance(8).block.box.bottom&&yi[1]<entrance(24).block.box.top)
assert.deepEqual(toPlan(tower).map(Math.round),[4259,3776])
assert.equal(Math.hypot(tower[0]-clinicDoor[0],tower[1]-clinicDoor[1]).toFixed(1),'122.2')
assert.equal(towerWalkLength.toFixed(1),'115.1')
assert(towerWalk.includes(clinicCrossing)&&towerWalk.at(-1)===clinicDoor)
for(let i=0;i<10;i++)near(ground(...towerBase.at(0,19.4-i*.4)),.135*(i+1))
for(const p of terraces)for(let j=1;j<=p.steps;j++){
  const d=p.length-p.tread*(j-.5)-(j>p.steps/2?p.rest||0:0)
  assert(Math.abs(ground(p.x-d*p.s,p.z+d*p.c)-j*p.rise)<.001)
}
assert(gateway.z>entryCrossing[1]+6&&entryCrossing[1]-6>screenWall.z+screenWall.depth)
assert(ground(stairApproach(35).x,stairApproach(35).z)===0)
assert(!onEntranceLanding(35,...zijing.point(0,22)))
assert(onEntranceLanding(35,...zijing.point(0,14)))
assert(!onEntranceLanding(1,terraces[1].x,terraces[1].z+20))
for(const {point,flights} of hallAxes)for(const f of flights){
  for(let j=0;j<f.count;j++)near(ground(...point(zijing.aisle,f.end-(j+.5)*f.tread)),f.base+(j+1)*zijing.rise)
  assert(!canStep(...point(0,f.end+.41),...point(0,f.end+.24)))
  for(const u of [-3.5,-zijing.aisle,zijing.aisle,3.5])for(let v=f.end+1;v>f.start-1;v-=.1){
    const a=point(u,v),b=point(u,v-.1)
    assert(canStep(...a,...b)&&canStep(...b,...a))
  }
}
assert(Math.abs(entrance(33).block.box.w-12)<.2&&Math.abs(entrance(34).block.box.w-10.4)<.2)
const edgeDistance=(ring,p)=>Math.min(...ring.map((a,i)=>segmentDistance(...p,a,ring[(i+1)%ring.length])))
assert(edgeDistance(entrance(24).block.ring,shopDoor.point)<.02)
for(const [id,side] of [[3,1],[4,-1],[19,1],[20,1],[21,-1],[7,1],[17,-1],[18,1]])assert(Math.sin(entrance(id).yaw)*side>.98)
for(const id of [5,14,24,35,37])assert(Math.cos(entrance(id).yaw)<-.98)
console.log('Verified door normals, tower footprints, gate-road-screen order and three pairs of Zijing stairs')
for(const b of bridges)for(let j=1;j<b.points.length;j++)for(let t=0;t<=1;t+=.01){
  assert(walkable(...mixPoint(b.points[j-1],b.points[j],t)),`Bridge ${b.id} blocked`)
}
assert(canRow(...mooring))
const center=mixPoint(...hong.points,.5)
const [a,b]=hong.points,theta=Math.atan2(b[1]-a[1],b[0]-a[0])
for(let d=-8;d<=8;d+=.2)assert(canRow(center[0]-Math.sin(theta)*d,center[1]+Math.cos(theta)*d),'Central arch obstructed')
for(let j=1;j<spans;j++)assert(!canRow(...mixPoint(a,b,j/spans)),`Boat crosses pier ${j}`)
assert.equal(footprints.length,52);assert.equal(footprints.filter(b=>!b.estimated).length,48)
assert.equal(original.roads.length,75);assert.equal(original.roads.filter(l=>l.bridge).length,16)
assert.equal(roads.filter(r=>r.id!=='athletics-link').length,81);assert.equal(bridges.length,18)
assert.equal(roads.length,82)
const athletics=roads.find(r=>r.id==='athletics-link')
assert(athletics.source==='plan'&&!athletics.foot&&!athletics.bridge&&athletics.width===9)
assert(lanes.includes(athletics))
assert.deepEqual(athletics.points.map(p=>toPlan(p).map(Math.round)),[[2824,2064],[2824,3060]])
const [arenaEnd,hanlinEnd]=athletics.points
assert(nearPath(roads.find(r=>r.id===1580039817),...arenaEnd))
assert(nearPath(roads.find(r=>r.id===1580045763),...hanlinEnd))
const roadClearance=p=>segmentDistance(...p,arenaEnd,hanlinEnd)-athletics.width/2
assert(trackRails.flat().every(p=>roadClearance(trackPoint(...p))>6.5),'Road overlaps track perimeter')
assert([-42,0,42].every(v=>roadClearance(trackPoint(-55,v))>2),'Keep the existing 4 m track footway')
for(const [a,b] of [[arenaEnd,hanlinEnd],[hanlinEnd,arenaEnd]]){
  const route=routeBetween(a,b)
  assert(route.length>30&&route.every(p=>nearPath(athletics,...p,-4)),`Athletics route detours from ${a}`)
}
console.log('Athletics road registered to both junctions, with two-way access and track clearance')
for(const b of bridges){
  const heights=b.points.slice(1).flatMap((q,i)=>Array.from({length:31},(_,j)=>ground(...mixPoint(b.points[i],q,j/30))))
  assert(Math.max(...heights)>Math.max(heights[0],heights.at(-1))+.17,'Flat bridge '+b.id)
}
for(const r of lanes.filter(r=>!r.bridge&&!r.steps))for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*3)
  for(let j=0;j<steps;j++)assert(!wet(...mixPoint(a,b,j/steps)),`Water under flat road ${r.id} ${i}`)
}
assert(Math.abs(guixin[0]-yiCourt.x)+4.4<yiCourt.halfX&&Math.abs(guixin[1]-yiCourt.z)+4.4<yiCourt.halfZ)
assert(!nearPath(hong,...pavilion,5)&&!nearPath(roads.find(r=>r.id===1580045773),...pavilion,5))
const [,turn,landing]=roads.find(r=>r.id===1580045773).points
const mudanOffset=(pavilion[0]-turn[0])*(turn[1]-landing[1])+(pavilion[1]-turn[1])*(landing[0]-turn[0])
assert(mudanOffset/Math.hypot(landing[0]-turn[0],landing[1]-turn[1])>10&&!wet(...pavilion),'Mudan must be on the right lawn approaching Hongqiao')
for(const s of lakeSteps){
  let last=s.at(-.05)
  for(let i=0;i<s.steps;i++){
    const p=s.at(s.tread*(i+.5))
    near(ground(...p),-(i+1)*s.rise);assert(canStep(...last,...p)&&canStep(...p,...last));last=p
  }
  assert(ground(...last)<waterLevel&&!walkable(...s.at(s.length+.7)))
}
for(const lane of streetEntrances){
  const id=Number(lane.id.split('-').at(-1)),door=entrance(id)
  assert(Math.sin(door.yaw)<-.94&&Math.cos(door.yaw)>.25)
  assert(nearPath(roads.find(r=>r.id===441600904),...lane.points.at(-1)))
  for(let t=.15;t<=1;t+=.01)assert(accessible(...mixPoint(...lane.points,t)),`East entrance: ${id}`)
}
const dormRoad=roads.find(r=>r.id===441600942)
for(let z=-493;z>=-590.4;z-=.25)for(const x of [369.3,370.3,371.3])assert(nearPath(dormRoad,x,z)&&accessible(x,z))
const straight=routeBetween([370.3,-493],[370.3,-590.4])
assert(straight.length>12&&straight.every(([x,z],i)=>Math.abs(x-370.3)<1&&(!i||z<=straight[i-1][1]+.001)))
console.log('Four street entrances, two stair flights, 18 arched decks, 0 road crossings over open water and the direct dorm lane verified')
for(const [id,metres] of [[1234356433,396.63],[22070478,560.28]]){
  const {box}=footprints.find(b=>b.id===id)
  assert(Math.abs(Math.hypot(gateway.x-box.x,gateway.z-box.z)-metres)<.01)
}
console.log('Geometry verified: 52 outlines, 3 water rings, 18 bridges, 45 routes, 44 front steps and mapped axis distances')
