import * as T from 'three'
import {paint} from '../../shared/utils/draw.js'
import {buildingPalette} from './building-palette.js'
import {patina,reflectedTrees} from '../../shared/materials/photo-surfaces.js'

const brick=0xa05a49,clay=0xb95e45,deep=0x663c35,stone=0xe0dbce,ash=0xaaa9a2
const metal=0x484448,glass=0x37515c,slate=0x303b50

// A bay repeats across a wall. Its light map spans eight bays so adjacent rooms can go dark.
function windows(rehab){
  const inset=rehab?52:24,top=rehab?75:62,bottom=rehab?378:402
  const panes=rehab?3:4,pitch=(512-2*inset)/panes
  const map=paint(512,512,c=>{
    c.fillStyle='#'+buildingPalette(rehab?23:40).wall.toString(16);c.fillRect(0,0,512,512)
    c.fillStyle='#e6c2a64a'
    for(let y=0;y<512;y+=12){
      c.fillRect(0,y,512,1)
      for(let x=y%24?0:20;x<512;x+=40)c.fillRect(x,y,1,12)
    }
    patina(c,'brick',6)
    c.fillStyle=rehab?'#302528':'#674440'
    c.fillRect(inset-12,top-12,536-inset*2,bottom-top+24)
    const sky=c.createLinearGradient(0,top,0,bottom)
    sky.addColorStop(0,rehab?'#17232a':'#445263')
    sky.addColorStop(.38,rehab?'#546d73':'#9daebc')
    sky.addColorStop(1,rehab?'#1f343d':'#435964')
    for(let i=0;i<panes;i++){
      const x=inset+pitch*i
      c.fillStyle=sky;c.fillRect(x+3,top,pitch-6,bottom-top)
      reflectedTrees(c,x+3,top,pitch-6,bottom-top,i,.32)
      c.fillStyle='#e4f4f7a0';c.fillRect(x+3,top,3,bottom-top)
    }
    c.fillStyle=rehab?'#392f2b':'#605454';c.fillRect(inset,top+84,512-inset*2,8)
    c.fillStyle=rehab?'#ad9983':'#e5e1db';c.fillRect(inset-15,bottom+10,542-inset*2,12)
    const shadow=c.createLinearGradient(0,0,0,135)
    shadow.addColorStop(0,'#1d1323ab');shadow.addColorStop(1,'#1d132300')
    c.fillStyle=shadow;c.fillRect(0,0,512,135)
  })
  const lights=paint(512,512,c=>{
    c.fillStyle='#000';c.fillRect(0,0,512,512)
    for(let i=0;i<8;i++)for(let j=0;j<8;j++)if((i*5+j*7+i*j)%13<5){
      c.fillStyle=(i+j)%3?'#efcf99':'#c0d9e7'
      for(let p=0;p<panes;p++)for(const [y,h] of [[top,84],[top+92,bottom-top-92]]){
        c.fillRect(i*64+(inset+p*pitch+3)/8,j*64+y/8,(pitch-6)/8,h/8)
      }
    }
  })
  for(const t of [map,lights])t.wrapS=t.wrapT=T.RepeatWrapping
  lights.repeat.set(.125,.125)
  const mat=new T.MeshStandardMaterial({map,roughness:.64,emissive:0xffffff,emissiveMap:lights,emissiveIntensity:0})
  mat.name='CampusWindows'
  return mat
}

function doors(k,span,height){
  const pitch=span/6
  k.box(metal,0,height/2,.52,span+.18,height,.21)
  for(let i=0;i<6;i++){
    const x=(i-2.5)*pitch
    k.box(i%2?glass:0x304651,x,1.36,.65,pitch-.09,2.58,.08)
    k.box(0x587582,x,(height+2.7)/2,.65,pitch-.09,height-2.79,.08)
    k.cyl(0xc5b8a1,x+(i%2?-1:1)*(pitch/2-.18),1.2,.756,.027,.65)
  }
}

