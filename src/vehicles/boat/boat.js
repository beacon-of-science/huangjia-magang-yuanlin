import * as T from 'three'
import {mooring,waterLevel} from '../../world/map/layout.js'
import {oarTransform} from '../bicycle/cycling.js'

export function rowingBoat(scene,k){
  const root=new T.Group(),oars=[];scene.add(root)
  root.name='RowingBoat'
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
  base.name='Hull';base.castShadow=base.receiveShadow=true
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
    plank(arm,0xdbab67,.69*s,0,0,1.8,.061,.065)
    const handle=new T.Mesh(new T.CylinderGeometry(.017,.017,.17,20),mats[0xdbab67])
    handle.name=s<0?'LeftOarGrip':'RightOarGrip'
    handle.rotation.z=Math.PI/2;handle.position.x=-.295*s;handle.castShadow=true;arm.add(handle)
    arm.name=s<0?'LeftOar':'RightOar'
    const blade=plank(arm,0xfcce70,1.65*s,0,0,.57,.056,.23)
    blade.name=arm.name+'Blade'
    oars.push({arm,s,last:new T.Vector3(),valid:false,wet:false,next:0})
  }
  plank(root,0xe2a666,0,.37,0,1.22,.13,.46)
  // Keep the wave centres fixed in water space, even through a turn. The
  // palm targets in people.js and both oarlocks share the same stroke phase.
  const geo=new T.RingGeometry(.905,1,48).rotateX(-Math.PI/2)
  const opacity=new T.InstancedBufferAttribute(new Float32Array(32),1).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('opacityAtAge',opacity)
  const wakes=new T.InstancedMesh(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute float opacityAtAge; varying float strength;
      void main(){strength=opacityAtAge;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float strength;
      void main(){gl_FragColor=vec4(.73,.96,.95,strength);
        #include <colorspace_fragment>
      }`
  }),opacity.count)
  wakes.name='OarRipples';wakes.renderOrder=3;wakes.count=0;wakes.frustumCulled=false
  wakes.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(wakes)
  const events=Array.from({length:opacity.count},()=>({start:-Infinity,point:new T.Vector3()}))
  const tip=new T.Vector3(),entry=new T.Vector3(),dummy=new T.Object3D(),previous=new T.Vector3()
  let cursor=0,wasBoarded=false,previousTime=-1,swimming=false,nextStroke=0,side=1
  function splash(p,time,weight,angle,side){
    const wave=events[cursor++%events.length]
    wave.point.set(p.x,waterLevel+.012,p.z)
    wave.start=time;wave.weight=weight;wave.angle=angle;wave.side=side
  }
  return function update(state,heading,t,phase){
    if(state.boat)root.position.copy(state.pos)
    else root.position.set(mooring[0],waterLevel+.064+.016*Math.sin(t*1.35),mooring[1])
    root.rotation.set(.018*Math.cos(t*1.9),state.boat?-heading:0,.029*Math.sin(t*1.53),'YXZ')
    const moving=state.boat&&state.speed>.12
    const reset=wasBoarded!==!!state.boat||t<previousTime||t-previousTime>.35||root.position.distanceToSquared(previous)>5
    if(reset)for(const wave of events)wave.start=-Infinity
    if(state.swim){
      const {x,z}=state.pos
      if(!swimming||reset){
        splash(state.pos,t,1.4,-heading,0)
        nextStroke=t+.16;side=1
      }else if(t>=nextStroke){
        const moving=state.speed>.15,reach=moving?.48:.15
        entry.set(x+reach*Math.sin(heading)+side*.35*Math.cos(heading),waterLevel,
          z-reach*Math.cos(heading)+side*.35*Math.sin(heading))
        splash(entry,t,moving?.92:.38,-heading,side)
        side=-side;nextStroke=t+(moving?.5/(.46+.22*state.speed):.72)
      }
    }
    swimming=!!state.swim
    for(const oar of oars){
      const {arm,s}=oar
      oarTransform(s,phase,arm.position,arm.rotation)
      tip.set(s*1.934,0,0).applyQuaternion(arm.quaternion).add(arm.position).applyQuaternion(root.quaternion).add(root.position)
      const wet=tip.y<waterLevel
      if(moving&&!reset&&oar.valid){
        const strength=T.MathUtils.smoothstep(state.speed,.12,2)
        if(wet!==oar.wet){
          const u=(waterLevel-oar.last.y)/(tip.y-oar.last.y)
          entry.lerpVectors(oar.last,tip,u)
          splash(entry,T.MathUtils.lerp(previousTime,t,u),strength*(wet?1:.66),-heading,s)
          oar.next=t+.123
        }else if(wet&&t>=oar.next){
          splash(tip,t,strength*.45,-heading,s);oar.next=t+.123
        }
      }
      oar.wet=wet;oar.valid=moving;oar.last.copy(tip)
    }
    wasBoarded=!!state.boat;previousTime=t;previous.copy(root.position)
    wakes.count=0
    for(const wave of events){
      const age=t-wave.start
      if(age<0||age>1.36)continue
      const r=.069+.54*age
      dummy.position.copy(wave.point);dummy.rotation.y=wave.angle+.24*wave.side
      dummy.scale.set(r,1,r*1.24);dummy.updateMatrix()
      opacity.setX(wakes.count,.64*wave.weight*(1-age/1.36)**2)
      wakes.setMatrixAt(wakes.count++,dummy.matrix)
    }
    wakes.visible=wakes.count>0
    if(wakes.visible)opacity.needsUpdate=wakes.instanceMatrix.needsUpdate=true
  }
}
