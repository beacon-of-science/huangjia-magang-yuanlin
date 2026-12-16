import * as T from 'three'
import {paint} from './draw.js'
import {terraces,bounds} from './layout.js'
import {libraryCanopy,libraryGallery} from './official-plan.js'

const limestone=0xe2d9c6,granite=0xadaea5,umber=0x543934,red=0x913b2b,bronze=0x725438,green=0x2b5352

export function academicGlazing(library){
  const map=paint(512,512,c=>{
    c.fillStyle=library?'#9e4938':'#ab513a';c.fillRect(0,0,512,512)
    for(let y=0;y<512;y+=12){
      c.fillStyle='#e6bd9366';c.fillRect(0,y,512,1)
      for(let x=y%24?0:18;x<512;x+=36)c.fillRect(x,y,1,12)
    }
    const left=library?58:57,top=library?78:70,h=library?272:305,n=4,w=(512-left*2)/n
    c.fillStyle=library?'#4f4641':'#622e22';c.fillRect(left-10,top-10,w*n+20,h+20)
    const sky=c.createLinearGradient(0,top,0,top+h)
    sky.addColorStop(0,'#263f4a');sky.addColorStop(.34,'#709298');sky.addColorStop(.66,'#405b60');sky.addColorStop(1,'#213f41')
    for(let i=0;i<n;i++){
      c.fillStyle=sky;c.fillRect(left+i*w+3,top,w-6,h)
      c.fillStyle='#c8e1eb88';c.fillRect(left+i*w+3,top,3,h)
      c.fillStyle='#342925';c.fillRect(left+i*w,top+h*.26,w,7)
    }
    c.fillStyle='#9d9384';c.fillRect(left-15,top+h+9,w*n+30,13)
    const shade=c.createLinearGradient(0,0,0,108);shade.addColorStop(0,'#27131098');shade.addColorStop(1,'#27131000')
    c.fillStyle=shade;c.fillRect(0,0,512,108)
  })
  const lit=paint(512,512,c=>{
    c.fillStyle='#000';c.fillRect(0,0,512,512)
    for(let j=0;j<8;j++)for(let i=0;i<8;i++)if((7*i+5*j*i+j)%13<5){
      c.fillStyle=(i+j)%3?'#f6d798':'#c5dadc'
      c.fillRect(i*64+(library?4:8),j*64+9,library?56:48,library?43:39)
    }
  })
  for(const m of [map,lit])m.wrapS=m.wrapT=T.RepeatWrapping
  lit.repeat.set(.125,.125)
  const mat=new T.MeshStandardMaterial({map,emissiveMap:lit,emissive:0xffffff,emissiveIntensity:0,side:T.DoubleSide,roughness:.51})
  mat.name='CampusWindows';return mat
}

// Project the façade members onto each actual return, including the inside of the court.
function bays(k,block,height,zone){
  const library=block.site!==0,core=block.site===36,floors=core?7:4,step=height/floors
  for(const ring of [block.ring,...block.holes])ring.forEach(([x,z],i)=>{
    const [a,b]=ring[(i+1)%ring.length],length=Math.hypot(a-x,b-z)
    if(length<2)return
    const through=block.site===1&&(a-terraces[1].x)*(x-terraces[1].x)<0&&z>terraces[1].z-17.5
    const n=Math.max(1,Math.round(length/(library?4.12:3.98))),pitch=length/n
    k.local((a+x)/2,(b+z)/2,1,1,1,()=>{
      const {box}=k
      for(let j=0;j<=n;j++){
        const u=j*pitch-length/2,low=through&&Math.abs(u)<3.65?6.62:0
        box(core?limestone:red,u,(height+low)/2,.24,.45,height-low,.58)
        if(!low)box(granite,u,.5,.28,.66,1,.72)
        box(umber,u,height-.42,.48,.78,.47,1.14)
        if(j===n)continue
        for(let f=through&&Math.abs(u+pitch/2)<5?2:0;f<floors;f++){
          box(library?granite:limestone,u+pitch/2,f*step+.61,.19,pitch-.18,.14,.49)
          box(library?umber:red,u+pitch/2,(f+1)*step-.26,.31,pitch-.22,.105,.69)
        }
      }
      for(let f=through?2:1;f<=floors;f++){
        const loggia=!core&&length>13&&!library&&(f===1||f===3)
        box(limestone,0,f*step,.42,length+.24,.27,loggia?2.13:1.16)
        if(!loggia)continue
        box(granite,0,f*step+.45,1.39,length,.73,.16)
        box(limestone,0,f*step+.89,1.39,length,.12,.25)
        for(let j=0;j<=n*2;j++)box(limestone,j*pitch/2-length/2,f*step+.56,1.43,.17,1.02,.23)
      }
      box(umber,0,height+.29,.55,length+.24,.4,1.72)
    },Math.atan2(z-b,x-a),zone)
  })
}

