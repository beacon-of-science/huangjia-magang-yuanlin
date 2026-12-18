import * as T from 'three'
import {ambientPerson} from './named-actors.js'
import {gaitPhase} from './avatar-gait.js'
import {ground} from './layout.js'
import {footprint} from './placement.js'

// Fictional posts and foot patrols for the game, independent of map survey data.
export const posts=[{x:12.6,z:17.1,name:'北门值勤岗',route:[[8.9,19],[8.9,38]]},
  {x:403,z:-335.5,name:'生活区值勤岗',route:[[404,-330],[436,-330]]}]
export const patrolRoutes=[...posts.map(p=>p.route),[[34,-420],[34,-457]]]
export const postView=i=>({x:posts[i].x,z:posts[i].z+4,yaw:0,name:posts[i].name})
export function guardPosts(k){
  for(const {x,z,name} of posts){
    if(footprint(x,z+.9,3.5,4.95,0,.04))throw Error('Invalid post apron: '+name)
    k.local(x,z,1,1,1,()=>{
    const {box,sign,wall}=k
    box(0xb7b6ac,0,-.06,.87,3.47,.13,4.83)
    for(let i=-3;i<=3;i++)box(0x888f8b,i*.49,.009,2.15,.012,.008,2.21)
    for(const side of [-1,1])box(0xf8ce67,side*1.45,.011,2.08,.068,.008,2.21)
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
    box(0x15404a,.7,1.11,1.055,.78,1.92,.066)
    box(0x688b93,.7,1.48,1.093,.65,.94,.023)
    box(0xd2dcd4,.43,.96,1.135,.045,.25,.081)
    sign(name,0,2.62,1.264,1.98,.36);wall(0,0,2.72,2.29,2.94)
    },0,'GuardPost',ground(x,z))
  }
}

export function patrol(scene){
  const routes=patrolRoutes
  const guards=routes.map(([a,b],i)=>{
    const guard=ambientPerson(scene,'NightPatrol'+i,i,0x28537b,true)
    guard.root.visible=false;guard.floor=ground
    const band=new T.Mesh(new T.CylinderGeometry(.066,.064,.071,16),new T.MeshStandardMaterial({color:0xe3ed89,emissive:0x393a18}))
    band.position.y=.18;band.name='PatrolBand'
    const cone=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0xfff2ba,transparent:true,opacity:.43,depthWrite:false}))
    cone.name='PatrolBeam';cone.rotation.x=-Math.PI/2;cone.position.set(-.3,.055,-1.74);cone.scale.set(.52,1.12,1);guard.root.add(cone)
    return Object.assign(guard,{a,b,len:Math.hypot(b[0]-a[0],b[1]-a[1]),cone,band})
  })
  function update(t,state){
    const night=state.hour>=19||state.hour<6
    for(const [i,g] of guards.entries()){
      const {a,b,len,root}=g,phase=(t*1.21/len+i*.53)%2,u=phase<1?phase:2-phase
      const x=night?a[0]+u*(b[0]-a[0]):posts[i]?.x,z=night?a[1]+u*(b[1]-a[1]):posts[i]?.z+1.83
      const range=Math.hypot(state.pos.x-x,state.pos.z-z),wasVisible=root.visible
      root.visible=!state.quiet&&state.crowdDensity!==0&&!state.aerial&&(night||i<posts.length)&&range<65
      if(!root.visible)continue
      root.position.set(x,ground(x,z),z)
      const yaw=night?Math.atan2(a[0]-b[0],a[1]-b[1])+(phase>1?Math.PI:0):Math.PI
      const dt=t-g.last,turn=yaw-root.rotation.y
      root.rotation.y=wasVisible&&dt>0&&dt<.25?root.rotation.y+Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*8):yaw
      g.last=t
      g.cone.visible=night;g.cone.position.x=-.29+.12*Math.sin(t*2)
      g.phase=gaitPhase(t*1.21,1.21)+i*1.73;g.speed=night?1.21:0
      g.pose(t,night?'patrol':'guard',range,state.raining)
      if(g.model&&!g.band.parent)g.model.skin.getObjectByName('LArm').add(g.band)
    }
  }
  return {guards,update}
}
