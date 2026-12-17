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
  // Keep the gallery joints as vertices, including those within a straight wall.
  1347352451:{ring:[[4580,2807],[4563,2807],[4563,2789],[4563,2770],[4563,2755],[4615,2755],[4615,2807],[4596,2807]]},
  1580039812:{ring:[[5354,2735],[5399,2735],[5399,2750],[5399,2768],[5399,2779],[5368,2779],[5354,2779]]},
  1234356429:{ring:[[2820,1687],[2833,1687],[2833,1673],[2869,1673],[2869,1663],[3050,1663],
    [3050,1673],[3088,1673],[3088,1711],[3117,1711],[3117,1758],[3108,1758],[3108,1832],
    [3117,1832],[3117,1879],[3088,1879],[3088,1911],[3050,1911],[3050,1932],[2869,1932],
    [2869,1911],[2833,1911],[2833,1909],[2820,1909],[2820,1833],[2801,1821],[2801,1790],[2820,1759]]},
  1347205996:{ring:[[2881,3311],[2881,3430],[3145,3430],[3145,3444],[3215,3444],[3215,3410],
    [3250,3410],[3250,3241],[3145,3241],[3145,3311],[3105,3311],[3105,3326],[2952,3326],[2952,3311]]},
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

// The southeastern group is rotated on the sheet. Read its returns and courtyard
// in a shared orthogonal frame, then transform each vertex to the metric map.
const eastPoint=([u,v])=>[6350+u*Math.cos(.31)-v*Math.sin(.31),3340+u*Math.sin(.31)+v*Math.cos(.31)]
profiles[22070477]={ring:[[-166,-159],[165,-159],[165,168],[-166,168]].map(eastPoint),
  court:[[-108,-98],[-108,103],[76,103],[76,-98]].map(eastPoint)}
profiles[1580069561]={ring:[[122,279],[-145,279],[-145,297],[-145,337],[122,337]].map(eastPoint)}
profiles[1580069563]={ring:[[121,404],[-148,404],[-148,583],[121,583],[121,523],[-94,523],[-94,463],[121,463]].map(eastPoint)}

// South-facing flights on the 2019 sheet. Local v increases towards the library.
const [zx,zz]=fromPlan([4978,3523]),[fx,fz]=fromPlan([4978,3647])
const azimuth=Math.atan2(fx-zx,zz-fz),cs=Math.cos(azimuth),sn=Math.sin(azimuth)
const toMetres=([x,z])=>(x-zx)*sn-(z-zz)*cs
const depthAt=y=>toMetres(fromPlan([4978,y]))
const halfWidth=x=>Math.abs(fromPlan([x,3523])[0]-zx)/cs
const rise=.16
function flight(left,top,bottom,count,base){
  const start=depthAt(top),end=depthAt(bottom),half=halfWidth(left)
  return {start,end,half,count,base,tread:(end-start)/count,h:base+count*rise,
    ring:planRing([left,top,9956-left,bottom])}
}
const lower=flight(4949,3628,3647,12,0),upper=flight(4956,3597,3613,10,lower.h)
export const zijing={x:zx,z:zz,yaw:azimuth,body:depthAt(3570),lower,upper,rise,
  point:(u,v)=>[zx+cs*u+sn*v,zz+sn*u-cs*v],
  local:(x,z)=>[(x-zx)*cs+(z-zz)*sn,(x-zx)*sn-(z-zz)*cs]}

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
    if(raw.id===1580039823){
      // Trace a circle on the same axis as the stairs. Move the adjacent link's
      // two shared endpoints to the new northern return as well.
      block.ring=Array.from({length:80},(_,i)=>{
        const a=i*Math.PI/40
        return zijing.point(zijing.body*Math.sin(a),zijing.body*Math.cos(a))
      })
      block.planBox=[4931,3476,5025,3570]
      block.profile=true
      points.set(raw.ring[5].join(','),block.ring[36]);points.set(raw.ring[7].join(','),block.ring[44])
      return block
    }
    const profile=profiles[raw.id]
    if(profile){
      block.ring=profile.box?planRing(profile.box):profile.ring.map(fromPlan)
      block.holes=profile.void?[planRing(profile.void).reverse()]:profile.court?[profile.court.map(fromPlan)]:[]
      const us=profile.ring?.map(p=>p[0]),vs=profile.ring?.map(p=>p[1])
      block.planBox=record?.sourceBox||[Math.min(...us),Math.min(...vs),Math.max(...us),Math.max(...vs)]
      block.profile=true
      if(raw.id===1347352451||raw.id===1580039812||raw.id===1580069561){
        raw.ring.forEach((p,i)=>points.set(p.join(','),block.ring[i]))
        if(raw.id===1347352451)points.set('89.75,-272.51',block.ring[7])
      }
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
