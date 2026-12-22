import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {buildingPalette} from './building-palette.js'
import {brickSurface} from '../../shared/materials/photo-surfaces.js'
import {ruyiPassage} from '../map/layout.js'
import {paint} from '../../shared/utils/draw.js'

const ivory=0xe8e0cf,concrete=0xbeb6a6,slate=0x3e5065,frame=0x713836,iron=0x374044

// Keep the brick bond at the same scale on the fronts, returns and soffits.
function masonry(k,id,draw){
  const parts=[]
  draw((x,y,z,w,h,d)=>{
    const part=new T.BoxGeometry(w,h,d),uv=part.attributes.uv
    for(let i=0;i<uv.count;i++){
      const u=i<8?d:w,v=i>=8&&i<16?d:h
      uv.setXY(i,uv.getX(i)*u/3.84,(uv.getY(i)*v+y-h/2)/3.84)
    }
    parts.push(part.translate(x,y,z))
  })
  const mesh=k.mesh(mergeGeometries(parts),brickSurface(buildingPalette(id).wall),0,0,0)
  mesh.name=id===11?'Chunlin_Brickwork':'Ruyi_Brickwork'
  mesh.userData.source=id===11?'720yun 09-宿舍-8719296.jpg':'720yun 08-饭堂-8719289.jpg'
}

// A shallow tiled overhang with individual sloping roll tiles and round end caps.
function eave({box,cyl},x,y,z,w,depth){
  const pitch=.19,rise=depth*Math.tan(pitch),count=Math.round(w/.31)
  box(slate,x,y+rise/2,z-depth/2,w,.078,depth/Math.cos(pitch),[pitch,0,0])
  for(let i=0;i<count;i++){
    const u=x+w*((i+.5)/count-.5)
    cyl(0x475b72,u,y+.029+rise/2,z-depth/2,.076,depth/Math.cos(pitch)+.12,[Math.PI/2+pitch,0,0])
    cyl(0x2f4056,u,y+.014,z+.064,.083,.036,[Math.PI/2,0,0])
  }
}

// The navigation ground is level here. Compress the risers to keep feet on the path.
function apron({box},width,back,front,count){
  const tread=.37,top=.079
  box(0xc59988,0,top-.06,(back+front)/2,width,.12,front-back,null,false)
  for(let i=0;i<count;i++){
    const y=top-(top-.022)*i/count,z=front+i*tread,w=width+i*.08
    box(0xb98575,0,y-.05,z+tread/2,w,.1,tread,null,false)
    box(0xe0bba3,0,y,z+tread-.033,w,.008,.055,null,false)
    for(let j=-5;j<=5;j++)box(0x946b60,j*w/12,y,z+tread/2,.014,.005,tread-.07,null,false)
  }
}

