import * as T from 'three'
import {student} from './people.js'
import {ground} from './layout.js'

// Fictional posts and foot patrols for the game, independent of map survey data.
export const posts=[{x:11,z:21,name:'北门值勤岗'},{x:393,z:-337,name:'生活区值勤岗'}]
export function guardPosts(k){
  for(const {x,z} of posts)k.local(x,z,1,1,1,()=>{
    const {box,sign,wall}=k
    box(0x8b9695,0,.085,0,2.72,.17,2.29)
    box(0xeee7ce,0,.58,0,2.45,.98,2.04)
    box(0x25445a,0,.83,0,2.48,.21,2.07)
    box(0x416676,0,1.72,0,2.38,1.33,1.98)
    for(const s of [-1,1]){
      for(const a of [-1,0,1])box(0x274348,a*1.17,1.75,s, .098,1.47,.08)
      box(0xf4cb82,0,2.36,s*1.02,2.34,.07,.06)
      box(0x263d41,s*1.19,1.72,0,.075,1.42,.079)
    }
    box(0xdccba5,0,1.08,0,2.62,.085,2.24)
    box(0x163f50,0,2.62,0,2.88,.43,2.51)
    box(0xe1e2dc,0,2.86,0,2.94,.096,2.58)
    sign('校园保安',0,2.62,1.264,1.58,.36);wall(0,0,2.6,2.25,2.94)
  },0,'GuardPost')
}

export function patrol(scene){
  const routes=[[[6,23],[6,-25]],[[398,-330],[436,-330]],[[34,-420],[34,-457]]]
  const guards=routes.map(([a,b],i)=>{
    const guard=student(scene,0x28537b,0x172a3a,false,2)
    guard.root.visible=false;guard.root.name='NightPatrol'+i
    const band=new T.Mesh(new T.CylinderGeometry(.202,.193,.095,16),new T.MeshBasicMaterial({color:0xe3ed89}))
    band.scale.z=.75;band.position.y=.24;guard.root.getObjectByName('Torso').add(band)
    const cone=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0xfff2ba,transparent:true,opacity:.43,depthWrite:false}))
    cone.rotation.x=-Math.PI/2;cone.position.set(-.3,.055,-1.74);cone.scale.set(.52,1.12,1);guard.root.add(cone)
    return {...guard,a,b,len:Math.hypot(b[0]-a[0],b[1]-a[1]),cone}
  })
  function update(t,state){
    const night=state.hour>=19||state.hour<6
    for(const [i,g] of guards.entries()){
      const {a,b,len,root}=g,phase=(t*1.21/len+i*.53)%2,u=phase<1?phase:2-phase
      const x=night?a[0]+u*(b[0]-a[0]):posts[i]?.x,z=night?a[1]+u*(b[1]-a[1]):posts[i]?.z+1.83
      root.visible=!state.aerial&&(night||i<posts.length)&&Math.hypot(state.pos.x-x,state.pos.z-z)<65
      if(!root.visible)continue
      root.position.set(x,ground(x,z),z)
      root.rotation.y=night?Math.atan2(a[0]-b[0],a[1]-b[1])+(phase>1?Math.PI:0):Math.PI
      g.cone.visible=night;g.cone.position.x=-.29+.12*Math.sin(t*2)
      g.animate(t,t*3.9,night?1.21:0,false,0,false,state.weather===2)
    }
  }
  return {guards,update}
}
