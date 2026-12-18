import * as T from 'three'
import {paint} from '../../shared/utils/draw.js'
import {bounds,terraces,libraryArcade} from '../map/layout.js'
import {libraryGallery} from '../map/official-plan.js'
import {buildingPalette} from './building-palette.js'
import {brickSurface,patina,reflectedTrees} from '../../shared/materials/photo-surfaces.js'

const stone=0xddd9cd,cap=0xeee9dd,granite=0xaaa79f,red=0xa45245,shadow=0x683931
const wood=0x572f2a,frame=0x663b32,slate=0x303a4b,pi=Math.PI
const sides=[-1,1]

// blockShell maps one UV square to roughly 4.1 m. Keep the backing opaque and
// put the glass and the night lights on the actual openings, including returns.
let masonry
export function libraryMasonry(){
  if(masonry)return masonry
  masonry=brickSurface(buildingPalette(1).wall)
  masonry.name='Library brick'
  return masonry
}

// Batch the panes per building. Each strip in the atlas is a whole window,
// so reflections run across the lights and individual rooms can go dark.
function glazing(k,zone){
  const pos=[],uv=[],indices=[]
  const map=paint(512,256,c=>{
    for(let i=0;i<8;i++){
      const light=c.createLinearGradient(0,0,0,256)
      light.addColorStop(0,'#332e30')
      light.addColorStop(.15,['#706766','#596063','#887b73','#535356'][i%4])
      light.addColorStop(.66,['#5e5a53','#474447','#4f5355'][i%3])
      light.addColorStop(1,'#2d3230')
      c.fillStyle=light;c.fillRect(i*64,0,64,256)
      reflectedTrees(c,i*64,0,64,256,i,.32)
      c.fillStyle='#ddceb52b';c.fillRect(i*64+3,12,2,220)
      if(i%3===0){c.fillStyle='#d2c9b52b';c.fillRect(i*64+5,7,16,231)}
    }
  })
  const lit=paint(128,32,c=>{
    c.fillStyle='#000';c.fillRect(0,0,128,32)
    for(const i of [0,2,5]){
      c.fillStyle=i===5?'#b2c5c6':'#edcb97';c.fillRect(i*16,0,16,32)
    }
  })
  const glass=new T.MeshStandardMaterial({map,roughness:.27,emissive:0xffffff,emissiveMap:lit,emissiveIntensity:0})
  glass.name='CampusWindows'
  // kit.local transforms boxes immediately. Apply the same frame to panes
  // before appending them, since they are emitted once outside all local frames.
  function face(x,z,yaw){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    return (u,y,v,w,h)=>{
      const a=pos.length/3,i=(a/4*5+Math.floor(y*3)+Math.floor(x+z))&7
      for(const [du,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const t=u+du*w/2
        pos.push(x+c*t-s*v,y+dy*h/2,z+s*t+c*v)
        uv.push((i+.5+du*.44)/8,.5+dy*.49)
      }
      indices.push(a,a+1,a+2,a,a+2,a+3)
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices);g.computeVertexNormals()
    const m=k.mesh(g,glass,0,0,0,false)
    m.name=zone+'_Glass';m.userData.zone=zone
  }
  return {face,finish}
}

function windowGroup(k,pane,x,y,z,w,h,n=4,trim=false){
  const {box}=k,edge=trim?.19:.105,depth=trim?.35:.23
  box(0x392423,x,y,z+.021,w+.1,h+.1,.04)
  pane(x,y,z+.054,w,h)
  for(const s of sides){
    box(trim?stone:frame,x+s*(w+edge)/2,y,z+depth/2,edge,h+2*edge,depth)
    box(frame,x,y+s*(h-.065)/2,z+.093,w,.085,.122)
  }
  for(let i=1;i<n;i++)box(frame,x+w*(i/n-.5),y,z+.11,i*2===n?.098:.065,h,.145)
  box(frame,x,y+h*.235,z+.122,w,.075,.147)
  box(trim?cap:shadow,x,y+(h+edge)/2,z+depth/2,w+edge*2,edge,depth+.085)
  box(trim?cap:granite,x,y-(h+edge)/2,z+depth/2,w+edge*2+.2,edge,depth+.24)
}

function halfRing(k,x,y,z,r,width,depth,color){
  const band=new T.Shape()
  band.absarc(0,0,r+width,0,pi,false)
  band.absarc(0,0,r,pi,0,true);band.closePath()
  const geo=new T.ExtrudeGeometry(band,{depth,bevelEnabled:false,curveSegments:22})
  k.mesh(geo,new T.MeshLambertMaterial({color}),x,y,z)
}

function tallLight(k,pane,w,y0,top){
  const r=w/2,spring=top-r
  windowGroup(k,pane,0,(y0+spring)/2,0,w,spring-y0,3,true)
  k.mesh(new T.CircleGeometry(r,32,0,pi),new T.MeshStandardMaterial({color:0x565150}),0,spring,.066)
  halfRing(k,0,spring,.03,r,.2,.35,cap)
  for(const s of sides)k.beam(frame,[0,spring,.16],[s*r*.707,spring+r*.707,.16],.063,true)
  for(let y=y0+3.5;y<spring-.45;y+=4.1)k.box(frame,0,y,.16,w,.12,.2)
}

function wingFront(k,pane,length,h,hall){
  const {box}=k,step=h/4,half=length/2
  // Beneath each gable the centre strip is much narrower than either reading bay.
  for(const s of sides){
    const u=s*(half+1.48)/2,w=half-2.55
    for(const x of [half-.21,1.27]){
      const low=hall&&x<2?step+.25:0
      box(stone,s*x,(h+low)/2,.19,.4,h-low,.51)
      box(cap,s*x,h-.42,.28,.63,.34,.71)
    }
    for(let f=1;f<4;f++){
      const y=(f+.48)*step
      windowGroup(k,pane,u,y,0,w,2.42,6)
      for(let j=-2;j<=2;j++)box(stone,u+j*w/4,y-1.68,.091,.34,.24,.16)
    }
    if(!hall)windowGroup(k,pane,u,2.08,0,w,2.77,5,true)
    else windowGroup(k,pane,s*(half-.65),2.12,0,.51,2.47,1)
    box(frame,s*.47,h*.63,.058,.86,h*.69,.11)
    pane(s*.47,h*.63,.129,.72,h*.67)
  }
  for(const y of [step*2,step*3])box(stone,0,y,.26,2.92,.32,.61)
  box(stone,0,h*.635,.19,.17,h*.69,.32)
  if(!hall)windowGroup(k,pane,0,2.07,0,1.59,2.63,2)
}

function facades(k,b,h,glass,zone){
  const core=b.site===36,floors=core?7:4,storey=h/floors
  for(const ring of [b.ring,...b.holes])ring.forEach(([x,z],i)=>{
    const [a,d]=ring[(i+1)%ring.length],length=Math.hypot(a-x,d-z)
    const cx=(x+a)/2,cz=(z+d)/2,yaw=Math.atan2(z-d,x-a),pane=glass.face(cx,cz,yaw)
    const court=ring!==b.ring,entry=!court&&i===5&&!core,portal=court&&i===7
    const hall=!core&&!court&&i===10,corner=core&&i%2===1
    const wing=!core&&!court&&(i===0||hall),upper=core&&(i===0||i===4)
    const count=upper?8:Math.max(1,Math.round(length/4.12)),pitch=length/count
    k.local(cx,cz,1,1,1,()=>{
      const {box}=k
      // Keep the two edges of the cross passage and the academic hall threshold clear.
      const gap=entry?length/2:portal?3.55:hall?length/4:core&&i===0?4.34:0
      const split=(color,y,v,height,depth)=>{
        if(!gap)box(color,0,y,v,length+.04,height,depth)
        else if(gap<length/2)for(const s of sides)box(color,s*(length/2+gap)/2,y,v,length/2-gap,height,depth)
      }
      split(granite,.32,.09,.64,.26)
      for(let f=1;f<floors;f++){
        if(entry||corner||upper&&f===6)continue
        if(f===1&&(portal||hall))split(stone,storey,.1,.21,.33)
        else box(stone,0,f*storey,.12,length+.045,.19,.37)
      }
      box(stone,0,h-.31,.17,length+.12,.25,.5)
      box(core?stone:wood,0,h+.18,.27,length+.22,.51,.72)
      if(core)box(cap,0,h+.56,.18,length+.31,.22,.67)
      if(entry||length<2.7)return
      if(wing)return wingFront(k,pane,length,h,hall)
      if(corner){
        tallLight(k,pane,Math.min(length-.95,2.84),h-11.93,h-1.44)
        for(const s of sides)box(stone,s*(length/2-.18),h-6.37,.17,.36,12.48,.44)
      }
      for(let j=0;j<=count;j++){
        const x=j*pitch-length/2
        const base=Math.abs(x)<gap?(portal?6.6:storey+.1):0
        if(!corner&&(j===0||j===count||j%2===0)){
          const bright=upper||j===0||j===count
          const top=upper?h-8.1:h
          box(bright?stone:red,x,(top+base)/2,.16,bright?.36:.28,top-base,.43)
          if(!upper)box(cap,x,h-.45,.24,.59,.26,.57)
        }
        if(j===count||length<3)continue
        const mid=x+pitch/2
        for(let f=0;f<floors;f++){
          if(corner&&f>=4||upper&&f>=5)continue
          if(gap&&Math.abs(mid)<gap+pitch/2-.02&&f<(portal?2:1))continue
          if(f===1&&((court&&i===3)||(core&&i===4))&&Math.abs(mid)<4.28+pitch/2)continue
          const width=pitch*(court?.81:.74)
          windowGroup(k,pane,mid,(f+.51)*storey,0,width,storey*.58,width>3.5?5:4)
        }
      }
      if(upper){
        // The top register reads as four broad brick fields between pale uprights.
        for(let j=-2;j<=2;j++){
          const u=j*length/4
          box(stone,u,h-4.1,.33,.56,8.34,.53)
          box(cap,u,h-.47,.44,.87,.48,.56)
          if(j===2)continue
          const centre=u+length/8
          const central=j===-1||j===0
          windowGroup(k,pane,centre+(central?-1.15:1.09)*Math.sign(centre),h-3.52,0,length*(central?.126:.049),2.32,central?4:2)
          for(let n=-2;n<=2;n++)box(stone,centre+n*length/24,h-5.62,.12,.62,.38,.24)
        }
        for(const y of [1.09,1.65,5.18,6.12,7.79])box(stone,0,h-y,.16,length,.155,.47)
      }
    },yaw,zone)
  })
}

let tile
function roofTile(){
  if(tile)return tile
  const map=paint(256,256,c=>{
    for(let i=0;i<256;i+=32){
      const rib=c.createLinearGradient(i,0,i+32,0)
      for(const [j,col] of ['#242639','#424861','#657087','#373c52','#252a3a','#282c3f'].entries())rib.addColorStop(j/5,col)
      c.fillStyle=rib;c.fillRect(i,0,32,256)
    }
    for(let j=0;j<256;j+=64){
      c.fillStyle='#15182388';c.fillRect(0,j,256,3)
      c.fillStyle='#c6c6ce66';c.fillRect(0,j+3,256,1)
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  tile=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.024,roughness:.73,side:T.DoubleSide})
  return tile
}

// The tile runs follow the fall of each face. The hips, fascia and ridge use
// the same profile as the surface, including on the long north/south wings.
function hipRoof(k,x,y,z,w,d,h,ridgeLength=Math.abs(w-d),sweep=.17){
  const a=w/2,b=d/2,r=ridgeLength/2,verts=[],uv=[],ix=[]
  const corners=[[-a,b],[a,b],[a,-b],[-a,-b]]
  const peaks=corners.map(([u,v])=>w>=d?[Math.sign(u)*r,0]:[0,Math.sign(v)*r])
  const mix=(a,b,t)=>a+(b-a)*t,rows=7
  for(let i=0;i<4;i++){
    const next=(i+1)%4,start=verts.length/3,n=i%2?12:20
    function point(t,v){
      const coord=j=>mix(mix(corners[i][j],corners[next][j],t),mix(peaks[i][j],peaks[next][j],t),v)
      const upturn=sweep*Math.pow(Math.abs(2*t-1),5)*(1-v)**2
      return [x+coord(0),y+h*(v*(.61+.39*v)+upturn),z+coord(1)]
    }
    for(let j=0;j<=rows;j++)for(let q=0;q<=n;q++){
      const p=point(q/n,j/rows),index=start+j*(n+1)+q
      verts.push(...p);uv.push((i%2?p[2]:p[0])/1.77,j/rows*Math.hypot(Math.min(a,b),h)/1.77)
      if(q===n||j===rows)continue
      ix.push(index,index+1,index+n+1)
      if(j!==rows-1||peaks[i][0]!==peaks[next][0]||peaks[i][1]!==peaks[next][1])ix.push(index+1,index+n+2,index+n+1)
    }
    for(let q=0;q<n;q++){
      const p=point(q/n,0),end=point((q+1)/n,0)
      k.beam(slate,p,end,.17,true)
      p[1]-=.17;end[1]-=.17;k.beam(0x873f32,p,end,.14,true)
    }
    for(let j=0;j<rows;j++)k.beam(slate,point(0,j/rows),point(0,(j+1)/rows),.135)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
  k.mesh(g,roofTile(),0,0,0).name='Library tiled slopes'
  k.box(wood,x,y-.16,z,w-.37,.26,d-.37)
  if(r){
    k.box(slate,x,y+h+.085,z,w>=d?2*r+.28:.34,.31,w>=d?.34:2*r+.28)
    for(const s of sides)k.cyl(slate,x+(w>=d?r*s:0),y+h+.22,z+(w>=d?0:r*s),.16,.42)
  }else k.cyl(slate,x,y+h+.15,z,.16,.48)
}

function gable(k,x,y){
  const face=new T.Shape()
  face.moveTo(-5.62,0);face.lineTo(0,3.43);face.lineTo(5.62,0);face.closePath()
  k.mesh(new T.ExtrudeGeometry(face,{depth:7.2,bevelEnabled:false}),new T.MeshLambertMaterial({color:stone}),x,y,-6.83)
  for(const s of sides){
    const eave=[x+s*5.91,y+.04,.55],peak=[x,y+3.68,.55]
    k.box(wood,x+s*.62,y+.81,.405,.96,1.39,.13)
    k.box(0x49413e,x+s*.62,y+.78,.497,.65,1.14,.06)
    k.beam(slate,eave,peak,.32,true)
    eave[1]-=.26;peak[1]-=.26;k.beam(wood,eave,peak,.17,true)
    const g=new T.PlaneGeometry(Math.hypot(5.91,3.64),7.86)
    g.rotateX(-pi/2);g.rotateZ(-s*Math.atan2(3.64,5.91))
    const uv=g.attributes.uv
    for(let j=0;j<4;j++)uv.setXY(j,uv.getY(j)*4.43,uv.getX(j)*3.92)
    k.mesh(g,roofTile(),x+s*2.955,y+1.86,-3.33)
  }
  k.box(slate,x,y+3.72,-3.32,.3,.26,7.98)
  k.box(wood,x,y+.07,.44,11.73,.24,.35)
}

function brickwork(k,geo,x,y,z){
  const {position,normal,uv}=geo.attributes
  for(let i=0;i<position.count;i++){
    const u=Math.abs(normal.getX(i))>.7?position.getZ(i):position.getX(i)
    uv.setXY(i,u/4.12,position.getY(i)/4.12)
  }
  return k.mesh(geo,libraryMasonry(),x,y,z)
}

function nameBoard(k,z){
  const map=paint(768,184,(c,w,h)=>{
    c.fillStyle='#392833';c.fillRect(0,0,w,h)
    c.strokeStyle='#644338';c.lineWidth=6;c.strokeRect(6,6,w-12,h-12)
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f3cc76'
    c.font='bold 133px STKaiti,KaiTi,DFKai-SB,serif'
    Array.from('图书馆').forEach((ch,i)=>c.fillText(ch,w*(.22+.28*i),h*.535))
  })
  k.box(0x2d2229,0,13.54,z,4.36,1.17,.23)
  k.mesh(new T.PlaneGeometry(4.21,1.09),new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x555555}),0,13.54,z+.12,false).name='Library inscription'
}

function fanlight(k,x,base,spring,z,r,glass){
  // Only the transom is glazed here. The two doors are against the back wall
  // and the passage between them must remain open below the transom.
  const metal=0x733c3b
  const fan=new T.Shape()
  fan.moveTo(-r,base);fan.lineTo(-r,spring);fan.absarc(0,spring,r,pi,0,true)
  fan.lineTo(r,base);fan.closePath()
  const g=new T.ShapeGeometry(fan,28),{position,uv}=g.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+position.getX(i)/(2*r),(position.getY(i)-base)/(spring+r-base))
  k.mesh(g,glass,x,0,z,false).name='Library fanlight'
  for(let i=-2;i<=2;i++){
    const u=i*r/2.5,top=spring+Math.sqrt(r*r-u*u)
    k.box(metal,x+u,(top+base)/2,z+.065,.077,top-base,.13)
  }
  for(const y of [base,base+1.12,spring-.32,spring+.79,spring+2.01]){
    const u=Math.sqrt(r*r-Math.max(0,y-spring)**2)
    k.box(metal,x,y,z+.067,2*u,y===base?.18:.072,.15)
  }
  for(const s of sides){
    k.box(metal,x+s*(r-.075),(spring+base)/2,z+.061,.11,spring-base,.16)
    k.box(metal,x+s*r*.4,base+.56,z+.139,.105,1.12,.092)
  }
  k.box(0x522d2a,x,base-.09,z+.04,r*2,.08,.25)
  const centre=x-Math.sign(x)*r*.38
  k.mesh(new T.TorusGeometry(1.12,.055,6,44),new T.MeshLambertMaterial({color:metal}),centre,spring+.14,z+.18)
  for(const s of sides)k.box(metal,centre+s*.44,spring-.6,z+.17,.052,.56,.08)
}