function rehabGallery(k,len,n,step,levels,inside,door){
  const {box}=k,pitch=len/n,h=levels*step,depth=inside?.82:1.35
  // Solid end bays frame the darker galleries in the project plate. Their
  // width is estimated. The ground arcade and courtyard keep their clearances.
  const ends=inside?0:Math.min(2,Math.floor(n/4)),span=ends*pitch,open=len-2*span
  for(let i=0;i<=n;i++){
    const x=i*pitch-len/2
    if(door!==null&&Math.abs(x-door)<4.55)continue
    const wide=i%3===0||i===n,end=ends>0&&Math.min(i,n-i)<=ends
    const high=end?step:h
    box(wide?brick:deep,x,high/2,depth,wide?.53:.26,high,wide?.58:.31)
    if(end){
      const edge=i===0||i===n
      box(brick,x,(h+step)/2,1.04,edge?1.12:.74,h-step,1.57)
    }
    box(ash,x,.43,depth,wide?.71:.42,.86,wide?.72:.51)
    box(deep,x,h-.33,depth,wide?.97:.63,.32,.85)
    if(!inside)k.wall(x,depth,wide?.61:.36,wide?.64:.42,h)
  }
  for(let j=1;j<=levels;j++){
    const y=j*step
    box(deep,0,y-.17,depth-.15,len+.3,.36,.68)
    box(brick,0,y,depth/2,len+.32,.27,depth+.77)
    if(j===levels)break
    box(brick,0,y+.47,depth,open,.69,.22)
    box(0xc3b4a2,0,y+.86,depth,open+.07,.096,.33)
    box(metal,0,y+1.07,depth,open,.066,.073)
    for(let i=ends;i<n-ends;i++)box(metal,(i+.5)*pitch-len/2,y+.96,depth,.054,.22,.054)
    if(ends)for(const s of [-1,1]){
      const x=s*(len-span)/2
      box(brick,x,y+.23,1,span,1.31,1.45)
      box(stone,x,y+.94,1.12,span,.11,1.53)
    }
  }
  box(slate,0,h+.39,depth/2,len+.58,.25,depth+1.35)
}

function engineeringBays(k,len,n,step,levels,inside,door,link){
  const {box}=k,pitch=len/n,h=levels*step,depth=inside?.7:1.02
  const arcade=[]
  for(let i=0;i<=n;i++){
    const x=i*pitch-len/2,major=i%2===0
    const atDoor=door!==null&&Math.abs(x-door)<5
    const joint=link&&Math.abs(i-n/2)===1,centre=link&&i===n/2
    if(joint)box(brick,x,(h+step)/2,.78,.76,h-step,1.48)
    else if(centre)box(metal,x,(h+step)/2,.18,.16,h-step,.24)
    else if(major&&!inside){
      box(brick,x,(h+step)/2,.65,.62,h-step,1.12)
      box(deep,x,(h+step)/2,1.23,.32,h-step,.12)
    }else box(major?deep:clay,x,(h+step)/2,.53,major?.45:.21,h-step,major?.55:.32)
    if(!atDoor){
      box(stone,x,step/2,depth,major?.84:.49,step,major?.83:.55)
      box(ash,x,.32,depth,major?.97:.61,.64,major?.91:.64)
      if(!inside)k.wall(x,depth,major?.94:.57,major?.89:.6,step)
    }
    if(!inside){
      if(!centre){
        box(slate,x,h-.97,.68,.28,1.54,1.02)
        box(stone,x,h-.27,.96,.53,.26,1.23)
      }
      if(i<n&&!atDoor&&(door===null||Math.abs(x+pitch-door)>=5)){
        const left=x+(major?.38:.22),right=x+pitch-(major?.22:.38),spring=step-.98
        const arch=new T.Shape()
        arch.moveTo(left,step);arch.lineTo(left,spring)
        arch.absellipse((left+right)/2,spring,(right-left)/2,.61,Math.PI,0,true)
        arch.lineTo(right,step);arch.closePath();arcade.push(arch)
      }
    }
  }
  if(arcade.length){
    const arches=new T.ExtrudeGeometry(arcade,{depth:.39,bevelEnabled:false,curveSegments:5})
    k.mesh(arches,new T.MeshStandardMaterial({color:stone}),0,0,depth-.18).name='BME_Ground_Arcade'
  }
  box(stone,0,step-.04,depth/2,len+.24,.54,depth+1.08)
  // Stop the A/B cornices at the two-bay link on each long elevation.
  const width=len/2-pitch,offset=(len/2+pitch)/2
  for(const [x,w] of link?[[-offset,width],[offset,width]]:[[0,len]]){
    for(let j=2;j<levels;j++){
      const top=j===levels-1
      box(top?stone:clay,x,j*step,.46,w+.16,top?.39:.32,top?1.61:.84)
      box(top?slate:deep,x,j*step-.2,.62,w+.16,.091,top?1.26:.61)
    }
    box(ash,x,h-.06,.53,w+.42,.28,1.92)
    box(stone,x,h+.24,.6,w+.56,.36,2.19)
    box(slate,x,h+.51,.56,w+.75,.18,2.43)
  }
  if(link){
    for(let j=2;j<=levels;j++)box(metal,0,j*step,.24,2*pitch,.36,.48)
    box(ash,0,h+.31,.21,2*pitch,.27,.59)
  }
}

