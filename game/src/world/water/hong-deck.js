import * as T from 'three'
import {hong,hongFlights,hongRampHalf,hongSurface} from '../map/layout.js'
import {paint} from '../../shared/utils/draw.js'
import {patina} from '../../shared/materials/photo-surfaces.js'

// End flights on the 8719293 down face. Build the slab tops and risers in
// one indexed mesh, with the longitudinal paving joints running up the ramp.
export function hongDeck(k){
  const {length,width,points:[a,b]}=hong,dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
  const slab=paint(768,768,(c,w,h)=>{
    c.fillStyle='#787c79';c.fillRect(0,0,w,h)
    for(let i=0;i<6;i++)for(let j=-1;j<3;j++){
      const x=i*128,y=(j+i%2*.5)*256,t=179+((i*31+7*j+33)%19)
      c.fillStyle=`rgb(${t-4},${t+1},${t+4})`;c.fillRect(x+1,y+1,126,254)
      c.fillStyle='#ecece47a';c.fillRect(x+2,y+2,2,251);c.fillRect(x+2,y+2,124,2)
    }
    patina(c,'stone',9)
  })
  slab.wrapS=slab.wrapT=T.RepeatWrapping;slab.name='Hongqiao_Pavers'
  const pos=[],uv=[],colors=[],ix=[]
  function face(p,q,r,s,tone){
    const n=pos.length/3
    for(const [d,y,u] of [p,q,r,s]){
      pos.push(a[0]+dx*d+dz*u,y,a[1]+dz*d-dx*u)
      uv.push((d+.27)/3.36,(u+.56)/3.36);colors.push(...tone)
    }
    ix.push(n,n+1,n+2,n,n+2,n+3)
  }
  const breaks=[0,length]
  for(const f of hongFlights)for(let j=0;j<=f.count;j++){
    const d=f.start+j*f.tread
    breaks.push(d,length-d)
  }
  const end=hongFlights.at(-1).end
  for(let i=1;i<64;i++)breaks.push(end+(length-2*end)*i/64)
  breaks.sort((a,b)=>a-b)
  const pale=[1.19,1.15,1.07],gray=[.97,1,1],shade=[.62,.63,.62]
  const hw=width/2,w=hongRampHalf
  for(let j=1;j<breaks.length;j++){
    const start=breaks[j-1],stop=breaks[j],mid=(start+stop)/2
    const d=Math.min(mid,length-mid)
    const step=hongFlights.some(f=>d>=f.start&&d<f.end)
    const h0=hongSurface(start/length,0),h1=hongSurface(stop/length,0),y=hongSurface(mid/length,2)
    const top=(x,h,u)=>[x,h,u]
    function panel(left,right,p,q,tone){
      face(top(start,p,left),top(stop,q,left),top(stop,q,right),top(start,p,right),tone)
    }
    const center=d<end?pale:gray
    panel(-w,w,h0,h1,center)
    for(const side of [-1,1]){
      const l=side<0?-hw:w,r=side<0?-w:hw
      const p=step?y:h0,q=step?y:h1
      panel(l,r,p,q,step?[1.09,1.08,1.04]:gray)
      for(const [x,height] of [[start,p],[stop,q]]){
        const base=hongSurface(x/length,0)-.117
        face([x,height,l],[x,height,r],[x,base,r],[x,base,l],shade)
      }
      for(const u of [l,r])face([start,p,u],[stop,q,u],[stop,h1-.117,u],[start,h0-.117,u],shade)
      if(step){
        const x=mid<length/2?start:stop,s=mid<length/2?1:-1
        face([x,y+.002,l],[x+s*.042,y+.002,l],[x+s*.042,y+.002,r],[x,y+.002,r],pale)
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [key,data,size] of [['position',pos,3],['uv',uv,2],['color',colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,size))
  g.setIndex(ix);g.computeVertexNormals()
  const material=new T.MeshStandardMaterial({map:slab,roughness:.83,side:T.DoubleSide,vertexColors:true})
  k.mesh(g,material,0,0,0,false).name='Hongqiao_SteppedDeck'
}
