import * as T from 'three'
import {fromPlan,zijing} from '../map/official-plan.js'

// The nadir of panorama 10 looks south. The two scrolls face the flag square.
// Rows are split at the east-west paths and stay clear of the entrance screen.
export function axisGardens(k,beds){
  const [x,z]=fromPlan([4978,2988]),[xx,zz]=fromPlan([4978,1833])
  const yaw=Math.atan2(x-xx,zz-z)
  // Match kit.local's frame. The foliage batches use campus coordinates.
  function leaves(cx,cz,angle,u,v,y,r,depth,tones,petals=[]){
    const c=Math.cos(angle),s=Math.sin(angle)
    beds.push({x:cx+u*c-v*s,z:cz+v*c+u*s,y,a:angle+u*1.3+v*.6,radius:r,depth,tones,petals})
  }
  k.local(x,z,1,1,1,()=>{
    const green=[0x62872b,0x84aa36,0x9eb83a,0x729737],wine=[0x642f3d,0x7f3741,0x833b42,0x70323d]
    const burgundy=[0xc05068,0x973650,0x85334a,0xa63f58,0xbc5461,0x732f4a,0x9a3943,0x572133]
    const tuft=(u,v,y,r,tone,i)=>{
      k.blob(tone[i%tone.length],u,y,v,r,y+.01,r,[.09,i*2.4,.06],false)
      leaves(x,z,yaw,u,v,y*1.59,r,y*1.14,tone===wine?burgundy:green)
    }
    function line(controls,r,y,tone){
      const curve=new T.CatmullRomCurve3(controls.map(([x,z])=>new T.Vector3(x,0,z)))
      const points=curve.getSpacedPoints(Math.ceil(curve.getLength()/(r*1.06)))
      for(const [i,p] of points.entries())tuft(p.x,p.z,y,r,tone,i)
    }
    for(const s of [-1,1]){
      const trace=p=>p.map(([x,z])=>[x*s,z])
      line(trace([[0,22.4],[2.7,19.4],[6.6,19.9],[9.9,24],[10.7,28.6],[7.3,28.4],[6.4,27.1],[7.3,26.1]]),.69,.209,green)
      line(trace([[0,17.2],[2.6,13.3],[6.6,12.4],[9.4,14.5]]),.42,.142,wine)
    }
    for(const [start,end] of [[40,61],[94,115],[143,164],[192,213]]){
      const center=(start+end)/2
      k.blob(wine[0],0,.044,center,3.8,.19,11,[0,0,0],false)
      for(let i=-7;i<=7;i++){
        const w=3.54*(1-i*i/69)
        for(let j=-3;j<=3;j++)tuft(j*w/3,center+i*1.08,.14,.79,wine,(j+3)*3+i+7)
      }
      for(const d of [start,end]){
        k.cyl(0x684136,0,.033,d,3.68,.146)
        for(let i=0;i<30;i++)tuft(3.18*Math.cos(i*.20944),d+3.18*Math.sin(i*.20944),.177,.65,wine,i)
        for(let i=0;i<21;i++)tuft(1.96*Math.cos(i*.2992),d+1.96*Math.sin(i*.2992),.194,.743,green,i)
        tuft(0,d,.217,1.8,green,3)
      }
    }
  },yaw,'Nanfang_Avenue_Parterre')
  // Four green corners follow the round terrace, with the side walks open.
  k.local(zijing.x,zijing.z,1,1,1,()=>{
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const outline=[[6,26.9],[12,25],[19,19],[24.8,11.6],[26.3,6],[29.1,6],[29.1,25.5],[27.1,28.1],[6,28.1]]
        .map(([x,z])=>new T.Vector2(sx*x,-sz*z))
      const area=new T.ShapeGeometry(new T.Shape(outline)).rotateX(-Math.PI/2)
      k.mesh(area,new T.MeshLambertMaterial({color:0x668748}),0,-.009,0,false).name='Zijing_QuarterGarden'
      for(let i=0;i<52;i++){
        const a=i/51*Math.PI*.5,u=6+22*Math.cos(a),v=6+21.4*Math.sin(a)
        k.blob([0x628431,0x719236,0x849b39][i%3],sx*u,.37,sz*v,.71,.51,.687,[0,i,.23])
        // Spring azaleas follow the existing quadrant beds, leaving the steps clear.
        const petals=[]
        for(let j=0;j<5;j++){
          const yaw=i*1.84+j*2.4
          petals.push({dx:.44*Math.cos(yaw),dz:.44*Math.sin(yaw),height:.38+.077*Math.sin(yaw),yaw,
            size:.22,color:[0xdb3061,0xff819e,0xffbaba,0xf64372][(Math.floor(i/6)+j%2)%4]})
        }
        leaves(zijing.x,zijing.z,zijing.yaw,sx*u,sz*v,.49,.71,.47,undefined,petals)
      }
      for(let i=0;i<32;i++){
        const angle=2.4*i,r=Math.sqrt(i)*1.05,u=20.3+Math.sin(angle)*r,v=20.3+Math.cos(angle)*r
        if(Math.hypot(u,v)<26)continue
        k.blob([0x2a542a,0x3c6426,0x507828][i%3],sx*u,.69,sz*v,1.28,1.09+.38*Math.sin(5*i),1.24,[.19,i,.18])
      }
    }
  },zijing.yaw,'Zijing_Planting')
}