// Face the exterior away from the shell and each court towards its own centre.
function walls(k,b,site,h,zone,rehab){
  const mat=windows(rehab),step=h/b.levels
  for(const [index,ring] of [b.ring,...b.holes].entries()){
    const inside=index>0
    const centre=inside?{
      x:ring.reduce((v,p)=>v+p[0],0)/ring.length,
      z:ring.reduce((v,p)=>v+p[1],0)/ring.length
    }:b.box
    ring.forEach(([x,z],i)=>{
      const [u,v]=ring[(i+1)%ring.length],cx=(u+x)/2,cz=(v+z)/2
      const len=Math.hypot(u-x,v-z)
      let yaw=Math.atan2(v-z,u-x)
      const outward=(cz-centre.z)*Math.cos(yaw)-(cx-centre.x)*Math.sin(yaw)>0
      if(outward===inside)yaw+=Math.PI
      const dx=site.point[0]-cx,dz=site.point[1]-cz
      const door=!inside&&Math.cos(yaw-site.yaw)>.99&&Math.abs(dz*Math.cos(yaw)-dx*Math.sin(yaw))<.06?dx*Math.cos(yaw)+dz*Math.sin(yaw):null
      const n=Math.max(1,rehab?Math.round(len/3.8):2*Math.round(len/7.5))
      const link=!rehab&&!inside&&b.holes.length===2&&len>70&&door===null
      k.local(cx,cz,1,1,1,()=>{
        // Fold the strip behind the jambs without shifting the window or light maps.
        const cuts=link?[0,n/2-1.05,n/2-1,n/2+1,n/2+1.05,n]:[0,n]
        const face=new T.PlaneGeometry(len,h,cuts.length-1)
        const {uv,position}=face.attributes
        for(let j=0;j<uv.count;j++){
          const u=cuts[j%cuts.length]
          position.setX(j,(u/n-.5)*len)
          if(link&&Math.abs(u-n/2)<=1)position.setZ(j,-.3)
          uv.setXY(j,u,uv.getY(j)*b.levels)
        }
        if(link)face.computeVertexNormals()
        k.mesh(face,mat,0,h/2,.36).name=`${zone}_${inside?'Court'+index:'Facade'}_${i}`
        k.box(ash,0,.25,.31,len,.5,.38)
        if(rehab)rehabGallery(k,len,n,step,b.levels,inside,door)
        else engineeringBays(k,len,n,step,b.levels,inside,door,link)
      },yaw,zone)
    })
  }
}

