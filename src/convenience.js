import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from './draw.js'

const green=0x007653,orange=0xf48222,red=0xd7382f,cream=0xfff9eb,metal=0x354446,oak=0xd7aa74
const packaging=[0xefb932,0xc83432,0x58ada2,0x35698c,0xf4ebcf,0xda7139,0x81a346,0x85494b]

function lit(map){
  return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.84,color:0x686868})
}

function fascia(k,w,h,y,z){
  const map=paint(1024,Math.round(1024*h/w),(c,W,H)=>{
    c.fillStyle='#fffef6';c.fillRect(0,0,W,H)
    for(const [color,start,end] of [['#ff761a',.1,.29],['#008457',.35,.65],['#e52c23',.71,.9]]){
      c.fillStyle=color;c.fillRect(0,H*start,W,H*(end-start))
    }
    c.fillStyle='#fffef6';c.fillRect(W/2-H*2.04,0,4.08*H,H)
    c.textBaseline='middle';c.textAlign='center'
    c.font=`900 ${H*.91}px Arial,sans-serif`;c.fillStyle='#df291f';c.fillText('7',W/2-1.54*H,H*.56)
    c.font=`900 ${H*.57}px Arial,sans-serif`;c.fillStyle='#006c48';c.fillText('-ELEVEN',W/2+.29*H,H*.56,H*3.04)
  })
  k.box(metal,0,y,z-.16,w+.08,h+.08,.29)
  k.mesh(new T.PlaneGeometry(w,h),lit(map),0,y,z,false).name='7-Eleven'
}

function glass(){
  return new T.MeshStandardMaterial({color:0xb2e5ef,transparent:true,opacity:.21,depthWrite:false,roughness:.18})
}

// One display face. The cabinet behind it supplies the collision volume.
function stock(k,x,z,w,rows,seed,drinks=false){
  const count=Math.floor(w/(drinks?.24:.29)),pitch=w/count
  for(let j=0;j<rows;j++){
    const y=.23+j*.38
    k.box(cream,x,y,z,w,.055,.39)
    k.box(drinks?metal:green,x,y,z+.201,w,.04,.017)
    for(let i=0;i<count;i++){
      const u=x+(i-(count-1)/2)*pitch,n=Math.floor(i/3)+j*3+seed
      const color=packaging[n%packaging.length],height=.21+.034*(n%3)
      if(drinks){
        k.cyl(color,u,y+.03+height/2,z,.083,height)
        k.cyl(cream,u,y+.044+height,z,.047,.039)
      }else{
        k.box(color,u,y+.03+height/2,z,pitch-.026,height,.24)
        k.box(n%2?cream:orange,u,y+.076,z+.124,pitch*.77,.046,.013)
      }
      if(i%3===0)k.box(0xffe6a6,u,y,z+.218,.12,.052,.013)
    }
  }
}

