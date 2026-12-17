import * as T from 'three'
import {mooring,waterLevel} from './layout.js'

export function rowingBoat(scene,k){
  const root=new T.Group(),oars=[];scene.add(root)
  const cube=new T.BoxGeometry(),mats={}
  function plank(parent,color,x,y,z,w,h,d,angle=0){
    mats[color]??=new T.MeshLambertMaterial({color})
    const mesh=new T.Mesh(cube,mats[color]);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.y=angle
    mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const hull=new T.Shape()
  hull.moveTo(0,2.06);hull.quadraticCurveTo(.84,1.36,.74,-.38);hull.quadraticCurveTo(.73,-1.15,.55,-1.59)
  hull.lineTo(-.55,-1.59);hull.quadraticCurveTo(-.73,-1.15,-.74,-.38);hull.quadraticCurveTo(-.84,1.36,0,2.06)
  const shell=new T.ExtrudeGeometry(hull,{bevelSize:.045,bevelThickness:.05,bevelSegments:3,depth:.27}).rotateX(-Math.PI/2)
  const base=new T.Mesh(shell,new T.MeshLambertMaterial({color:0x1d655e}));base.position.y=-.075;root.add(base)
  for(let i=0;i<9;i++)plank(root,i%2?0x915832:0xb87b44,0,.234,i*.31-1.29,1.27,.05,.29)
  const rimPoints=hull.getPoints(16)
  for(let j=1;j<rimPoints.length;j++){
    const a=rimPoints[j-1],b=rimPoints[j],x=(a.x+b.x)/2,z=-(a.y+b.y)/2,d=a.distanceTo(b),angle=Math.atan2(b.y-a.y,b.x-a.x)
    plank(root,0x15675f,x,.362,z,d+.04,.32,.091,angle)
    plank(root,0xedb87d,x,.526,z,d+.046,.058,.12,angle)
  }
  for(const s of [-1,1]){
    plank(root,0xb06b3c,0,.384,s*1.13,1.21,.14,.25)
    const arm=new T.Group();root.add(arm);arm.position.set(.65*s,.63,-.15)
    plank(arm,0xdbab67,.62*s,0,0,1.94,.061,.065)
    plank(arm,0xfcce70,1.65*s,0,0,.57,.056,.23);oars.push([arm,s])
  }
  plank(root,0xe2a666,0,.37,0,1.22,.13,.46)
  const wakes=Array.from({length:6},()=>{
    const ring=new T.Mesh(new T.RingGeometry(.96,1,40),new T.MeshBasicMaterial({color:0xdbfff6,transparent:true,depthWrite:false}))
    ring.rotation.x=-Math.PI/2;scene.add(ring);ring.visible=false
    return ring
  })
  let last=-1
  return function update(state,heading,t,phase){
    if(state.boat)root.position.copy(state.pos)
    else root.position.set(mooring[0],waterLevel+.064+.016*Math.sin(t*1.35),mooring[1])
    root.rotation.set(.018*Math.cos(t*1.9),state.boat?-heading:0,.029*Math.sin(t*1.53),'YXZ')
    const index=Math.floor(t*3)
    if(index!==last&&state.boat&&state.speed>.15){
      const ring=wakes[index%wakes.length];last=index;ring.visible=true;ring.userData.start=t
      ring.position.set(root.position.x-Math.sin(heading)*1.3,waterLevel+.035,root.position.z+Math.cos(heading)*1.3)
    }
    for(const ring of wakes)if(ring.visible){
      const f=(t-ring.userData.start)/1.9
      ring.visible=f<1;ring.scale.setScalar(.48+1.64*f);ring.material.opacity=.45*(1-f)
    }
    for(const [arm,s] of oars){
      arm.rotation.y=s*.54*Math.sin(phase);arm.rotation.z=-s*(.32+.136*Math.cos(phase))
    }
  }
}
