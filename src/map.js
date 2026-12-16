import {boundary,gate,water,footprints,fields,parks,lanes,plaza,screenWall,flagBase,stadium,culture,tower} from './layout.js'
import {places} from './places.js'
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
  for(const [x,z,h,pink] of trees)circle(c,x,z,h*.37,pink?'#d6a398':'#75a576')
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
    c.beginPath();path(c,r.points);c.lineWidth=r.width;c.strokeStyle=r.foot?'#fff5dc':'#ffffff';c.stroke()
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
    const {pos,yaw,visited,target}=state
    mini.save();mini.translate(240,240);mini.rotate(-yaw)
    mini.fillStyle='#c1d7ce';mini.fillRect(-340,-340,680,680)
    const scale=1.45
    mini.drawImage(el,(-530-pos.x)*scale,(-974-pos.z)*scale,1400*scale,1060*scale)
    route(mini,-pos.x,-pos.z,scale)
    for(const p of places){
      const x=(p.x-pos.x)*scale,y=(p.z-pos.z)*scale
      if(Math.hypot(x,y)<31)continue
      circle(mini,x,y,17,'#fff');circle(mini,x,y,13,visited.has(p.id)?'#147664':'#67492a');circle(mini,x,y,7,p===target?'#ff971b':'#ffe49e')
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
  function full(host,open){
    const map=document.createElement('canvas');map.width=1400;map.height=1060
    const ctx=map.getContext('2d');ctx.drawImage(el,0,0,1400,1060);host.append(map)
    const origin=state.inside?.site||state.pos
    route(ctx,530,974,1)
    player(ctx,origin.x+530,origin.z+974,state.yaw,16)
    const used=[]
    for(const p of places){
      const pin=document.createElement('button');pin.className='poi'+(state.visited.has(p.id)?' visited':'')
      const x=(p.x+530)/1400*host.clientWidth,y=(p.z+974)/1060*host.clientHeight
      const offsets=[[0,0],[0,-21],[0,21],[21,0],[-21,0],[21,-21],[-21,-21],[21,21],[-21,21],[0,-42]]
      const [dx,dy]=offsets.find(([a,b])=>used.every(([u,v])=>Math.abs(x+a-u)>19||Math.abs(y+b-v)>19))||[0,0]
      used.push([x+dx,y+dy]);pin.style.left=`calc(${(p.x+530)/14}% + ${dx}px)`;pin.style.top=`calc(${(p.z+974)/10.6}% + ${dy}px)`
      if(dx||dy){
        ctx.strokeStyle='#1c433e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(530+p.x,974+p.z);ctx.lineTo(530+p.x+dx*1400/host.clientWidth,974+p.z+dy*1060/host.clientHeight);ctx.stroke()
      }
      pin.title=p.name;pin.textContent=String(p.id+1);pin.onclick=()=>open(p);host.append(pin)
    }
    const list=document.createElement('div');list.className='mapIndex';host.after(list)
    for(const p of places){const row=document.createElement('button');row.textContent=`${p.id+1}  ${p.name}`;row.onclick=()=>open(p);list.append(row)}
    ctx.fillStyle='#15342c';ctx.font='bold 26px Arial';ctx.fillText('N ↓',43,1010)
  }
  return {hud,full}
}
