import {MathUtils} from 'three'
import {createElement,ArrowUpFromLine} from 'lucide'
import {ground,pavilion,guixin} from '../../world/map/layout.js'
import {solveLeg,soleOffset} from '../../vehicles/bicycle/cycling.js'

const {clamp,lerp,smoothstep}=MathUtils

// Project onto the usable length, leaving shoulder room at posts and ends.
export function benchNear(benches,pos){
  let seat=null,best=1.65**2
  for(const {x,y,z,length,yaw,both} of benches){
    const dx=pos.x-x,dz=pos.z-z
    if(Math.abs(dx)>length/2+1.65||Math.abs(dz)>length/2+1.65)continue
    if(pos.y!=null&&Math.abs(pos.y+.49-y)>.62)continue
    const c=Math.cos(yaw),s=Math.sin(yaw),front=dx*s-dz*c
    if(!both&&front<-.05)continue
    const end=Math.max(0,length/2-.4),u=clamp(dx*c+dz*s,-end,end)
    const distance=(dx-u*c)**2+(dz-u*s)**2
    if(distance>=best)continue
    best=distance
    seat={x:x+u*c,y,z:z+u*s,yaw:both&&front<0?yaw+Math.PI:yaw}
  }
  return seat
}

export function benchSession({state,hero,camera,finish},seat){
  const exit=document.createElement('button')
  exit.id='benchExit';exit.type='button';exit.className='glass'
  exit.style.cssText=`position:fixed;z-index:7;top:max(var(--edge,18px),env(safe-area-inset-top));
    right:max(var(--edge,18px),env(safe-area-inset-right));width:auto;min-height:44px;
    padding:0 17px;font-size:15px;font-weight:600;color:white;border-radius:8px`
  exit.append(createElement(ArrowUpFromLine),'起身')
  exit.onclick=()=>finish()
  document.body.append(exit)

  const {x,y,z,yaw}=seat,s=Math.sin(yaw),c=Math.cos(yaw)
  const {root}=hero,visible=root.visible,start=root.position.clone(),heading=-root.rotation.y
  const turn=Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading)),view=state.yaw
  const body=root.getObjectByName('Torso'),head=root.getObjectByName('Head')
  const limbs=['Left','Right'].map((side,i)=>{
    const joint=name=>root.getObjectByName(side+name)
    return {side:i*2-1,leg:joint('Hip'),knee:joint('Knee'),foot:joint('Foot'),
      arm:joint('Shoulder'),elbow:joint('Elbow'),angles:{}}
  })
  // Pavilion slabs sit slightly above the navigation plane.
  const floor=Math.hypot(x-pavilion[0],z-pavilion[1])<4.2?.076:
    Math.hypot(x-guixin[0],z-guixin[1])<3.6?.019:ground(x+.54*s,z-.54*c)
  const walk=Math.hypot(start.x-x-.54*s,start.z-z+.54*c)
  const approach=clamp(walk*.38+Math.abs(turn)*.093,.22,.72)
  let elapsed=0,disposed=false,lastTime=0
  root.visible=true

  function update(t,dt){
    if(disposed)return
    elapsed+=dt;lastTime=t
    const align=smoothstep(elapsed,0,approach),time=elapsed-approach
    const sit=smoothstep(time,0,.8),lean=smoothstep(time,0,.41)-smoothstep(time,.46,1.03)
    const rest=smoothstep(time,.72,1.24),breath=Math.sin(t*2.24)
    const step=Math.sin(align*Math.PI)
    root.rotation.y=-heading-turn*align
    root.position.set(lerp(start.x,x+.54*s,align)-.46*s*sit,lerp(start.y,floor,align),
      lerp(start.z,z-.54*c,align)+.46*c*sit)
    hero.animate(t,align*2*Math.PI,step*1.62,false,0)
    if(time>=0){
      const hip=lerp(.903,y-floor+.086,sit),pitch=-.43*lean-.108*sit+.009*breath*rest
      body.position.set(0,hip-.01,0);body.rotation.set(pitch,0,0)
      head.rotation.set(-.76*pitch-.08*lean+.027*rest*Math.sin(t*1.51),.16*rest*Math.sin(t*.59),0)
      for(const {leg,knee,foot,arm,elbow,side,angles} of limbs){
        // Move the pelvis back while keeping the ankle fixed in world space.
        leg.position.y=hip
        solveLeg(hip-soleOffset,.46*sit,0,angles)
        leg.rotation.x=angles.hip;knee.rotation.x=angles.knee;foot.rotation.x=angles.ankle
        arm.rotation.set(-.079-.17*lean-.15*sit,0,side*(.115+.1*lean-.14*sit))
        elbow.rotation.x=.161+.56*lean+1.29*sit
      }
    }
    const orbit=yaw+.69-(state.yaw-view),radius=2.55
    const fov=MathUtils.radToDeg(2*Math.atan(Math.max(2.44,1.37/camera.aspect)/(2*radius)))
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.position.set(root.position.x+radius*Math.sin(orbit),floor+1.51-.21*sit,
      root.position.z-radius*Math.cos(orbit))
    camera.lookAt(root.position.x+.07*s,floor+.94-.21*sit,root.position.z-.07*c)
  }

  function dispose(){
    if(disposed)return
    disposed=true;exit.onclick=null;exit.remove()
    hero.animate(lastTime,0,0,false,0);root.visible=visible
  }
  return {update,press:finish,dispose}
}
