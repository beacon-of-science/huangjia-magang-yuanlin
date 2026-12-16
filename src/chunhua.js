import * as T from 'three'
import {paint} from './draw.js'
import {footprints,bounds,segmentDistance,insideBlock} from './layout.js'

const brick=0xa84c36,red=0xbe593b,wood=0x603129,slate=0x303e57
const stone=0xe1d7c2,base=0xa69f94,glass=0x364e57
const links=footprints.filter(b=>[1347352447,1347352449,1347352452,1347352455].includes(b.id))
const galleryTop=7.96 // The raised walkway's coping reaches 7.89 m.
const nearLink=(x,z)=>links.some(b=>insideBlock(b,x,z)||b.ring.some((p,i,r)=>segmentDistance(x,z,p,r[(i+1)%r.length])<.55))
const sides=[-1,1]

// One prism closes the cheeks where each small gable meets the tiled slope.
const triangle=new T.Shape()
triangle.moveTo(-.5,0);triangle.lineTo(.5,0);triangle.lineTo(0,1);triangle.closePath()
const tympanum=new T.ExtrudeGeometry(triangle,{depth:1,bevelEnabled:false})

// The student photographs show slots open down to the slab, with a solid brick coping.
const rail=new T.Shape()
rail.moveTo(-.5,1);rail.lineTo(-.5,0)
for(let j=0;j<10;j++){
  const u=j/10-.5
  rail.lineTo(u+.03,0);rail.lineTo(u+.03,.78);rail.lineTo(u+.07,.78);rail.lineTo(u+.07,0)
}
rail.lineTo(.5,0);rail.lineTo(.5,1);rail.closePath()
const screen=new T.ExtrudeGeometry(rail,{depth:.21,bevelEnabled:false})

// Draw the project footprints, since the published example directory is for Qiushi.
const wings=[2,5,16,17,18,33].map(id=>footprints.find(b=>b.site===id))
const guideBounds=bounds(wings.flatMap(b=>b.ring))
const planPoint=([x,z])=>[256-(x-guideBounds.x)*2.33,187-(z-guideBounds.z)*2.33]
const panel=new T.PlaneGeometry(1.12,.7)
let guideMaterial
function directory(k,site){
  if(!guideMaterial){
    const map=paint(512,320,(ctx,w,h)=>{
      ctx.fillStyle='#f0ebdb';ctx.fillRect(0,0,w,h)
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillStyle='#803e34';ctx.font='bold 32px sans-serif';ctx.fillText('春华堂楼栋示意图',256,28)
      for(const b of [...links,...wings]){
        ctx.beginPath()
        b.ring.forEach((p,i)=>i?ctx.lineTo(...planPoint(p)):ctx.moveTo(...planPoint(p)))
        ctx.closePath();ctx.fillStyle=b.link?'#ac9482':'#794338';ctx.fill()
        if(b.link)continue
        ctx.fillStyle='#fff8e5';ctx.font='bold 23px sans-serif'
        ctx.fillText(b.site===33?'塔':String(wings.indexOf(b)+1),...planPoint([b.box.x,b.box.z]))
      }
    })
    guideMaterial=new T.MeshLambertMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.16})
  }
  k.box(wood,3.6,1.61,.91,1.2,.78,.085)
  k.mesh(panel,guideMaterial,3.6,1.61,.962,false).name='Chunhua_Plan_'+site.id
  const [u,v]=planPoint(site.point)
  k.box(0xffb833,3.6+(u-256)*1.12/512,1.61+(160-v)*.7/320,.97,.035,.035,.012)
}

function gable(k,x,y,z,width,rise,run,white=false){
  const knee=rise*.39,top=y+rise,half=width/2
  k.box(stone,x,y+knee/2,z-run/2,width,knee,run)
  k.instance(tympanum,stone,x,y+knee,z-run,width,rise-knee,run)
  const slope=Math.atan2(rise-knee,half),length=Math.hypot(half,rise-knee)
  for(const s of sides){
    const angle=[0,0,-s*slope],u=x+s*half/2
    k.box(slate,u,(top+y+knee)/2+.09,z-run/2+.2,length+.46,.19,run+.52,angle)
    k.box(red,u,(top+y+knee)/2-.04,z+.34,length+.26,.15,.21,angle)
    k.box(wood,u,(top+y+knee)/2+.025,z+.46,length+.46,.1,.075,angle)
  }
  k.box(slate,x,top+.17,z-run/2+.25,.24,.2,run+.65)
  if(!white){
    k.box(wood,x,y+knee*.88,z+.055,width*.77,knee*1.12,.14)
    for(let i=-1;i<=1;i++){
      k.box(glass,x+i*width*.24,y+knee*.86,z+.135,width*.195,knee*(i?.82:1.06),.08)
    }
  }
  k.box(wood,x,y+knee*.39,z+.09,width+.04,.16,.23)
  for(const s of sides)k.box(red,x+s*(half-.11),y+knee*.5,z+.065,.22,knee,.16)
}

