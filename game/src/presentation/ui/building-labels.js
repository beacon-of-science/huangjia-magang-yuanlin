import * as T from 'three'
import {sites} from '../../world/map/places.js'
import {guide} from '../../world/map/guide.js'
import {chunfengSites,ground,insideBlock,mixPoint,stairApproach,tower,screenWall} from '../../world/map/layout.js'
import {labelGroup,landmarkStops} from '../../world/map/landmark-points.js'
import {labelLayout,measureLabels,paintLabel} from '../../world/map/landmark-layout.js'

const aliases='學学 樓楼 館馆 圖图 雲云 壇坛 華华 實实 園园 暉晖 語语 風风 軒轩 醫医 復复 運运 動动 場场 門门 診诊 棟栋 區区 書书 總总 務务 網网 絡络 辦办 閱阅 覽览 體体 綜综 會会 議议 廳厅 碼码 頭头 東东 離离 討讨 論论 習习 觀观 臺台 階阶 師师 進进 報报 檔档 驗验 廚厨 計计 機机 數数 電电 術术 號号 職职 轉转 腦脑 一1 二2 三3 四4 五5'
const scenery='橋桥 邊边 車车 龍龙 牆墙 圍围 圓圆 親亲 濕湿 許许 願愿 樹树 養养 鶯莺 綠绿 鈴铃 慶庆 廣广 後后 處处 側侧 棧栈 連连 標标 點点 貓猫 鵝鹅 撻挞 動动'
const searchChars=new Map((aliases+' '+scenery).split(' ').map(pair=>[pair[0],pair[1]]))
export const searchable=text=>Array.from(text.normalize('NFKC').replace(/\s/g,'').toLowerCase(),c=>searchChars.get(c)||c).join('')
  .replace(/第?([1-5])(?:号楼|号栋|栋)/g,'$1栋')

function roof(site){
  if(site.id===22)return [tower[0],46.5,tower[1]]
  const {block,point,id}=site,{x,z}=block.box
  if(site.link)return [point[0],5.8,point[1]]
  // The hall shares the library shell. A courtyard centre can also fall on another building.
  if(id===44)return [point[0],9,point[1]]
  const [u,v]=id===11||insideBlock(block,x,z)?[x,z]:point
  const height=({0:19,1:19,7:20,35:23,36:31})[id]??(block.height||block.levels*(site.type==='dorm'?3.32:3.72))+2
  return [u,height,v]
}

const synonyms={0:['行政办公楼'],1:['顺德分馆','学习','自修'],11:['春霖园东门'],14:['第一食堂','陶然轩南门'],
  23:['康复教学综合楼'],24:['7-11','7-Eleven','紅阿姨'],26:['学生公寓 A','博雅书院','春草南座'],37:['运动区东馆'],40:['医工学院','南塔','北塔','S1-12']}
export const buildingLabels=sites.map(site=>{
  const {id}=site,name=id===9?'春风园北座':site.name
  const stop=guide.find(p=>p.site===id),names=[name,...(synonyms[id]||[])]
  if(stop)names.push(stop.title,...stop.aliases.split(' '))
  if(chunfengSites.includes(id))names.push('德风书院','春风原')
  if(site.type==='dorm')names.push('宿舍','学生公寓')
  return {site,name,title:name,anchor:roof(site),terms:names.filter(Boolean).map(searchable)}
})

export const buildingMatch=(label,term)=>label.terms.some(value=>value.includes(term))
export function buildingStop(site){
  return {x:site.x,z:site.z,yaw:site.yaw,pitch:site.link?-.083:-.2,...stairApproach(site.id),field:true,name:site.name,site:site.id}
}