// Static props share the gate's local transform and never register as doors or walls.
const tyre=new T.TorusGeometry(.313,.024,6,24)
function parkedBike({instance,box,cyl,beam},x,y,z,color,style){
  const rubber=0x242629,steel=0xb3b5aa,compact=style==='compact',city=style!=='sport'
  const direction=compact?-1:1,scale=compact?.792:1
  const pt=(u,h,d=0)=>[x+direction*u*scale,y+h*scale,z+d*scale]
  const rear=pt(-.56,.337),front=pt(.56,.337),crank=pt(-.065,.296,.055)
  const seat=pt(-.23,.84),stem=pt(.415,.816),bar=pt(.37,1.08)
  for(const [u,h] of [rear,front]){
    instance(tyre,rubber,u,h,z,scale,scale,scale)
    instance(tyre,steel,u,h,z,.91*scale,.91*scale,.5*scale,null,false)
    for(let j=0;j<6;j++)box(steel,u,h,z,.009,.56*scale,.009,[0,0,j*Math.PI/6],false)
    cyl(iron,u,h,z,.038,.13,[Math.PI/2,0,0])
  }
  const joint=crank.map((v,i)=>v+(seat[i]-v)*(city?.38:.79))
  for(const [a,b] of [[rear,seat],[rear,crank],[crank,seat],[crank,stem],[joint,stem],[front,stem]])beam(color,a,b,.023)
  beam(steel,stem,bar,.018)
  beam(iron,pt(.32,1.08,-.25),pt(.42,1.08,.25),.022)
  box(compact?0xf1b632:0x402c25,...seat,.265,.064,.14)
  cyl(iron,...crank,.093*scale,.043,[Math.PI/2,0,0])
  beam(steel,crank,pt(.047,.21,.1),.014)
  box(rubber,...pt(.047,.21,.12),.09,.029,.104)
  beam(iron,crank,pt(-.26,0,.19),.012)
  if(city){
    box(iron,...pt(-.61,.734),.428,.034,.164)
    for(const u of [-.78,-.44])beam(steel,rear,pt(u,.73),.01)
  }
  if(style==='basket'){
    box(color,...pt(-.31,.32,.071),.55,.09,.038)
    box(steel,...pt(.586,.751),.266,.021,.31)
    for(const s of [-1,1]){
      box(steel,...pt(.586,.993,s*.18),.33,.017,.017)
      box(steel,...pt(.586+s*.16,.993),.017,.017,.37)
      for(let i=-2;i<=2;i++)beam(steel,pt(.586+i*.06,.75,s*.15),pt(.586+i*.078,.99,s*.18),.007)
    }
  }
}

// Raised donation cabinet with a recessed pull flap beside the right jamb.
function clothesBin({box,mesh}){
  const x=2.36,z=2.47,green=0x139956
  box(green,x,.824,z,.84,1.27,.676)
  box(0x0a653e,x,1.604,z-.05,.82,.35,.57)
  box(0x149351,x,1.623,z+.278,.54,.271,.114)
  box(0x075336,x,1.464,z+.342,.531,.038,.092)
  box(0x82bd65,x,1.489,z+.382,.425,.021,.037)
  box(0x70b556,x,1.82,z,.68,.056,.77)
  for(const s of [-1,1]){
    for(const t of [-1,1])box(green,x+s*.37,.14,z+t*.3,.086,.125,.074)
    box(green,x+s*.361,1.605,z,.125,.34,.68)
    box(0x76b852,x+s*.41,1.788,z,.174,.056,.77,[0,0,-s*.39])
    box(0x164e32,x+s*.299,.682,z+.34,.015,.571,.014)
  }
  const map=paint(336,636,c=>{
    c.textAlign='center';c.font='bold 31px sans-serif'
    for(const [i,text] of ['旧衣捐赠助力公益','文明佛山更加美丽'].entries()){
      c.fillStyle='#b1d770';c.fillRect(2+i*287,39,47,484)
      c.fillStyle='#304a2c';Array.from(text).forEach((ch,j)=>c.fillText(ch,26+i*287,83+j*58))
    }
    c.fillStyle='white';c.font='bold 67px sans-serif';c.fillText('拉 ↓',168,104)
    c.fillRect(63,212,210,94);c.fillStyle='#ae3135';c.font='bold 45px sans-serif';c.fillText('♡',168,251)
    c.font='bold 23px sans-serif';c.fillText('旧衣捐赠',168,285)
    c.fillStyle='#e1f4ca';c.font='19px sans-serif';c.fillText('衣服、鞋帽、纺织品',168,340)
    for(let j=0;j<5;j++)c.fillRect(77,395+j*34,j%2?124:168,8)
  })
  mesh(new T.PlaneGeometry(.84,1.59),new T.MeshLambertMaterial({map,transparent:true,depthWrite:false}),x,.985,z+.35,false).name='Chunlin_ClothesDonation'
}

