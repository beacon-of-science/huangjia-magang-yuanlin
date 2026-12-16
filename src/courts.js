import * as T from 'three'
import {paint} from './draw.js'
import {tower,towerAzimuth,culture,flagBase,stadium,trackGaps} from './layout.js'
import {standBoxes} from './official-plan.js'

const pi=Math.PI,stone=0xc7bfb1,pale=0xe3dacb,maroon=0x844131,sill=0x716e66

function paving(stonework){
  const tile=paint(1024,1024,(c,w,h)=>{
    c.fillStyle='#817e78';c.fillRect(0,0,w,h)
    for(let j=0;j<16;j++)for(let i=0;i<8;i++){
      const v=(stonework?169:189)+Math.round(6*Math.sin(i*83+j*133)+4*Math.cos(i*j*92))
      c.fillStyle=`rgb(${v+7},${v+3},${v-5})`;c.fillRect(i*128,j*64,126.7,62.7)
      c.fillStyle='#fff3';c.fillRect(i*128,j*64,126,1)
    }
    const pixels=c.getImageData(0,0,w,h)
    for(let i=0;i<pixels.data.length;i+=4){
      const delta=((Math.imul(i>>>2,1597334677)>>>26)-32)*.48
      for(let j=0;j<3;j++)pixels.data[i+j]+=delta
    }
    c.putImageData(pixels,0,0)
  })
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  return new T.MeshStandardMaterial({map:tile,roughness:.8})
}

export function towerCourt(k){
  const {box,cyl,orb,beam}=k
  const surround=paving(true),square=paving(false)
  function floor(x,z,r,y,mat,name,n=112){
    const g=new T.CircleGeometry(r,n).rotateX(-pi/2)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/8,p.getZ(i)/8)
    k.mesh(g,mat,x,y,z,false).name=name
  }
  function ring(x,z,r,width,h,c){
    const g=new T.RingGeometry(r-width,r,128).rotateX(-pi/2)
    k.mesh(g,new T.MeshStandardMaterial({color:c,roughness:.76}),x,h,z,false).name='Culture paving band'
  }
  const [x,z]=culture
  // The POI fixes the centre. The radius and stone patterns are a visual reconstruction.
  floor(x,z,23.3,.003,square,'CultureSquare_11456207124')
  for(const [r,w,c] of [[23.29,.55,sill],[22.65,.11,maroon],[19.1,.19,stone],[6.74,.18,maroon],[6.23,.4,sill],[3.15,.12,maroon]])ring(x,z,r,w,.011,c)
  for(let j=0;j<24;j++){
    const a=towerAzimuth+j*pi/12,at=(r,h)=>[x+Math.sin(a)*r,h,z-Math.cos(a)*r]
    box(0x958c7f,...at(14.62,.008),.067,.009,16.18,[0,-a,0],false)
    if([2,3,4,8,9,10,14,15,16,20,21,22].includes(j)){
      const [bx,,bz]=at(23.9,0)
      box(stone,bx,.22,bz,3.15,.44,.57,[0,-a,0]);box(pale,bx,.465,bz,3.22,.073,.62,[0,-a,0])
      k.wall(bx,bz,3.15,.57,.57,0,-a)
      if(j%3===0){
        const [lx,,lz]=at(25.2,0)
        cyl(0x3e4642,lx,2.05,lz,.071,4.1);cyl(sill,lx,.32,lz,.17,.67)
        cyl(0x3e4642,lx,4.36,lz,.36,.07);orb(0xf6e0b1,lx,4.15,lz,.244,.185,.244)
        k.wall(lx,lz,.32,.32,4.1)
      }
    }
  }
  const [tx,tz]=tower
  floor(tx,tz,15.7,.004,surround,'Lingyun terrace')
  ring(tx,tz,15.6,.33,.012,maroon)
  k.local(tx,tz,1,1,1,()=>{
    const corners=(j,r,y)=>[r*Math.sin(j*pi/4+pi/8),y,r*Math.cos(j*pi/4+pi/8)]
    for(let step=0;step<4;step++){
      const top=(step+1)*.144,r=10.58-step*.37
      const plinth=k.mesh(new T.CylinderGeometry(r,r,.147,8,1,pi/8),new T.MeshStandardMaterial({color:step%2?pale:stone}),0,top-.073,0)
      plinth.name='Lingyun octagonal plinth '+step
    }
    for(let j=0;j<8;j++){
      const a=corners(j,9.18,0),b=corners(j+1,9.18,0)
      const pt=(t,h)=>[a[0]+(b[0]-a[0])*t,h,a[2]+(b[2]-a[2])*t]
      const gap=j===7||j===3
      for(let i=0;i<10;i++){
        if(gap&&i>1&&i<8)continue
        box(pale,...pt(i/10,.996),.15,.92,.15)
        if(i===0||i===8||i===1)orb(stone,...pt(i/10,1.53),.107,.125,.107)
        for(const h of [.72,1.39])beam(stone,pt(i/10,h),pt((i+1)/10,h),.12,true)
      }
      for(const [l,r] of gap?[[0,.2],[.8,1]]:[[0,1]]){
        const [px,,pz]=pt((l+r)/2,0)
        k.wall(px,pz,7.03*(r-l),.18,1.46,0,(j+1)*pi/4)
      }
    }
    for(const s of [-1,1]){
      box(0x542b24,0,2.1,6.33*s,3.72,3.12,.38)
      for(const side of [-1,1]){
        box(0x833725,side*.83,2.03,6.56*s,1.57,2.82,.15)
        for(let i=-2;i<=2;i++)box(0x492d23,side*.83+i*.22,2.57,s*6.66,.071,1.35,.105)
        orb(0xba8952,side*.16,1.65,6.72*s,.084,.084,.084)
      }
      k.sign('凌云塔',0,3.33,6.8*s,2.71,.59,s<0?pi:0)
    }
  },pi+towerAzimuth,'Lingyun_Platform')
}