export function shopFront(k){
  // Local +Z faces the road. Rotate the whole shop so text and meshes share the same basis.
  k.local(471,-420.05,1,1,1,()=>{
    const {box,wall,mesh,sign}=k,pane=glass(),stone=0xd9cbb5,brick=0x924231
    const glow=new T.MeshStandardMaterial({color:cream,emissive:0xfff3d2,emissiveIntensity:.78})
    box(stone,26.9,4.63,1.31,75.94,.28,2.62)
    box(brick,26.9,4.82,2.52,75.94,.22,.32)
    box(0x69615b,26.9,.025,1.42,75.94,.05,2.82,null,false)
    // The western end is a single narrow bay. The longer arcade runs east to x=406.
    const bays=[[-9.5,3],...Array.from({length:8},(_,i)=>[11.55+i*7.1,7.1])]
    for(const [x,w] of bays){
      const count=w>3?4:2
      box(0x253735,x,2.24,.64,w,4.44,.38)
      for(let i=0;i<count;i++){
        const a=x+w*((i+.5)/count-.5)
        box(i%2?0x486265:0x3b5159,a,1.83,.86,w/count-.08,3.29,.06)
        box(0xb9c7bb,a,1.12,.91,w/count-.09,.052,.036)
        box(0x56747a,a,3.91,.86,w/count-.08,.68,.06)
        if(i===1||i===2)box(0xbda573,x+(i===1?-.13:.13),1.18,.97,.045,.56,.075)
      }
      for(const side of [-1,1]){
        const a=x+side*(w/2-.13)
        box(stone,a,2.24,1.03,.26,4.49,1.26)
        box(0x918476,a,.33,1.05,.28,.66,1.28)
      }
      wall(x,.89,w,.25,4.46)
    }
    sign('饼屋',11.55,3.92,1.05,2.45,.72,0,true)
    box(brick,27,5.54,.66,8.9,1.65,1.37)
    sign('如意坊',27,5.54,1.38,6.6,1.44)
    sign('如意坊',-9.5,3.94,1.04,2.28,.63)

    box(0x314844,0,2.2,.33,15.98,4.4,.13)
    mesh(new T.PlaneGeometry(15.72,2.98),glow,0,1.67,.41,false)
    for(const side of [-1,1]){
      const x=4.72*side
      box(metal,x,.16,.96,6.37,.32,.97)
      box(0x547070,x,1.26,.52,6.24,2.13,.08)
      stock(k,x,.84,6.14,5,side+2,side===1)
      mesh(new T.PlaneGeometry(6.32,2.88),pane,x,1.71,1.38,false)
      mesh(new T.BoxGeometry(5.96,.048,.095),glow,x,3.06,1.12,false)
      for(let j=0;j<=4;j++)box(metal,side*(1.56+j*1.585),1.61,1.4,.072,3.22,.112)
      wall(x,.99,6.34,.91,3.21)
      const door=side*.763
      mesh(new T.PlaneGeometry(1.49,2.76),pane,door,1.46,1.23,false)
      for(const u of [side*.025,side*1.496])box(metal,u,1.48,1.25,.044,2.93,.075)
      for(const [i,c] of [red,green,orange].entries())box(c,door,1.11+i*.065,1.284,1.426,.055,.016)
      box(cream,side*.142,1.31,1.34,.038,.53,.062)
      box(metal,door,.076,1.24,1.51,.103,.085)
    }
    box(metal,0,2.96,1.25,3.08,.18,.31)
    box(metal,0,3.19,1.39,15.97,.13,.19)
    box(green,0,.062,2.06,2.98,.022,1.19,null,false)
    fascia(k,15.91,1.13,3.86,1.79)

    // Two outward faces on the projecting blade are legible from either end of the arcade.
    const blade=lit(paint(256,256,c=>{
      c.fillStyle='#007653';c.fillRect(0,0,256,256)
      c.fillStyle='#fffef4';c.fillRect(15,15,226,226)
      c.textAlign='center';c.fillStyle='#df3025';c.font='900 238px Arial';c.fillText('7',128,216)
      c.fillStyle='#ff761a';c.fillRect(61,51,99,32)
      c.fillStyle='#fffef4';c.fillRect(30,115,196,46)
      c.fillStyle='#007653';c.font='900 43px Arial';c.fillText('ELEVEN',128,154,188)
    }))
    box(metal,-7.36,4.43,2.99,.12,.18,1.53)
    box(metal,-7.36,3.81,3.22,.17,1.15,1.15)
    for(const side of [-1,1])mesh(new T.PlaneGeometry(1.09,1.09),blade,-7.36+side*.09,3.81,3.22,false).rotateY(side*Math.PI/2)
  },Math.PI,'Ruyi_Store')
}