// 720yun 09-宿舍-8719296, looking straight at 春霖园. The deep white beam
// and its two corbels stand in front of the recessed wall carrying the name.
export function chunlinPorch(k){
  const {box}=k
  apron(k,16.6,1.26,2.94,4)
  clothesBin(k)
  if(!k.dynamicFleet)parkedBike(k,6.95,.079,2.5,0xc23940,'sport')
  masonry(k,11,brick=>{
    brick(0,4.91,0,19.1,2.08,3.97)
    brick(0,6.32,3.84,21.58,.72,.46)
    brick(0,6.32,-2.53,21.58,.72,.28)
    for(const s of [-1,1]){
      brick(s*10.61,6.32,.54,.36,.72,6.14)
      brick(s*9.1,2.83,1.87,1.02,5.22,1.04)
      brick(s*5.41,2.92,2.067,.67,5.46,.21)
      brick(s*12.38,4.06,-.32,5.8,.45,1.88)
      for(const u of [9.82,12.38,14.97])brick(s*u,2.17,-.94,.6,3.68,.75)
    }
  })
  box(ivory,0,6.01,.61,21.46,.24,6.75)
  box(ivory,0,5.635,2.03,18.97,.64,.6)
  box(concrete,0,5.323,2.05,18.89,.073,.64)
  for(let i=-5;i<=5;i++)box(ivory,i*1.86,5.784,3.01,.21,.26,1.97)
  eave(k,0,6.706,4.18,21.66,.91)
  for(const s of [-1,1]){
    const x=s*9.1,pilaster=s*5.41
    box(ivory,pilaster,2.74,2.22,.212,3.27,.105)
    for(const y of [.25,.96,4.72])box(ivory,pilaster,y,2.16,.96,.226,.4)
    box(ivory,x,.21,1.87,1.21,.34,1.22)
    for(const [y,w,d] of [[5.13,1.25,1.33],[5.32,1.62,1.56],[5.76,2.17,2.12]]){
      box(ivory,x,y,1.93,w,.19,d)
    }
    for(const u of [-.52,.52])box(ivory,x+u,5.584,2.24,.274,.43,1.84)
    box(ivory,x,5.564,2.05,1.93,.39,.33)
    box(ivory,s*12.38,3.64,-.66,5.82,.41,1.22)
    eave(k,s*12.38,4.31,.71,5.83,1.15)
    for(const u of [11.1,13.67]){
      const a=s*u
      box(0x465658,a,2.08,-.76,1.93,2.38,.14)
      for(const dx of [-.97,.97])box(ivory,a+dx,2.08,-.631,.144,2.54,.196)
      for(const dy of [-1.2,1.2])box(ivory,a,2.08+dy,-.631,1.94,.14,.196)
      for(const dx of [-.86,0,.86])box(frame,a+dx,2.08,-.644,.071,2.27,.099)
      for(let i=-2;i<=2;i++)box(frame,a,2.08+i*.547,-.638,1.76,.064,.092)
    }
    for(let i=0;i<9;i++)box(0xa45a44,s*(9.64+i*.276),.54,-.583,.145,.7,.26)
    box(ivory,s*10.77,.928,-.596,2.51,.146,.45)
  }
}

// Paired segmental arches. The reveal follows the same curve as the trim.
function arcade({instance}){
  const arch=new T.Shape(),spandrel=new T.Shape(),r=2.77,h=3.56,t=.24
  arch.moveTo(-r-t,0);arch.lineTo(-r-t,h+t)
  arch.quadraticCurveTo(0,h+1.48+t,r+t,h+t)
  arch.lineTo(r+t,0);arch.lineTo(r,0);arch.lineTo(r,h)
  arch.quadraticCurveTo(0,h+1.48,-r,h);arch.lineTo(-r,0);arch.closePath()
  spandrel.moveTo(-r-t,h+t);spandrel.quadraticCurveTo(0,h+1.48+t,r+t,h+t)
  spandrel.lineTo(r+t,5.16);spandrel.lineTo(-r-t,5.16);spandrel.closePath()
  const extrude=shape=>new T.ExtrudeGeometry(shape,{depth:1,curveSegments:16,bevelEnabled:false})
  const rim=extrude(arch),head=extrude(spandrel)
  for(const x of [-9.94,9.94]){
    instance(rim,ivory,x,0,4.34,1,1,1.48)
    instance(head,0xb46250,x,0,4.41,1,1,1.28)
  }
}

