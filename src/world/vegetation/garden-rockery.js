import * as T from 'three'
import {paint} from '../../shared/utils/draw.js'
import {plantRandom} from './foliage-textures.js'

const tau=2*Math.PI
let stoneMap

function weathering(){
  if(stoneMap)return stoneMap
  const random=plantRandom(51,17)
  stoneMap=paint(512,512,(c,w,h)=>{
    c.fillStyle='#dfded7';c.fillRect(0,0,w,h)
    // Fine grain, pale veins and darker water stains share a repeating surface.
    for(let i=0;i<1400;i++){
      const x=random()*w,y=random()*h,len=1+random()**4*61
      c.fillStyle=['#71767432','#fffdf04c','#77694c23','#4d574e26'][i%4]
      c.beginPath();c.ellipse(x,y,len*(.08+random()*.28),len,.25+random()*.4,0,tau);c.fill()
    }
    for(let i=0;i<110;i++){
      let x=random()*w,y=random()*h
      c.beginPath();c.moveTo(x,y)
      for(let j=0;j<8;j++){
        x+=random()*14-4;y-=random()*12;c.lineTo(x,y)
      }
      c.strokeStyle=i%3?'#fffcec63':'#3d403b69';c.lineWidth=.6+random()*1.8;c.stroke()
    }
    const pixels=c.getImageData(0,0,w,h)
    for(let i=0;i<pixels.data.length;i+=4){
      const v=(random()-.5)*44
      for(let j=0;j<3;j++)pixels.data[i+j]+=v
    }
    c.putImageData(pixels,0,0)
  })
  stoneMap.name='Garden stone veins';stoneMap.wrapS=stoneMap.wrapT=T.RepeatWrapping
  return stoneMap
}

