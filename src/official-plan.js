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
// Keep the 2019 drawing intact on the reference layer. The later ceremony photo shows a
// continuous stone apron south of the hedge. Its reconstructed edge is an estimate.
export const centerLawn=planRing([4885,3006,5073,3092])
export const flagSquare=planRing([4817,3092,5164,3286])
export const avenueCrossings=[1806,2671,2988].map(y=>({source:'plan',width:5.6,foot:true,points:[4844,5115].map(x=>fromPlan([x,y]))}))

// Main wall returns, open courts and narrower galleries traced in source pixels. The separate
// north canopy (4902..5053, 3843..3885) is carried on columns, outside the solid footprint.
const profiles={
  22070478:{
    ring:[[4754,3902],[4825,3902],[4825,3936],[4889,3936],[4889,3924],[4903,3902],
      [5054,3902],[5068,3924],[5068,3936],[5131,3936],[5131,3902],[5203,3902],
      [5203,4050],[5173,4050],[5173,4123],[5187,4123],[5187,4197],[4770,4197],
      [4770,4123],[4785,4123],[4785,4050],[4754,4050]],
    court:[[4825,3976],[4825,4050],[4817,4050],[4817,4123],[5141,4123],[5141,4050],[5131,4050],[5131,3976]]
  },
  1580069533:{ring:[[4901,3999],[5056,3999],[5068,4011],[5068,4069],[5052,4086],[4906,4086],[4889,4069],[4889,4011]]},
  1234356433:{ring:[[4708,3299],[4793,3299],[4793,3306],[4914,3306],[4914,3294],[5041,3294],
    [5041,3306],[5163,3306],[5163,3299],[5247,3299],[5247,3385],[5163,3385],[5163,3374],
    [5041,3374],[5041,3390],[4994,3390],[4962,3390],[4914,3390],[4914,3374],[4793,3374],[4793,3385],[4708,3385]]},
  1234356435:{ring:[[3293,3166],[3366,3166],[3366,3247],[3538,3247],[3538,3172],[3565,3144],[3607,3144],
    [3634,3172],[3634,3213],[3608,3230],[3608,3363],[3634,3371],[3634,3412],[3607,3439],
    [3565,3439],[3538,3412],[3538,3387],[3366,3387],[3366,3424],[3293,3424]]},
  1580069559:{ring:[[2687,1670],[2796,1670],[2796,1687],[2818,1687],[2818,1759],[2799,1790],
    [2799,1821],[2818,1833],[2818,1909],[2796,1909],[2796,1925],[2687,1925],[2687,1890],[2700,1890],[2700,1706],[2687,1706]]},
  1347352441:{box:[3409,4023,3689,4123],void:[3455,4058,3643,4089]},
  1347352442:{box:[3222,4255,3502,4355],void:[3268,4289,3456,4320]},
  1347352444:{box:[3222,4486,3439,4586],void:[3268,4521,3393,4552]}
}
export const libraryCanopy=planRing([4902,3843,5053,3885])
export const libraryGallery=planRing([4960,4086,4997,4123])
export const axisCentre=fromPlan([4978,3110])

// Inner returns of the amber building footprints. The dark offset shadow belongs
// to the open yard. Several returns are partly obscured by the plan lettering.
const dormCourts={
  1347205831:[3113,3685,3292,3717],
  1347352436:[3176,3919,3301,3950],
  1347352437:[2663,3827,2851,3858],
  1347352438:[2663,3596,2789,3627],
  1347352439:[2300,3492,2449,3523],
  1347352440:[2315,3259,2441,3291],
  1347352443:[2663,3364,2789,3395]
}

// Retain a building's mapped cut-outs, and move the shared ends of its galleries with it.
export function calibratedBlocks(source){
  const points=new Map(),records=new Map(plan.samples.map(p=>[p.id,p]))
  const buildings=source.map(raw=>{
    const block={...raw},record=records.get(raw.id)
    const profile=profiles[raw.id]
    if(profile){
      block.ring=profile.box?planRing(profile.box):profile.ring.map(fromPlan)
      block.holes=profile.void?[planRing(profile.void).reverse()]:profile.court?[profile.court.map(fromPlan)]:[]
      block.planBox=record?.sourceBox||[4889,3999,5068,4086]
      block.profile=true
      if(raw.id===1234356433){
        points.set(raw.ring[3].join(','),block.ring[15]);points.set(raw.ring[4].join(','),block.ring[16])
      }
      return block
    }
    if(!record?.adjusted)return block
    const [l,t,r,b]=record.sourceBox
    const pixelRing=raw.ring.map(toPlan)
    if(dormCourts[raw.id]){
      // Keep the original corner indices used by the gate between the two wings.
      block.ring=pixelRing.map(([x,y])=>fromPlan([x<(l+r)/2?l:r,y<(t+b)/2?t:b]))
      block.courtBox=dormCourts[raw.id]
      block.holes=[planRing(block.courtBox).reverse()]
      block.planBox=record.sourceBox
      block.profile=true
      return block
    }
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
