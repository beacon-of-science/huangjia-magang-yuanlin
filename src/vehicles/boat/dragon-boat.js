import * as T from 'three'

const red=0xb53325, vermilion=0xda482c, wine=0x74251e, gold=0xe2a444, ivory=0xffe5ac
const jade=0x217469, teal=0x133f3d, ink=0x251c1a, wood=0xa66137, oak=0xd39654, dark=0x603726
const sides=[-1,1], tau=2*Math.PI, halfLength=6.65
const span=z=>.625-.078*(z/halfLength)**2-.483*(z/halfLength)**4
const rise=z=>.245*(z/halfLength)**4+.055*(z/halfLength)**8

// The painted shell and carved details share a single indexed, vertex-coloured mesh.
function carving(){
  const positions=[],colors=[],indices=[],tint=new T.Color()
  function vertex([x,y,z],color){
    tint.setHex(color)
    colors.push(tint.r,tint.g,tint.b)
    return positions.push(x,y,z)/3-1
  }
  function strip(a,b,flip=false,closed=false){
    if(flip)[a,b]=[b,a]
    for(let i=0;i<a.length-(closed?0:1);i++){
      const j=(i+1)%a.length
      indices.push(a[i],b[i],a[j],a[j],b[i],b[j])
    }
  }
  // The fourth component of each control point is the local carving radius.
  function sweep(color,points,width=1,steps=(points.length-1)*3,slices=8){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const frames=curve.computeFrenetFrames(steps,false)
    let prev
    for(let i=0;i<=steps;i++){
      const t=i/steps,center=curve.getPointAt(t),u=curve.getUtoTmapping(t)*(points.length-1)
      const j=Math.min(Math.floor(u),points.length-2),r=T.MathUtils.lerp(points[j][3],points[j+1][3],u-j)
      const ring=[]
      for(let n=0;n<slices;n++){
        const angle=tau*n/slices
        const v=center.clone().addScaledVector(frames.normals[i],r*Math.cos(angle)).addScaledVector(frames.binormals[i],r*Math.sin(angle))
        v.x=center.x+(v.x-center.x)*width
        ring.push(vertex(v.toArray(),color))
      }
      if(prev)strip(ring,prev,false,true)
      if(i===0||i===steps){
        const mid=vertex(center.toArray(),color)
        for(let n=0;n<slices;n++)indices.push(mid,ring[(n+(i?0:1))%slices],ring[(n+(i?1:0))%slices])
      }
      prev=ring
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  function cap(outline,side,color){
    const points=outline.map(([x,y])=>new T.Vector2(x,y))
    const ids=outline.map(p=>vertex(p,color))
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[]))indices.push(ids[a],ids[side>0?b:c],ids[side>0?c:b])
  }
  return {vertex,strip,sweep,finish,cap}
}

