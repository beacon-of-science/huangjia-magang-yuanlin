import {tint} from './avatar-mesh.js'

const sides=[-1,1],tau=Math.PI*2
const {abs,sin,cos,exp,max,min}=Math
const bell=x=>exp(-x*x)

// Dimensions here are millimetres relative to the eye line. The last two
// columns sculpt the bridge and tip directly into the facial surface.
function complexion(m,{skin,style,hero}){
  const jaw=hero?1:[1.05,.92,1.08,1,.96,.93][style]
  const rows=[[-113,3,6,-53],[-110,20,29,-42],[-104,34*jaw,46,-32],[-96,45*jaw,55,-26],
    [-84,57*jaw,69,-12],[-67,70*jaw,80,-5],[-53,78,87,1,1,11],
    [-40,83,92,6,4,12],[-35,85,94,8,12,13],[-29,87,95,9,17,11],
    [-21,90,96,11,14,9],[-9,90,97,12,9,9],[1,89,98,12,6,10],
    [15,89,100,11,2,12],[32,90,101,10],[57,89,99,10],
    [84,81,89,12],[106,63,71,13],[124,31,36,15],[128,2,3,15]]
  const front=(x,y,[,w,d,z,nose=0,bridge=1])=>z-d*max(0,1-(x/w)**2)**.44
    -nose*bell(x/bridge)+2.8*bell((abs(x)-36)/23)*bell(y/12)
    -3.7*bell((abs(x)-49)/25)*bell((y+27)/19)-3*bell(x/21)*bell((y+60)/14)
  function depth(x,y){
    const k=rows.findIndex(r=>r[0]>=y),a=rows[k-1],b=rows[k]
    const t=(y-a[0])/(b[0]-a[0])
    return front(x,y,a)*(1-t)+front(x,y,b)*t
  }
  const shade=tint(skin,0x843d31,.48)
  m.surface(skin,36,rows.length-1,(u,v,i,j)=>{
    const row=rows[j],[y,w,d,z]=row,angle=(u-.5)*tau,a=angle-.56*sin(angle)
    const x=w*sin(a),cheek=bell((abs(x)-50)/22)*bell((y+26)/16)
    const shadow=.28*(1-cos(a))+.39*bell((y+112)/20)+.28*bell((y-83)/34)
    let color=tint(skin,shade,min(1,shadow))
    if(cos(a)>0){
      color=tint(color,0xe06d62,.38*cheek+.14*bell(x/14)*bell((y+30)/10))
      color=tint(color,shade,.35*bell((abs(x)-33)/22)*bell((y-7)/12))
    }
    return [x,y,cos(a)>0?front(x,y,row):z-d*cos(a),color]
  },true)
  for(const s of sides){
    // A raised helix, inset concha and rounded lobe, tilted towards the face.
    const ear=[[.01,12,shade],[.74,9,shade],[1,3,shade],[.94,-5,skin],[.78,-9,skin],
      [.64,-8,tint(skin,0xda6956,.41)],[.51,-4,tint(skin,0x9d4035,.55)],[.01,-6,shade]]
    m.surface(skin,16,ear.length-1,(u,v,i,j)=>{
      const [r,z,c]=ear[j],a=u*tau
      return [s*(91+14*r*cos(a)+3*r*sin(a)-z*.47),-14+29*r*sin(a),z+12*r*cos(a)+5*r*sin(a),c]
    },true,s<0)
    m.surface(shade,6,2,(u,v)=>{
      const x=s*(5+6.6*u),y=-37.4+1.8*u+v*1.9*sin(Math.PI*u)
      return [x,y,depth(x,y)-.95,v===.5?tint(skin,0x7b362e,.75):shade]
    },false,s<0)
  }
  return depth
}

