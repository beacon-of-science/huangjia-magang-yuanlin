import {MathUtils,Vector3} from 'three'
import {part} from '../avatar/avatar-mesh.js'
import {beat,reach} from '../animation/social-poses.js'
import {gaitPhase} from '../animation/avatar-gait.js'

const {smoothstep,lerp,euclideanModulo}=MathUtils
function tableware(root){
  const tray=part(root,'DiningTray',({block,egg,line})=>{
    block(0x416d68,0,0,0,.43,.026,.263,.01)
    for(const s of [-1,1]){
      line(0xf2f0df,[s*.091,.015,0],[s*.091,.073,0],.091,.061,16)
      egg(s<0?0xfffcde:0xc86b32,s*.091,.073,0,.083,.026,.078)
    }
    for(let j=0;j<5;j++)egg(0x6da14d,.091+.046*Math.cos(j*1.25),.096,.04*Math.sin(j*1.25),.022,.01,.015)
  })
  const spoon=part(root,'SoupSpoon',({egg,line})=>{
    egg(0xe4ece4,-.054,0,.013,.024,.008,.018)
    line(0xdbe1df,[-.04,0,.009],[.062,.014,-.015],.005)
  })
  tray.name='DiningTray';spoon.name='SoupSpoon'
  return {tray,spoon}
}

export function eat(person,t,sit=1,carry=0){
  const {root}=person,skin=person.model?.skin
  if(!skin)return
  const {tray,spoon}=person.meal??=tableware(root)
  tray.visible=sit+carry>0;spoon.visible=sit===1
  if(!tray.visible)return
  tray.position.set(0,lerp(1.074,.935,sit),lerp(-.34,-.51,sit))
  const bite=sit===1?beat((t+person.seed)%4.7,.75,3.46,1.12):0
  spoon.position.set(.12-.067*bite,1.044+.176*bite,-.464+.26*bite)
  skin.getObjectByName('Skull').rotateX(-sit*(.24+.13*bite))
  skin.getObjectByName('Chest').rotateX(-sit*(.125+.12*bite))
  reach(root,-1,-.21,tray.position.y,tray.position.z+.04,1,.17,-.35)
  reach(root,1,lerp(.21,spoon.position.x,sit),lerp(1.074,spoon.position.y,sit),lerp(-.3,spoon.position.z,sit),-1,.27,-.37)
  skin.userData.correctClothing?.()
}

// Each student advances one place when the preceding order leaves the counter.
// Use the centre aisle and approach the chair from behind the table.
export function lunchRoute(stall,chair){
  const {x,z}=chair,a=stall.x,b=stall.z+.45
  const route=[[0,a,b,0],[2.4,a,b,0],[3.05,a,b,-.03],[4.55,1,b,Math.PI/2],
    [5.2,1,b,Math.PI],[9.3,1,z+.52,Math.PI],[10,1,z+.52,1.5*Math.PI],
    [11.48,x,z+.52,1.5*Math.PI],[12.28,x,z+.52,2*Math.PI],[13.3,x,z,2*Math.PI],
    [21.7,x,z,2*Math.PI],[22.7,x,z+.52,2*Math.PI],[23.25,x,z+.52,2.5*Math.PI],
    [24.84,1,z+.52,2.5*Math.PI],[25.32,1,z+.52,2*Math.PI],[27.65,1,b+1.72,2*Math.PI],
    [28.8,a,b+1.72,1.5*Math.PI],[30,a,b+1.72,2*Math.PI],[33,a,b+1.72,2*Math.PI],
    [34,a,b+.86,2*Math.PI],[63,a,b+.86,2*Math.PI],[64,a,b,2*Math.PI],[90,a,b,2*Math.PI]]
  const previous=new Vector3()
  return (person,t,i,state)=>{
    const u=euclideanModulo(t-30*i,90),{root}=person
    const j=route.findIndex(node=>node[0]>u),p=route[j-1],q=route[j]
    const w=smoothstep(u,p[0],q[0]),sit=beat(u,12.28,22.7,1.02)
    previous.copy(root.position)
    root.position.set(lerp(p[1],q[1],w),0,lerp(p[2],q[2],w));root.rotation.y=lerp(p[3],q[3],w)
    const dt=t-person.lastPose,step=dt>0&&dt<.3?Math.min(.26,previous.distanceTo(root.position)):0
    person.speed=step?step/dt:0;person.phase+=gaitPhase(step,person.speed)
    person.seated=sit>0;person.sitting=sit
    person.activity=sit===1?'eating':sit?'sitting':u<2?'order':u<22.7?'tray':'queue'
    person.pose(t,'lunch',state.pos?root.position.distanceTo(state.pos):0)
    eat(person,t,sit,u>=2&&u<22.7?1:0)
    person.lastPose=t
  }
}
