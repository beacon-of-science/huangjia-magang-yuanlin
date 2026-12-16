import * as T from 'three'
import {paint} from './draw.js'

const tau=Math.PI*2

export function plantRandom(x,z){
  let state=Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)
  return ()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return state/4294967296
  }
}

export function barkTexture(){
  const random=plantRandom(41,7)
  const map=paint(256,512,(c,w,h)=>{
    c.fillStyle='#d8d6cd';c.fillRect(0,0,w,h)
    c.lineCap='round'
    for(let i=0;i<1650;i++){
      const x=random()*w,y=random()*(h+116)-116,len=5+random()**3*111
      c.strokeStyle=i%3?'#61534845':'#ffffee91';c.lineWidth=.5+random()**3*4.5
      c.beginPath();c.moveTo(x,y)
      c.bezierCurveTo(x+4,y+len*.4,x-5,y+len*.6,x+random()*9-4,y+len);c.stroke()
    }
    for(let i=0;i<5400;i++){
      c.fillStyle=i%2?'#fffce353':'#463f334d'
      c.fillRect(random()*w,random()*h,1+random()*2,1+random()*5)
    }
  })
  map.name='Garden bark';map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

// Four greyscale cutouts share one material. Leave gutters for the lower mip levels.
export function leafTexture(){
  const random=plantRandom(73,58)
  const map=paint(1024,1024,c=>{
    function leaf(x,y,a,len,width,light){
      c.save();c.translate(x,y);c.rotate(a)
      c.fillStyle=`rgb(${light},${light},${light*.96})`
      c.beginPath();c.moveTo(0,0)
      c.quadraticCurveTo(len*.48,-width,len,0);c.quadraticCurveTo(len*.45,width,0,0);c.fill()
      if(len>24){
        c.strokeStyle='#fffedd70';c.lineWidth=1
        c.beginPath();c.moveTo(0,0);c.lineTo(len*.84,0);c.stroke()
      }
      c.restore()
    }
    for(let tile=0;tile<4;tile++){
      c.save();c.translate(tile%2*512,Math.floor(tile/2)*512)
      c.beginPath();c.rect(7,7,498,498);c.clip()
      const twig=tile===2,bloom=tile===3,count=twig?12:bloom?17:83
      const shoots=[]
      for(let i=0;i<count;i++){
        const a=i*2.39996,d=Math.sqrt((i+.5)/count)*(155+random()*29)
        const x=256+Math.cos(a)*d,y=243+Math.sin(a)*d*.93
        shoots.push({x,y,a:Math.atan2(y-413,x-256)})
        if(bloom)continue
        c.strokeStyle=twig?'#776646':'#656452';c.lineWidth=twig?4:1.7
        c.beginPath();c.moveTo(256,twig?477:398)
        c.quadraticCurveTo(253+(x-256)*.28,y+48,x,y);c.stroke()
      }
      for(const {x,y,a} of shoots.sort((l,r)=>r.y-l.y)){
        const light=176+(415-y)*.11+random()*25
        for(let j=0;j<(twig?8:bloom?7:37);j++){
          const phi=j*2.39996+a,d=random()**.65*(twig?29:43)
          const px=x+Math.cos(phi)*d,py=y+Math.sin(phi)*d
          if(bloom){
            const size=8+random()*10
            for(let s=0;s<5;s++)leaf(px,py,phi+s*tau/5,size,size*1.54,light+random()*42)
            c.fillStyle='#ffeb94';c.beginPath();c.arc(px,py,size*.26,0,tau);c.fill()
          }else{
            const len=(twig?43:tile?21:15)*(.7+random()*.8)
            leaf(px,py,a+(random()-.5)*3.8,len,len*(tile===1?.34:.63),light+random()*42)
          }
        }
      }
      c.restore()
    }
  })
  map.name='Garden broadleaf, lanceolate, shoots and flowers'
  return map
}
