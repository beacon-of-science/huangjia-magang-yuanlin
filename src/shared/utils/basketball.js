import * as T from 'three'

export const basketballRadius=.12

export function basketball(){
  // Draw the channels in sphere coordinates so they meet at the UV seam.
  const w=512,h=256,pixels=new Uint8ClampedArray(w*h*4)
  const {smoothstep,lerp}=T.MathUtils
  for(let j=0;j<h;j++){
    const v=Math.PI*(j+.5)/h,y=Math.cos(v),r=Math.sin(v)
    for(let i=0;i<w;i++){
      const u=2*Math.PI*(i+.5)/w,x=r*Math.cos(u),z=r*Math.sin(u)
      const line=Math.min(Math.abs(x),Math.abs(y),Math.abs(Math.abs(z)-.32-.48*x*x))
      const t=smoothstep(line,.019,.036),grain=13*Math.sin(i*2.6)*Math.sin(j*2.6),p=((h-1-j)*w+i)*4
      pixels[p]=lerp(40,238+grain,t);pixels[p+1]=lerp(27,92+grain,t)
      pixels[p+2]=lerp(23,24+grain,t);pixels[p+3]=255
    }
  }
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),w,h)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.generateMipmaps=true
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
  const ball=new T.Mesh(new T.SphereGeometry(basketballRadius,36,24),new T.MeshStandardMaterial({map,roughness:.76}))
  ball.name='FreeThrowBall';ball.castShadow=true
  return ball
}
