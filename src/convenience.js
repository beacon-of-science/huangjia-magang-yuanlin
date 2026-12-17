import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from './draw.js'
import { buildingPalette } from './building-palette.js'
import { reflectedTrees } from './photo-surfaces.js'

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

// Keep the display inside the existing glazed bay, clear of the pavement and shop approach.
function bakeryWindow(k,x,w){
  const caseMap=paint(512,384,(c,W,H)=>{
    const g=c.createLinearGradient(0,0,0,H)
    g.addColorStop(0,'#44362d');g.addColorStop(.44,'#b88d62');g.addColorStop(1,'#514339')
    c.fillStyle=g;c.fillRect(0,0,W,H)
    for(let j=0;j<3;j++){
      const y=162+j*82
      c.fillStyle='#483425';c.fillRect(0,y-9,W,18)
      c.fillStyle='#ffe4ab';c.fillRect(0,y+4,W,4)
      for(let i=0;i<8;i++){
        const u=i*64+33
        c.fillStyle=['#e4ac60','#f6cb8b','#c18442'][(i+2*j)%3]
        c.beginPath();c.ellipse(u,y-23,28,16+j*2,-.16,0,Math.PI*2);c.fill()
        c.strokeStyle='#936038';c.lineWidth=3
        for(let n=-1;n<=1;n++){
          c.beginPath();c.moveTo(u+n*12-4,y-36);c.lineTo(u+n*12+4,y-27);c.stroke()
        }
      }
    }
    reflectedTrees(c,0,0,W,H,1,.24)
  })
  const display=new T.MeshStandardMaterial({map:caseMap,emissiveMap:caseMap,emissive:0xffffff,emissiveIntensity:.29,roughness:.42})
  const panel=new T.PlaneGeometry(w/4-.13,1.31)
  for(const side of [-1,1]){
    const u=x+side*w*3/8
    k.mesh(panel,display,u,1.35,.902,false).name='Ruyi_BakeryDisplay'
    k.box(oak,u,2.028,.926,w/4-.095,.061,.089)
    k.box(metal,u,.65,.94,w/4-.082,.092,.12)
  }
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

export function shopFront(k,shopDoor){
  // Local +Z faces the road. Rotate the whole shop so text and meshes share the same basis.
  k.local(...shopDoor.point,1,1,1,()=>{
    const {box,wall,mesh,sign}=k,pane=glass()
    const {trim:stone,wall:brick}=buildingPalette(24)
    pane.map=paint(512,256,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,0,h)
      g.addColorStop(0,'#bacfd8');g.addColorStop(.67,'#819e9b');g.addColorStop(1,'#4d6970')
      c.fillStyle=g;c.fillRect(0,0,w,h)
      reflectedTrees(c,0,0,w,h,3,.55)
    })
    const glow=new T.MeshStandardMaterial({color:cream,emissive:0xfff3d2,emissiveIntensity:.78})
    box(stone,26.9,4.63,1.31,75.94,.28,2.62)
    box(brick,26.9,4.82,2.52,75.94,.22,.32)
    box(metal,26.9,4.506,2.628,75.94,.076,.102)
    box(stone,26.9,4.978,2.54,75.94,.109,.43)
    box(0x69615b,26.9,.025,1.42,75.94,.05,2.82,null,false)
    const strip=new T.BoxGeometry(2.23,.06,.169)
    for(const x of [-5.29,0,5.29])mesh(strip,glow,x,4.46,2.17,false)
    // The western end is a single narrow bay. The longer arcade runs east to x=406.
    const bays=[[-9.5,3],...Array.from({length:8},(_,i)=>[11.55+i*7.1,7.1])]
    for(const [x,w] of bays){
      const count=w>3?4:2
      box(0x253735,x,2.24,.64,w,4.44,.38)
      box(metal,x,3.529,.98,w-.44,.1,.25)
      box(brick,x,4.355,1.09,w,.25,.51)
      mesh(strip,glow,x,4.455,1.974,false)
      for(let i=0;i<count;i++){
        const a=x+w*((i+.5)/count-.5)
        box(i%2?0x486265:0x3b5159,a,1.83,.86,w/count-.08,3.29,.06)
        box(metal,a,.158,.944,w/count,.207,.123)
        box(0x789091,a,3.2,.902,w/count-.09,.472,.02)
        box(metal,a,2.942,.924,w/count,.066,.092)
        box(0xb9c7bb,a,1.12,.91,w/count-.09,.052,.036)
        box(0x56747a,a,3.91,.86,w/count-.08,.68,.06)
        if(i===1||i===2)box(0xbda573,x+(i===1?-.13:.13),1.18,.97,.045,.56,.075)
      }
      for(const side of [-1,1]){
        const a=x+side*(w/2-.13)
        box(stone,a,2.24,1.03,.26,4.49,1.26)
        box(0x918476,a,.33,1.05,.28,.66,1.28)
        box(brick,a,2.484,1.652,.167,3.598,.075)
        box(stone,a,4.323,1.51,.32,.3,1.85)
      }
      wall(x,.89,w,.25,4.46)
    }
    bakeryWindow(k,...bays[1])
    sign('饼屋',11.55,3.92,1.05,2.45,.72,0,true)
    box(brick,27,5.54,.66,8.9,1.65,1.37)
    box(stone,27,6.395,.77,9.27,.145,1.67)
    for(const s of [-1,1]){
      box(stone,27+s*4.22,5.54,1.385,.22,1.58,.17)
      for(let i=0;i<3;i++)box(metal,27+s*(3.51+i*.19),5.54,1.39,.092,1.36,.16)
    }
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
  },shopDoor.yaw,'Ruyi_Store')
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
    // Receipt printer and a breakfast pickup tray, clear of the centre aisle.
    box(metal,1.38,1.077,-1.39,.256,.159,.26)
    box(0x213135,1.38,1.16,-1.38,.19,.012,.033)
    box(cream,1.38,1.212,-1.365,.146,.119,.006,[.24,0,0])
    for(let i=0;i<3;i++)box(metal,1.38,1.244-i*.019,-1.353-i*.0046,.095-i*.016,.006,.003,[.24,0,0])
    box(0x77dc99,1.462,1.12,-1.257,.033,.014,.008)
    box(green,1.894,1.017,-1.34,.633,.039,.38)
    box(oak,1.894,1.04,-1.34,.596,.012,.342)
    for(const x of [1.73,1.96]){
      k.cyl(cream,x,1.145,-1.392,.074,.198)
      k.cyl(orange,x,1.141,-1.392,.075,.06)
      k.cyl(green,x,1.25,-1.392,.083,.023)
      k.orb(cream,x+.06,1.109,-1.238,.1,.066,.064)
      box(0x254337,x+.06,1.091,-1.185,.085,.087,.024)
    }
    // Glass warming case with two trays beside the till.
    for(const y of [1.027,1.279,1.53])box(0xd19b52,-1.62,y,-1.38,1.03,.047,.57)
    for(const x of [-2.1,-1.14]){
      for(const z of [-1.62,-1.098])box(metal,x,1.28,z,.036,.52,.036)
      k.mesh(new T.PlaneGeometry(.515,.47),pane,x,1.28,-1.36,false).rotateY(x<-1.62?-Math.PI/2:Math.PI/2)
    }
    k.mesh(new T.PlaneGeometry(1,.47),pane,-1.62,1.28,-1.084,false)
    for(const y of [1.12,1.37])for(let j=0;j<3;j++){
      const x=-1.92+j*.3
      k.orb(0xd28941,x,y,-1.35,.132,.072,.117)
      k.orb(0xf4c670,x,y+.025,-1.35,.111,.056,.096)
      for(const u of [-.043,0,.043])k.orb(0xffe5ad,x+u,y+.071,-1.308,.009,.006,.017,[0,.4,0])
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
  const skin=0xeab18c,hair=0x39282a,pants=0x30373d,trim=0x005840,gold=0xf8be57,wine=0xb63234
  const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.82})
  // Merge each rigid part independently. No scenery batches belong to the character.
  function joint(parent,name,x,y,z){
    const group=new T.Group()
    group.position.set(x,y,z);group.name=name;parent.add(group)
    return group
  }
  function part(parent,draw){
    const pieces=[],color=new T.Color()
    function add(g,c,x=0,y=0,z=0){
      // Only rounded boxes arrive without indices. Keep shared vertices on curved surfaces.
      if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
      g.deleteAttribute('uv');g.translate(x,y,z);color.set(c)
      const rgb=new Float32Array(g.attributes.position.count*3)
      for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i)
      g.setAttribute('color',new T.BufferAttribute(rgb,3));pieces.push(g)
    }
    const oval=(c,x,y,z,w,h,d,tilt=0,yaw=0)=>add(new T.SphereGeometry(1,16,10).scale(w,h,d).rotateZ(tilt).rotateY(yaw),c,x,y,z)
    const box=(c,x,y,z,w,h,d,r=.014,tilt=0)=>add(new RoundedBoxGeometry(w,h,d,1,r).rotateZ(tilt),c,x,y,z)
    const profile=(c,depth,rows,z=0,steps=20)=>add(new T.LatheGeometry(rows.map(([y,r])=>new T.Vector2(r,y)),steps).scale(1,1,depth),c,0,0,z)
    const line=(c,r,points)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),points.length*3,r,6),c)
    // The curved bib and shoulder straps use horizontal rows from one edge of the cloth to the other.
    function panel(c,rows){
      const g=new T.PlaneGeometry(1,1,12,rows.length-1),p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const [y,x,w,z,bend=0,slope=0]=rows[Math.floor(i/13)],u=-2*p.getX(i)
        p.setXYZ(i,x+w*u,y,z+bend*u*u+slope*u)
      }
      g.computeVertexNormals();add(g,c)
    }
    draw({oval,box,add,profile,line,panel})
    const mesh=new T.Mesh(mergeGeometries(pieces),fabric)
    mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh)
  }
  const root=joint(scene,'Shopkeeper',0,0,0),body=joint(root,'Apron',0,.86,0)
  const head=joint(body,'Head',0,.565,-.009),eyes=joint(head,'Eyes',0,.128,-.136)
  part(root,({box})=>{
    for(const s of [-1,1]){
      box(pants,s*.109,.465,0,.195,.842,.219,.08)
      box(0x252d30,s*.109,.076,-.045,.183,.134,.29,.058)
      box(0xe5d9cd,s*.109,.021,-.045,.19,.042,.297)
    }
  })
  part(body,({oval,box,profile,panel,line})=>{
    profile(cream,.73,[[0,.212],[.17,.2],[.31,.231],[.394,.225],[.45,.207],[.477,.166],[.506,.075],[.506,0]])
    profile(skin,.95,[[.48,.089],[.526,.065],[.59,.061],[.645,.083]])
    profile(green,.76,[[-.196,0],[-.196,.256],[-.172,.259],[.021,.236],[.153,.209],[.159,0]])
    profile(trim,.76,[[-.19,.258],[-.174,.261]])
    profile(trim,.77,[[.106,.222],[.15,.214]])
    panel(green,[[.378,0,.153,-.175,.038],[.311,0,.16,-.18,.041],[.217,0,.166,-.172,.046],[.142,0,.177,-.16,.051]])
    panel(trim,[[.379,0,.154,-.177,.038],[.36,0,.156,-.179,.039]])
    panel(trim,[[.085,0,.14,-.18,.025],[-.037,0,.14,-.197,.029],[-.069,0,.115,-.199,.019]])
    panel(orange,[[.092,0,.142,-.182,.025],[.08,0,.142,-.184,.026]])
    for(const s of [-1,1]){
      // Straps pass over the shoulder and under the bib fasteners.
      const strap=[[.5,s*.122,.022,0],[.484,s*.122,.022,-.073,0,s*.021],[.46,s*.122,.022,-.118,0,s*.014],
        [.411,s*.124,.022,-.143,0,s*.011],[.356,s*.126,.022,-.154,0,s*.01]]
      panel(green,strap)
      const back=strap.map(([y,x,w,z,b,slope=0])=>[y,x,w,-z,b,-slope]).reverse()
      panel(green,[[.13,s*.127,.022,.134],[.31,s*.126,.022,.157,0,-s*.01],...back])
      oval(gold,s*.125,.366,-.158,.01,.01,.005)
      panel(0xf1dfc5,[[.519,s*.068,.016,-.061],[.472,s*.072,.044,-.136],[.412,s*.065,.002,-.168]])
      line(wine,.014,[[s*.077,.519,.004],[s*.064,.502,-.078],[s*.033,.475,-.132],[0,.457,-.159]])
    }
    box(wine,-.016,.422,-.17,.031,.082,.017,.008,-.38)
    box(red,.021,.432,-.17,.029,.068,.018,.007,.52)
    oval(red,0,.457,-.163,.026,.021,.021)
    box(trim,.046,.302,-.179,.18,.071,.017,.007)
    box(0x244b54,-.108,.29,-.164,.013,.112,.014,.006,-.08)
    box(gold,-.112,.331,-.173,.013,.021,.009,.004,-.08)
    panel(0x09684f,[[.303,-.105,.034,-.17,.003],[.222,-.105,.034,-.161,.003]])
  })
  const badge=paint(256,96,(c,w,h)=>{
    c.fillStyle='#fff8ec';c.fillRect(0,0,w,h)
    c.fillStyle='#d73224';c.fillRect(0,0,18,h)
    c.fillStyle='#184838';c.font='bold 65px Microsoft YaHei, sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.fillText('红阿姨',136,50,208)
  })
  const tag=new T.Mesh(new T.PlaneGeometry(.168,.063).rotateY(Math.PI),new T.MeshStandardMaterial({map:badge}))
  tag.name='NameBadge';tag.position.set(.046,.302,-.188);body.add(tag)
  part(head,({oval,profile,line})=>{
    profile(skin,.97,[[0,0],[.004,.052],[.03,.099],[.078,.139],[.124,.148],[.18,.147],[.23,.126],[.272,.068],[.28,0]],-.008,36)
    // Side part, swept fringe and a low bun gathered with the neckerchief colour.
    oval(hair,0,.162,.043,.163,.155,.144)
    oval(wine,0,.119,.164,.091,.081,.03)
    oval(hair,0,.118,.203,.095,.084,.075)
    oval(0x493032,.05,.24,-.088,.12,.061,.079,-.38)
    oval(hair,-.099,.224,-.071,.064,.05,.072,.68)
    line(0x674340,.003,[[-.046,.253,-.146],[.023,.243,-.165],[.088,.218,-.158],[.141,.175,-.097]])
    for(const s of [-1,1]){
      oval(skin,s*.145,.104,.003,.023,.04,.026)
      oval(0xd78c72,s*.151,.106,-.013,.012,.024,.011)
      oval(gold,s*.151,.076,-.019,.01,.011,.009)
      oval(hair,s*.139,.169,-.036,.029,.075,.057,-s*.12)
      oval(0xe4987d,s*.088,.087,-.116,.025,.011,.005,0,-s*.66)
      line(hair,.0046,[[s*.029,.161,-.149],[s*.056,.171,-.142],[s*.076,.17,-.132],[s*.092,.163,-.12]])
    }
    oval(skin,0,.104,-.149,.013,.028,.013)
    oval(0xe6a17d,0,.09,-.155,.017,.01,.011)
    line(0xaf534c,.006,[[-.032,.059,-.125],[0,.051,-.123],[.032,.059,-.125]])
    line(0x783a37,.0035,[[-.043,.069,-.13],[-.026,.06,-.129],[0,.056,-.128],[.026,.06,-.129],[.043,.069,-.13]])
  })
  // Put the lids and pupils on concentric spheres before flattening the whole socket.
  // The lids then sweep over the iris without shrinking it during a blink.
  const sockets=[-1,1].map(s=>{
    const socket=joint(eyes,'EyeSocket',s*.057,0,0)
    socket.rotation.y=-s*.38;socket.scale.set(.028,.021,.011)
    const gaze=joint(socket,'Gaze',0,0,0),lid=joint(socket,'UpperLid',0,0,0)
    const cap=(r,angle)=>new T.SphereGeometry(r,24,8,0,Math.PI*2,0,angle)
    part(socket,({add})=>{
      add(new T.SphereGeometry(1,24,14),0xfff6e9)
      add(cap(1.07,Math.PI/2).rotateX(Math.PI-.43),skin)
    })
    part(gaze,({add,oval})=>{
      add(cap(1.015,.56).rotateX(-Math.PI/2),0x623928)
      add(cap(1.023,.39).rotateX(-Math.PI/2),0x251e23)
      oval(0xffffff,.128,.191,-1,.11,.14,.032)
    })
    part(lid,({add})=>{
      add(cap(1.09,Math.PI/2),skin)
      add(new T.TorusGeometry(1.088,.067,6,24,Math.PI).rotateX(-Math.PI/2),hair)
    })
    return {gaze,lid,s}
  })
  const arms=[-1,1].map(s=>{
    const arm=joint(body,s<0?'LeftArm':'RightArm',s*.215,.42,0)
    const elbow=joint(arm,'Elbow',0,-.27,0),wrist=joint(elbow,'Wrist',0,-.232,0)
    const fingers=joint(wrist,'Fingers',0,-.075,0)
    part(arm,({profile,oval})=>{
      profile(cream,1.1,[[-.165,.074],[-.111,.08],[-.025,.086],[.019,.083],[.052,.066],[.073,.039],[.08,0]])
      profile(green,1.1,[[-.185,0],[-.185,.076],[-.18,.079],[-.152,.079],[-.152,.073]])
      profile(orange,1.1,[[-.146,.079],[-.136,.08]])
      profile(skin,1.04,[[-.27,.051],[-.221,.055],[-.163,.064]])
      oval(skin,0,-.268,0,.052,.052,.053)
    })
    part(elbow,({profile,oval})=>{
      profile(skin,.96,[[-.233,.032],[-.199,.033],[-.12,.045],[-.066,.052],[-.029,.053],[0,.05]])
      oval(skin,0,-.229,0,.032,.033,.03)
    })
    function digit(add,a,b,r){
      const mid=a.clone().lerp(b,.5),axis=b.clone().sub(a)
      const g=new T.CapsuleGeometry(r,axis.length(),3,8)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()))
      add(g,skin,mid.x,mid.y,mid.z)
    }
    part(wrist,({add,oval,box})=>{
      box(skin,0,-.045,0,.092,.092,.046,.022)
      oval(skin,-s*.026,-.045,.011,.026,.04,.018,-s*.33)
      const thumb=new T.Vector3(-s*.055,-.064,.02)
      digit(add,new T.Vector3(-s*.029,-.034,.011),thumb,.016)
      digit(add,thumb,new T.Vector3(-s*.066,-.091,.029),.013)
    })
    part(fingers,({add})=>{
      for(const [i,length] of [.075,.084,.077,.061].entries()){
        const x=s*(i-1.5)*.022,r=.011-i*.0005
        const base=new T.Vector3(x,0,0),bend=new T.Vector3(x*1.13,-length*.56,.002)
        digit(add,base,bend,r)
        digit(add,bend,new T.Vector3(x*1.29,-length,.009+i*.001),r*.9)
      }
    })
    return {arm,elbow,wrist,fingers,s}
  })
  root.traverse(o=>{o.userData.zone='Shopkeeper'})
  function animate(t=0){
    // Absolute time also gives the room exporter a reproducible open-eyed wave at t=.3.
    const phase=T.MathUtils.euclideanModulo(t+1,7.6)-1,breath=Math.sin(t*2.17)
    const ease=(a,b)=>T.MathUtils.smoothstep(phase,a,b)
    const lift=ease(-.64,-.04)-ease(1.36,2.05),bend=ease(-.54,.08)-ease(1.24,1.92)
    const wave=ease(-.07,.21)-ease(1.03,1.37),beat=(phase-.12)*8.9
    const nod=ease(-.24,.1)-ease(.1,.52),glance=ease(3.53,3.74)-ease(4.4,4.67)
    const blink=at=>ease(at-.078,at)-ease(at+.018,at+.152)
    const closed=blink(1.92)+blink(5.27)
    body.position.y=.86+.0035*breath
    body.rotation.set(-.024*lift,.017*Math.sin(t*1.14),.016*lift)
    head.rotation.set(.03-.105*nod-.072*glance+.01*breath,.062*Math.sin(t*.89)+.074*glance,-.049*lift+.017*Math.sin(t*1.39))
    for(const {gaze,lid,s} of sockets){
      lid.rotation.x=.55-.047*lift-1.04*closed
      gaze.rotation.set(.04-head.rotation.x-.19*glance,.095*s-head.rotation.y+.18*glance,0)
    }
    for(const {arm,elbow,wrist,fingers,s} of arms){
      const up=s>0?lift:0,flex=s>0?bend:0,swing=s>0?wave:0
      const idle=.018*Math.sin(2.17*t+s)*(1-up)
      arm.position.y=.42+.016*up
      arm.rotation.set(.39+.61*up+idle,0,s*(.135+.4*up))
      elbow.rotation.set(1.38+.59*flex-idle,s*.405*(1-flex),-.535*flex-.17*swing*Math.sin(beat),'ZYX')
      wrist.rotation.set(-.065+.18*flex,-s*.09,s*.045+.31*swing*Math.sin(beat-.53),'ZYX')
      fingers.rotation.x=-.22+.19*flex+.047*swing*Math.sin(beat-.92)
    }
  }
  animate(0)
  return {root,animate}
}