function hull({vertex,strip,cap,sweep}){
  // Each station runs from keel to gunwale and back down to the dry cockpit sole.
  const stations=Array.from({length:121},(_,i)=>halfLength*(i/60-1))
  const profile=[
    [0,-.17,teal],[.59,-.145,teal],[.87,-.072,teal],[.96,.026,wine],
    [.972,.046,gold],[.977,.058,red],[1,.295,gold],[1,.31,teal],
    [1,.319,teal,.025],[1,.354,oak,.025],[1,.354,dark,-.052],
    [1,.314,wood,-.052],[.94,.065,dark,-.052],[.89,.038,dark,-.052],[0,.038]
  ]
  // Rake the stems above the keel; the paint follows exactly the same surface.
  const skin=(x,h,z)=>{
    const rake=Math.sign(z)*Math.max(0,(Math.abs(z)-4.8)/(halfLength-4.8))**3
    return [x,h+rise(z),z+rake*(h-.31)*.95]
  }
  for(const s of sides){
    const end=profile.map(([w,h,,offset=0])=>skin(w*span(halfLength)+offset,h,s*halfLength))
    cap([...end,...end.slice(1,-1).reverse().map(([x,y,z])=>[-x,y,z])],s,wine)
    sweep(teal,[[0,.139,s*6.193,.015],[0,.243,s*6.304,.052],[0,.435,s*6.49,.066],[0,.613,s*6.655,.044]],1.4)
    for(let i=0;i<profile.length-1;i++){
      const line=([w,h,,offset=0])=>stations.map(z=>vertex(skin(s*(w*span(z)+offset),h,z),profile[i][2]))
      strip(line(profile[i]),line(profile[i+1]),s<0)
    }
    // Staggered, aft-facing scallops follow the flare and sheer on both sides.
    for(let row=0;row<2;row++)for(let n=-24;n<=24;n++){
      const z0=(n+.5*row)*.255
      const arc=(depth,color)=>Array.from({length:7},(_,i)=>{
        const a=Math.PI*(i/6-.5),h=.118+row*.116+.055*Math.sin(a),z=z0-depth*(.15+.85*Math.cos(a))
        const x=span(z)*(.977+.023*(h-.058)/.237)+.004
        return vertex(skin(s*x,h,z),color)
      })
      strip(arc(.144,wine),arc(.122,wine),s>0)
      strip(arc(.122,gold),arc(.09,ivory),s>0)
      strip(arc(.09,ivory),arc(.044,n%2?vermilion:0xc74029),s>0)
    }
  }
}

function figurehead({orb},{sweep}){
  // Curved neck, throat and the swept-back flame shapes of the mane.
  sweep(red,[[0,.48,6.24,.147],[0,.586,6.59,.164],[0,.846,6.75,.168],[0,1.01,6.99,.2]],.88,15,14)
  sweep(gold,[[0,.408,6.46,.065],[0,.541,6.746,.08],[0,.76,6.875,.097],[0,.86,7.07,.11]],1.24)
  for(let i=0;i<4;i++){
    const z=6.56+i*.107,y=.68+i*.108
    sweep(i%2?jade:teal,[[0,y-.04,z,.094],[0,y+.12,z-.09,.078],[0,y+.17,z-.235,.04],[0,y+.28,z-.305,.004]],.82)
  }
  orb(red,0,1.02,7.023,.254,.244,.29)
  orb(wine,0,.946,7.24,.178,.109,.224)
  sweep(vermilion,[[0,1.076,7.08,.15],[0,1.044,7.29,.113],[0,1.065,7.479,.106],[0,1.09,7.54,.073]],1.46,12,14)
  sweep(gold,[[0,.893,7.044,.092],[0,.808,7.236,.069],[0,.797,7.434,.051],[0,.845,7.52,.032]],1.96,12,12)
  orb(0xce453a,0,.858,7.337,.119,.028,.153)
  for(const s of sides){
    // Branching antlers and ears.
    sweep(gold,[[s*.114,1.178,6.96,.052],[s*.169,1.322,6.877,.037],[s*.212,1.382,6.705,.024],[s*.242,1.485,6.578,.004]])
    sweep(ivory,[[s*.191,1.35,6.803,.025],[s*.234,1.455,6.811,.016],[s*.23,1.522,6.76,.003]])
    sweep(red,[[s*.17,1.06,6.933,.066],[s*.29,1.125,6.789,.07],[s*.355,1.217,6.667,.005]],.68)
    for(let i=0;i<3;i++){
      const y=1.006-i*.101,z=6.972-i*.092
      sweep(i===1?jade:teal,[[s*.158,y,z,.088],[s*.226,y-.034,z-.131,.077],[s*.237,y+.025,z-.277,.044],[s*.184,y+.102,z-.448,.003]])
      sweep(gold,[[s*.23,y,z,.018],[s*.302,y-.038,z-.136,.016],[s*.281,y+.018,z-.26,.009],[s*.224,y+.07,z-.375,.002]],1,9,6)
    }
    // Gilded brows, outlined rolling eyes and flared nostrils.
    orb(ink,s*.19,1.101,7.148,.093,.108,.107)
    orb(ivory,s*.207,1.099,7.158,.089,.094,.094)
    orb(ink,s*.263,1.094,7.205,.043,.062,.054)
    orb(0xfffae5,s*.292,1.121,7.224,.012,.019,.017)
    sweep(gold,[[s*.086,1.136,7.31,.02],[s*.2,1.182,7.18,.043],[s*.247,1.215,7.031,.036],[s*.28,1.31,6.91,.004]])
    orb(gold,s*.109,1.099,7.502,.087,.083,.091)
    orb(ink,s*.141,1.136,7.553,.044,.036,.042)
    sweep(gold,[[s*.21,.947,7.045,.042],[s*.17,.976,7.25,.023],[s*.146,.973,7.47,.017]])
    for(let i=0;i<4;i++){
      const z=7.204+i*.083
      sweep(ivory,[[s*.14,.98,z,.027],[s*.136,.93,z+.003,.021],[s*.126,i===3?.858:.902,z-.014,.002]],1,4,7)
    }
    sweep(ivory,[[s*.092,.82,7.355,.021],[s*.111,.892,7.36,.002]],1,2,7)
    sweep(gold,[[s*.14,1.019,7.489,.022],[s*.32,1.048,7.541,.016],[s*.411,.932,7.403,.011],[s*.424,.917,7.187,.008],[s*.406,1.022,7.102,.002]],1,18,6)
    sweep(teal,[[s*.06,.793,7.391,.041],[s*.096,.664,7.316,.034],[s*.118,.573,7.19,.004]])
  }
  sweep(jade,[[0,.79,7.434,.05],[0,.63,7.405,.042],[0,.524,7.26,.003]])
  orb(gold,0,1.227,7.115,.069,.045,.081)
  orb(jade,0,1.253,7.123,.047,.029,.055)
}