// Use the court's own bounds. The rehab courtyard is offset from the centre of its shell.
function roofWings(k,b,yaw,h,zone,roof,rehab){
  const {x,z}=b.box,c=Math.cos(yaw),s=Math.sin(yaw)
  function limits(ring){
    const us=ring.map(([a,d])=>(a-x)*c+(d-z)*s),vs=ring.map(([a,d])=>(d-z)*c-(a-x)*s)
    return {left:Math.min(...us),right:Math.max(...us),back:Math.min(...vs),front:Math.max(...vs)}
  }
  const outer=limits(b.ring),courts=b.holes.map(limits).sort((a,b)=>a.back-b.back)
  const south=courts[0],north=courts.at(-1)
  // The long ridge of the supplied hip runs along local X. Rotate each return separately.
  function wing(left,right,back,front,across,rise,lift){
    const u=(left+right)/2,v=(back+front)/2,w=right-left,d=front-back
    k.local(x+u*c-v*s,z+v*c+u*s,1,1,1,()=>{
      const width=across?w:d,depth=across?d:w
      k.box(slate,0,h+.53+lift/2,0,width-.28,lift+.14,depth-.28)
      roof(0,h+.74+lift,0,width,depth,rise,false,true)
    },yaw+(across?0:Math.PI/2),zone)
  }
  const end=rehab?2:1.78,mainRise=rehab?3.37:3.15
  wing(outer.left-end,outer.right+end,north.front,outer.front+end,true,mainRise,.19)
  wing(outer.left-end,outer.right+end,outer.back-end,south.back,true,mainRise,.19)
  if(courts.length===2){
    // A is south of B. Only span the strip of solid roof between their courtyards.
    const middle=(south.front+north.back)/2,link=Math.min(3,(north.back-south.front)/4)
    for(const court of courts){
      const back=court===south?court.back-4:middle+link,front=court===south?middle-link:court.front+4
      wing(outer.left-end,court.left,back,front,false,2.52,.08)
      wing(court.right,outer.right+end,back,front,false,2.52,.08)
      const from=court===south?court.front:middle+link,to=court===south?middle-link:court.back
      wing(outer.left-end,outer.right+end,from,to,true,2.1,.16)
    }
    wing(outer.left,outer.right,middle-link,middle+link,true,1.04,.01)
    return
  }
  const court=south
  for(const [left,right] of [[outer.left-end,court.left],[court.right,outer.right+end]]){
    if(rehab){
      wing(left,right,court.back-5,court.front+5,false,Math.min(3.6,(right-left)*.19),.08)
    }else{
      // The A and B wings read as two pavilions from the long side, with a lower link.
      const split=(court.back+court.front)/2
      wing(left,right,court.back-5,split-1.6,false,2.59,.09)
      wing(left,right,split+1.6,court.front+5,false,2.59,.09)
      wing(left+.27,right-.27,split-3.6,split+3.6,true,1.04,.01)
    }
  }
}

function rehabStone(k){
  const face=new T.Shape()
  face.moveTo(-2.42,0);face.lineTo(-2.56,.7);face.lineTo(-2.17,1.5)
  face.lineTo(-1.23,1.69);face.lineTo(-.49,1.6);face.lineTo(.69,1.85)
  face.lineTo(1.94,1.68);face.lineTo(2.47,1.26);face.lineTo(2.35,0);face.closePath()
  const rock=new T.ExtrudeGeometry(face,{depth:.7,bevelSegments:2,bevelThickness:.13,bevelSize:.12})
  const x=-9.47,z=3.18
  k.mesh(rock,new T.MeshStandardMaterial({color:0xb5a598,roughness:.98}),x,.28,z-.35).name='Rehab_Dedication_Stone'
  k.box(ash,x,.125,z,5.67,.25,1.55);k.wall(x,z,5.46,1.43,2.18)
  const map=paint(1024,224,c=>{
    c.font='bold 178px STKaiti,KaiTi,serif';c.fillStyle='#95261b'
    c.textAlign='center';c.textBaseline='middle';c.fillText('康复医学院',512,118,990)
  })
  k.mesh(new T.PlaneGeometry(4.23,.925),new T.MeshLambertMaterial({map,alphaTest:.4}),x,1.12,z+.493,false).name='Rehab_Stone_Lettering'
}

