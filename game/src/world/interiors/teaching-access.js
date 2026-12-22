import {footprints,entrance,contains,mixPoint,onPath,segmentDistance,heading,galleryWalks} from '../map/layout.js'

export const deckHeight=4.1

// Edge indices refer to the original map rings. Keep door models and interaction points together.
function landing(block,edge,site,inward,distance,t=.5){
  const {ring}=block,a=ring[edge],b=ring[(edge+1)%ring.length]
  const point=mixPoint(a,b,t),angle=Math.atan2(b[1]-a[1],b[0]-a[0])
  const probe=[point[0]-Math.sin(angle)*.25,point[1]+Math.cos(angle)*.25]
  const yaw=contains(ring,...probe)===inward?angle:angle+Math.PI
  const x=point[0]-Math.sin(yaw)*distance,z=point[1]+Math.cos(yaw)*distance
  return {edge,site,point,yaw,x,z}
}
// Site, directory end, and previous north entrance edge. The north doors are
// game access points. Preserve their original wall projections and landings.
const labEnds=[[3,3,1],[4,0,1],[19,4,1],[20,1,2],[21,6,0]]
export function labAlternates(id,{block,point}){
  const record=labEnds.find(([site])=>site===id)
  if(!record)return []
  const [,end,north]=record,{ring,box}=block
  if(segmentDistance(...point,ring[end],ring[(end+1)%ring.length])>.05)return [landing(block,end,id,false,2.65)]
  const target=id===3?[-60,-269]:[box.x,box.bottom+1]
  const t=onPath(target,ring[north],ring[north+1])
  return [{...landing(block,north,id,false,3.6,t),inferred:true}]
}
export const labSideDoors=labEnds.flatMap(([id])=>labAlternates(id,entrance(id)))

const joints={
  1347352447:[[8,33],[6,2],[3,18]],1347352449:[[3,18],[7,17]],
  1347352452:[[3,33],[1,5]],1347352455:[[2,5,.78],[4,16],[7,17]],
  1580039813:[[0,34],[2,3]],1580039814:[[3,34],[1,21]],1580039815:[[7,21],[1,20],[4,19]]
}
export const galleries=galleryWalks.map(({id,points})=>{
  const block=footprints.find(f=>f.id===id)
  const exits=joints[id].map(([edge,site,t])=>{
    const door=landing(block,edge,site,true,2.45,t)
    const distance=q=>Math.hypot(q[0]-door.x,q[1]-door.z)
    const next=points.filter(p=>distance(p)>2.9).sort((a,b)=>distance(a)-distance(b))[0]
    door.facing=next?heading([door.x,door.z],next):door.yaw+Math.PI
    return door
  })
  return {id,block,exits,name:block.box.x>0?'春华堂二层连廊':'秋实堂二层连廊'}
})
export const linksFrom=site=>galleries.filter(g=>g.exits.some(e=>e.site===site))
export function onDeck(gallery,x,z){
  const {ring}=gallery.block
  return contains(ring,x,z)&&ring.every((a,i)=>segmentDistance(x,z,a,ring[(i+1)%ring.length])>.67)
}
