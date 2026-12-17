import * as T from 'three'
import {sites} from './places.js'
import {guide} from './guide.js'
import {chunfengSites,ground,insideBlock,mixPoint,stairApproach,tower} from './layout.js'

const aliases='學学 樓楼 館馆 圖图 雲云 壇坛 華华 實实 園园 暉晖 語语 風风 軒轩 醫医 復复 運运 動动 場场 門门 診诊 棟栋 區区 書书 總总 務务 網网 絡络 辦办 閱阅 覽览 體体 綜综 會会 議议 廳厅 碼码 頭头 東东 離离 討讨 論论 習习 觀观 臺台 階阶 師师 進进 報报 檔档 驗验 廚厨 計计 機机 數数 電电 術术 號号 職职 轉转 腦脑 一1 二2 三3 四4 五5'
const searchChars=new Map(aliases.split(' ').map(pair=>[pair[0],pair[1]]))
export const searchable=text=>Array.from(text.normalize('NFKC').replace(/\s/g,'').toLowerCase(),c=>searchChars.get(c)||c).join('')
  .replace(/第?([1-5])(?:号楼|号栋|栋)/g,'$1栋')

function qualification(site){
  if(chunfengSites.includes(site.id)||[26,27,28,30,32,33,34,36,37,38,39].includes(site.id))return '暂称'
  if(site.id===5)return '栋号待核'
  if(site.block?.estimated)return '位置估算'
  if(site.id===44)return '入口估算'
  if([8,11,12].includes(site.id))return '配对待核'
  return ''
}

function roof(site){
  if(site.id===22)return [tower[0],41,tower[1]]
  const {block,point,id}=site,{x,z}=block.box
  // The hall shares the library shell. A courtyard centre can also fall on another building.
  if(id===44)return [point[0],9,point[1]]
  const [u,v]=id===11||insideBlock(block,x,z)?[x,z]:point
  const height=({0:19,1:19,7:20,35:23,36:31})[id]??(block.height||block.levels*(site.type==='dorm'?3.32:3.72))+2
  return [u,height,v]
}

const synonyms={0:['行政办公楼'],1:['顺德分馆','学习','自修'],11:['春霖园东门'],14:['第一食堂','陶然轩南门'],
  23:['康复教学综合楼'],24:['7-11','7-Eleven','紅阿姨'],37:['运动区东馆'],40:['医工学院','南塔','北塔','S1-12']}
export const buildingLabels=sites.map(site=>{
  const {id}=site,name=id===9?'春风园北座':site.name,note=qualification(site)
  const stop=guide.find(p=>p.site===id),names=[name,...(synonyms[id]||[])]
  if(stop)names.push(stop.title,...stop.aliases.split(' '))
  if(chunfengSites.includes(id))names.push('德风书院','春风原')
  if(site.type==='dorm')names.push('宿舍','学生公寓')
  return {site,name,note,title:note?`${name}（${note}）`:name,anchor:roof(site),terms:names.filter(Boolean).map(searchable)}
})

export const buildingMatch=(label,term)=>label.terms.some(value=>value.includes(term))
export function buildingStop(site){
  return {x:site.x,z:site.z,yaw:site.yaw,pitch:-.2,...stairApproach(site.id),field:true,name:site.name}
}

export function labelText({name,note}){
  return `<span>${name}</span>`+(note?`<small>${note}</small>`:'')
}

// The pin tip stays on the projected point even when the text has to move sideways.
export function pinPosition(x,y,w,h,used){
  if(x<6||x>innerWidth-6||y<6||y>innerHeight-6)return
  for(const offset of [0,-1,1]){
    const u=T.MathUtils.clamp(x+offset*(w/2-9),w/2+5,innerWidth-w/2-5)
    if(Math.abs(u-x)>w/2-5)continue
    const box={left:u-w/2,right:u+w/2,top:y-h-12,bottom:y+4}
    if(box.top<5||box.bottom>innerHeight-4||used.some(b=>box.left<b.right+4&&box.right>b.left-4&&box.top<b.bottom+3&&box.bottom>b.top-3))continue
    return {box,u}
  }
}

export function positionPin(btn,x,y,{u}){
  btn.style.left=u+'px';btn.style.top=y-12+'px';btn.style.setProperty('--tip',x-u+'px')
  btn.hidden=false
}

function facadePoints(site){
  if(site.id===22)return [tower]
  // Front walls and the Ruyi storefront project past their footprint edges.
  const offset=({0:1.15,24:1.5,36:.8})[site.id]||0
  const points=[[site.point[0]-Math.sin(site.yaw)*offset,site.point[1]+Math.cos(site.yaw)*offset]]
  // Only the hall door, not the other sides of the library, belongs to site 44.
  if(site.id===44)return points
  const {ring}=site.block
  for(const [i,a] of ring.entries()){
    const b=ring[(i+1)%ring.length]
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>=10)points.push(mixPoint(a,b,.5))
  }
  return points
}

