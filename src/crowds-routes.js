import {entrance,galleryWalks,lanes,stadium,trackPoint} from './layout.js'

// Activity targets for the busy 60 m catchment, excluding the original named actors.
// Each row starts at a local campus minute. These are staging values, not attendance data.
const periods=[[0,2],[330,8],[390,21],[450,51],[495,17],[590,41],[620,21],[700,57],
  [780,13],[840,25],[990,56],[1110,33],[1200,19],[1290,14],[1350,5]]
export const population=[112,224,448,896],limits=[24,49,82,144]
const districts=[
  ['class',[2,5,16,17,18,33,39,40]],['lab',[3,4,19,20,21,34]],['library',[1,35,36]],
  ['meal',[14,41]],['shop',[24]],['dorm',[8,9,11,12,13,15,26,27,28,29,30,31,32,43]],
  ['sport',[7,37,38]],['office',[0,6,10,25,42,44]]
]
const entrances=districts.flatMap(([kind,ids])=>ids.map(id=>({...entrance(id),kind})))
export function district(x,z){
  if(z> -46&&Math.abs(x)<55)return 'gate'
  if(Math.abs(stadium.x-x)<69&&Math.abs(stadium.z-z)<110||Math.hypot(x+294,z+548)<57)return 'sport'
  if(z< -635&&x<181)return 'wetland'
  if(x>68&&x<240&&z< -350&&z> -490)return 'lake'
  let best=85**2,area=z< -346&&z> -610&&Math.abs(x)<250?'lake':'path'
  for(const site of entrances){
    const d=(x-site.x)**2+(z-site.z)**2
    if(d<best){area=site.kind;best=d}
  }
  if(area==='path'&&Math.abs(x)<50&&z> -326)return 'avenue'
  return area
}

export function demand(area,hour,quality,weather,density){
  const m=hour*60
  let i=periods.length-1
  while(i>0&&periods[i][0]>m)i--
  const busy=i===3||i===5,lunch=i===7,evening=i===10||i===11,late=i>=12||i===0
  let weight=1
  switch(area){
    case 'class':case 'lab':weight=busy?1.09:late?.85:lunch?.86:.89;break
    case 'meal':case 'shop':weight=lunch?1.2:evening?1.11:late?.68:.86;break
    case 'dorm':weight=late?1.32:busy||evening?1:.83;break
    case 'sport':weight=evening||i===1?1.16:late?.55:.6;break
    case 'library':weight=late?1.2:busy?1.08:.92;break
    case 'wetland':weight=.12;break
    case 'path':weight=.32;break
    case 'office':weight=.66;break
    case 'lake':weight=evening?.86:.38;break
    case 'avenue':weight=.79;break
  }
  const rain=weather===2?.8:weather===7?.62:weather===4||weather===5?.35:1
  return Math.min(limits[quality],Math.round(periods[i][1]*weight*rain*density*[.41,.81,1,1.87][quality]))
}

// Split long surveyed edges so the camera only queries nearby spatial bins.
const cells=new Map(),key=(a,b)=>a*10000+b
export const routes=[]
function add(a,b,width,foot,cover=false,kind){
  const dx=b[0]-a[0],dz=b[1]-a[1],distance=Math.hypot(dx,dz)
  if(distance<5)return
  const count=Math.ceil(distance/52),length=distance/count
  for(let i=0;i<count;i++){
    const x=a[0]+dx*i/count,z=a[1]+dz*i/count,cx=x+dx/(2*count),cz=z+dz/(2*count)
    const path={x,z,cx,cz,dx:dx/distance,dz:dz/distance,length,width,foot,cover,kind:kind||district(cx,cz)}
    const id=key(Math.floor(cx/48),Math.floor(cz/48))
    if(!cells.has(id))cells.set(id,[])
    cells.get(id).push(path);routes.push(path)
  }
}
for(const lane of lanes){
  if(lane.steps||lane.width<2)continue
  const covered=galleryWalks.some(g=>g.points===lane.points)
  for(let i=1;i<lane.points.length;i++)add(lane.points[i-1],lane.points[i],lane.width,!!lane.foot,covered)
}
// Crossings across paved forecourts and approaches to the canteen and book stacks.
for(const [x,z,u,v,width] of [
  [-18,33,20,20,7],[-14,18,14,15,6],[-7,38,-5,-34,5],[10,38,9,-34,5],
  [-21,-23,24,-29,7],[-25,-472,28,-474,7],[-27,-495,30,-495,7],[-21,-468,-5,-503,8],
  [25,-469,9,-506,7],[54,-242,54,-271,4],[66,-242,66,-271,4],
  [346,-427,354,-411,3],[362,-429,356,-412,3],[447,-423,471,-424,4],
  [-310,-532,-310,-561,3],[-326,-530,-258,-530,3]
])add([x,z],[u,v],width,true)
for(const side of [-1,1])add(trackPoint(side*42,-42),trackPoint(side*42,42),5,true,false,'sport')
for(const {x,z,yaw,kind} of entrances){
  const away=d=>[x-d*Math.sin(yaw),z+d*Math.cos(yaw)]
  add(away(.8),away(10),3.6,true,'entry',kind)
}
export function nearRoutes({x,z}){
  const result=[]
  for(let a=Math.floor(x/48)-2;a<=Math.floor(x/48)+2;a++){
    for(let b=Math.floor(z/48)-2;b<=Math.floor(z/48)+2;b++){
      const paths=cells.get(key(a,b))
      if(paths)for(const p of paths)if((p.cx-x)**2+(p.cz-z)**2<76**2)result.push(p)
    }
  }
  return result
}