function grandstand(k,ring,number){
  const [a,b,c]=ring,depth=Math.hypot(a[0]-b[0],a[1]-b[1]),length=Math.hypot(b[0]-c[0],b[1]-c[1])
  const half=length/2,front=-depth/2,back=depth/2,rows=10,step=1.09
  k.local((a[0]+c[0])/2,(a[1]+c[1])/2,1,1,1,()=>{
    const {box,wall,beam,cyl}=k
    wall(0,0,depth,length,5.42)
    box(0xa09c90,0,.22,0,depth,.44,length)
    box(0xb35239,back-2.31,2.42,0,4.62,4.62,length)
    const bays=Math.round(length/8.1),span=length/bays
    for(let i=0;i<bays;i++){
      const z=-half+(i+.5)*span
      box(0x365463,back+.02,2.57,z,.13,1.25,span-.68)
      for(let j=-2;j<=2;j++)box(pale,back+.11,2.57,z+j*span/6,.11,1.3,.068)
    }
    for(let i=0;i<=bays;i++){
      const z=-half+.16+(length-.32)*i/bays
      box(0xa04e38,back-.36,4.32,z,.52,8.64,.4)
      beam(0x758483,[back-.36,6.5,z],[front+2.15,8.07,z],.16,true)
      beam(0x7e8788,[back-.36,8.62,z],[front+1.1,8.12,z],.21,true)
      for(let j=0;j<5;j++)box(0x8c9893,back-1.5-j*2.15,7.65+j*.052,z,.086,1.64-j*.236,.075)
    }
    const blocks=Math.max(3,Math.round(length/14)),section=length/blocks
    for(let i=0;i<rows;i++){
      const x=front+1.09+i*step,y=.69+i*.422
      box(i%2?stone:0xbebcb5,x,y*.5,0,step+.018,y,length)
      box(pale,x-step*.47,y,0,.086,.07,length)
      for(let j=0;j<blocks;j++){
        const mid=-half+section*(j+.5)
        const hue=[0x39756a,0x488e82,0x335f64,0x42797c][(i+number)%4]
        box(hue,x-.01,y+.102,mid,.5,.18,section-1.63)
        box(hue,x+.219,y+.283,mid,.09,.4,section-1.63,[0,0,-.1])
        for(const side of [-1,1])box(0xd2c9b8,x-.277,y-.106,mid+side*(section/2-.397),.54,.224,.78)
      }
    }
    for(let i=0;i<=blocks;i++){
      const z=-half+.16+i*(length-.32)/blocks
      beam(0x7e8784,[front+.58,1.49,z],[front+11.84,5.83,z],.042)
      for(let j=0;j<5;j++)cyl(0x919c99,front+1.1+j*2.68,1.24+j*1.03,z,.046,.92)
    }
    box(0x8b4733,0,8.49,0,depth-.76,.22,length+.47,[0,0,.037])
    box(0xc1c4be,0,8.66,0,depth-.65,.15,length+.56,[0,0,.037])
    box(0x724534,front+.37,8.16,0,.25,.44,length+.6)
    for(let i=0;i<length;i+=1.2)box(0xd1d4cb,0,8.76,i-half,depth-.6,.06,.052,[0,0,.037])
  },Math.atan2(a[1]-b[1],a[0]-b[0]),'Stand_'+number)
}

