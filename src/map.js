import {boundary,gate,water,footprints,fields,parks,lanes,plaza,screenWall,flagBase,stadium,culture,tower} from './layout.js'
import {guide,guideMatch} from './guide.js'
import {gardenCenters,apricotPark} from './layout.js'
import {axisLawn,centerLawn,standBoxes,libraryCanopy,libraryGallery} from './official-plan.js'
import {hill} from './wish-tree.js'

const pi=Math.PI
function path(c,points){
  c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p)
}
export function maps(trees,state){
  const el=document.createElement('canvas');el.width=2800;el.height=2120
  const c=el.getContext('2d');c.scale(2,2);c.translate(530,974)
  function area(points,color,holes=[]){
    c.beginPath();path(c,points);c.closePath()
    for(const hole of holes){path(c,hole);c.closePath()}
    c.fillStyle=color;c.fill('evenodd')
  }
  function circle(ctx,x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*pi);ctx.fill()}
  c.fillStyle='#c1d7ce';c.fillRect(-530,-974,1400,1060)
  area(boundary,'#a9c895');c.strokeStyle='#34715f';c.lineWidth=2;c.stroke()
  for(const p of parks)area(p.ring,'#90b67d')
  area(apricotPark.ring,'#779f52')
  for(const [x,z,h,pink] of trees)circle(c,x,z,h*.37,pink?'#d6a398':'#75a576')
  for(const [number,[x,z]] of Object.entries(gardenCenters))circle(c,x,z,number==='35'?18:13,({6:'#ddc7a6',7:'#dbd7c6',35:'#eda58f',37:'#ca727b',40:'#e8bc56',43:'#eeacb0'})[number]||'#648b51')
  for(const f of fields)area(f.ring,f.kind==='pool'?'#39acc6':'#61978a')
  for(const lawn of [axisLawn,centerLawn])area(lawn,'#93bc7d')
  for(const stand of standBoxes)area(stand,'#9e5a3e')
  circle(c,...culture,23.3,'#e4d8c2');circle(c,...culture,6.23,'#c8b69b')
  circle(c,...tower,14.9,'#e4d8c2');circle(c,...tower,8.2,'#99432d')
  c.save();c.translate(stadium.x,stadium.z);c.rotate(stadium.yaw)
  c.strokeStyle='#b76656';c.lineWidth=10;c.beginPath();c.roundRect(-41.5,-83.7,83,167.4,41.5);c.stroke();c.restore()
  for(const w of water)area(w.ring,'#49aec9')
  c.lineCap='round';c.lineJoin='round'
  for(const r of lanes){
    c.beginPath();path(c,r.points);c.lineWidth=r.width;c.strokeStyle=r.wetland?'#be624e':r.foot?'#fff5dc':'#ffffff';c.stroke()
  }
  area(gate,'#ae4f37')
  area(plaza,'#e6dec6')
  for(const [r,color] of [[hill.radius,'#86b46a'],[12,'#70994d'],[6,'#386c43'],[2,'#c0382d']])circle(c,hill.x,hill.z,r,color)
  for(const o of [screenWall,flagBase]){c.fillStyle='#9d3d2f';c.fillRect(o.x-o.half,o.z-o.depth,o.half*2,o.depth*2)}
  for(const ring of [libraryCanopy,libraryGallery])area(ring,'#b77052')
  for(const b of footprints){area(b.ring,b.link?'#998f84':'#c67956',b.holes);c.strokeStyle='#88492d';c.lineWidth=.86;c.stroke()}
  function player(ctx,x,y,yaw,size){
    ctx.save();ctx.translate(x,y);ctx.rotate(yaw)
    ctx.fillStyle='#126e8a';ctx.strokeStyle='#fff';ctx.lineWidth=size*.24;ctx.lineJoin='round';ctx.shadowColor='#102c38ae';ctx.shadowBlur=5
    ctx.beginPath();ctx.moveTo(0,-size*1.35);ctx.lineTo(size,size);ctx.lineTo(0,size*.51);ctx.lineTo(-size,size);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()
  }
  const mini=document.querySelector('#map canvas').getContext('2d')
  const strip=document.querySelector('#bearing canvas').getContext('2d')
  const bearings=['S','SW','W','NW','N','NE','E','SE']
  function route(ctx,offsetX,offsetZ,scale){
    if(!state.route||!state.target)return
    const line=state.route.path.map(([x,z])=>[(x+offsetX)*scale,(z+offsetZ)*scale])
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round'
    ctx.beginPath();path(ctx,line);ctx.lineWidth=11;ctx.strokeStyle='#fff9df';ctx.stroke()
    ctx.lineWidth=6;ctx.strokeStyle='#135ea6';ctx.stroke()
    circle(ctx,...line.at(-1),12,'#fff');circle(ctx,...line.at(-1),9,'#e76735')
    ctx.restore()
  }
  function hud(){
    const {pos,yaw,target}=state
    mini.save();mini.translate(240,240);mini.rotate(-yaw)
    mini.fillStyle='#c1d7ce';mini.fillRect(-340,-340,680,680)
    const scale=1.45
    mini.drawImage(el,(-530-pos.x)*scale,(-974-pos.z)*scale,1400*scale,1060*scale)
    route(mini,-pos.x,-pos.z,scale)
    for(const p of guide){
      const x=(p.x-pos.x)*scale,y=(p.z-pos.z)*scale,r=Math.hypot(x,y)
      if(r<34||r>227)continue
      circle(mini,x,y,20,'#fff');circle(mini,x,y,17,p===target?'#bb5122':'#92413b')
      mini.save();mini.translate(x,y);mini.rotate(yaw);mini.textAlign='center';mini.font='bold 20px Arial';mini.fillStyle='#fff';mini.fillText(p.code,0,7);mini.restore()
    }
    mini.restore();player(mini,240,240,0,25)
    const nx=240+Math.sin(yaw)*202,ny=240+Math.cos(yaw)*202
    circle(mini,nx,ny,26,'#183339');mini.font='bold 32px Arial';mini.fillStyle='#fff';mini.textAlign='center';mini.fillText('N',nx,ny+11)
    strip.clearRect(0,0,620,106);strip.textAlign='center'
    const deg=yaw*180/pi
    for(let i=Math.floor(deg/5)-11;i<=Math.floor(deg/5)+11;i++){
      const x=310+(i*5-deg)*5.5
      strip.fillStyle=i%3===0?'#ffffff':'#ffffff9c';strip.fillRect(x-1,50,2,i%3===0?17:9)
      if(i%9===0){strip.font='bold 25px Arial';strip.fillText(bearings[((i/9)%8+8)%8],x,38)}
      else if(i%3===0){strip.font='19px Arial';strip.fillText((i*5%360+540)%360,x,37)}
    }
    strip.fillStyle='#ffdb89';strip.beginPath();strip.moveTo(310,69);strip.lineTo(300,86);strip.lineTo(320,86);strip.fill()
  }
  function full(host,open,mark){
    const map=document.createElement('canvas');map.width=1400;map.height=1060
    const ctx=map.getContext('2d');host.append(map)
    const origin=state.inside?.site||state.pos
    const search=document.getElementById('guideSearch'),list=document.getElementById('guideList')
    const pins=guide.map(p=>{
      const pin=document.createElement('button'),row=document.createElement('div')
      pin.className='poi';pin.dataset.key=p.key;pin.dataset.category=p.category
      pin.title=`${p.code} ${p.name}`;pin.textContent=p.code;pin.onclick=()=>open(p);host.append(pin)
      row.className='guideRow';row.dataset.key=p.key
      row.innerHTML=`<button class="guideGo"><b>${p.code}</b><span>${p.name}</span></button><button class="guideRoute" title="${state.target===p?'取消标记':'步行到'}${p.name}"><i data-i="Navigation"></i></button>`
      row.firstElementChild.onclick=pin.onclick;row.lastElementChild.onclick=()=>mark(p);list.append(row)
      function focus(on){pin.classList.toggle('active',on);row.classList.toggle('active',on)}
      for(const item of [pin,row]){
        item.onpointerenter=item.onfocusin=()=>focus(true)
        item.onpointerleave=item.onfocusout=()=>focus(false)
      }
      return {pin,row,p}
    })
    function draw(){
      const w=host.clientWidth,h=host.clientHeight,used=[],size=w<420?17:w<600?19:22
      if(!w||!h)return
      host.style.setProperty('--pin-size',size+'px')
      ctx.drawImage(el,0,0,1400,1060);route(ctx,530,974,1)
      player(ctx,origin.x+530,origin.z+974,state.yaw,16)
      const visible=pins.filter(({p,pin,row})=>{
        const match=guideMatch(p,search.value)
        row.hidden=pin.hidden=!match
        return match
      })
      document.getElementById('guideEmpty').hidden=!!visible.length
      for(const {p,pin} of visible){
        const x=(p.x+530)*w/1400,y=(p.z+974)*h/1060
        // Move only the label. A leader line stays attached to the real entrance.
        let u=x,v=y
        for(let n=0;n<1500;n++){
          const r=Math.sqrt(n)*3.3,a=n*2.39996323
          u=x+r*Math.cos(a);v=y+r*Math.sin(a)
          if(u<size/2+1||v<size/2+1||u>w-size/2-1||v>h-size/2-1)continue
          if(used.every(([i,j])=>Math.abs(i-u)>size+1||Math.abs(j-v)>size+1))break
        }
        used.push([u,v]);pin.style.left=u+'px';pin.style.top=v+'px'
        if(Math.hypot(x-u,y-v)>size*.49){
          ctx.strokeStyle='#1c433ebd';ctx.lineWidth=1.3*1400/w;ctx.beginPath();ctx.moveTo(530+p.x,974+p.z);ctx.lineTo(u*1400/w,v*1060/h);ctx.stroke()
          circle(ctx,530+p.x,974+p.z,2.2*1400/w,'#1c433e')
        }
      }
      ctx.fillStyle='#15342c';ctx.font='bold 31px Arial';ctx.fillText('N ↓',41,1010)
    }
    search.oninput=draw
    const observer=new ResizeObserver(draw);observer.observe(host);draw()
    return ()=>observer.disconnect()
  }
  return {hud,full}
}