function doors(k,centre,level,z,count,span){
  const pitch=span/count
  for(let i=0;i<count;i++){
    const u=centre+(i-(count-1)/2)*pitch
    k.box(bronze,u,level+2.1,z,pitch,4.2,.18)
    k.box(i%2?0x32505b:0x3d6569,u,level+1.57,z+.112,pitch-.103,3.02,.056)
    k.box(green,u,level+3.63,z+.112,pitch-.103,.96,.056)
    k.cyl(0xc9b795,u+(i%2?-1:1)*pitch*.37,level+1.24,z+.21,.024,.75)
  }
}

function bracket(k,x,y,z,w){
  for(const [i,col] of [umber,green,red,limestone].entries()){
    k.box(col,x,y+.2*i,z,w*(1+i*.38),.19,w*(1+i*.31))
  }
}

function dormer(k,x,y,z,w,h){
  const top=h*.82
  const face=new T.Shape()
  face.moveTo(-w/2,0);face.lineTo(-w/2,top*.37);face.lineTo(0,h)
  face.lineTo(w/2,top*.37);face.lineTo(w/2,0);face.closePath()
  k.mesh(new T.ExtrudeGeometry(face,{depth:3.56,bevelEnabled:false}),new T.MeshStandardMaterial({color:0x9e4938}),x,y,z-3.56)
  for(const s of [-1,1]){
    const a=[x+s*w*.54,y+top*.28,z+.15],b=[x,y+h+.22,z+.15]
    k.beam(0x263449,a,b,.28,true)
    k.beam(limestone,[a[0],a[1]-.19,a[2]],[x,y+h,b[2]],.11,true)
  }
  k.box(umber,x,y+top*.4,z+.034,w*.44,top*.69,.13)
  for(let i=-3;i<=3;i++)k.box(0x455e65,x+i*w*.057,y+top*.4,z+.12,w*.049,top*.59,.07)
  k.box(limestone,x,y+.05,z+.12,w*.52,.15,.42)
}

export function arenaBuilding(k,b,h,roof){
  const {x,z,w,d}=b.box
  k.local(x,z,1,1,1,()=>{
    const {box}=k
    roof(0,h+.69,0,w+3.74,d+3.74,7.82,true,true)
    for(const side of [-1,1]){
      for(const u of [-1,1]){
        const px=u*(w/2-4.82),pz=side*(d/2-4.76)
        box(0x9b4434,px,h/2,pz,10.44,h+1.14,10.62)
        roof(px,h+1.28,pz,13.86,13.86,3.37,false,true,true)
        for(const off of [-4.79,4.79])box(limestone,px+off,h/2,pz+side*5.41,.69,h,.43)
        for(let t=-1;t<=1;t++)box(0x38535d,px+t*2.44,9.23,pz+side*5.36,1.73,9.37,.13)
      }
      for(let i=-3;i<=3;i++){
        const px=5.66*i,y=11.65,pz=side*(d/2+.59),radius=2.21
        box(0x354d56,px,y-2.58,pz,2*radius,5.21,.46)
        const pane=new T.CircleGeometry(radius,28,0,Math.PI)
        k.mesh(pane,new T.MeshLambertMaterial({color:0x354d56,side:T.DoubleSide}),px,y,pz+side*.24)
        k.mesh(new T.RingGeometry(radius,radius+.29,32,1,0,Math.PI),new T.MeshLambertMaterial({color:limestone,side:T.DoubleSide}),px,y,pz+side*.34)
        for(const s of [-1,1])box(limestone,px+2.35*s,y-2.59,pz+side*.25,.27,5.23,.34)
        for(let j=-2;j<=2;j++)box(umber,px+j*.79,y-1.85,pz+side*.28,.082,6.58,.11)
        box(umber,px,y,pz+side*.28,4.42,.14,.11)
      }
      box(limestone,0,6.35,side*(d/2+.66),41.64,.38,1.81)
    }
  },0,'Arena_'+b.id)
}

