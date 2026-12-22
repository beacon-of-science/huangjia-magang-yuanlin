import * as T from 'three'
import {paint} from '../../shared/utils/draw.js'

// XY is the elevation. Keep the reveal between z=0 and z=1 for k.instance.
export function profile(points){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false})
}

// The two 720yun plaques have a plain dark face and widely spaced, pale script.
export function porticoPlaque(k,text,y,z,w,h,color){
  const map=paint(768,Math.round(768*h/w),(ctx,width,height)=>{
    ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.fillRect(0,0,width,height)
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ddd1ab'
    ctx.font=`bold ${Math.round(height*.65)}px STKaiti,KaiTi,DFKai-SB,serif`
    Array.from(text).forEach((ch,i)=>ctx.fillText(ch,width*(.5+(i-1)*.246),height*.54,width*.21))
  })
  k.box(color,0,y,z-.09,w+.05,h+.05,.18)
  const face=k.mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}),0,y,z+.008,false)
  face.name='Portico_'+text
}