// Interpretive Lingnan rock gardens. The guide locates the hills only. Keep the
// stacks on their dry flanks, with the original ground profile under the walk.
export function rockery(k,id,height,tuft){
  const winter=id==='15',random=plantRandom(Number(id),391)
  const positions=[],colors=[],uv=[],indices=[]
  const moss=new T.Color(0x617a41),tint=new T.Color()
  const palette=winter?[0x77868c,0xa2aca7,0x728384]:[0x9c9180,0x858783,0xb4a592]
  const upright=[[0,.83],[.13,1],[.32,.78],[.45,.92],[.64,.67],[.78,.98],[.93,.82],[1,.46]]
  const slab=[[0,.69],[.22,.95],[.43,.89],[.72,1],[.91,.84],[1,.54]]

  function stack(x,z,yaw,scale,main){
    const c=Math.cos(yaw),s=Math.sin(yaw),floor=height(x,z),hand=winter?1:-1
    const at=(u,v)=>[x+scale*(hand*c*u+s*v),z+scale*(c*v-hand*s*u)]
    // Each stone has persistent ribs along its height and an independent tilt.
    function stone(u,v,lift,w,d,h,lean){
      const [cx,cz]=at(u,v),angle=yaw+(random()-.5)*.6,ca=Math.cos(angle),sa=Math.sin(angle)
      const profile=h>w?upright:slab,phase=random()*tau,base=new T.Color(palette[Math.floor(random()*3)])
      const start=positions.length/3,sides=main&&h>1?12:8,step=sides+1
      const ribs=Array.from({length:sides},()=>.83+random()*.31)
      for(let j=0;j<profile.length;j++){
        const [t,r]=profile[j],lip=j>0&&profile[j-1][1]<r
        for(let i=0;i<=sides;i++){
          const a=i*tau/sides+phase+.14*t
          const radius=scale*r*ribs[i%sides]*(1+.12*Math.sin(3*a+5*t+phase)+.09*Math.cos(5*a-4*t))
          const dx=radius*w*Math.cos(a)+hand*t*lean*scale,dz=radius*d*Math.sin(a)
          const px=cx+ca*dx+sa*dz,pz=cz+ca*dz-sa*dx
          const ripple=.048*Math.sin(2*a+phase+3*t)+.075*Math.cos(a+phase)
          let py=floor+scale*(lift+h*(t+ripple))
          const ground=height(px,pz)
          if(!lift)py+=(ground-floor)*(1-t)
          if(!lift&&j===0)py=Math.min(py,ground-.18)
          positions.push(px,py,pz);uv.push(i/sides*2+phase,py*.73+phase)
          const green=(Math.max(0,1-(py-ground)*1.5)+(lip?0:.27))*(.46+.29*Math.cos(3*a))
          const light=(lip?.64:1.04)*(.66+.52*t+.17*Math.sin(4*a+t))
          tint.copy(base).lerp(moss,Math.min(.82,green)).multiplyScalar(light)
          colors.push(tint.r,tint.g,tint.b)
          if(j&&i<sides){
            const b=start+j*step+i
            indices.push(b-step,b,b+1,b-step,b+1,b-step+1)
          }
        }
      }
      const top=start+(profile.length-1)*step
      for(let i=1;i<sides-1;i++)indices.push(start,start+i,start+i+1,top,top+i+1,top+i)
      if(!lift){
        const y=height(cx,cz)-.34
        k.wall(cx,cz,scale*w*1.66,scale*d*1.66,Math.max(.3,floor+h*scale-y),y,angle)
      }
    }

    // A window between winter's pillars, and a staggered ridge on the other hill.
    stone(0,0,0,1.86,.91,.69,.08)
    if(main&&winter){
      stone(-.89,-.12,0,.75,.71,2.76,-.16)
      stone(.92,.04,0,.69,.62,2.08,.09)
      stone(-.04,0,1.64,1.48,.64,.68,-.18)
      stone(-.81,-.14,2.13,.72,.54,1.12,.31)
      stone(-.36,.09,1.42,.69,.49,.48,.09)
    }else if(main){
      stone(-.83,-.24,0,.71,.68,2.32,.55)
      stone(.1,-.32,0,.65,.53,3.31,.43)
      stone(.97,-.14,0,.43,.55,2.49,.52)
      stone(-.35,.34,0,.86,.48,1.38,-.34)
      stone(-.53,.39,1.04,1.11,.47,.56,.09)
    }else{
      stone(-.65,-.12,0,.75,.71,1.54,.28)
      stone(.57,.04,0,.69,.62,1.08,.09)
    }
    if(main){
      stone(-1.52,.22,0,.55,.5,1.79,.13)
      stone(1.51,-.23,0,.51,.59,1.39,-.23)
      stone(.73,.62,0,.66,.46,1.16,.21)
      stone(-.97,.64,0,.58,.43,.89,.06)
      for(const [u,v,y] of [[-.95,.79,.87],[.89,.82,1.1],winter?[-.83,.32,2.26]:[-.5,.55,1.55]]){
        const [px,pz]=at(u,v)
        tuft(px,floor+y,pz,.58,.38,0x4c7736,1)
        tuft(px,floor+y+.11,pz,.41,.32,0x9db954,2)
      }
    }
    stone(-1.7,.48,0,.7,.56,.61,.12)
    stone(.21,.84,0,.84,.42,.41,-.06)
    stone(1.51,.48,0,.63,.45,.72,-.19)
    for(let i=0;i<10;i++){
      const a=i*2.4,[u,v]=at(2.14*Math.cos(a),1.32*Math.sin(a))
      const y=height(u,v),w=scale*(.48+random()*.33)
      tuft(u,y+.28*w,v,w,.62*w,i%2?0x437347:0x739742,i%3?1:2)
      if(i%3===0)tuft(u,y+.67*w,v,w*.64,w*.45,winter?0xfff7dc:0xffbf44,3)
    }
  }
  stack(winter?5.85:-5.95,winter?-1.55:3.55,winter?-.71:.73,1,true)
  stack(winter?-5.55:5.8,winter?3.7:-1.3,winter?.89:-.97,.83,false)
  stack(-5.35,-8.3,1.17,.61,false)

  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  const material=new T.MeshLambertMaterial({map:weathering(),vertexColors:true})
  k.mesh(g,material,0,0,0).name='Guide_'+id+'_Rockery'
}
