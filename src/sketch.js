import {footprints,gateway,stadium,tower} from './layout.js'
import {residenceLinks} from './official-plan.js'

// Register the annotated drawing independently. No door, label or red mark is
// used to fit the sheet. A single scale per axis keeps the original roads straight.
export const sketchControls=[
  [0,723,392],[1,723,510],[2,680,318],[3,773,316],[4,805,342],[5,615,293],
  [7,361,118],[8,415,457],[9,471,517],[10,568,604],[11,331,441],[12,269,385],
  [14,455,384],[16,569,297],[17,589,343],[18,643,345],[19,858,338],[20,888,289],
  [21,840,289],[24,389,394],[25,562,551],[26,418,493],[27,332,476],[28,269,419],
  [29,437,563],[30,331,397],[31,433,598],[35,723,416]
].map(([id,u,v])=>{
  const {x,z}=footprints.find(b=>b.site===id).box
  return {id,u,v,x,z}
})
sketchControls.push({id:'gate',u:723,v:84,x:gateway.x,z:gateway.z},
  {id:'track',u:318,v:252,x:stadium.x,z:stadium.z},{id:'tower',u:590,v:472,x:tower[0],z:tower[1]})

function fit(pixel,metric){
  const avg=field=>sketchControls.reduce((sum,p)=>sum+p[field],0)/sketchControls.length
  const a=avg(pixel),b=avg(metric)
  let xy=0,xx=0
  for(const p of sketchControls){
    const d=p[pixel]-a
    xy+=d*(p[metric]-b);xx+=d*d
  }
  return val=>b+(val-a)*xy/xx
}
const x=fit('u','x'),z=fit('v','z')
export const fromSketch=([u,v])=>[x(u),z(v)]
export const sketchOutline=[[0,0],[1181,0],[1181,781],[0,781]].map(fromSketch)

// Project the outside marks onto the measured corridor centreline. The player
// can walk straight from the approach through the actual aperture in the link.
export const markedGates=new Map(residenceLinks.filter(l=>l.mark).map(link=>{
  const raw=fromSketch(link.mark),[lateral,depth]=link.local(...raw)
  return [link.site,{raw,lateral,depth,approach:link.at(0,depth),link}]
}))