function tail({sweep}){
  sweep(red,[[0,.455,-6.21,.146],[0,.565,-6.63,.128],[0,.695,-6.99,.106],[0,.9,-7.31,.046],[0,1.09,-7.54,.003]],.85,17,12)
  for(const s of sides){
    sweep(gold,[[s*.055,.453,-6.348,.004],[s*.104,.505,-6.49,.026],[s*.104,.616,-6.786,.025],[s*.071,.736,-7.07,.021],[s*.023,.956,-7.382,.003]])
    sweep(jade,[[s*.058,.585,-6.731,.09],[s*.104,.527,-7.052,.079],[s*.121,.559,-7.312,.042],[s*.098,.659,-7.59,.003]],.61)
    sweep(vermilion,[[s*.061,.693,-6.948,.074],[s*.152,.75,-7.125,.072],[s*.223,.81,-7.382,.033],[s*.248,.936,-7.484,.003]],.71)
  }
  sweep(teal,[[0,.618,-6.623,.092],[0,.785,-6.762,.1],[0,.894,-6.99,.081],[0,1.11,-7.147,.004]],.59)
  sweep(gold,[[0,.671,-6.503,.019],[0,.832,-6.728,.024],[0,.954,-6.979,.019],[0,1.1,-7.14,.003]])
}