function eyes(m,look,depth){
  const {style,skin,hair,hero}=look
  const lift=hero?2:[1,3,1,2,-1,3][style],w=hero?20:[18,20,19,18,20,19][style]
  const h=hero?9.7:[8.4,10,8,8.7,9.8,9.4][style],center=36
  const line=tint(hair,0x170f1c,.53),fold=tint(skin,0x712e27,.42)
  for(const s of sides){
    const base=x=>lift*(abs(x)-center)/w
    const curve=t=>max(0,1-t*t)**.75
    const eyeZ=(x,y)=>depth(x,y)-1.55-3.8*curve((abs(x)-center)/w)
    const at=(t,k)=>[s*(center+w*t),lift*t+k*h*curve(t)]
    const close=(x,y)=>{
      const target=base(x)-4.3*curve((abs(x)-center)/w)
      return [(target-y)*.993,depth(x,target)-depth(x,y)]
    }
    // The iris is clipped to the almond opening, including during a blink.
    m.eyelid(close,()=>{
      m.surface(0xfffaf2,12,4,(u,v)=>{
        const [x,y]=at(2*u-1,v*1.86-.76)
        return [x,y,eyeZ(x,y),v===1?0xb9a098:0xfff8ed]
      },false,s<0)
      const cx=s*(center-1.1),cy=1.4
      function disk(x0,y0,r,offset,colors,n){
        m.surface(line,n,colors.length-1,(u,v,i,j)=>{
          const x=x0+(1-v)*r*cos(u*tau),t=(abs(x)-center)/w
          const y=min(y0+(1-v)*r*sin(u*tau),base(x)+h*curve(t))
          const color=Array.isArray(colors[j])?colors[j][y>cy?0:1]:colors[j]
          return [x,y,eyeZ(x,y)-offset-v*.3,color]
        },true)
      }
      disk(cx,cy,h*.925,.6,[line,[0x412326,hero?0xa86637:0x8c5030],0x251a23,0x15131b],16)
      disk(cx+3.1,cy+3,2.45,1.35,[0xfffdf6,0xffffff],9)
      disk(cx-3.4,cy-3.6,1.06,1.3,[0xffdb9a,0xffedc0],6)
      m.surface(fold,10,1,(u,v)=>{
        const t=2*u-1,[x,y]=at(t,-.76)
        return [x,y-(1-v)*curve(t)*1.7,eyeZ(x,y)-.32]
      },false,s<0)
    })
    // Keep the dark lash edge the same thickness as the lid comes down.
    m.eyelid(x=>close(x,base(x)+h*curve((abs(x)-center)/w)),()=>{
      m.surface(line,14,1,(u,v)=>{
        const t=2*u-1,[x,y]=at(t,1.04)
        return [x+s*max(0,t)**5*2,y+(v-.34)*(.65+3.15*curve(t)+.45*t),eyeZ(x,y)-2.1]
      },false,s<0)
    })
    m.surface(fold,10,1,(u,v)=>{
      const t=1.85*u-.91,[x,y]=at(t,1.09),py=y+4.2+v*curve(t)*1.35
      return [x,py,depth(x,py)-1]
    },false,s<0)
    m.surface(hair,10,2,(u,v)=>{
      const x=s*(15+45*u),arch=hero?5.6:4+style%3
      const y=23+sin(u*Math.PI)*arch-2*u+(v-.5)*(1-u**3)*(.44+.56*min(1,u*8))*(hero?7.4:6)
      return [x,y,depth(x,y)-1.7-sin(v*Math.PI)*1.6,v===0?line:hair]
    },false,s<0)
  }
}

function smile(m,{skin,style,hero,smile},depth){
  const width=smile?32:hero?25:21+style%4,lip=tint(skin,0xb04341,.49),shade=0x813b34
  const levels=[[-6.5,tint(skin,0xd86055,.25)],[-3.4,lip],[-1.5,shade],[.9,shade],[2.8,lip]]
  m.surface(lip,16,levels.length-1,(u,v,i,j)=>{
    const t=2*u-1,x=t*width,[off,c]=levels[j],full=1-t*t
    const y=-61+(smile?13:hero?6.4:5+style%3)*t*t+off*full+.8*t+1.3*bell((abs(x)-6)/4)*v
    return [x,y,depth(x,y)-.9-1.6*full*sin(v*Math.PI),c]
  })
}

