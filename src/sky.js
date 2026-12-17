import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { rand,vec } from './draw.js'
import {water,waterLevel,gateway,contains} from './layout.js'
import {galleries} from './teaching-access.js'
import {polygonShape} from './blocks.js'

const noise=`
float hash(vec2 p) {
  vec3 p3=fract(p.xyx*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.,a=.52;
  for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.7,-1.1,1.1,1.7)*p;a*=.5;}
  return v;
}`
const vertexShader=`
varying vec3 vPos;
void main(){
  vPos=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const skyFragment=`
uniform float clock, dusk, night, cover;
varying vec3 vPos;
${noise}
void main(){
  vec3 dir=normalize(vPos-cameraPosition);
  float h=clamp(dir.y,0.,1.);
  vec3 zenith=mix(vec3(.12,.54,.91),vec3(.28,.23,.52),dusk);
  vec3 horizon=mix(vec3(.86,.949,.99),vec3(1.,.68,.43),dusk);
  vec3 sky=mix(horizon,zenith,1.-exp(-h*3.3));
  vec2 uv=dir.xz/(.15+h)*1.95+vec2(clock*.016,4.16);
  float f=fbm(uv);
  float clouds=smoothstep(.524,.644,f)*smoothstep(.003,.16,h);
  vec3 cotton=mix(vec3(.99,1.,1.),vec3(1.,.82,.67),dusk);
  sky=mix(sky,cotton*(.815+.185*smoothstep(.48,.68,f+h*.21)),clouds);
  vec3 sunDir=normalize(vec3(-.68,.55-dusk*.36,-.91));
  float sun=max(dot(dir,sunDir),0.);
  sky+=vec3(1.,.86,.62)*(.2*pow(sun,7.)+.35*pow(sun,65.)+.88*pow(sun,1400.));
  vec2 starPos=dir.xz/(.6+h)*162.;
  float sparkle=step(.993,hash(floor(starPos)))*(1.-smoothstep(.03,.18,length(fract(starPos)-.5)));
  float moon=dot(dir,normalize(vec3(.48,.39,-1.)));
  vec3 deep=mix(vec3(.15,.24,.4),vec3(.024,.057,.152),min(1.,h*1.88));
  deep+=vec3(.98,.98,.84)*(smoothstep(.9988,.999,moon)+.24*pow(max(moon,0.),56.)+sparkle);
  sky=mix(sky,deep,night);
  sky=mix(sky,vec3(.63,.71,.77)*(.66+f*.76)*(1.-.72*night),cover);
  gl_FragColor=vec4(sky,1.);
}`
const waterFragment=`
uniform float clock, dusk, night;
uniform vec2 hull, bow;
uniform sampler2D tDiffuse;
varying vec4 mirror;
varying vec3 vPos;
${noise}
void main(){
  // Advect a slow current along the bank, with smaller ripples across it.
  float channel=smoothstep(88.,195.,abs(vPos.x));
  float bend=smoothstep(280.,360.,vPos.x)*smoothstep(-390.,-335.,vPos.z);
  vec2 flow=normalize(mix(vec2(.92,-.36),vec2(.32,-1.),channel));
  flow=mix(flow,vec2(-.95,.22),bend);
  vec2 p=vPos.xz-flow*clock*mix(.31,.64,channel);
  vec2 uv=p*vec2(.63,2.84);
  float stream=fbm(vec2(dot(p,flow)*.23,dot(p,vec2(-flow.y,flow.x))*1.65));
  float f=.68*fbm(uv+noise(p.yx*.47+clock*.11))+.32*stream;
  vec2 rel=vPos.xz-hull;
  float aft=-dot(rel,bow),lateral=abs(dot(rel,vec2(-bow.y,bow.x)));
  float wake=(1.-smoothstep(0.,.22,abs(lateral-.66-max(0.,aft)*.35+.12*sin(5.*aft-clock*3.))))
      *smoothstep(-1.,1.,aft)*(1.-smoothstep(1.,6.,aft));
  f+=wake*.13;
  float gleam=smoothstep(.69,.81,f);
  vec3 col=mix(vec3(.065,.146,.126),vec3(.225,.384,.329),f);
  col=mix(col,vec3(.62,.53,.53),dusk*.7);
  vec2 ripples=vec2(.006,.015)*(f-.5)+.006*(stream-.5)*flow;
  vec3 reflection=texture2D(tDiffuse,mirror.xy/mirror.w+ripples).rgb;
  float fresnel=pow(1.-abs(normalize(cameraPosition-vPos).y),2.);
  col=mix(col,sqrt(max(reflection,vec3(0.))),.25+fresnel*.39);
  col+=vec3(1.,.97,.78)*gleam*.31;
  gl_FragColor=vec4(mix(col,vec3(.86,.99,1.),wake*.43)*(1.-.54*night),1.);
}`

export function atmosphere(scene,small){
  const uniforms={clock:{value:0},dusk:{value:0},night:{value:0},cover:{value:0}}
  const sky=new T.Mesh(new T.SphereGeometry(286,36,22),new T.ShaderMaterial({vertexShader,fragmentShader:skyFragment,uniforms,side:T.BackSide,depthWrite:false}))
  sky.renderOrder=8
  const lakeGeo=new T.ShapeGeometry(water.map(polygonShape))
  const lake=new Reflector(lakeGeo,{
    textureWidth:small?256:640,textureHeight:small?192:384,multisample:0,clipBias:.001,
    shader:{uniforms:{...Reflector.ReflectorShader.uniforms,...uniforms,hull:{value:new T.Vector2()},bow:{value:new T.Vector2()}},fragmentShader:waterFragment,
      vertexShader:`uniform mat4 textureMatrix;
        varying vec4 mirror;
        varying vec3 vPos;
        void main(){
          mirror=textureMatrix*vec4(position,1.);
          vPos=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
        }`}
  })
  lake.rotation.x=-Math.PI/2
  lake.position.set(0,waterLevel,0)
  const distantWater=new T.Mesh(lakeGeo,new T.MeshLambertMaterial({color:0x39786c}))
  distantWater.rotation.x=-Math.PI/2;distantWater.position.y=waterLevel;scene.add(distantWater)
  const ambient=new T.HemisphereLight(0xfffcfa,0xc6bfc4,2.02), sun=new T.DirectionalLight(0xffedcf,2.45)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(small?1024:2048)
  Object.assign(sun.shadow.camera,{left:-37,right:37,top:37,bottom:-37,near:.8,far:152})
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.033;sun.shadow.bias=-.0003;sun.shadow.radius=2
  scene.fog=new T.FogExp2(0xcfe7f4,.0096)
  scene.add(ambient,sun,sun.target,sky,lake)
  const petals=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial({color:0xffa8b4}),86)
  const pieces=Array.from({length:petals.count},()=>[rand()*25-12.5,rand()*9,rand()*34-8,rand()*10])
  scene.add(petals);petals.frustumCulled=false
  const temp=new T.Object3D(),offset=vec(-42,57,34)
  const dayFog=scene.fog.color.clone(),lateFog=new T.Color(0xf8bb96)
  const daySun=sun.color.clone(),lateSun=new T.Color(0xff9762)
  const dayLight=ambient.color.clone(),lateLight=new T.Color(0xe5d8ff)
  const rainPositions=new Float32Array((small?600:1340)*6),rainGeo=new T.BufferGeometry()
  rainGeo.setAttribute('position',new T.BufferAttribute(rainPositions,3))
  const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xd5eaf9,transparent:true,opacity:.53,depthWrite:false}))
  rain.frustumCulled=false;scene.add(rain)
  const cold=new T.Color(0x6684c8),midnight=new T.Color(0x253758),mist=new T.Color(0xc4d3d9)
  const lampBulbs=new T.InstancedMesh(new T.SphereGeometry(.32,8,6),new T.MeshBasicMaterial({color:0xffdc91}),60)
  let bulbs=0
  for(const s of [-1,1]){
    for(const z of [21,35])lampBulbs.setMatrixAt(bulbs++,new T.Matrix4().makeTranslation(gateway.x+s*26,5.23,z))
    for(let j=-54;j>-232;j-=30)lampBulbs.setMatrixAt(bulbs++,new T.Matrix4().makeTranslation(s*16,5.23,j))
  }
  lampBulbs.count=bulbs;scene.add(lampBulbs)
  const lamp=new T.PointLight(0xffce83,0,15,1.4);scene.add(lamp)
  let wide=false
  let windows
  function update(t,p,dusk,{night,weather,aerial,boat},heading=0){
    if(!windows){
      windows=new Set()
      scene.traverse(o=>{if(o.material?.name==='CampusWindows')windows.add(o.material)})
    }
    for(const mat of windows)mat.emissiveIntensity=(night*.78+dusk*.13)
    const cover=[0,.59,.91,.88][weather]
    uniforms.night.value=night;uniforms.cover.value=cover;lake.material.uniforms.night.value=night
    lampBulbs.visible=night>.2;lamp.intensity=7*night;lamp.position.set(p.x+1.5,p.y+4,p.z+1.5)
    sun.intensity=2.45*(1-cover*.84)*(1-night*.8)
    rain.visible=weather===2
    if(rain.visible){
      rain.position.copy(p)
      const nearby=galleries.filter(({block:{box:b}})=>p.x>b.left-20&&p.x<b.right+20&&p.z>b.top-20&&p.z<b.bottom+20)
      for(let i=0;i<rainPositions.length;i+=6){
        let y=((i*3.257-t*14)%19+19)%19-1
        const x=(i*11.545%32)-16+y*.09,z=(i*8.631%33)-16.5
        if(y+p.y<7.9&&nearby.some(g=>contains(g.block.ring,p.x+x,p.z+z)))y=-p.y-2
        rainPositions[i]=x;rainPositions[i+1]=y;rainPositions[i+2]=z
        rainPositions[i+3]=x+.044;rainPositions[i+4]=y+.49;rainPositions[i+5]=z
      }
      rainGeo.attributes.position.needsUpdate=true
    }
    uniforms.clock.value=t;uniforms.dusk.value=dusk
    lake.material.uniforms.clock.value=t;lake.material.uniforms.dusk.value=dusk
    lake.material.uniforms.hull.value.set(boat?p.x:-3000,p.z)
    lake.material.uniforms.bow.value.set(Math.sin(heading),-Math.cos(heading))
    lake.visible=!aerial
    distantWater.visible=!lake.visible
    sky.visible=!aerial
    if(wide!==aerial){
      wide=aerial
      const radius=aerial?860:37
      Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,far:aerial?3500:152})
      sun.shadow.camera.updateProjectionMatrix();sun.shadow.autoUpdate=!aerial;sun.shadow.needsUpdate=true
      sun.shadow.normalBias=aerial?.18:.033;sun.shadow.bias=aerial?-.00012:-.0003
    }
    sky.position.copy(p)
    sun.target.position.set(Math.round(p.x/6)*6,0,Math.round(p.z/6)*6)
    offset.y=57-dusk*35;sun.position.copy(sun.target.position).add(offset)
    if(aerial){sun.target.position.set(170,0,-440);sun.position.set(-910,1230,390)}
    sun.color.lerpColors(daySun,lateSun,dusk).lerp(cold,night);ambient.color.lerpColors(dayLight,lateLight,dusk).lerp(cold,night)
    ambient.intensity=2.02-.78*dusk-.53*night;scene.fog.color.lerpColors(dayFog,lateFog,dusk).lerp(mist,cover).lerp(midnight,night)
    scene.fog.density=aerial?0:[.0036,.006,.012,.034][weather]
    if(aerial){rain.visible=false;petals.visible=false;lamp.intensity=0;return}
    petals.visible=p.z>-55&&!rain.visible
    if(petals.visible){
      pieces.forEach(([x,y,z,a],i)=>{
        temp.position.set(x+Math.sin(t*.57+a)*1.4,(y+9-t*.63%9)%9,z+.72*Math.sin(t+a))
        temp.rotation.set(a+t*1.7,a-t,0);temp.scale.set(.045,.014,.076);temp.updateMatrix();petals.setMatrixAt(i,temp.matrix)
      })
      petals.instanceMatrix.needsUpdate=true
    }
  }
  return update
}