export function shopInterior(k,{box,wall,sign,solid,plant}){
  const zone='Ruyi_Interior',pane=glass()
  const white=new T.MeshStandardMaterial({color:cream,emissive:0xfff9df,emissiveIntensity:.9})
  k.local(0,0,1,1,1,()=>{
    // Keep the payment surface low and its centre clear of screens and merchandise.
    solid(oak,0,-1.35,4.52,.8,.93)
    box(cream,0,.96,-1.35,4.62,.075,.86)
    box(metal,0,.07,-.942,4.5,.14,.025)
    for(const [i,c] of [red,green,orange].entries())box(c,0,.63+i*.097,-.941,4.51,.074,.025)
    for(const side of [-1,1]){
      const x=side*1.91
      box(metal,x,3.78,-1.35,.026,1.45,.026)
      box(green,x,2.87,-1.35,.14,.57,.19)
      plant(side*6.71,6.58);wall(side*6.71,6.58,.65,.65,.73)
    }
    box(cream,0,2.87,-1.35,3.7,.57,.18)
    sign('收银台',0,2.87,-1.248,2.28,.5,0,true)
    box(metal,.91,1.03,-1.37,.41,.065,.32)
    box(metal,.91,1.19,-1.42,.086,.3,.086)
    box(metal,.91,1.38,-1.42,.61,.4,.072)
    box(0x92dccf,.91,1.38,-1.378,.55,.33,.015)
    for(let i=0;i<3;i++)box(green,.87,1.47-i*.079,-1.368,.38-i*.05,.023,.006)
    box(metal,-.67,1.084,-1.19,.23,.15,.29,[-.27,0,0])
    box(0x72b3ae,-.67,1.155,-1.15,.18,.025,.19,[-.27,0,0])
    // Glass warming case with two trays beside the till.
    for(const y of [1.027,1.279,1.53])box(0xd19b52,-1.62,y,-1.38,1.03,.047,.57)
    for(const x of [-2.1,-1.14])box(metal,x,1.28,-1.62,.045,.52,.045)
    k.mesh(new T.PlaneGeometry(1,.47),pane,-1.62,1.28,-1.084,false)
    for(const y of [1.12,1.37])for(let j=0;j<3;j++){
      const x=-1.92+j*.3
      k.orb(0xd28941,x,y,-1.35,.132,.072,.117)
      k.orb(0xf4c670,x,y+.025,-1.35,.111,.056,.096)
    }
    // Service sideboard with two coffee dispensers and paper cups.
    solid(0x48605d,0,-3.71,4.45,.73,.95)
    box(cream,0,.99,-3.71,4.54,.09,.81)
    for(const x of [-1.45,1.45]){
      box(metal,x,1.405,-3.78,.72,.75,.46)
      box(0x202f32,x,1.29,-3.54,.52,.38,.09)
      box(0x88cdb7,x,1.65,-3.54,.43,.12,.04)
      k.cyl(cream,x,1.142,-3.46,.08,.2)
      for(let j=0;j<6;j++)k.cyl(cream,x-Math.sign(x)*.55,1.11+j*.048,-3.48,.077,.14)
    }
    // Back-wall cold cases. The room's own sign occupies the wall above this strip.
    fascia(k,14.46,.84,2.73,-6.82)
    for(let j=0;j<6;j++){
      const x=(j-2.5)*2.4
      solid(metal,x,-7.37,2.39,.76,2.31)
      wall(x,-6.84,2.4,.37,2.31)
      box(0x789897,x,1.19,-7.01,2.34,2.16,.12)
      stock(k,x,-6.82,2.32,5,j,true)
      k.mesh(new T.PlaneGeometry(2.32,2.08),pane,x,1.15,-6.55,false)
      k.mesh(new T.BoxGeometry(2.29,.059,.12),white,x,2.2,-6.69,false)
      for(const s of [-1,1]){
        box(metal,x+s*1.164,1.15,-6.55,.052,2.3,.08)
        box(cream,x+s*.087,1.14,-6.49,.033,.56,.06)
      }
      box(metal,x,1.15,-6.56,.045,2.23,.06)
    }
    for(const side of [-1,1]){
      for(const [i,c] of [red,green,orange].entries())box(c,side*7.795,2.66+i*.18,0,.034,.14,15.76)
      for(const z of [-2.6,2.76]){
        const x=side*3.89
        solid(metal,x,z,.96,3.54,.2)
        wall(x,z,.96,3.54,1.72)
        box(cream,x,.92,z,.112,1.52,3.53)
        box(green,x,1.72,z,.99,.09,3.6)
        for(const s of [-1,1])box(oak,x,.94,z+s*1.756,.97,1.48,.067)
      }
    }
  },0,zone)
  for(const side of [-1,1])for(const z of [-2.6,2.76]){
    for(const face of [-1,1]){
      k.local(side*3.89+face*.263,z,1,1,1,()=>{
        stock(k,0,0,3.42,4,(z>0?3:0)+side+1+face+1)
      },-face*Math.PI/2,zone)
    }
    k.local(side*7.34,z,1,1,1,()=>{
      solid(0xe7d6bc,0,-.195,3.58,.38,2.21)
      stock(k,0,.19,3.52,5,z>0?1:4)
      wall(0,.2,3.58,.43,2.21)
      sign(z>0?'休闲零食':'方便食品',0,2.18,.315,2.33,.36,0,true)
    },side*Math.PI/2,zone)
  }
  return [0,-2.14]
}