export function labelText({name}){
  return `<span>${name}</span>`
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
    toggle.title=on?'隐藏附近地标':'显示附近地标';toggle.setAttribute('aria-label',toggle.title)
  }
  enable(true);toggle.onclick=()=>{enable(layer.hidden);toggle.blur()}
  const controls=document.querySelectorAll('#identity,#bearing,nav,#map,#actions,#stick,#directory,#view,#aerial,#walkLabels,#marker,#interact,#leave,#toast,#referencePhoto,#osm')
  const surroundings=[...guide.filter(p=>p.site===null&&p.number!==17),...landmarkStops]
  const labels=[...buildingLabels,...surroundings].map(label=>{
    const btn=document.createElement('div'),site=label.site
    btn.className=site?'pin3d buildingLabel':'pin3d landmarkLabel'
    if(site)btn.dataset.site=site.id
    else btn.dataset.key=label.key
    btn.innerHTML=labelText(site?.id===26?sites[8]:label);btn.hidden=true;layer.append(btn)
    const [x,y,z]=label.anchor
    // These anchors sit within the gate lintel and behind the projecting classroom entrance.
    const clearance=label.key==='yiyuanWall'?.35:label.key==='eastClass'?2.4:.2
    return {btn,label,site,group:labelGroup(label),points:site?facadePoints(site):[[x,z]],base:site?ground(site.x,site.z):y,clearance}
  })
  const ray=new T.Ray(),lastMatrix=new T.Matrix4(),projection=new T.Matrix4(),v=new T.Vector3()
  const marker=document.getElementById('marker')
  let width=0,height=0,hudDirty=true,hud=[],active=false,lastMarker,lastTarget,lastField,lastFirst
  const observer=new ResizeObserver(()=>hudDirty=true)
  for(const control of controls)observer.observe(control)
  document.fonts.ready.then(()=>width=0)
  return function updateBuildingLabels(camera,world){
    const off=!!(state.inside||state.aerial||state.seat||state.lookout||state.pet)
    if(toggle.hidden!==off)toggle.hidden=off
    if(off||state.paused||layer.hidden){
      if(active)for(const item of labels)paintLabel(item,null)
      active=false;return
    }
    const resized=width!==innerWidth||height!==innerHeight
    hudDirty||=!active||resized||lastMarker!==marker.style.left||lastFirst!==state.first
    if(!hudDirty&&state.target===lastTarget&&state.field===lastField&&lastMatrix.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix))return
    lastMatrix.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix)
    lastTarget=state.target;lastField=state.field;active=true
    if(resized){
      width=innerWidth;height=innerHeight
      measureLabels(labels)
    }
    if(hudDirty){
      hud=Array.from(controls,el=>el.getBoundingClientRect()).filter(b=>b.width)
      if(!state.first)hud.push({left:width/2-42,right:width/2+42,top:height*.46,bottom:height*.88})
      lastMarker=marker.style.left;lastFirst=state.first;hudDirty=false
    }
    const eye=camera.position,candidates=[]
    for(const item of labels){
      const {points,site,base,label}=item
      item.position=null
      const focus=site?state.field?.site===site.id:state.field?.key===label.key
      const target=site?state.target===site:state.target===label
      for(let i=0;i<points.length;i++){
        const [x,z]=points[i],distance2=(x-eye.x)**2+(z-eye.z)**2
        if(distance2<1||distance2>(site?90:145)**2)continue
        const d=Math.sqrt(distance2)
        v.set(x,base,z)
        if(site){
          // Qiushi 5's west doorway is just below the gallery.
          v.y+=site.id===1?Math.min(12.7,3.3+d*.27):!i&&site.id===21?3.48:Math.min(9,3.3+d*.085)
          if(site.id===22){v.x+=(eye.x-x)*7.9/d;v.z+=(eye.z-z)*7.9/d}
        }else if(label.number===1||label.number===2){
          // Use the visible face of the gate or screen, on either side of the axis.
          v.z+=Math.sign(eye.z-z)*(label.number===1?4.12:screenWall.depth)
        }
        const px=v.x,py=v.y,pz=v.z
        v.project(camera)
        if(v.z< -1||v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>1)continue
        candidates.push({item,px,py,pz,x:(v.x+1)*width/2,y:(1-v.y)*height/2,rank:d+(i?16:0)-(focus?150:target?35:0)})
      }
    }
    candidates.sort((a,b)=>a.rank-b.rank)
    ray.origin.copy(eye)
    const place=labelLayout(width,height,hud,[],120),shown=new Set()
    for(const {item,px,py,pz,x,y} of candidates){
      if(shown.has(item.group))continue
      v.set(px,py,pz);ray.direction.subVectors(v,eye).normalize()
      const hit=world.rayIntersect(ray)
      if(hit&&hit.distance<eye.distanceTo(v)-item.clearance)continue
      item.position=place(x,y,item.w,item.h)
      if(item.position)shown.add(item.group)
      if(shown.size>=(width<600?6:10))break
    }
    for(const item of labels)paintLabel(item,item.position)
  }
}
