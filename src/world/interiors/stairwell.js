import * as T from 'three'
import {kit} from '../../shared/utils/draw.js'

// One storey per crossing. The rise follows the teaching gallery datum. Dimensions
// and window views are scenic estimates, with local y=0 at the lower door.
const rise=4.1,steps=12,tread=.34,halfLanding=.84,outer=halfLanding+steps*tread
const width=2.06,depth=outer+3,ceiling=rise+3.85,spawnZ=depth-1.42
const metal=0x42575b,brass=0xc69b5c,wood=0x824b35,plaster=0xf1ece0,sides=[-1,1]

export function stairwell(site,from,to){
  const scene=new T.Scene(),k=kit(scene),{box,wall,beam,cyl,mesh,sign}=k
  const direction=to>from?1:-1,trim=site.type==='class'?0x904938:site.type==='lab'?0x356877:0x386958
  const sky=new T.HemisphereLight(0xf2f9ff,0xffe7cb,2),sun=new T.DirectionalLight(0xfff2d6,1.45)
  sun.position.set(-5,9,3);scene.add(sky,sun);scene.background=new T.Color(plaster)

  // q always decreases uphill. Each riser lies halfway between tread centres.
  const count=d=>T.MathUtils.clamp(Math.round(d/tread),0,steps)
  function heightAt(x,z){
    const q=z*direction
    return (count(outer-q)+count(-halfLanding-q))*rise/(2*steps)
  }
  const slab=(lo,hi)=>{
    const z=direction*(lo+hi)/2,y=heightAt(0,z),length=hi-lo
    box(0xb7afa1,0,y-.15,z,2*width,.25,length)
    box(0xddd8cd,0,y-.025,z,2*width,.05,length)
    for(const s of sides){
      box(trim,s*(width-.06),y+.345,z,.072,.69,length)
      box(brass,s*(width-.06),y+.702,z,.083,.024,length)
      box(0x9f998d,s*1.53,y+.013,z,.17,.026,length)
    }
    if(hi<depth){
      const edge=direction*(hi-.039)
      box(0x6d736d,0,y+.002,edge,2.86,.004,.054)
      box(0xe3b865,0,y+.003,edge-direction*.049,2.86,.006,.021)
    }
    if(length>1){
      for(let i=-2;i<=2;i++)box(0xbcb6ac,i*.64,y+.001,z,.009,.002,length)
      for(let p=lo+.64;p<hi;p+=.64)box(0xbcb6ac,0,y+.001,p*direction,3.8,.002,.009)
    }
  }
  slab(outer-tread/2,depth);slab(-halfLanding-tread/2,halfLanding+tread/2);slab(-depth,-outer+tread/2)
  for(const start of [outer,-halfLanding])for(let i=1;i<steps;i++){
    const q=start-i*tread
    slab(q-tread/2,q+tread/2)
  }

  const daylight=new T.MeshBasicMaterial({color:0xd9eff7})
  if(typeof document!=='undefined'){
    daylight.map=new T.TextureLoader().load(new URL('../map/photos/lake.jpg',import.meta.url).href)
    daylight.map.colorSpace=T.SRGBColorSpace
  }
  const pane=new T.PlaneGeometry(2.98,2.02)
  const lamp=new T.MeshBasicMaterial({color:0xfff8dd}),strip=new T.BoxGeometry(1.38,.054,.28)
  box(plaster,0,ceiling+.06,0,2*width,.12,2*depth)
  wall(0,0,2*width,2*depth,.12,ceiling)
  for(const z of [-outer,0,outer]){
    box(metal,0,ceiling-.09,z,1.46,.13,.34)
    mesh(strip,lamp,0,ceiling-.18,z,false)
  }
  for(const s of sides){
    const x=s*1.53
    box(plaster,s*width,ceiling/2,0,.09,ceiling,2*depth)
    // One uninterrupted guard per side prevents slipping through posts or around
    // their ends. Only heightAt supports the feet, so risers never snag a capsule.
    wall(x,0,.104,2*depth,rise+1.38)
    const joints=[depth-.36,outer,halfLanding,-halfLanding,-outer,.36-depth]
    for(let j=1;j<joints.length;j++){
      const a=joints[j-1]*direction,b=joints[j]*direction,ya=heightAt(x,a),yb=heightAt(x,b)
      for(const h of [.29,.63,.98])beam(h===.98?wood:metal,[x,ya+h,a],[x,yb+h,b],h===.98?.052:.016)
      const n=Math.ceil(Math.abs(b-a)/.72)
      for(let i=0;i<n;i++){
        const z=T.MathUtils.lerp(a,b,i/n),base=heightAt(x,z),top=T.MathUtils.lerp(ya,yb,i/n)+.98
        cyl(metal,x,(base+top)/2,z,i?.023:.04,top-base)
        cyl(brass,x,base+.063,z,.056,.098)
      }
    }
    cyl(metal,x,rise+.49,direction*(.36-depth),.04,.98)

    const z=s*depth,y=heightAt(0,z),floor=s>0?from:to,angle=s>0?Math.PI:0
    box(plaster,0,ceiling/2,z,2*width,ceiling,.12);wall(0,z-s*.14,2*width,.22,ceiling)
    box(trim,0,y+.39,z-s*.077,2*width,.78,.045)
    box(metal,0,y+1.24,z-s*.132,2.23,2.48,.119)
    for(const a of sides){
      box(wood,a*.519,y+1.19,z-s*.197,1.018,2.38,.042)
      box(brass,a*.52,y+1.65,z-s*.225,.759,1.01,.032)
      box(0x9abac0,a*.52,y+1.65,z-s*.249,.69,.94,.025)
      cyl(brass,a*.134,y+1.04,z-s*.296,.027,.49)
      box(metal,a*.519,y+.156,z-s*.227,1.016,.29,.029)
    }
    box(trim,0,y+2.91,z-s*.13,2.58,.63,.11)
    if(typeof document!=='undefined'){
      sign(`${site.name} · ${floor} 楼`,0,y+2.91,z-s*.2,2.46,.53,angle)
      sign(`${floor}F`,s*1.43,y+1.79,z-s*.12,.55,.45,angle,true)
    }

    const p=s*direction*(outer+halfLanding)/2,h=heightAt(0,p)+2.07
    const glass=mesh(pane,daylight,-width+.07,h,p,false)
    glass.rotation.y=Math.PI/2;glass.name='Stairwell window'
    for(let j=-2;j<=2;j++)box(metal,-width+.103,h,p+j*.747,.082,2.11,.045)
    for(const offset of [-1.02,.52,1.02])box(metal,-width+.103,h+offset,p,.085,.056,3.03)
    box(0xccc5b4,-width+.16,h-1.09,p,.29,.092,3.15)
  }
  if(typeof document!=='undefined')sign(`${from} 楼  /  ${to>from?'上行':'下行'}  /  ${to} 楼`,width-.09,rise/2+1.78,0,2.14,.55,-Math.PI/2,true)
  const world=k.finish()
  function tick(t,dt,state){
    const light=(1-.93*(state.night??0))*(state.weather?.74:1)
    sky.intensity=1.23+.86*light;sun.intensity=.33+1.24*light
    daylight.color.set(0xeaf6ff).multiplyScalar(.11+.89*light)
  }
  function dispose(){
    const geometries=new Set(),materials=new Set()
    scene.traverse(o=>{
      if(o.isInstancedMesh)o.dispose()
      if(o.geometry)geometries.add(o.geometry)
      if(o.material)materials.add(o.material)
    })
    for(const g of geometries)g.dispose()
    for(const m of materials){m.map?.dispose();m.dispose()}
    scene.clear();world.clear()
  }
  return {site,room:'楼梯间',floor:from,scene,world,width,depth,ceiling,spawnZ,endZ:-spawnZ,heightAt,
    guidePos:[-1,spawnZ],seats:[],doors:[],locations:[],windows:[],controls:[],interactions:[],surface:'tile',tick,dispose}
}