function arcade(k,t,pane){
  const {box,wall}=k,{canopy,front,outer,pitch,radius:r,piers}=libraryArcade
  const spring=8.94,face=front+.92,top=14.34
  // 720yun 05 b looks at the three arches. The round hall is on the opposite face.
  const reflection=paint(384,384,(c,w,h)=>{
    const glass=c.createLinearGradient(0,0,0,h)
    for(const [p,col] of [[0,'#302b29'],[.37,'#514944'],[.69,'#7c8b8c'],[1,'#57686b']])glass.addColorStop(p,col)
    c.fillStyle=glass;c.fillRect(0,0,w,h)
    reflectedTrees(c,0,h*.52,w,h*.48,1,.4)
  })
  const glass=new T.MeshStandardMaterial({map:reflection,roughness:.24,side:T.DoubleSide})
  const profile=new T.Shape()
  profile.moveTo(-outer,top);profile.lineTo(-outer,t.h)
  for(const x of [-pitch,0,pitch]){
    profile.lineTo(x-r,t.h);profile.lineTo(x-r,spring)
    profile.absarc(x,spring,r,pi,0,true);profile.lineTo(x+r,t.h)
  }
  profile.lineTo(outer,t.h);profile.lineTo(outer,top);profile.closePath()
  brickwork(k,new T.ExtrudeGeometry(profile,{depth:1.84,bevelEnabled:false,curveSegments:32}),0,0,front-.92).name='Library arcade'
  // Use the actual solid intervals between the three apertures at floor level.
  for(const [a,b] of piers)wall((a+b)/2,front,b-a,1.88,12.36)
  for(const x of [-outer,-outer/3,outer/3,outer]){
    wall(x,front-8.29,2.14,2.11,12.36)
    box(stone,x,(top+t.h)/2,front-8.29,1.82,top-t.h,1.85)
    box(granite,x,t.h+.31,front-8.29,2.14,.62,2.11)
    box(cap,x,top-.46,front-8.29,2.22,.67,2.21)
  }
  for(const x of [-pitch,0,pitch]){
    fanlight(k,x,t.h+2.36,spring,front-.74,r+.025,glass)
    halfRing(k,x,spring,front-.89,r-.025,.115,2.02,granite)
    halfRing(k,x,spring,face+.013,r+.08,.6,.235,stone)
    halfRing(k,x,spring,face+.02,r+.68,.128,.312,cap)
    // Recessed joints in the stone arch, with one wider crown block.
    for(let j=1;j<18;j++){
      const a=j*pi/18,c=Math.cos(a),s=Math.sin(a)
      box(j===9?cap:granite,x+(r+.38)*c,spring+(r+.38)*s,face+.249,.596,j===9?.29:.022,j===9?.12:.016,[0,0,a])
    }
    for(const s of sides){
      const u=x+s*(r+.37)
      box(stone,u,(t.h+spring)/2,face+.083,.74,spring-t.h,.25)
      box(granite,u,t.h+.3,face+.1,.91,.6,.39)
      box(cap,u,spring-.15,front,.99,.44,2.56)
      box(granite,u,spring-.44,front,.89,.13,2.39)
    }
  }
  for(const s of sides){
    const u=s*pitch/2
    box(stone,u,(spring+t.h)/2,face+.05,pitch-2*r-1.47,spring-t.h,.15)
    box(cap,u,spring-.19,front,3.88,.66,2.54)
    box(granite,u,spring-.59,front,3.63,.14,2.38)
    const inset=new T.Shape().moveTo(-.43,0).lineTo(.43,0).lineTo(.43,3.46)
    inset.absarc(0,3.46,.43,0,pi,false)
    brickwork(k,new T.ShapeGeometry(inset),u,t.h,face+.14)
    halfRing(k,u,t.h+3.46,face+.145,.43,.085,.088,cap)
    for(const side of sides){
      box(cap,u+side*.475,t.h+1.73,face+.19,.09,3.46,.09)
      box(granite,u+side*.76,t.h+2.19,face+.15,.074,4.38,.075)
    }
    // The two pale spandrel outlines sit on brick, with a short flat base.
    const band=new T.Shape()
    band.moveTo(-1.9,12.62);band.quadraticCurveTo(0,13.05,1.9,12.62)
    band.lineTo(.69,10.36);band.lineTo(-.69,10.36);band.closePath()
    const opening=new T.Path()
    opening.moveTo(-1.2,12.27);opening.lineTo(-.35,10.78);opening.lineTo(.35,10.78)
    opening.lineTo(1.2,12.27);opening.quadraticCurveTo(0,12.5,-1.2,12.27)
    band.holes.push(opening)
    k.mesh(new T.ExtrudeGeometry(band,{depth:.23,bevelEnabled:false}),new T.MeshLambertMaterial({color:stone}),u,0,face+.009)
    const mid=s*19.78
    brickwork(k,new T.BoxGeometry(6.53,14.64,9.13),mid,7.32,front-4.05)
    wall(mid,front-4.05,6.53,9.13,14.92)
    for(const edge of [-3.18,3.18]){
      box(stone,mid+edge,7.26,front+.57,.68,14.52,.92)
      box(cap,mid+edge,13.81,front+.66,1.08,.38,1.05)
      for(const side of sides)box(cap,mid+edge+side*.316,8.94,front+1.064,.092,9.01,.102)
      for(const [y,w] of [[13.46,.86],[14.04,.93],[14.33,.62]])box(cap,mid+edge,y,front+.93,w,.13,.74)
    }
    for(const y of [3.92,8.97])box(stone,mid,y,front+.62,6.51,.64,.55)
    for(const [y,h,n] of [[2.03,2.7,3],[6.45,3.05,5],[11.26,2.15,2]]){
      if(n!==2)windowGroup(k,pane,mid,y,front+.531,4.49,h,n,true)
      else{
        for(const side of sides){
          windowGroup(k,pane,mid+side*1.23,y,front+.531,1.71,1.44,2)
          box(stone,mid+side*2.58,y,front+.81,.19,2.66,.34)
          box(cap,mid,y+side*1.25,front+.81,5.31,.19,.36)
        }
        box(stone,mid,y,front+.81,.29,2.44,.34)
      }
    }
  }
  // 05 shows a narrow vertical tablet beside the centre opening. The lettering
  // is unresolved in the crop, so only the frame and recessed face are modelled.
  const tablet=r+.37
  box(cap,tablet,t.h+2.04,face+.235,.52,2.86,.06)
  for(const s of sides){
    box(granite,tablet+s*.28,t.h+2.04,face+.25,.05,2.96,.095)
    box(granite,tablet,t.h+2.04+s*1.455,face+.25,.51,.05,.095)
  }
  const centre=canopy.z-t.z
  box(stone,0,14.12,centre,46.93,.39,canopy.d+.84)
  box(granite,0,14.52,centre,47.49,.32,canopy.d+1.31)
  box(wood,0,14.92,centre,48.01,.51,canopy.d+1.88)
  nameBoard(k,face+.52)
  for(let i=-46;i<=46;i++)box(shadow,i*.51,15.21,face+.46,.17,.22,1.93)
  hipRoof(k,0,15.47,centre,50.52,canopy.d+4.28,2.61,37.5,.22)
}

