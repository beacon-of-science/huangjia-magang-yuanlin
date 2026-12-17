import {planTower,zijing,fromPlan} from './official-plan.js'

// Ground samples on the down face of 8719293, scaled from 4736 to 1540 px.
// Fit a similarity in metres. Roof crowns shift away from the nadir, so use
// the bases and stair toes for control, reserving the bridge for tracing.
export const aerialControls=[
  [779,421,zijing.x,zijing.z],
  [797,673,...fromPlan([4978,3229])],
  [806,885,...fromPlan([4978,2988])],
  [530,740,-70,-349.78],[1051,711,71,-354],
  [1386,165,...planTower]
]
const [cx,cy,ox,oz]=[0,1,2,3].map(i=>aerialControls.reduce((s,p)=>s+p[i],0)/aerialControls.length)
let cross=0,dot=0,norm=0
for(const [u,v,x,z] of aerialControls){
  dot+=(u-cx)*(x-ox)+(v-cy)*(z-oz)
  cross+=(u-cx)*(z-oz)-(v-cy)*(x-ox)
  norm+=(u-cx)**2+(v-cy)**2
}
export function fromAerial(u,v){
  return [ox+((u-cx)*dot-(v-cy)*cross)/norm,oz+((u-cx)*cross+(v-cy)*dot)/norm]
}
export const northLanding=fromAerial(1332,548)
export const towerLandingEdge=fromAerial(1426,280)
export const mudanBase=fromAerial(1381,634)
export const mudanWalk=fromAerial(1291,637)
// Each opening is the top of a stair. The wall, dry terrain, lower treads
// and collision surface all meet on the same line, even at the two returns.
export const shoreOpenings=[
  {sign:1,x:43.08,z:-462,width:28},
  {sign:-1,x:-44.76,z:-460,width:29}
]
export const brickPlaza=[[1211,694],[1260,694],[1310,675],[1333,662],[1351,647],[1384,652],[1400,640],
  [1394,616],[1378,601],[1351,605],[1342,594],[1350,552],[1315,539],[1284,585],[1254,626],[1225,668]].map(p=>fromAerial(...p))

// The bridge meets a narrow spur on the tower bank; preserve the rest of
// the surveyed lake and connect the two stone abutments to that dry ground.
export function lakeOutline(source){
  return source.map((w,i)=>i>1?w:{...w,ring:w.ring.flatMap(([x,z])=>{
    if((x===43.54&&z===-496.11)||(x===-44.26&&z===-423.78)){
      const s=shoreOpenings[i],half=s.sign*s.width/2
      return [[x,z],[s.x,s.z-half],[s.x,s.z+half]]
    }
    if(i)return [[x,z]]
    if(x===184.11&&z===-469.86)return [[185.5,-458.2],[181.6,-458.85],[175.1,-459.25]]
    if(x===172.37&&z===-467.96)return [[169.2,-459.6]]
    if(x===152.26&&z===-392.01)return [[145.9,-396.1],[153.4,-394.8],[157.9,-390.5]]
    return [[x,z]]
  })})
}