export function shopKeeper(scene){
  const skin=0xe6ae88,hair=0x362829,pants=0x30373d
  const fabric=new T.MeshLambertMaterial({vertexColors:true})
  // Merge each rigid part independently. No scenery batches belong to the character.
  function joint(parent,name,x,y,z){
    const group=new T.Group()
    group.position.set(x,y,z);group.name=name;parent.add(group)
    return group
  }
  function part(parent,draw){
    const pieces=[],color=new T.Color()
    function add(geo,c,x,y,z){
      const g=geo.index?geo.toNonIndexed():geo
      g.translate(x,y,z);color.set(c)
      const rgb=new Float32Array(g.attributes.position.count*3)
      for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i)
      g.setAttribute('color',new T.BufferAttribute(rgb,3));pieces.push(g)
    }
    const oval=(c,x,y,z,w,h,d)=>add(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z)
    const box=(c,x,y,z,w,h,d,r=.014)=>add(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z)
    draw(oval,box,add)
    const mesh=new T.Mesh(mergeGeometries(pieces),fabric)
    mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh)
  }
  const root=joint(scene,'Shopkeeper',0,0,0),body=joint(root,'Apron',0,.86,0)
  const head=joint(body,'Head',0,.656,0),eyes=joint(head,'Eyes',0,.019,-.155)
  part(root,(_,box)=>{
    for(const s of [-1,1]){
      box(pants,s*.119,.46,0,.197,.84,.223,.082)
      box(0x252d30,s*.119,.076,-.045,.206,.134,.304,.058)
      box(0xe5d9cd,s*.119,.022,-.045,.213,.044,.311)
    }
  })
  part(body,(oval,box)=>{
    box(cream,0,.241,0,.51,.575,.345,.102)
    oval(skin,0,.521,0,.094,.14,.095)
    for(const s of [-1,1])box(green,s*.144,.414,0,.052,.208,.343,.025)
    box(green,0,.219,-.161,.378,.394,.055,.023)
    box(green,0,.027,-.019,.512,.322,.371,.043)
    box(0x005842,0,.039,-.205,.318,.169,.021)
    box(orange,0,.119,-.218,.316,.016,.009)
    box(red,0,.498,-.097,.165,.052,.074)
  })
  const badge=paint(256,96,(c,w,h)=>{
    c.fillStyle='#fff8ec';c.fillRect(0,0,w,h)
    c.fillStyle='#d73224';c.fillRect(0,0,18,h)
    c.fillStyle='#184838';c.font='bold 65px Microsoft YaHei, sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.fillText('红阿姨',136,50,208)
  })
  const tag=new T.Mesh(new T.PlaneGeometry(.168,.063).rotateY(Math.PI),new T.MeshStandardMaterial({map:badge}))
  tag.name='NameBadge';tag.position.set(.058,.335,-.191);body.add(tag)
  part(head,(oval,box,add)=>{
    oval(skin,0,.012,0,.182,.204,.17)
    oval(hair,0,.088,.043,.207,.194,.193)
    oval(hair,0,.192,.203,.119,.108,.112)
    oval(0x983e37,0,.17,.167,.124,.038,.093)
    for(const s of [-1,1]){
      oval(skin,s*.175,.005,0,.029,.052,.033)
      oval(hair,s*.162,.09,-.044,.038,.098,.072)
      oval(hair,s*.074,.151,-.079,.109,.073,.089)
      oval(0xd88972,s*.104,-.025,-.135,.033,.015,.009)
      box(hair,s*.069,.061,-.158,.052,.009,.01)
    }
    oval(skin,0,-.007,-.168,.019,.025,.018)
    add(new T.TorusGeometry(.046,.006,6,14,1.75).rotateZ(-Math.PI/2-.875),0x873f38,0,-.018,-.161)
  })
  part(eyes,oval=>{
    for(const s of [-1,1]){
      oval(0x2b2321,s*.069,0,0,.012,.017,.009)
      oval(cream,s*.069-.003,.006,-.008,.0035,.0035,.002)
    }
  })
  const arms=[-1,1].map(s=>{
    const arm=joint(body,s<0?'LeftArm':'RightArm',s*.263,.412,0)
    part(arm,(oval,box)=>{
      box(cream,0,-.056,0,.184,.298,.201,.081)
      box(green,0,-.179,0,.176,.036,.193)
      box(orange,0,-.15,0,.181,.017,.195)
      oval(skin,0,-.229,0,.07,.106,.072)
    })
    const elbow=joint(arm,'Elbow',0,-.288,0)
    part(elbow,oval=>{
      oval(skin,0,-.095,0,.064,.162,.065)
      oval(skin,0,-.259,0,.057,.086,.062)
      oval(skin,-s*.044,-.239,-.027,.026,.043,.03)
    })
    return {arm,elbow,s}
  })
  root.traverse(o=>{o.userData.zone='Shopkeeper'})
  function animate(t=0){
    const greet=Math.max(0,Math.cos(t*.96))**8
    body.position.y=.86+.005*Math.sin(t*2.46)
    head.rotation.set(-.035-.125*greet,Math.sin(t*.93)*.125,.043*Math.sin(t*1.5))
    eyes.scale.y=1-.94*Math.max(0,Math.cos(1.64*t+1.82))**220
    for(const {arm,elbow,s} of arms){
      const wave=s>0?greet:0
      arm.rotation.set(.22+.26*wave,0,s*(.114+.59*wave))
      elbow.rotation.set(1.27+.037*Math.sin(t*2.4+s)+.88*wave,0,wave*.34*Math.sin(t*11))
    }
  }
  animate(0)
  return {root,animate}
}