export function trackBoundary(k){
  standBoxes.forEach((box,i)=>grandstand(k,box,i+1))
  const {halfStraight:L,radius:R}=stadium
  const green=0x246257,pipe=0xc2cccb
  k.local(stadium.x,stadium.z,1,1,1,()=>{
    const {box,wall,beam,cyl}=k
    // Share the section end points with the pathfinder so that the gaps stay accessible.
    function section(a,b,start){
      const [x,z]=a,[u,v]=b,len=Math.hypot(u-x,v-z),rot=Math.atan2(z-v,u-x)
      for(const [y,r,mat] of [[1.16,.033,pipe],[.19,.022,green],[.93,.022,green]])beam(mat,[x,y,z],[u,y,v],r)
      box(0xaba795,(x+u)/2,.087,(z+v)/2,len+.008,.175,.21,[0,rot,0])
      wall((x+u)/2,(z+v)/2,len+.038,.14,1.17,0,rot)
      const count=Math.round(len/.153)
      for(let i=1;i<count;i++){
        const f=i/count
        box(green,x+f*(u-x),.56,z+f*(v-z),.024,.745,.024,[0,rot,0])
      }
      for(const pt of start?[a,b]:[b]){
        cyl(green,pt[0],.604,pt[1],.051,1.18)
        cyl(pipe,pt[0],1.214,pt[1],.054,.051)
        cyl(0x465451,pt[0],.14,pt[1],.097,.27)
      }
    }
    function strip(point,length){
      const n=Math.ceil(length/2.65)
      for(let j=0;j<n;j++)section(point(j/n),point((j+1)/n),j===0)
    }
    for(const s of [-1,1]){
      let start=-L
      for(const end of [...trackGaps.map(d=>d-1.95),L]){
        strip(t=>[s*R,start+t*(end-start)],end-start)
        start=end+3.9
      }
      for(const sign of [-1,1]){
        const span=pi/2-Math.asin(2.09/R)
        strip(t=>[R*Math.cos(t*span)*sign,s*(L+R*Math.sin(t*span))],span*R)
      }
      for(const v of [-L+6.7,L-6.7]){
        const u=s*(R+2.25)
        cyl(pipe,u,8.32,v,.15,16.64);wall(u,v,.44,.44,16.9)
        for(const y of [16.1,16.91])for(let i=-2;i<=2;i++){
          box(0x3e4744,u,y,v+i*.7,.21,.72,.65,[0,0,-s*.34])
          box(0xe4e4d7,u-s*.104,y-.04,v+i*.7,.044,.58,.56,[0,0,-s*.34])
        }
      }
    }
  },stadium.yaw,'Athletics_Fence')
  const scale=10,extent=stadium.radius+.05
  const track=paint(Math.round(extent*2*scale),Math.round((extent+L)*2*scale),(c,w,h)=>{
    c.translate(w/2,h/2);c.scale(scale,scale)
    c.fillStyle='#698b55';c.fillRect(-extent,-extent-L,extent*2,2*(extent+L))
    const lap=r=>{
      c.beginPath();c.arc(0,-L,r,pi,2*pi);c.arc(0,L,r,0,pi);c.closePath()
    }
    lap(47.14);c.fillStyle='#ad4b3a';c.fill()
    lap(36.5);c.fillStyle='#588865';c.fill()
    c.strokeStyle='#f7e7d5';c.lineWidth=.084
    for(let lane=0;lane<=8;lane++){lap(36.5+lane*1.22);c.stroke()}
    c.font='bold 1.18px Arial';c.fillStyle='#fffaf3';c.textAlign='center'
    for(let n=0;n<8;n++){
      const x=36.5+1.22*n
      c.fillRect(x,L-2-n*3.78,1.22,.1);c.fillText(String(n+1),x+.61,L-.49-n*3.78)
      for(let j=0;j<5;j++)c.fillRect(x,-36+16*j,.48,.095)
    }
    c.fillRect(36.5,-L,9.77,.11)
  })
  const g=new T.PlaneGeometry(extent*2,2*(extent+L)).rotateX(-pi/2).rotateY(-stadium.yaw)
  k.mesh(g,new T.MeshStandardMaterial({map:track,roughness:.96}),stadium.x,-.04,stadium.z,false).name='Athletics_1580045776'
}