export function libraryBuilding(k,b,h,makeRoof){
  const roof=(x,y,z,w,d,r,detail=false,pyramid=false)=>makeRoof(x,y,z,w,d,r,detail,true,pyramid)
  const core=b.site===36,zone=core?'Library_Center':'Library_Wings'
  bays(k,b,h,zone)
  if(core){
    const {x,z,w,d}=b.box
    const {box}=k
    k.local(x,z,1,1,1,()=>{
      roof(0,h+.62,0,w+3,d+5,6.43,true,true)
      for(const s of [-1,1]){
        const face=s*(d/2+.85)
        box(red,0,h-3.87,face,w-3,7.71,.54)
        for(let j=-2;j<=2;j++){
          const u=j*7.38
          box(limestone,u,h-3.87,face+s*.45,.51,8.37,.64)
          box(granite,u,h-.13,face+s*.55,.98,.18,.76)
          if(j===2)continue
          for(let i=0;i<6;i++){
            const px=u+.875+1.12*i
            box(0x394e58,px,h-3.97,face+s*.34,.98,2.67,.19)
            box(0x4c3030,px,h-3.43,face+s*.46,1.11,.08,.13)
            box(0xebdac3,px,h-5.89,face+s*.38,.47,.45,.18)
          }
        }
        for(const y of [.21,.94,1.54,5.44,6.38,7.48])box(limestone,0,h-y,face+s*.35,w-3.1,.132,.52)
        for(const x of [-18.03,18.03]){
          box(limestone,x,h-3.83,face+s*.16,1.03,8.22,.71)
          box(0xc7c2b9,x,h+.21,face+s*.16,1.38,.21,.95)
        }
      }
      k.cyl(0x202f45,0,h+7.38,0,.16,1.37)
      doors(k,0,0,d/2+.55,6,8)
      k.box(umber,0,4.49,d/2+1,11,.44,2.94)
      k.sign('图书馆',0,3.78,d/2+2.49,4.16,.86)
      k.wall(0,d/2+.54,8,.16,4.1)
    },terraces[1].yaw,zone)
    return
  }
  const t=terraces[1],canopy=bounds(libraryCanopy),gallery=bounds(libraryGallery)
  k.local(t.x,t.z,1,1,1,()=>{
    const {box,wall}=k
    for(const s of [-1,1]){
      // Lower reading wings, two corner roofs and the slim return to the rear stack.
      roof(s*43.55,h+.67,-17.16,18.98,36.6,3.13)
      dormer(k,s*43.55,h+.77,.28,9.17,2.84)
      roof(s*24.96,h+.64,-12.54,20.61,11.48,2.12)
      roof(s*41.01,h+.59,-42.74,9.34,18.41,1.59)
      box(0xbeb6a5,s*3.34,3.25,-8.51,.26,6.5,17.26);wall(s*3.34,-8.51,.26,17.26,6.5)
      doors(k,s*8.16,t.h,.4,6,8.48)
      for(let j=0;j<6;j++){
        const z=-j*3.26-.37
        box(umber,s*3.12,3.31,z,.24,6.58,.35)
        if(s===1)box(red,0,6.16,z,6.6,.4,.36)
      }
    }
    roof(0,h+.62,-59.88,98.69,19.14,3.54)
    box(limestone,0,6.51,-8.51,6.8,.32,17.24)
    box(granite,0,t.h-.096,-2,6.62,.19,4.04)
    box(granite,0,t.h/2-.094,-10.5,6.62,.19,Math.hypot(13,t.h),[-Math.atan(t.h/13),0,0])
    // Four stone piers frame three openings below the upper reading room.
    const front=canopy.bottom-t.z-.8,span=canopy.w-1.82,pitch=span/3
    for(const x of [-span/2,-span/6,span/6,span/2])for(const z of [front,front-8.29]){
      box(limestone,x,6.12,z,1.82,4.69,1.85);wall(x,z,1.82,1.85,12.36)
      box(granite,x,t.h+.31,z,2.14,.62,2.11)
      box(0x904431,x,6.21,z+.937,.98,3.77,.11)
      box(0xf2eadd,x,8.31,z,2.38,.39,2.14)
      box(granite,x,8.05,z,2.16,.17,2.03)
    }
    const r=pitch/2-.93
    for(const x of [-pitch,0,pitch])for(const z of [front,front-8.29]){
      const face=new T.Shape()
      face.moveTo(-pitch/2,14.73);face.lineTo(-pitch/2,8.36);face.lineTo(-r,8.36)
      face.absarc(0,8.36,r,Math.PI,0,true);face.lineTo(pitch/2,8.36);face.lineTo(pitch/2,14.73);face.closePath()
      k.mesh(new T.ExtrudeGeometry(face,{depth:1.84,bevelEnabled:false,curveSegments:32}),new T.MeshLambertMaterial({color:0x974331}),x,0,z-.92).name='Library arcade'
      for(const [inner,outer,col,offset] of [[r-.012,r+.56,0xeee7d6,.96],[r+.57,r+.67,0xb4a99a,.99]]){
        k.mesh(new T.RingGeometry(inner,outer,64,1,0,Math.PI),new T.MeshStandardMaterial({color:col,side:T.DoubleSide}),x,8.36,z+offset)
      }
    }
    for(const s of [-1,1]){
      const x=s*pitch/2
      for(const q of [-1,1])k.beam(limestone,[x,9.43,front+1],[x+q*1.48,12.62,front+1],.27,true)
      box(limestone,x,12.62,front+1,3.19,.28,.22)
      const mid=s*19.78
      box(red,mid,7.56,front-4.05,6.53,14.92,9.13)
      wall(mid,front-4.05,6.53,9.13,14.92)
      for(const y of [2.01,6.28,10.71]){
        box(limestone,mid,y,front+.58,4.53,2.71,.25);box(0x364c54,mid,y,front+.72,4.02,2.22,.13)
        for(const u of [-1,0,1])box(umber,mid+u,y,front+.821,.11,2.26,.11)
        box(limestone,mid,y-1.85,front+.5,6.53,.28,.55)
      }
      for(const u of [-3.18,3.18])box(limestone,mid+u,7.3,front+.52,.52,14.6,.83)
    }
    const centre=canopy.z-t.z
    box(limestone,0,14.29,centre,46.8,.39,canopy.d+.86)
    box(umber,0,14.81,centre,48.1,.59,canopy.d+1.9)
    for(const x of [-pitch,0,pitch]){
      for(const s of [-1,1])box(0xd7d1bf,x+s*(r+.22),6.05,front+.98,.46,4.41,.13)
    }
    for(let j=-49;j<=49;j++)box(j%2?red:umber,j*.469,15.23,front+1.07,.25,.29,2.16)
    roof(0,15.54,centre,50.97,canopy.d+4.36,3.53,true)
    roof(0,h+.65,-8.44,42.46,19,3.64)
    const g=gallery.z-t.z
    box(limestone,0,4.43,g,gallery.w,.46,gallery.d+.5)
    box(green,0,6.43,g,gallery.w-.58,3.61,gallery.d+.3)
    for(const s of [-1,1])for(let i=-2;i<=2;i++)box(red,s*gallery.w/2,6.42,g+i*2.04,.31,3.99,.33)
    roof(0,8.56,g,gallery.w+1.65,gallery.d+1.27,1.8)
  },t.yaw,zone)
}