// frontSteps supplies the walkable profile and solid planting strips. One mesh
// dresses the existing treads and risers without changing their collision height.
function librarySteps(k,t){
  const {steps,tread,rise,landing,length,w,h}=t
  const map=paint(1024,512,(c,W,H)=>{
    c.fillStyle='#777975';c.fillRect(0,0,W,H)
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const x=i*128,y=j*64,v=169+Math.round(8*Math.sin(j*7.3+i*3))
      c.fillStyle=`rgb(${v+6},${v+5},${v-2})`;c.fillRect(x+1,y,126,64)
      c.fillStyle='#4e494239';c.fillRect(x+1,y+46,126,18)
      c.fillStyle='#f7f4e4';c.fillRect(x+1,y+42,126,3)
      for(let n=0;n<9;n++){
        c.fillStyle='#41382622';c.fillRect(x+63+62*Math.sin(i*17+j*6+n*23),y+46,n%3+1,8+9*Math.cos(i+j+n))
      }
    }
    patina(c,'stone',11)
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  const pos=[],uv=[],indices=[]
  for(let j=0;j<steps;j++){
    const y=h-j*rise,z=landing+(j+1)*tread,v=(j%8)/8
    const strip=(y0,z0,y1,z1,a,b)=>{
      const start=pos.length/3
      for(const [dy,dz,q] of [[y0,z0,a],[y1,z1,b]])for(const s of sides){
        pos.push(s*w/2,dy,dz);uv.push(s*w/17.6,1-v-q/8)
      }
      indices.push(start,start+2,start+1,start+1,start+2,start+3)
    }
    strip(y+.003,z-tread,y+.003,z+.018,0,.69)
    strip(y-.036,z+.007,y-rise+.004,z+.007,.72,1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals()
  k.mesh(g,new T.MeshStandardMaterial({map,roughness:.84}),0,0,0,false).name='Library stair granite'

  const [inner,outer]=libraryArcade.beds
  const slope=Math.atan2(rise,tread),run=Math.hypot(length-landing,h),mid=(length+landing)/2
  for(const sign of sides){
    for(const [edge,half] of libraryArcade.beds){
      const x=sign*edge
      // The sides follow the rake continuously between the posts in frontSteps.
      for(const s of sides){
        const u=x+s*half
        k.box(0xbdbdb6,u,h/2+.47,mid,.268,1.05*Math.cos(slope),run,[slope,0,0])
        k.box(stone,u,h/2+1,mid,.285,.065,run,[slope,0,0])
      }
      for(let j=0;j<steps;j++){
        const z=landing+(j+.5)*tread,y=h-(j+.5)*rise
        for(const s of sides){
          const phase=j*2.43+s+sign*.4
          k.blob([0x829c29,0x9aaf33,0x769425,0xa7b838][(j+s+1)%4],x+s*half*.42,y+1.013+.047*Math.sin(phase),z,half*.59,.296,.456,[.08,.14*Math.cos(phase),.08])
        }
      }
      k.box(stone,x,.51,length+.03,half*2+.23,1.02,.21)
      k.box(granite,x,.32,length+.139,half*2+.23,.019,.011)
    }
    // Only the two outside cheeks carry a continuous silver handrail.
    const rail=sign*(outer[0]-outer[1]-.31)
    k.beam(0xe1e4e2,[rail,h+.86,landing],[rail,.86,length],.041)
    for(const [z,y] of [[landing,h+.86],[length,.86]])k.beam(0xe1e4e2,[rail,y,z],[rail+sign*.16,y,z],.041)
    for(let j=1;j<steps;j+=4){
      const z=landing+j*tread,y=h-j*rise+.86
      k.beam(0xa9b1b2,[rail,y,z],[rail+sign*.18,y-.11,z],.023)
      k.cyl(0x858c8d,rail+sign*.17,y-.11,z,.067,.03,[0,0,pi/2])
    }
  }
  // The plaque on the right divider is legible as a shape only.
  k.box(0x947454,inner[0],.726,length+.148,1.07,.71,.04)
  k.box(0x69392d,inner[0],.726,length+.175,1.01,.65,.023)
  for(const s of sides)for(const t of sides)k.cyl(0xcaaa75,inner[0]+s*.453,.726+t*.271,length+.19,.019,.014,[pi/2,0,0])
}

function doors(k,pane,x,y,z,span){
  const pitch=span/6
  windowGroup(k,pane,x,y+2.1,z,span,4.2,6,true)
  for(let j=0;j<6;j++){
    const u=x+(j-2.5)*pitch
    k.box(frame,u,y+.17,z+.14,pitch,.27,.12)
    k.cyl(0xcfb995,u+(j%2?-1:1)*pitch*.37,y+1.24,z+.21,.025,.75)
  }
}

function passage(k,t,pane){
  const {box,wall}=k
  for(const s of sides){
    box(0xbbb4a4,s*3.34,3.25,-8.51,.26,6.5,17.26);wall(s*3.34,-8.51,.26,17.26,6.5)
    doors(k,pane,s*8.16,t.h,.24,8.48)
    windowGroup(k,pane,s*14.81,6.17,.01,3.26,3.48,3,true)
    for(let j=0;j<6;j++){
      const z=-j*3.26-.37
      box(wood,s*3.12,3.31,z,.24,6.58,.35)
      if(s===1)box(red,0,6.16,z,6.6,.4,.36)
    }
    box(stone,s*3.54,9.18,.22,.5,10.67,.51)
  }
  box(stone,0,6.51,-8.51,6.8,.32,17.24)
  box(granite,0,t.h-.096,-2,6.62,.19,4.04)
  box(granite,0,t.h/2-.094,-10.5,6.62,.19,Math.hypot(13,t.h),[-Math.atan(t.h/13),0,0])
  windowGroup(k,pane,0,7.53,.03,6.35,1.48,6)
  for(let j=-2;j<=2;j++)windowGroup(k,pane,j*6.76,11.22,0,5.84,5.09,6)
  box(wood,0,14.21,1.63,34.6,.43,4.13)
  for(let i=-2;i<=2;i++)box(shadow,i*6.76,13.86,6.13,.31,.29,11.93)
}

function gallery(k,t,glass,zone){
  const {x,z,w,d}=bounds(libraryGallery)
  k.local(x,z,1,1,1,()=>{
    k.box(stone,0,4.43,0,w,.46,d+.5)
    k.box(red,0,6.43,0,w-.58,3.61,d+.3)
    hipRoof(k,0,8.56,0,w+1.65,d+1.27,1.8,2.87)
  },t.yaw,zone)
  for(const s of sides){
    const yaw=t.yaw+s*pi/2,pane=glass.face(x,z,yaw)
    k.local(x,z,1,1,1,()=>{
      for(let j=-2;j<=2;j++){
        k.box(stone,j*d/4,6.42,w/2-.13,.26,3.86,.37)
        if(j<2)windowGroup(k,pane,(j+.5)*d/4,6.49,w/2-.28,d/4-.46,2.59,2)
      }
    },yaw,zone)
  }
}

export function libraryBuilding(k,b,h){
  const t=terraces[1],core=b.site===36,zone=core?'Library_Center':'Library_Wings'
  const glass=glazing(k,zone)
  facades(k,b,h,glass,zone)
  if(core){
    const {x,z,w,d}=b.box,pane=glass.face(x,z,t.yaw)
    k.local(x,z,1,1,1,()=>{
      // Low parapet, inset skirt and a smaller crown visible above the court.
      hipRoof(k,0,h+1.08,0,w*.76,d*.89,3.25,13.54,.23)
      k.box(shadow,0,h+3.43,0,17.1,1.77,8.13)
      hipRoof(k,0,h+4.39,0,20.72,11.66,3.98,1.21,.19)
      doors(k,pane,0,0,d/2+.39,8)
      k.box(wood,0,4.49,d/2+1,11,.44,2.94)
      k.sign('图书馆',0,3.78,d/2+2.49,4.16,.86)
      k.wall(0,d/2+.54,8,.16,4.1)
    },t.yaw,zone)
  }else{
    const pane=glass.face(t.x,t.z,t.yaw)
    k.local(t.x,t.z,1,1,1,()=>{
      for(const s of sides){
        const x=s*43.55
        hipRoof(k,x,h+.78,-17.16,19.49,36.6,3.65,18.05)
        gable(k,x,h+.87)
        hipRoof(k,s*27.29,h+.66,-12.54,19.14,11.48,2.28)
        hipRoof(k,s*41.01,h+.62,-42.74,9.53,18.68,1.91)
      }
      hipRoof(k,0,h+.69,-59.88,98.69,19.14,3.61,80.54)
      hipRoof(k,0,h+.63,-8.44,43.56,19.47,3.12,26.88)
      passage(k,t,pane)
      arcade(k,t,pane)
      librarySteps(k,t)
    },t.yaw,zone)
    gallery(k,t,glass,zone)
  }
  glass.finish()
}
