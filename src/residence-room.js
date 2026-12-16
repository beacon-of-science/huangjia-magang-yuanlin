// Clear openings from the dimensioned photo in SMU's 2024 student guide.
// Local u runs along the bed, v from the back panel towards the aisle.
export function bedDesk({box,cyl},x,z,side,accent,colors){
  const oak=0xd6a574,edge=0xf0cc98,back=0xaf794b,metal=0x606a6c
  const panel=(color,u,y,v,w,h,d)=>box(color,x+side*(.46-v),y,z+side*u,d,h,w)
  const t=.016,left=-.955,divider=left+.34+t,right=divider+.93+t,end=right+.56+t
  const top=1.70,desk=top-.99-2*t
  panel(back,0,top/2,0,1.93,top,t)
  for(const u of [left,divider,right,end]){
    const full=u!==divider
    panel(oak,u,full?top/2:(top+desk)/2,full?.30:.155,t,full?top:top-desk,full?.60:.31)
  }
  const narrow=left+(t+.34)/2,wide=divider+(t+.93)/2,wardrobe=right+(t+.56)/2
  panel(edge,(left+right)/2,desk-.012,.30,right-left,.024,.60)
  for(let i=1;i<=2;i++){
    panel(edge,narrow,desk+i*(.33+t)-t/2,.155,.34,t,.31)
    panel(edge,wide,top-i*(.26+t)+t/2,.155,.93,t,.31)
  }
  // Upper luggage compartment, lower hanging space and paired pulls.
  panel(edge,wardrobe,1.18+t/2,.30,.56,t,.60)
  for(const a of [-1,1]){
    panel(oak,wardrobe+a*.14,.60,.609,.275,1.15,.018)
    panel(edge,wardrobe+a*.14,1.45,.609,.275,.50,.018)
    for(const h of [1.01,1.32])panel(metal,wardrobe+a*.036,h,.635,.016,.116,.03)
  }
  const bay=left+.59+t
  panel(oak,bay,.34,.295,t,.68,.59)
  panel(edge,(bay+left)/2,.51+t/2,.31,.59,t,.58)
  panel(back,(bay+left)/2,.596,.594,.585,.127,.016)
  panel(metal,(bay+left)/2,.60,.612,.14,.018,.025)
  for(let i=0;i<6;i++)panel(colors[i],narrow-.124+i*.044,desk+.113,.156,.039,.226,.17)
  for(let i=0;i<5;i++)panel(colors[4-i],wide+.19+i*.044,top-.44,.15,.04,.172,.19)
  panel(metal,wide,.91,.346,.484,.29,.035)
  panel(0x86bfce,wide,.91,.366,.448,.254,.006)
  panel(metal,wide,.726,.346,.057,.096,.05)
  panel(metal,wide,.69,.495,.412,.023,.14)
  panel(accent,narrow,desk+.019,.474,.245,.038,.19)
  panel(metal,narrow-.10,.86,.35,.015,.36,.015)
  panel(0xfff1d2,narrow,1.045,.36,.22,.028,.052)
  for(const h of [.89,2.17]){
    panel(0xfff9eb,wide-.346,h,.035,.176,.092,.038)
    for(const u of [-.40,-.37])panel(metal,wide+u,h,.056,.009,.03,.008)
    panel(metal,wide-.30,h,.056,.041,.033,.008)
  }
  // Leave a clear gap in the guard rail above the ladder.
  for(const h of [2.05,2.26])panel(metal,-.215,h,.94,1.50,.033,.035)
  for(const u of [-.94,-.48,0,.515])panel(metal,u,2.012,.94,.031,.51,.035)
  for(const u of [.56,.94])panel(metal,u,.883,1.024,.036,1.766,.045)
  for(let j=1;j<=5;j++)panel(edge,.75,j*.29,1.024,.38,.035,.12)
  for(let j=0;j<6;j++)panel(accent,-.94+j*.06,2.50,.934+.025*Math.sin(j*1.6),.065,.75,.043)
  cyl(metal,x-side*.91,.21,z+side*wide,.047,.42)
  panel(accent,wide,.468,1.37,.44,.074,.43)
  panel(accent,wide,.703,1.57,.44,.45,.046)
  return z+side*wide
}

export function balcony({box,cyl,orb,wall,sign},doors,depth,mirror=1){
  const porcelain=0xfaf9ed,metal=0x7c9194,frame=0x587972,z=-depth+.21
  box(0xe3dfd0,-1.68*mirror,.814,-4.37,1.86,.074,.72)
  wall(-1.68*mirror,-4.37,1.86,.72,.85)
  for(const x of [-2.12*mirror,-1.24*mirror]){
    box(0xd3cebd,x,.4,-4.45,.85,.79,.54)
    orb(porcelain,x,.854,-4.31,.366,.071,.263)
    orb(0xc0d6d6,x,.881,-4.30,.314,.051,.213)
    cyl(metal,x,.934,-4.30,.034,.007)
    cyl(metal,x,.972,-4.594,.022,.248)
    box(metal,x,1.086,-4.502,.044,.038,.212)
    cyl(metal,x,1.047,-4.413,.019,.064)
    for(const s of [-1,1])box(metal,x+s*.047,.58,-4.168,.015,.123,.027)
  }
  const x=1.76*mirror
  for(const a of [-1,1]){
    box(0x9e4939,-.86*mirror,.39+a*.275,-4.625,3.44,.216,.099)
    for(let i=0;i<11;i++)box(0xb96651,-.86*mirror+(i-5)*.308,.39,-4.625,.079,.353,.103,[0,0,a*.73])
  }
  box(0xeadfcc,-.86*mirror,.805,-4.625,3.51,.073,.168)
  for(const a of [-1,1])box(frame,x+.504*a,1.078,z,.072,2.156,.115)
  box(frame,x,2.155,z,1.08,.083,.115)
  box(0xe4ebe5,x,1.06,z,.937,2.11,.067)
  for(const h of [.56,1.554]){
    box(frame,x,h,z+.04,.795,.847,.018)
    for(let i=-7;i<=7;i++)box(0xd4e3dc,x,h+i*.054,z+.069,.76,.054,.034,[.44,0,0])
  }
  box(metal,x-.402,1.06,z+.098,.136,.031,.073)
  sign('卫浴',x,2.405,z+.105,.83,.291)
  wall(x,z,1.08,.2,2.19)
  doors.push({x,z,name:'卫浴'})
}