// Two rows of open ceramic blocks in each of the five balcony lights.
function fretwork({instance}){
  const body=new T.Shape(),hole=new T.Path()
  body.moveTo(-.5,-.5);body.lineTo(-.5,.5);body.lineTo(.5,.5);body.lineTo(.5,-.5);body.closePath()
  hole.moveTo(.18,-.18)
  for(let i=0;i<4;i++)hole.absarc(.18*Math.cos(i*Math.PI/2),.18*Math.sin(i*Math.PI/2),.18,(i-1)*Math.PI/2,(i+1)*Math.PI/2,false)
  body.holes.push(hole)
  const unit=new T.ExtrudeGeometry(body,{depth:.11,curveSegments:3,bevelEnabled:false})
  return (x,y,z,w,n)=>{
    for(let i=0;i<n;i++)for(const v of [-.153,.153]){
      instance(unit,iron,x+w*((i+.5)/n-.5),y+v,z,w/n,.306,1,null,false)
    }
  }
}

function ruyiBridge(k,screen){
  const {box}=k
  // The gallery spans the throat of the covered pedestrian passage.
  box(concrete,0,4.44,2.51,11.8,.32,2.07)
  box(0xdad3c5,0,4.983,3.26,11.79,.834,.56)
  box(ivory,0,6.11,3.25,11.83,.196,.72)
  for(let i=-2;i<=2;i++){
    const x=i*2.32
    screen(x,5.706,3.39,1.68,6)
    for(const s of [-1,1])box(0xdad3c5,x+s,5.706,3.25,.32,.612,.58)
  }
  for(let i=0;i<5;i++)box(concrete,0,4.68+i*.15,3.543,11.75,.012,.009,null,false)
  for(const x of [-4.64,-2.32,0,2.32,4.64])box(ivory,x,4.21,2.56,.165,.17,2.07)
  box(0x675d54,0,7.12,1.65,11.79,4.83,.23)
  for(const x of [-3.9,0,3.9]){
    box(0xab9f8e,x,7.7,2.03,.26,3.06,.44)
    box(0x303435,x+1.03,7.01,1.887,1.44,1.65,.17)
    for(const u of [.37,1.03,1.69])box(frame,x+u,7.04,1.99,.072,1.68,.083)
    for(const y of [7.29,7.86])box(frame,x+1.03,y,1.99,1.47,.085,.083)
  }
  for(const y of [8.18,8.93])box(0xad9e8e,0,y,2,11.56,.155,.46)
  // Return landing below the existing bridge soffit, clear of the main approach.
  const x=4.29,n=11,run=.27,rise=.178,landing=6.12-n*run,level=n*rise+.078
  k.wall(x,3.95,2.27,4.32,2.41)
  k.wall(-5.57,3.46,.4,4.02,4.12)
  box(0x966455,x,level/2,(landing+1.79)/2,2.21,level,landing-1.79)
  box(0x362e29,x,level+1.12,1.804,2.22,2.24,.17)
  box(0xbeafa0,x,4.071,3.28,2.29,.122,.31)
  for(let j=0;j<5;j++)box(0x674b43,x+1.05-j*.421,level+.085*(j+1),2.23,.429,.17*(j+1),.653)
  for(let i=0;i<n;i++){
    const z=6.12-(i+.5)*run,h=(i+1)*rise+.078
    box(0xad7968,x,h/2,z,2.2,h,run)
    box(0xd2a28b,x,h,z+.014,2.22,.039,run)
    if(i%2===0)for(const s of [-1,1])box(iron,x+s*1.064,h+.422,z,.038,.852,.038)
  }
  for(const u of [x-1.064,x+1.064]){
    k.beam(frame,[u,1.026,6.12],[u,1.026+n*rise,landing],.078,true)
    box(frame,u,1.026+n*rise,(landing+1.95)/2,.078,.078,landing-1.95)
    box(ivory,u,2.14,3.28,.18,4.28,.32)
  }
  // Notice cases and exposed conduit along the left reveal of the passage.
  box(0xd3cbbd,-5.57,2.138,3.46,.29,4.276,3.98)
  for(const z of [2.54,4.11]){
    box(iron,-5.348,1.838,z,.168,1.37,1.451)
    for(let i=0;i<3;i++){
      const v=z+(i-1)*.452
      box([0x99c6c5,0xd5c8b3,0xadbaa4][i],-5.258,1.838,v,.032,1.25,.418)
      for(let j=0;j<5;j++)box(0x687978,-5.238,2.28-j*.145,v,.014,.033,.294,null,false)
    }
  }
  for(const y of [3.68,3.81])k.beam(iron,[-5.254,y,1.66],[-5.254,y,5.41],.056)
  for(const z of [2.27,3.72,5.02])box(iron,-5.36,3.665,z,.206,.084,.064)
}