function rehabTower(k,h,step,roof){
  const {box,wall}=k,top=h+6.48,zc=-1.87,front=2.56
  doors(k,5.82,3.22)
  for(const s of [-1,1]){
    box(stone,s*3.76,step/2,1.59,1.21,step,2.6)
    box(ash,s*3.76,.46,1.59,1.4,.92,2.83);wall(s*3.76,1.59,1.4,2.83,step)
    box(brick,s*3.76,(top+step)/2,front,.99,top-step,.78)
    box(deep,s*2.84,(top+step)/2,front,.32,top-step,.61)
    box(stone,s*2.37,(top+step)/2,front,.15,top-step,.41)
  }
  box(brick,0,(top+step)/2,zc,8.51,top-step,8.85)
  box(deep,0,step+.18,1.5,9.41,.85,3.22)
  k.sign('康复医学院',0,step+.18,3.14,5.34,.81)
  for(let y=step;y<h-.01;y+=step){
    const centre=y+step*.55
    box(deep,0,centre,front,2.89,step*.69,.23)
    box(0x88a1a8,0,centre,front+.13,2.46,step*.62,.11)
    for(const s of [-1,1])box(metal,s*.42,centre,front+.22,.084,step*.65,.1)
    box(stone,0,centre-step*.34,front+.22,3.06,.14,.6)
  }
  for(let i=-1;i<=1;i++)for(const s of [-1,1]){
    box(deep,s*4.28,top-2.15,zc+i*2.06,.16,2.83,1.46)
    box(glass,s*4.39,top-2.15,zc+i*2.06,.09,2.58,1.19)
    box(deep,i*2.06,top-2.15,zc+s*4.47,1.46,2.83,.17)
    box(glass,i*2.06,top-2.15,zc+s*4.59,1.17,2.58,.1)
  }
  for(const [y,w,col] of [[top-3.85,8.92,ash],[top-.62,9.47,deep],[top-.28,10.06,stone],[top,10.61,slate]]){
    box(col,0,y,zc,w,.28,w+.22)
  }
  roof(0,top+.23,zc,11.74,11.74,2.87,true,true,true)
  rehabStone(k)
}

function engineeringPortal(k,step,roof){
  const {box,wall}=k
  doors(k,7.47,3.21)
  for(const s of [-1,1]){
    box(stone,s*4.49,step/2,1.61,1.11,step,2.79)
    box(ash,s*4.49,.32,1.61,1.31,.64,2.94);wall(s*4.49,1.61,1.31,2.94,step)
    box(metal,s*4.49,step*.53,3.04,.48,step*.56,.11)
    box(0xeee8ce,s*4.49,step*.53,3.12,.28,step*.48,.063)
    for(const z of [1.05,2.58])box(ash,s*4.49,step-.39,z,1.66,.29,1.17)
  }
  box(ash,0,step-.05,1.86,11.59,.58,3.65)
  box(stone,0,step+.34,1.82,12.09,.23,3.88)
  box(slate,0,step+.52,1.82,12.41,.16,4.08)
  for(let i=-10;i<=10;i++)box(metal,i*.557,step+.66,3.25,.13,.19,1.28)
  roof(0,step+.83,1.71,12.94,4.86,1.07,true,true)
  k.sign('生物医学工程学院',0,step-.03,3.72,8.51,.89,0,true)
}

export function facultyBuilding(k,b,site,roof){
  if(b.site!==23&&b.site!==40)return
  const rehab=b.site===23,zone=rehab?'Rehab_Hall':'BME_Hall'
  const h=b.height||b.levels*3.72,step=h/b.levels
  walls(k,b,site,h,zone,rehab)
  // The long-side entrance faces the road. The roof still follows the court.
  roofWings(k,b,Math.atan2(b.ring[0][1]-b.ring[1][1],b.ring[0][0]-b.ring[1][0]),h,zone,roof,rehab)
  k.local(...site.point,1,1,1,()=>{
    if(rehab)rehabTower(k,h,step,roof)
    else engineeringPortal(k,step,roof)
  },site.yaw,zone)
}
