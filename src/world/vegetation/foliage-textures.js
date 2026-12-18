import * as T from 'three'
import {paint} from '../../shared/utils/draw.js'

const tau=Math.PI*2
let barkMap,leafMap

export function plantRandom(x,z){
  let state=Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)
  return ()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return state/4294967296
  }
}

export function barkTexture(){
  if(barkMap)return barkMap
  const random=plantRandom(41,7)
  const map=paint(256,512,(c,w,h)=>{
    c.fillStyle='#dedbd4';c.fillRect(0,0,w,h)
    c.lineCap='round'
    for(let i=0;i<160;i++){
      const x=random()*w,y=random()*h,len=13+random()*82
      c.fillStyle=['#8d805c44','#64564937','#fff8de66','#858d6261'][i%4]
      c.beginPath();c.ellipse(x,y,2+random()*10,len*.5,(random()-.5)*.32,0,tau);c.fill()
    }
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
  barkMap=map
  return barkMap
}

// Four greyscale cutouts share one material. Leave gutters for the lower mip levels.
export function leafTexture(){
  if(leafMap)return leafMap
  const random=plantRandom(73,58)
  const map=paint(1024,1024,c=>{
    function leaf(x,y,a,len,width,light){
      c.save();c.translate(x,y);c.rotate(a)
      c.fillStyle=`rgb(${light},${light},${light*.96})`
      c.beginPath();c.moveTo(0,0)
      c.quadraticCurveTo(len*.48,-width,len,0);c.quadraticCurveTo(len*.45,width,0,0);c.fill()
      if(len>14){
        c.fillStyle='#686f6240'
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.45,width,len,0);c.fill()
        c.strokeStyle='#fffedd88';c.lineWidth=.85
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.39,-width*.09,len*.87,0);c.stroke()
      }
      c.restore()
    }
    for(let tile=0;tile<4;tile++){
      c.save();c.translate(tile%2*512,Math.floor(tile/2)*512)
      const twig=tile===2,bloom=tile===3,count=twig?10:bloom?14:52
      const shoots=[]
      for(let i=0;i<count;i++){
        // Unequal fans leave skylights between shoots, even after mip filtering.
        const a=i*2.39996+tile,d=Math.sqrt((i+.5)/count)*(182+21*Math.sin(5*a+tile)+16*Math.cos(3*a))
        const x=256+Math.cos(a)*d*.94,y=248+Math.sin(a)*d*.91
        shoots.push({x,y,a:Math.atan2(y-382,x-256),reach:Math.min(61,240-Math.max(Math.abs(x-256),Math.abs(y-256)))})
        if(bloom)continue
        c.strokeStyle=twig?'#978261':'#797564';c.lineWidth=twig?4:1.9
        c.beginPath();c.moveTo(256,twig?465:387)
        c.quadraticCurveTo(253+(x-256)*.42,y+51,x,y);c.stroke()
      }
      for(const {x,y,a,reach} of shoots.sort((l,r)=>r.y-l.y)){
        const light=(bloom?191:157)+(410-y)*.098+random()*41
        for(let j=0;j<(twig?9:bloom?6:28);j++){
          const phi=j*2.39996+a,d=random()**.58*reach*(twig?.31:.7)
          const px=x+Math.cos(phi)*d,py=y+Math.sin(phi)*d
          if(bloom){
            const size=7+random()*12
            c.save();c.translate(px,py);c.rotate(phi);c.scale(1,.6+random()*.4)
            for(let s=0;s<5;s++){
              c.rotate(tau/5)
              const v=light+random()*42
              c.fillStyle=`rgb(${v},${v*.98},${v*.94})`
              c.beginPath();c.ellipse(size*.59,0,size*.57,size*.44,0,0,tau);c.fill()
            }
            c.fillStyle='#ffcc58';c.beginPath();c.arc(0,0,size*.27,0,tau);c.fill();c.restore()
          }else{
            const len=Math.min(reach-d,(twig?39:tile?26:20)*(.65+random()*.8))
            leaf(px,py,a+(random()-.5)*4.8,len,len*(tile===1?.43:.72),light+random()*49)
          }
        }
      }
      c.restore()
    }
  })
  map.name='Garden broadleaf, lanceolate, shoots and flowers'
  leafMap=map
  return leafMap
}

export function leafMaterial(seasonal=false){
  const mat=new T.MeshLambertMaterial({map:leafTexture(),vertexColors:true,side:T.DoubleSide,alphaTest:.35,alphaToCoverage:true})
  if(!seasonal)return mat
  const season=mat.userData.leafSeason={value:0}
  // sky.js wraps this hook to animate the same vertex stream. Off-season flower
  // cards use the twig quadrant of the atlas so the canopy retains its volume.
  mat.onBeforeCompile=shader=>{
    shader.uniforms.leafSeason=season
    shader.vertexShader='uniform float leafSeason;\n'+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
      bool flower=uv.x>.5 && uv.y<.5;
      bool summerFlower=color.r>.55 && color.g<.065 && color.b<.035;
      if(flower && leafSeason!=(summerFlower?1.:0.)){
        vMapUv.x-=.5;
        vColor.rgb=vec3(.16,.36,.074);
        flower=false;
      }
      if(!flower){
        float leafVariation=.5+.5*sin(position.x*.31+sin(position.z*.23)*3.+position.y*.48);
        if(leafSeason==0.) vColor.rgb*=vec3(1.12,1.1,.95);
        if(leafSeason==1.) vColor.rgb*=vec3(.69,.86,1.09);
        if(leafSeason==2.) vColor.rgb=mix(vColor.rgb,vec3(1.4,.71,.18)*vColor.g,smoothstep(.47,.95,leafVariation));
        if(leafSeason==3.) vColor.rgb=mix(vColor.rgb*vec3(.92,.8,1.),vec3(.21,.26,.11),.24*leafVariation);
      }`)
  }
  return mat
}