export function walkingLabels(state,icon){
  const layer=document.createElement('div'),toggle=document.createElement('button')
  layer.id='nearbyBuildings';layer.setAttribute('aria-hidden','true')
  toggle.id='walkLabels';toggle.className='glass';toggle.hidden=true
  document.querySelector('.veil').after(layer);document.getElementById('aerial').after(toggle)
  function enable(on){
    layer.hidden=!on;toggle.setAttribute('aria-pressed',String(on))
    toggle.replaceChildren(icon(on?'Tags':'EyeOff'))
    toggle.title=on?'隐藏附近楼名':'显示附近楼名';toggle.setAttribute('aria-label',toggle.title)
  }
  enable(true);toggle.onclick=()=>{enable(layer.hidden);toggle.blur()}
  const controls=document.querySelectorAll('#identity,#bearing,nav,#map,#actions,#stick,#directory,#view,#aerial,#walkLabels,#marker,#interact,#leave,#toast,#referencePhoto,#osm')
  const labels=buildingLabels.map(label=>{
    const element=document.createElement('div'),{site}=label
    element.className='pin3d buildingLabel';element.dataset.site=site.id;layer.append(element)
    element.innerHTML=labelText(label);element.hidden=true
    return {element,site,points:facadePoints(site),base:ground(site.x,site.z)}
  })
  const point=new T.Vector3(),v=new T.Vector3(),ray=new T.Ray(),lastMatrix=new T.Matrix4()
  let width=0,height=0,lastProjection=0,lastHud=''
  return function updateBuildingLabels(camera,world){
    const off=state.inside||state.aerial||state.seat||state.lookout
    toggle.hidden=!!off
    if(off||state.paused||layer.hidden){
      if(lastHud)for(const {element} of labels)element.hidden=true
      lastHud='';return
    }
    const resized=width!==innerWidth||height!==innerHeight
    const hud=Array.from(controls,el=>`${el.hidden}/${el.className}/${el.offsetWidth}/${el.offsetHeight}/${el.style.left}`).join('|')
    if(!resized&&hud===lastHud&&lastMatrix.equals(camera.matrixWorld)&&lastProjection===camera.fov)return
    lastHud=hud;lastMatrix.copy(camera.matrixWorld);lastProjection=camera.fov
    if(resized){
      width=innerWidth;height=innerHeight
      for(const {element} of labels)element.hidden=false
      for(const item of labels){item.w=item.element.offsetWidth;item.h=item.element.offsetHeight}
    }
    const used=Array.from(controls,el=>el.getBoundingClientRect()).filter(b=>b.width)
    if(!state.first)used.push({left:width/2-42,right:width/2+42,top:height*.46,bottom:height*.88})
    const eye=camera.position,candidates=[]
    for(const item of labels){
      const {element,points,site}=item
      element.hidden=true
      for(const [i,[x,z]] of points.entries()){
        const d=Math.hypot(x-eye.x,z-eye.z)
        if(d<1.5||d>90)continue
        // Prefer the fixed door anchor. Side elevations can be visible from the opposite path.
        candidates.push({item,x,z,d,door:i===0,rank:d+(i?16:0)-(state.target===site?25:0)})
      }
    }
    candidates.sort((a,b)=>a.rank-b.rank)
    ray.origin.copy(eye)
    let count=0
    for(const {item,x,z,d,door} of candidates){
      const {element,site,base,w,h}=item
      if(!element.hidden)continue
      const elevation=site.id===1?Math.min(12.7,3.3+d*.27):Math.min(9,3.3+d*.085)
      // Qiushi 5's west doorway is directly below the second-floor gallery.
      point.set(x,base+(door&&site.id===21?3.48:elevation),z)
      if(site.id===22){point.x+=(eye.x-x)*7.9/d;point.z+=(eye.z-z)*7.9/d}
      v.copy(point).project(camera)
      if(v.z< -1||v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>1)continue
      const u=(v.x+1)*width/2,t=(1-v.y)*height/2,position=pinPosition(u,t,w,h,used)
      if(!position)continue
      ray.direction.subVectors(point,eye).normalize()
      const hit=world.rayIntersect(ray)
      if(hit&&hit.distance<eye.distanceTo(point)-.2)continue
      positionPin(element,u,t,position);used.push(position.box)
      if(++count===4)break
    }
  }
}