function hairstyle(m,{hero,style,hair,bag}){
  const bob=style===4,hat=style===2,tied=style===1||style===5
  const dark=tint(hair,0x110f1b,.48),shine=tint(hair,0x986453,.21)
  const part=style===3||bob?-1:1,crown=hero?151:hat?132:tied?140:148
  m.surface(hair,40,12,(u,v,i,j)=>{
    const t=max(0,(j-1)/11)
    const a=(u-.5)*tau,front=(1+cos(a))*.5
    const edge=-84+154*front**1.23+13*bell((abs(a)-1.57)/.22)
    const low=Math.asin((edge-23)/max(112,crown-23))
    const phi=low+(Math.PI/2-low)*t,r=cos(phi)*(j===0?.68:1)
    const flow=a+part*.55*t,groove=sin(14*flow)+.4*sin(25*flow)
    const width=hat?98:104+groove*1.2
    const y=23+(crown-23)*sin(phi)+(j===0?8:0)+(1-t)**4*groove*3
    const glint=bell((y-86)/43)*(.46+.28*groove)
    return [sin(a)*r*width+part*9*t*t,y,11-cos(a)*r*(117+groove),tint(dark,shine,.21+glint)]
  },true)
  const lock=(points,flip=part,color=hair)=>{
    // Sample the halfway point of each cubic segment to round the sweep.
    const sections=[]
    for(let i=0;i<points.length;i++){
      const [x,y,z,w,d]=points[i],light=bell((i-1.9)/1.45)
      const tone=u=>tint(i===points.length-1?dark:color,shine,light*(.37+.54*cos(tau*(u-.09))**4))
      if(i){
        const mid=points[i].map((q,k)=>(9*(q+points[i-1][k])-points[max(0,i-2)][k]-points[min(i+1,points.length-1)][k])/16)
        mid[0]*=flip;sections.push([...mid,tone])
      }
      sections.push([x*flip,y,z,w,d,tone])
    }
    m.strand(color,sections,8)
  }
  for(const s of sides){
    const temple=hat?[[60,81,-27,9,7],[73,64,-34,14,11],[82,47,-37,13,11]]:
      [[62,97,-36,13,10],[80,77,-38,23,20],[89,54,-42,18,15]]
    lock([...temple,
      [89,28,-38,13,13],[86,5,-34,9,8],[85,-13,-32,.5,.6]],s,dark)
    if(bob){
      lock([[47,115,19,16,39],[79,90,15,31,73],[98,29,10,23,81],
        [102,-50,19,23,83],[96,-110,13,18,68],[77,-144,-11,2,24]],s)
      lock([[48,100,-36,14,20],[82,79,-51,21,28],[99,21,-55,13,22],
        [99,-45,-47,13,19],[89,-97,-56,9,16],[68,-124,-74,.5,.5]],s)
    }
  }
  if(bob)m.loft(dark,[[-136,74,40,63],[-114,101,60,70],[-54,111,58,78],[22,106,55,78],[93,79,39,71]],16)
  if(tied){
    for(const s of sides){
      lock([[-12,89,-74,10,15],[14,103,-82,21,15],[51,99,-76,23,15],
        [76,78,-58,18,12],[93,41,-43,8,7],[93,4,-39,.6,.5]],s)
      lock([[64,85,-53,8,8],[83,57,-51,12,9],[88,28,-46,7,7],
        [86,-5,-51,5,4],[92,-40,-42,.5,.5]],s)
    }
  }else if(!hat){
    // Alternate broad overlapping locks and fine tips along the side part.
    const fall=hero?0:style===3?8:-5
    lock([[24,111,-21,5,7],[9,132,-46,20,17],[-28,124,-73,23,21],
      [-61,96,-81,25,18],[-79,66,-67,17,13],[-87,30+fall,-53,.5,.5]])
    lock([[36,117,-25,4,9],[19,130,-56,23,17],[-9,116,-88,24,18],
      [-33,88,-99,22,16],[-52,63,-93,15,12],[-71,40+fall,-78,.4,.6]])
    lock([[36,112,-44,4,8],[27,116,-77,16,15],[7,98,-101,18,16],
      [-12,71,-108,15,11],[-26,53+fall*.6,-105,9,7],[-42,37+fall,-96,.6,.4]])
    lock([[38,115,-43,5,8],[52,116,-65,18,13],[65,98,-82,20,16],
      [74,73,-81,17,15],[84,39+fall,-58,.4,.5]])
    lock([[39,110,-51,5,8],[38,107,-83,15,14],[45,87,-98,17,12],
      [54,65,-95,12,9],[66,42+fall,-80,.3,.4]])
    if(hero){
      lock([[32,107,-73,5,7],[30,94,-92,12,13],[19,78,-106,11,10],
        [10,53,-108,9,6],[1,31,-105,.4,.3]])
      lock([[39,118,17,7,9],[13,143,0,12,17],[-17,141,-17,13,16],
        [-46,135,-13,7,10],[-71,133,-6,.2,.4]])
      lock([[7,126,-56,2,6],[-10,127,-84,5,5],[-37,106,-103,5,5],
        [-59,80,-101,4,3],[-79,64,-87,.2,.3]],1,shine)
      lock([[33,119,-44,4,3],[33,121,-79,5,5],[28,108,-101,6,4],
        [18,95,-114,5,4],[-4,72,-119,.3,.3]],1,shine)
    }
  }else{
    m.loft(bag,[[47,109,124,9],[62,111,125,9],[101,102,117,10],
      [134,78,90,11],[153,42,56,12],[159,6,9,12]],20)
    m.egg(bag,0,46,-94,108,8,91,[.07,0,0])
    m.egg(0xf2b75a,0,159,12,9,6,9)
    m.block(0xfff4dc,0,86,-115,20,20,5,0,[-.22,0,.785])
  }
  if(tied){
    const bun=style===5,y=bun?124:66,z=bun?89:121
    m.egg(0xdba451,0,y,z,40,37,28)
    m.egg(hair,0,y+14,z+27,54,53,48)
    if(!bun)lock([[0,103,127,15,18],[0,85,150,44,39],[3,35,168,45,41],
      [12,-34,174,39,36],[26,-109,154,32,26],[19,-154,161,18,16],[0,-173,182,1,1]],1)
  }
  if(style===3||style===5){
    const rim=style===3?0x302831:0x8a5636
    for(const s of sides){
      const ring=Array.from({length:21},(_,i)=>{
        const a=i*tau/20
        return [s*(37+29*cos(a)),1+24*sin(a),-100+6*cos(a),2,2]
      })
      m.strand(rim,ring,5)
      m.line(rim,[s*65,6,-94],[s*94,10,-8],2.1,2.1,5)
    }
    m.line(rim,[-9,4,-106],[9,4,-106],2,2,5)
  }
}

export function portrait(m,look){
  const depth=complexion(m,look)
  eyes(m,look,depth)
  smile(m,look,depth)
  hairstyle(m,look)
}