// Tall, round-headed lights and two blind arches share the same spring line.
const arch=new T.Shape()
arch.absarc(0,0,1.105,0,Math.PI,false)
arch.absarc(0,0,1,Math.PI,0,true);arch.closePath()
const surround=new T.ExtrudeGeometry(arch,{depth:.11,curveSegments:10,bevelEnabled:false})
const fanlight=new T.CircleGeometry(1,20,0,Math.PI)

let brickMaterial
function masonry(k,width,low,high,z){
  if(!brickMaterial){
    const map=paint(256,256,(ctx,w,h)=>{
      ctx.fillStyle='#ce8463';ctx.fillRect(0,0,w,h)
      const bond=['#aa4c35','#ad5038','#b15139','#a94c36','#b45339']
      for(let j=0;j<16;j++)for(let i=-1;i<4;i++){
        ctx.fillStyle=bond[(i+1+j*3+j*i+20)%bond.length]
        ctx.fillRect(i*64+(j%2)*32,j*16,63,15)
      }
    })
    map.wrapS=map.wrapT=T.RepeatWrapping
    brickMaterial=new T.MeshLambertMaterial({map})
  }
  const face=new T.PlaneGeometry(width,high-low),uv=face.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width/1.16,uv.getY(i)*(high-low)/1.16)
  k.mesh(face,brickMaterial,0,(low+high)/2,z,false).name='Chunhua_Brickwork'
}

function endWall(k,width,z,h,step,tower,linked){
  const {box}=k,low=linked?galleryTop:step,band=tower?h-.53:h-step*.86
  const r=width*(tower?.078:.068),spring=band-r-.78
  if(spring<=low)return
  const span=spring-low,mid=low+span/2
  box(brick,0,(low+h)/2,z-.42,width+.06,h-low,1.08)
  masonry(k,width,low,h,z+.14)
  for(const x of [-width*.327,0,width*.327]){
    const open=x===0
    k.instance(surround,stone,x,spring,z+.195,r,r,1)
    for(const s of sides)box(stone,x+s*r*1.0525,mid,z+.25,r*.105,span,.11)
    if(open){
      box(glass,x,mid,z+.16,2*r,span,.1)
      k.instance(fanlight,glass,x,spring,z+.213,r,r,1)
      for(const s of sides){
        box(wood,x+s*r*.36,mid+r*.46,z+.23,.085,span+r*.92,.086)
        box(red,x+s*(r+.46),mid+r*.61,z+.295,.35,span+r*1.22,.43)
      }
      for(let y=step*Math.ceil((low+.3)/step);y<spring-.5;y+=step){
        box(wood,x,y,z+.24,2*r,.34,.16)
        box(stone,x,y-.18,z+.33,2*r+.22,.11,.27)
      }
    }
    for(const dy of [0,.72])box(stone,x,spring-dy,z+.272,2*r+.15,.14,.16)
  }
  for(const s of sides){
    box(red,s*(width/2-.47),(low+band)/2,z+.22,.79,band-low,.63)
    box(stone,s*(width/2-.47),band-.32,z+.26,1.06,.22,.85)
  }
  box(stone,0,band,z+.23,width+.65,.23,.79)
  box(wood,0,band-.19,z+.27,width+.38,.13,.55)
  if(!tower){
    for(let i=-3;i<=3;i++)box(stone,i*width*.143,band+.65,z+.21,.21,1.15,.22)
    box(stone,0,band+1.21,z+.22,width+.48,.16,.62)
    box(stone,0,h-.25,z+.33,width+.72,.32,1.37)
  }
}

function entrance(k,site,step,zone){
  k.local(...site.point,1,1,1,()=>{
    const {box}=k,span=6.2,lintel=step*.82
    // Keep the recess against the shell, leaving the approach clear up to the threshold.
    box(0x201f21,0,lintel/2,.055,span,lintel,.11)
    for(const s of sides){
      const x=s*3.6
      box(stone,x,step/2,.39,1.15,step,.84)
      box(base,x,.34,.43,1.26,.68,.93)
      box(stone,x,lintel-.05,.46,1.3,.18,1.05)
      box(wood,s*3,lintel/2,.19,.16,lintel,.26)
      box(glass,s*2.23,lintel*.39,.15,1.31,lintel*.74,.088)
      box(wood,s*1.5,lintel*.4,.21,.11,lintel*.8,.23)
      box(0x284044,s*1.28,lintel*.38,.16,.33,lintel*.74,.08)
      k.cyl(0xc6ad77,s*1.15,1.08,.25,.024,.64)
    }
    box(wood,0,lintel*.79,.21,span,.11,.24)
    for(let i=-2;i<=2;i++)box(glass,i*1.19,lintel*.894,.16,1.12,lintel*.16,.11)
    if(site.id!==33)directory(k,site)
    box(wood,0,lintel+.24,.72,8.44,.54,1.54)
    box(stone,0,step+.03,.79,8.53,.2,1.74)
    box(slate,0,step+.18,.85,8.7,.12,1.9)
    k.sign(site.name,0,lintel+.29,1.53,3.84,.64)
  },site.yaw,zone)
}