export function clinicFront(k,site,h){
  const {point:[x,z],yaw}=site
  k.local(x,z,1,1,1,()=>{
    const {box,wall,cyl}=k
    for(let i=-4;i<=4;i++){
      const u=i*3.78
      box(0x85523b,u,1.82,.22,3.76,3.62,.35)
      const door=Math.abs(i)<2
      box(0x435f60,u,door?1.62:1.97,.447,3.57,door?3.23:2.32,.145)
      for(let j=-1;j<=1;j++)box(0x7e8580,u+j*.88,1.92,.54,.046,2.66,.051)
      box(0x91978e,u,2.62,.56,3.62,.057,.047)
      if(!door)box(stone,u,.45,.56,3.76,.89,.7)
      if(door)for(const s of [-1,1])cyl(0xd6d5ca,u+s*.13,1.27,.637,.028,.84)
      for(let j=1;j<site.block.levels;j++){
        const y=h*j/site.block.levels
        box(pale,u,y,.65,3.83,.18,1.43)
        box(0x9d4935,u,y+1.03,1.31,3.8,.083,.124)
        for(let t=-6;t<=6;t++)box(sill,u+t*.29,y+.58,1.305,.039,.83,.052)
        box(0xa44b34,u-1.83,y+1.85,1.22,.27,3.7,.32)
      }
    }
    for(const s of [-1,1])for(const u of [3.71,7.5]){
      box(stone,s*u,1.93,3.59,.59,3.86,.58);wall(s*u,3.59,.59,.58,4)
      box(sill,s*u,.32,3.59,.65,.65,.67)
    }
    box(0x6b5045,0,3.91,2.23,16.69,.32,4.82)
    box(pale,0,4.15,2.28,17.17,.24,4.97)
    box(0xecece3,0,3.64,4.72,11.37,1.04,.18)
    k.sign('顺德校区门诊部',0,3.67,4.83,8.14,.95,0,true)
    for(const s of [-1,1]){
      box(stone,s*9.57,.24,3.15,3.36,.48,1.41);wall(s*9.57,3.15,3.36,1.41,.88)
      for(let n=-6;n<=6;n++)k.blob(n%2?0x578055:0x628a44,s*9.57+n*.23,.71,3.15,.37,.41,.64,[0,n,0])
    }
    k.sign('倚水居',0,h-.52,1.56,4.9,.98)
  },yaw,'Yishui_Clinic')
}

export function flagCourt(k){
  const {x,z}=flagBase
  k.local(x,z,1,1,1,()=>{
    for(let i=0;i<4;i++){
      k.box(i===3?pale:stone,0,.075+i*.15,0,4.24-i*.47,.15,3.92-i*.47)
      k.box(sill,0,.048+i*.15,0,4.25-i*.47,.024,3.93-i*.47)
    }
    k.wall(0,0,4.24,3.92,.78)
    k.box(0x9f9b96,0,.84,0,1.14,.54,1.14);k.cyl(0xc0c2bc,0,1.2,0,.29,.24)
    const pole=new T.MeshStandardMaterial({color:0xbec6c7,metalness:.51,roughness:.27})
    k.mesh(new T.CylinderGeometry(.057,.123,16.92,24),pole,0,9.56,0).name='Flagstaff'
    k.orb(0xcda557,0,18.15,0,.136,.136,.136);k.cyl(0x9c9e97,-.146,9.63,0,.008,16.65)
    const map=paint(1200,800,(c,w,h)=>{
      c.fillStyle='#e01320';c.fillRect(0,0,w,h);c.fillStyle='#ffdf00'
      for(const [x,y,r] of [[5,5,3],[10,2,1],[12,4,1],[12,7,1],[10,9,1]]){
        const theta=x===5?-pi/2:Math.atan2(5-y,5-x)
        c.beginPath()
        for(let j=0;j<10;j++){
          const a=theta+j*pi/5,d=r*(j%2?.381966:1)
          c.lineTo((x+d*Math.cos(a))*40,(y+d*Math.sin(a))*40)
        }
        c.closePath();c.fill()
      }
    })
    const g=new T.PlaneGeometry(3.6,2.4,48,24)
    const flag=k.mesh(g,new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.89,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.125}),.082,16.64,0)
    flag.name='Administration_FiveStars';flag.frustumCulled=false
    setWind(flag,0,0)
  },0,'Administration_Flag')
}

export function setWind(flag,t,weather){
  const {position,uv}=flag.geometry.attributes,a=t*(weather===2?5.4:3.6)
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i),wave=u*9-a+v*.64
    position.setXYZ(i,3.39*u+.056*u*Math.sin(wave),2.4*(v-.5)-.34*u*u+.08*u*Math.sin(wave+.74),
      u*(.285*Math.sin(wave)+.118*Math.sin(wave*1.75+.44)+.23*Math.sin(a*.42)))
  }
  position.needsUpdate=true;flag.geometry.computeVertexNormals()
}