function ruyiHall(k){
  const {box,wall}=k,{half,clearance}=ruyiPassage
  box(0xb8a794,0,-.034,-11.07,half*2+.1,.096,25.94)
  box(0xc4bfad,0,clearance+.06,-11.3,half*2+.8,.16,26.1)
  for(let i=-2;i<=2;i++)box(0x857d71,i,.018,-11.08,.016,.008,25.91,null,false)
  for(let i=0;i<26;i++)box(0x8e8379,0,.017,1.51-i,half*2,.008,.015,null,false)
  for(let i=0;i<=6;i++){
    const z=.05-i*4
    box(0xb4afa1,0,3.931,z,half*2,.31,.37)
    box(0x6d625d,0,3.763,z,1.47,.054,.194)
    box(0xfff7cc,0,3.728,z,1.31,.036,.166)
    for(const s of [-1,1]){
      const x=half*s
      box(ivory,x,1.97,z,.382,3.94,.399)
      box(0x796a61,x,.28,z,.457,.56,.47)
      if(i===6)continue
      box(0xa69781,x+s*.11,2.06,z-2,.22,4.12,3.96)
      box(0x415357,x-s*.044,1.99,z-2,.094,2.49,3.44)
      for(let j=-1;j<=1;j++)box(frame,x-s*.116,1.985,z-2+j*.865,.088,2.52,.062)
      for(const y of [.745,2.64,3.24])box(frame,x-s*.1,y,z-2,.113,.071,3.48)
      box(0xcabda7,x-s*.073,.65,z-2,.27,.16,3.52)
    }
  }
  for(const s of [-1,1]){
    wall(s*half,-12,.37,24.02,4.17)
    wall(s*6.34,5.57,1.19,1.07,9.3);wall(s*13.36,5.18,.91,1.22,9.3)
    box(0x917c6d,s*4.34,2.02,.14,2.86,4.09,.28)
    box(0x776055,s*4.34,.32,.32,2.86,.65,.12)
    box(0xb3a79c,s*3.01,2.07,.69,.21,4.14,1.37)
    box(0x594b3d,s*2.6,3.47,-11.92,.088,.1,24.09)
  }
}

