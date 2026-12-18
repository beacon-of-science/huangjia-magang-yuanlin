import assert from 'node:assert/strict'
import * as T from 'three'

const vertex=new T.Vector3(),centre=new T.Vector3(),local=new T.Matrix4(),toWorld=new T.Matrix4()
const visible=o=>o.visible&&o.layers.test(new T.Layers())&&(!o.parent||visible(o.parent))
const mm=1000

// Membership comes from the exported skin weights. Read the deformed position
// every frame so Handle shape keys, joint transforms and root scale all count.
export function meshProbe(model){
  function find(pattern){
    let part
    model.traverseVisible(o=>{if(o.isSkinnedMesh&&visible(o)&&pattern.test(o.name))part=o})
    assert(part,'No visible mesh matching '+pattern)
    return part
  }
  const soles=find(/^Soles[MF]$/),arms=find(/^(Arms|Hands)[MF]$/)
  const halves=['L','R'].map((prefix,index)=>{
    function select(mesh,pattern){
      const {skinIndex}=mesh.geometry.attributes,indices=[]
      for(let i=0;i<skinIndex.count;i++){
        const bone=mesh.skeleton.bones[skinIndex.getX(i)].name
        if(bone.startsWith(prefix)&&pattern.test(bone))indices.push(i)
      }
      assert(indices.length>10,mesh.name+prefix+pattern)
      return indices
    }
    const shoe=select(soles,/Ankle|Toe/),palm=select(arms,/Palm/),digits=select(arms,/Digit/)
    const attr=soles.geometry.attributes.position,low=Math.min(...shoe.map(i=>attr.getY(i)))
    const tread=shoe.filter(i=>attr.getY(i)<low+.00001)
    const byZ=tread.sort((i,j)=>attr.getZ(i)-attr.getZ(j))
    return {index,shoe,palm,digits,tread,heel:byZ.at(-1),toe:byZ[0],start:new T.Vector3(),lock:null}
  })
  function ground(stats,floor,feet){
    assert(visible(soles))
    for(const h of halves){
      let clearance=Infinity
      for(const i of h.shoe){
        const v=soles.getVertexPosition(i,vertex).applyMatrix4(soles.matrixWorld)
        clearance=Math.min(clearance,v.y-floor(v.x,v.z))
      }
      stats.penetration=Math.max(stats.penetration,-clearance*mm)
      const f=feet?.[h.index]
      if(!f?.planted){h.lock=null;continue}
      const id=f.pivot>0?h.heel:h.toe
      const pos=soles.getVertexPosition(id,vertex).applyMatrix4(soles.matrixWorld)
      const lock=f.cycle+'/'+id
      if(h.lock===lock){
        stats.drift=Math.max(stats.drift,h.start.distanceTo(pos)*mm);stats.samples++
      }else{h.start.copy(pos);h.lock=lock}
      stats.contactHeight=Math.max(stats.contactHeight,Math.abs(clearance)*mm)
    }
  }
  function grip(stats,side,matrix,radius,halfLength=.065,shape='bar'){
    assert(visible(arms));const h=halves[side]
    local.copy(matrix).invert()
    for(const group of ['palm','digits']){
      let nearest=Infinity,inside=0,above=false,below=false
      for(const i of h[group]){
        const v=arms.getVertexPosition(i,vertex).applyMatrix4(arms.matrixWorld).applyMatrix4(local)
        if(Math.abs(v.x)>halfLength)continue
        const radial=shape==='rim'?Math.hypot(.173+v.y,v.x)-.173:v.y
        const gap=Math.hypot(radial,v.z)-radius
        nearest=Math.min(nearest,Math.abs(gap));inside=Math.max(inside,-gap)
        above||=v.y>.004;below||=v.y<-.004
      }
      assert(Number.isFinite(nearest),'Hand missed the full grip span')
      stats[group]=Math.max(stats[group]??0,nearest*mm)
      stats[group+'Depth']=Math.max(stats[group+'Depth']??0,inside*mm)
      if(group==='digits'&&above&&below)stats.wraps=(stats.wraps||0)+1
    }
    stats.grips=(stats.grips||0)+1
  }
  function pad(stats,side,matrix,halfX,halfZ){
    assert(visible(soles))
    local.copy(matrix).invert()
    let nearest=Infinity,inside=0
    const {tread}=halves[side]
    centre.setScalar(0)
    for(const i of tread){
      const v=soles.getVertexPosition(i,vertex).applyMatrix4(soles.matrixWorld).applyMatrix4(local)
      centre.add(v)
      const dx=Math.max(0,Math.abs(v.x)-halfX),dz=Math.max(0,Math.abs(v.z)-halfZ)
      nearest=Math.min(nearest,Math.hypot(dx,v.y,dz))
      if(!dx&&!dz)inside=Math.max(inside,-v.y)
    }
    // A small pedal can lie wholly inside the triangulated bottom face.
    centre.divideScalar(tread.length)
    if(Math.abs(centre.x)<=halfX&&Math.abs(centre.z)<=halfZ)nearest=Math.min(nearest,Math.abs(centre.y))
    stats.pad=Math.max(stats.pad??0,nearest*mm);stats.padDepth=Math.max(stats.padDepth??0,inside*mm)
    stats.shoes=(stats.shoes||0)+1
  }
  function handlebars(stats,root,mode,grounded=false){
    const at=name=>root.getObjectByName(name),bike=mode==='bike'
    for(const [i,side] of ['Left','Right'].entries()){
      const handle=at((bike?'':'Scooter')+side+'Grip')
      // Measure the rubber cylinder at its outer end, independent of the
      // animated wrist targets and including the scooter's twist sleeve.
      if(!stats.barRadius){
        const mesh=handle.parent.children.find(o=>o.isMesh&&o.geometry.attributes.position.count>100)
        const attr=mesh.geometry.attributes.position
        let radius=0
        for(let j=0;j<attr.count;j++){
          const v=vertex.fromBufferAttribute(attr,j).sub(handle.position),r=Math.hypot(v.y,v.z)
          if(Math.abs(v.x)<.074&&r<.028&&(!bike?v.x>-.067:true))radius=Math.max(radius,r)
        }
        assert(radius>.013&&radius<.028,'Missing bar geometry');stats.barRadius=radius*mm
      }
      grip(stats,i,handle.matrixWorld,bike||!i?stats.barRadius/mm:.018)
      if(grounded&&!i)continue
      if(bike)pad(stats,i,toWorld.makeTranslation(0,.018,0).premultiply(at(side+'Pedal').matrixWorld),.065,.0595)
      else pad(stats,i,toWorld.makeTranslation(0,.224,-.179).premultiply(at('CampusScooter').matrixWorld),.176,.218)
    }
  }
  return {ground,grip,pad,handlebars,soles:soles.name,arms:arms.name}
}