function walls(k,b,site,h,zone,tower){
  const step=h/b.levels,c=Math.cos(site.yaw),s=Math.sin(site.yaw)
  const [px,pz]=site.point
  for(const [i,a] of b.ring.entries()){
    const end=b.ring[(i+1)%b.ring.length],dx=end[0]-a[0],dz=end[1]-a[1]
    const length=Math.hypot(dx,dz),x=a[0]+dx/2,z=a[1]+dz/2
    if(length<.01)continue
    const sign=(z-b.box.z)*dx-(x-b.box.x)*dz>0?1:-1
    const ux=sign*dx/length,uz=sign*dz/length
    const front=ux*c+uz*s>.9,along=Math.abs(ux*c+uz*s)>.9
    const door=(px-x)*ux+(pz-z)*uz
    // The tower's rear gallery covers only part of a mapped edge, including its midpoint.
    const joint=nearLink(x-.15*uz,z+.15*ux)||links.some(link=>link.ring.some((p,j,ring)=>{
      const q=ring[(j+1)%ring.length]
      return [a,end].every(([u,v])=>segmentDistance(u,v,p,q)<.06)
    }))
    const start=joint?Math.ceil((galleryTop+.25)/step):0
    const n=Math.max(1,Math.round(length/3.65)),pitch=length/n
    const gallery=front&&length>8
    // Trim the adjoining plinth and string courses too. Some gallery ends meet the wall obliquely.
    const inset=p=>nearLink(...p)?.42:0
    const minX=-length/2+inset(sign>0?a:end),maxX=length/2-inset(sign>0?end:a)
    k.local(x,z,1,1,1,()=>{
      const {box}=k
      function strip(color,u,y,v,w,dy,d){
        if(y-dy/2>=galleryTop)return box(color,u,y,v,w,dy,d)
        const l=Math.max(minX,u-w/2),r=Math.min(maxX,u+w/2)
        if(r>l)box(color,(l+r)/2,y,v,r-l,dy,d)
      }
      if(tower||!along){
        if(!joint){
          if(!front)strip(base,0,.34,.1,length,.68,.27)
          strip(stone,0,step-.12,.14,length,.17,.52)
        }
        return
      }
      box(wood,0,h+.23,.38,length+.06,.58,1.12)
      box(stone,0,h-.12,.64,length+.04,.21,1.61)
      box(stone,0,h+.42,.86,length+.08,.23,1.63)
      box(0xb2a698,0,h+.21,.93,length+.06,.15,.83)
      for(let f=Math.max(1,start);f<b.levels;f++){
        const y=f*step
        const top=f===b.levels-1
        strip(brick,0,y+.1,.23,length,top?.78:.58,.56)
        strip(stone,0,y+(top?.51:.4),.36,length,.115,.57)
        strip(wood,0,y-.22,.34,length,.12,.53)
        if(gallery&&top)box(stone,0,y-.34,.62,length,.16,1.34)
      }
      for(let j=0;j<n;j++){
        const u=(j+.5)*pitch-length/2,left=u-pitch/2
        const nearDoor=front&&Math.abs(u-door)<3.93+pitch/2
        const first=Math.max(start,nearDoor?1:0)
        if(!first){
          strip(base,u,.27,.105,pitch,.54,.26)
          strip(stone,u,.63,.125,pitch,.21,.32)
        }
        if(length>2.5)for(let f=first;f<b.levels;f++){
          const y=f*step
          if(gallery&&f===b.levels-1){
            k.instance(screen,brick,u,y-.27,1.04,pitch,.93,1)
            box(wood,u,y+.69,1.15,pitch,.09,.29)
          }else{
            if(f>0)strip(0x533936,u,y+.58,.18,pitch-.09,.24,.17)
            strip(stone,u,y+.204*step,.24,pitch*.85,.115,.44)
          }
          strip(wood,u,y+.68*step,.08,pitch*.79,.086,.19)
        }
        if(j%2)continue
        const clear=joint||nearLink(x+left*ux-.55*uz,z+left*uz+.55*ux)
        const bottom=clear?galleryTop:front&&Math.abs(left-door)<4.6?step:0
        if(bottom>=h)continue
        const foot=Math.max(bottom,step)
        if(!bottom){
          box(stone,left,step/2,.23,.69,step,.65)
          box(base,left,.4,.26,.85,.8,.81)
        }
        const top=gallery?h-step-.27:h
        if(top>foot)box(brick,left,(top+foot)/2,.42,.64,top-foot,.91)
        if(gallery)box(red,left,h-step/2-.12,1.04,.48,step+.24,.45)
        for(const [dy,w] of [[.34,1.05],[.55,.85]])box(red,left,h-dy,gallery?1.08:.34,w,.19,w)
      }
    },Math.atan2(uz,ux),zone)
  }
}