// 08 front/right: shallow shop displays on the existing shell, behind the
// side arches. The playable convenience store is a separate bay farther east.
function ruyiShops({box,sign,cyl,mesh}){
  for(const s of [-1,1]){
    const x=s*9.65
    box(0xb6ab99,x+s*.18,2.26,.115,7.98,4.52,.19)
    box(0xab9e8b,s*13.694,2.23,.62,.224,4.46,1.01)
    box(0xc59988,x,.025,.91,7.62,.104,1.66,null,false)
    box(0xd9cfba,x+s*.18,4.5,1.29,7.98,.19,2.24)
    box(0x6b5447,x,4.364,1.62,2.21,.1,.22)
    box(0xfff4d6,x,4.303,1.62,2.08,.028,.185)
    for(let i=0;i<21;i++)box(0x948878,x,.25+i*.195,.214,7.62,.009,.01,null,false)
  }
  // Cream fascia, dark centre recess, yellow notices and blue kick panels.
  const x=11.28
  box(0x453933,x,1.39,.259,4.5,2.66,.084)
  box(0xc8b898,x,3.04,.62,4.58,.756,.86)
  sign('可玛特超市',x,3.04,1.056,4.48,.696,0,true)
  for(const s of [-1,1]){
    const u=x+s*1.59
    box(0x5c7775,u,1.38,.874,1.24,2.53,.097)
    for(const dx of [-.62,0,.62])box(frame,u+dx,1.38,.96,.057,2.58,.12)
    for(const y of [.137,2.652])box(frame,u,y,.95,1.3,.09,.152)
    box(0xe0c14c,u-s*.31,2.19,.945,.53,.754,.029)
    for(let j=0;j<6;j++)box(0x887034,u-s*.31,2.42-j*.093,.965,.41,.024,.014,null,false)
    box(s>0?0xc47963:0xdabc48,u+s*.304,2.22,.945,.483,.67,.029)
    for(const dx of [-.31,.31]){
      box(0x477e99,u+dx,.413,.944,.551,.427,.027)
      for(let i=-1;i<=1;i++)box(i===0?0xf4cb67:ivory,u+dx+i*.114,.4,.968,.078,.306-.085*Math.abs(i),.021)
    }
    box(iron,x+s*.829,1.373,.664,.063,2.58,.624)
    box(0xb9ae88,x+s*.786,1.26,.998,.042,.54,.048)
  }
  const goods=[0xb57a38,0x91a999,0xbc5344,0xdac79c]
  for(let j=0;j<3;j++){
    const y=.77+j*.41
    box(0xa78263,x,y,.465,1.55,.059,.27)
    for(let i=0;i<9;i++)box(goods[(i+j)%4],x+(i-4)*.16,y+.164,.489,.123,.267,.115)
  }
  box(0x7c5943,x,.454,.746,1.56,.748,.36)
  box(0xc1a488,x,.863,.765,1.64,.07,.44)
  box(0x495355,x-.435,1.06,.736,.418,.31,.14)
  box(0x4e785a,7.63,2.125,.24,2.64,.303,.048)
  for(let i=0;i<3;i++){
    const u=6.81+i*.838
    box([0xa8bfad,0x7caeaf,ivory][i],u,1.46,.244,.633,.904,.052)
    for(let j=0;j<4;j++)box(0x586b64,u,1.73-j*.118,.279,.473,.035,.013,null,false)
  }
  // Bank glazing and 24-hour marker visible through the opposite arch.
  box(0x354144,-10.37,1.496,.36,6,2.84,.202)
  for(let i=0;i<4;i++){
    const u=-12.57+i*1.47
    box(i===2?0x364040:0x52605e,u,1.49,.512,1.41,2.726,.098)
    box(frame,u,1.34,.577,1.47,.097,.027)
  }
  for(const u of [-9.04,-8.79])box(ivory,u,1.317,.624,.042,.672,.064)
  box(0x37232a,-10.37,3.306,.563,6,.85,.28)
  const map=paint(1024,144,(c,w,h)=>{
    c.fillStyle='#241b20';c.fillRect(0,0,w,h)
    c.fillStyle='#ff6057';c.font='bold 81px sans-serif';c.textAlign='center'
    c.fillText('中国银行顺德分行',w/2,83)
    c.fillStyle='#813236';c.fillRect(0,98,w,46)
    c.fillStyle='#dfac62';c.font='bold 32px serif';c.fillText('中国银行顺德分行心系南方医科大学',w/2,132)
  })
  mesh(new T.PlaneGeometry(5.94,.83),new T.MeshBasicMaterial({map}),-10.37,3.306,.713,false).name='Ruyi_BankBanner'
  box(ivory,-12.834,1.831,.692,.918,2.106,.209)
  sign('24h',-12.834,2.438,.807,.781,.568)
  box(0x217568,-12.834,1.472,.812,.761,1.181,.049)
  cyl(0x235d98,-11.918,.391,.895,.213,.627)
}