export function administrationBuilding(k,b,h,roof){
  const t=terraces[0],zone='Administration_Hall'
  bays(k,b,h,zone)
  k.local(t.x,t.z,1,1,1,()=>{
    const {box,wall,cyl}=k
    for(const s of [-1,1]){
      roof(s*52.27,h+.7,-11.16,22.44,22.64,3.32)
      roof(s*28.47,h+.58,-10.73,29.7,17.85,2.87)
      for(let i=0;i<=7;i++){
        const x=s*(14.83+i*3.92)
        box(red,x,7.79,-.2,.62,15.58,.75)
        box(granite,x,.51,-.2,.93,1.02,1.04)
        bracket(k,x,14.82,-.21,.84)
      }
      for(const x of [3.55,10.65]){
        cyl(0xbb6257,s*x,7.46,3.34,.51,8.76);wall(s*x,3.34,1.08,1.08,11.94)
        box(limestone,s*x,3.52,3.34,1.27,.84,1.27)
        for(const [y,r] of [[3.97,.57],[4.08,.52],[10.96,.5],[11.02,.61]])cyl(0xcdb58c,s*x,y,3.34,r,.11)
        bracket(k,s*x,11.12,3.34,1.31)
      }
    }
    box(0x933d32,0,7.32,.79,25.36,9.52,.27)
    doors(k,0,t.h,1.04,4,5.18)
    for(const s of [-1,1])for(const y of [4.93,9.29]){
      box(0x512c24,s*7.11,y,1.03,3.34,2.36,.24);box(0x3a5253,s*7.11,y,1.17,3.06,2.18,.09)
      for(let j=-1;j<=1;j++)box(umber,s*7.11+j*.8,y,1.24,.067,2.19,.12)
    }
    for(let j=-7;j<=7;j++){
      box(0x38575a,j*1.44,7.34,.54,1.34,3.96,.24)
      box(umber,j*1.44+.7,7.34,.74,.1,4.27,.35)
    }
    box(umber,0,12.06,2.42,29.52,.46,5.48)
    for(let i=-31;i<=31;i++)box(i%2?red:umber,i*.47,12.37,4.69,.26,.28,1.53)
    k.sign('行政楼',0,7.19,1.38,4.77,.84)
    roof(0,12.61,2.25,32.05,7.48,2.2,true)
    box(0x954433,0,h+2.22,-11.08,28.98,3.8,21.76)
    for(let i=-7;i<=7;i++){
      box(0x38565f,i*1.81,h+2.23,-.07,1.56,2.48,.32)
      box(limestone,i*1.81-.9,h+2.26,.13,.22,3.5,.42)
    }
    box(umber,0,h+4.19,-11.08,32.54,.49,24.43)
    roof(0,h+4.57,-11.16,33.05,25.24,4.26,true)
  },t.yaw,zone)
}