function crown(k,roof,w,d,h,step){
  const {box}=k,deck=h+.64,high=deck+step*1.38
  box(stone,0,deck-.17,0,w+2.52,.3,d+2.52)
  box(wood,0,deck-.44,0,w+2.26,.24,d+2.26)
  box(0x293e48,0,(deck+high)/2,0,w*.84,high-deck,d*.84)
  for(const s of sides){
    for(let j=-2;j<=2;j++){
      const x=j*w*.22,z=s*d*.44
      box(red,x,(deck+high)/2,z,.63,high-deck,.63)
      box(stone,x,deck+.31,z,.81,.62,.81)
      box(wood,x,high-.42,z,.98,.43,1.09)
      if(Math.abs(j)<2){
        box(red,s*w*.44,(deck+high)/2,j*d*.22,.63,high-deck,.63)
        box(wood,s*w*.44,high-.42,j*d*.22,1.09,.43,.98)
      }
    }
    for(const [y,depth,col] of [[deck+.12,.21,stone],[deck+1.4,.16,stone],[deck+1.55,.13,wood]]){
      box(col,0,y,s*(d/2+.91),w+2.1,depth,.31)
      box(col,s*(w/2+.91),y,0,.31,depth,d+1.65)
    }
    for(let j=-2;j<=2;j++){
      box(red,j*(w+1.82)/5,deck+.77,s*(d/2+.91),(w+1.82)/5-.28,1.15,.18)
      box(red,s*(w/2+.91),deck+.77,j*(d+1.82)/5,.18,1.15,(d+1.82)/5-.28)
      for(const t of sides){
        box(stone,(j+t*.47)*(w+1.82)/5,deck+.77,s*(d/2+.91),.125,1.15,.23)
        box(stone,s*(w/2+.91),deck+.77,(j+t*.47)*(d+1.82)/5,.23,1.15,.125)
      }
    }
    box(wood,0,high-.22,s*d*.44,w*.92,.44,.72)
    box(wood,s*w*.44,high-.22,0,.72,.44,d*.92)
    box(stone,0,high-.46,s*d*.44,w*.92,.13,.74)
    box(stone,s*w*.44,high-.46,0,.74,.13,d*.92)
    for(let j=-7;j<=7;j++)if(j%4){
      box(wood,j*w*.055,(deck+high)/2,s*d*.421,.086,high-deck,.12)
      box(wood,s*w*.421,(deck+high)/2,j*d*.055,.12,high-deck,.086)
    }
  }
  roof(0,high,0,w+4.58,d+4.58,Math.min(w,d)*.26,false,true)
  return high
}

export function chunhuaBuilding(k,b,site,h,roof){
  const zone='Chunhua_'+b.site,tower=site.id===33,step=h/b.levels
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw)
  const {x,z,w,d}=bounds(b.ring.map(([u,v])=>[u*c+v*s,v*c-u*s]))
  const cx=x*c-z*s,cz=x*s+z*c
  walls(k,b,site,h,zone,tower)
  entrance(k,site,step,zone)
  let eave=h+.73
  k.local(cx,cz,1,1,1,()=>{
    if(tower)eave=crown(k,roof,w,d,h,step)
    else roof(0,eave,0,w+1.86,d+3.58,d*.203,false,true)
  },site.yaw,zone)
  // Keep each end in one plane even where mapped gallery joints split its wall into short edges.
  for(let i=0;i<4;i++){
    const yaw=site.yaw+i*Math.PI/2,end=i%2===1
    const width=end?d:w,depth=end?w:d
    const sn=Math.sin(yaw),cs=Math.cos(yaw),z=depth/2
    const linked=links.some(link=>link.ring.some(([u,v])=>
      Math.abs((v-cz)*cs-(u-cx)*sn-z)<.94&&Math.abs((u-cx)*cs+(v-cz)*sn)<width/2-.2))
    k.local(cx,cz,1,1,1,()=>{
      if(end||tower)endWall(k,width,z,h,step,tower,linked)
      if(tower){
        if(!end)gable(k,0,eave+.12,z-.72,w*.56,d*.234,d*.43,true)
      }else if(end)gable(k,0,eave+.01,z-.47,d*.34,d*.132,d*.29)
      else for(const offset of sides)gable(k,offset*w*.233,eave+.01,z+.24,6.25,d*.122,d*.36)
    },yaw,zone)
  }
}