// 720yun 08-饭堂-8719289. The main 如意坊 door has its own axis, 27 m from the shop.
export function ruyiPorch(k){
  const {box,beam}=k,screen=fretwork(k)
  ruyiHall(k)
  apron(k,26.82,1.72,6.17,3)
  arcade(k)
  ruyiBridge(k,screen)
  ruyiShops(k)
  if(!k.dynamicFleet){
    parkedBike(k,8.12,0,7.59,0x295388,'compact')
    parkedBike(k,7.29,0,8.11,0xecead9,'basket')
  }
  masonry(k,24,brick=>{
    for(const s of [-1,1]){
      const pier=s*6.34,wing=s*9.94
      brick(pier,5.59,5.57,1.18,7.82,1.03)
      for(const side of [-1,1])brick(pier+side*.431,5.59,6.13,.25,7.82,.185)
      brick(pier,8.35,6.131,.64,.19,.18)
      brick(pier,9.19,6.131,.64,.35,.18)
      brick(s*13.36,5.59,5.18,.82,7.82,1.03)
      brick(wing,7.26,4.88,6.02,4.28,.56)
      brick(wing,5.69,5.386,6.02,1.13,.512)
      brick(wing,8.96,5.386,6.02,.97,.512)
      brick(wing,7.36,5.394,.36,2.24,.51)
      brick(s*13.56,6.87,3.08,.4,5.11,3.53)
      brick(s*5.84,6.87,3.64,.23,5.11,3.64)
    }
  })
  for(const s of [-1,1]){
    const pier=s*6.34,wing=s*9.94
    for(const [u,w,z] of [[pier,1.37,5.63],[s*13.36,.98,5.18]]){
      box(0xd8c6a9,u,.9,z,w,1.8,1.28)
      box(ivory,u,1.86,z,w+.25,.22,1.53)
      box(concrete,u,1.702,z,w+.11,.09,1.39)
      for(let i=1;i<=7;i++)box(0xb9a583,u,i*.21,z+.643,w,.017,.009,null,false)
    }
    box(ivory,pier,8.73,6.103,.275,.275,.083,[0,0,Math.PI/4])
    box(ivory,pier,9.457,5.62,1.55,.17,1.55)
    box(concrete,pier,9.315,5.62,1.36,.12,1.37)
    box(0xd9cfba,wing,4.608,3.491,6.03,.184,2.29)
    for(const dx of [-1.52,0,1.52])box(ivory,wing+dx,4.42,3.419,.167,.23,2.19)
    for(const y of [5.09,6.24,8.51])box(ivory,wing,y,5.56,6.1,.145,.57)
    for(const u of [-1.58,1.58]){
      const x=wing+u
      box(s*u>0?0x779293:0x627f84,x,7.37,5.269,2.81,2.12,.13)
      for(const dx of [-1.36,-.9,.9,1.36])box(frame,x+dx,7.37,5.416,.058,2.14,.16)
      for(const y of [6.38,8.36])box(frame,x,y,5.423,2.8,.076,.16)
      box(frame,x,7.37,5.433,.767,.767,.126,[0,0,Math.PI/4])
      box(0x9eafb0,x,7.37,5.464,.673,.673,.136,[0,0,Math.PI/4])
      for(const a of [-1,1]){
        beam(frame,[x+a*.54,7.37,5.44],[x+a*.91,7.37,5.44],.054,true)
        beam(frame,[x,7.37+a*.54,5.44],[x,7.37+a,5.44],.054,true)
      }
      if(s>0){
        box(0x242729,x,5.678,5.661,2.72,.64,.036)
        screen(x,5.678,5.689,2.72,9)
      }
    }
  }
  box(ivory,0,9.62,3.47,27.52,.27,5.92)
  for(const x of [-2.09,2.09])box(ivory,x,9.304,3.87,.23,.4,4.97)
  for(const z of [2.26,4.56,6.05])box(concrete,0,9.321,z,11.62,.43,.29)
  box(0xc9c1ad,0,9.953,5.99,27.55,.583,.78)
  box(ivory,0,10.31,4.15,28.18,.2,6.52)
  for(let i=-5;i<=5;i++)box(ivory,i*2.52,9.958,6.44,.142,.38,.26)
  eave(k,0,10.47,7.53,28.27,2.22)
}
