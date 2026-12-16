import plan from './plan.json' with {type:'json'}

export {plan}
const [[a,b],[c,d],[u,v]]=plan.transform,det=a*d-b*c
export const fromPlan=([i,j])=>[((i-u)*d-(j-v)*c)/det,((j-v)*a-(i-u)*b)/det]
export const toPlan=([x,z])=>[a*x+c*z+u,b*x+d*z+v]
export const planRing=([left,top,right,bottom])=>[[left,top],[right,top],[right,bottom],[left,bottom]].map(fromPlan)
export const planOutline=planRing(plan.crop)
export const planTower=fromPlan([4237.5,3799.5])
export const standBoxes=[[2242,2244,2312,2518],[2242,2520,2312,2876]].map(planRing)
export const axisPaths=[4875.5,5083.5].map(x=>({width:4.3,foot:true,source:'plan',points:[1820,2671,2988,3178,3240].map(y=>fromPlan([x,y]))}))
export const axisLawn=planRing([4885,1833,5073,2640])
export const centerLawn=planRing([4885,3006,5073,3204])
export const avenueCrossings=[1806,2671,2988,3182].map(y=>({source:'plan',width:5.6,foot:true,points:[4844,5115].map(x=>fromPlan([x,y]))}))

// Retain a building's mapped cut-outs, and move the shared ends of its galleries with it.
export function calibratedBlocks(source){
  const points=new Map(),records=new Map(plan.samples.map(p=>[p.id,p]))
  const buildings=source.map(raw=>{
    const block={...raw},record=records.get(raw.id)
    if(!record?.adjusted)return block
    const [l,t,r,b]=record.sourceBox
    const pixelRing=raw.ring.map(toPlan)
    const limits=[0,1].map(i=>{
      const values=pixelRing.map(p=>p[i]);return [Math.min(...values),Math.max(...values)]
    })
    const [[x0,x1],[y0,y1]]=limits
    block.ring=pixelRing.map(([x,y],index)=>{
      const next=fromPlan([l+(r-l)*(x-x0)/(x1-x0),t+(b-t)*(y-y0)/(y1-y0)])
      points.set(raw.ring[index].join(','),next)
      return next
    })
    block.planBox=record.sourceBox
    return block
  })
  for(const block of buildings){
    if(block.planBox)continue
    block.ring=block.ring.map(p=>points.get(p.join(','))||p)
  }
  return buildings
}