function fittings({box,cyl,beam},{sweep}){
  for(let i=-2;i<=2;i++)box(i%2?wood:0x96512c,i*.161,.06,0,.155,.035,8.6)
  for(let i=0;i<10;i++){
    const z=(i-4.5)*.86,w=span(z)-.044
    box(i%2?0xc58249:oak,0,.269,z,2*w,.048,.226)
    box(dark,0,.227,z,2*w-.036,.04,.086)
    for(const s of sides){
      box(wood,s*(w-.058),.148,z,.051,.192,.117)
      cyl(0x875537,s*(w-.078),.293,z,.013,.005)
    }
  }
  // Matched paddles stowed across successive pairs of thwarts, blades facing aft.
  for(const s of sides)for(let i=0;i<5;i++){
    const z=(i-2)*1.72,x=s*(.365-.014*i)
    const blade=(color,a,b,ra,rb)=>sweep(color,[[x,.31,z+a,ra],[x,.31,z+b,rb]],5,1,10)
    blade(teal,-.687,-.633,.015,.017)
    blade(jade,-.633,-.594,.017,.017)
    blade(gold,-.594,-.567,.017,.017)
    blade(jade,-.567,-.331,.017,.016)
    blade(jade,-.331,-.204,.016,.005)
    beam(oak,[x,.312,z-.282],[x,.312,z+.604],.019)
    beam(wine,[x,.312,z-.195],[x,.312,z-.133],.022)
    beam(dark,[x-.069,.315,z+.604],[x+.069,.315,z+.604],.023)
  }
  for(const s of sides){
    for(let i=0;i<12;i++){
      const z=s*(4.393+.19*i),h=.321+rise(z)
      box(i%2?wood:0xb47140,0,h,z,2*span(z)-.081,.046,.186,[-Math.atan((rise(z+.095)-rise(z-.095))/.19),0,0])
    }
    const z=s*5.95,y=.344+rise(z)
    for(const a of sides)cyl(teal,a*.052,y+.045,z,.024,.113)
    box(teal,0,y+.097,z,.275,.041,.054)
    // A few turns around the bitt and a coil on the fore/aft deck stay inside the beam.
    const rope=[]
    for(let i=0;i<=24;i++){
      const a=tau*i/12
      rope.push([.093*Math.cos(a),y+.046+i*.0017,z+s*.045*Math.sin(a),.011])
    }
    for(let i=0;i<=48;i++){
      const a=-tau*i/16,r=.152-.00155*i,d=s*(5.545+r*Math.sin(a)*1.31)
      rope.push([r*Math.cos(a),.359+rise(d),d,.011])
    }
    sweep(0xd9b47b,rope,1,120,5)
  }
  box(dark,0,.477,-4.757,.616,.055,.247)
  for(const s of sides)box(wood,s*.244,.424,-4.757,.051,.107,.193)
}

function drum({box,cyl,beam,orb},{sweep}){
  const z=4.947
  const band=(color,y,r,h)=>sweep(color,[[0,y-h/2,z,r],[0,y+h/2,z,r]],1,1,32)
  for(const s of sides){
    box(dark,s*.171,.489,z,.057,.203,.46)
    box(oak,0,.588,z+s*.154,.518,.052,.062)
  }
  sweep(red,[[0,.604,z,.233],[0,.663,z,.253],[0,.779,z,.275],[0,.89,z,.253],[0,.95,z,.233]],1,10,24)
  for(const y of [.626,.926]){
    band(wine,y,.254,.05)
    band(gold,y,.257,.012)
    for(let i=0;i<16;i++){
      const a=tau*i/16
      cyl(gold,.255*Math.sin(a),y<.7?.664:.89,z+.255*Math.cos(a),.011,.016,[Math.PI/2,a,0,'YXZ'])
    }
  }
  band(ivory,.952,.236,.018)
  for(const s of sides){
    const y=s>0?1.009:.982
    beam(wood,[s*.132,y-.007,z-.149],[-s*.083,y+.006,z+.15],.013)
    orb(red,-s*.083,y+.006,z+.15,.027,.027,.032)
  }
}

export function dragonBoat(k,x,z,yaw,waterLevel){
  k.local(x,z,1,1,1,()=>{
    const detail=carving()
    hull(detail)
    figurehead(k,detail)
    tail(detail)
    fittings(k,detail)
    drum(k,detail)
    const material=new T.MeshLambertMaterial({vertexColors:true})
    k.mesh(detail.finish(),material,0,0,0).name='DragonBoat_Hull'
  },yaw,'DragonBoat',waterLevel)
}
