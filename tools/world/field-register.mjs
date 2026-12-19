import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {extname} from 'node:path'
import {archive,buildingRecord} from '../../src/world/buildings/building-references.js'
import {footprints,tower,towerLanding,towerWalkLength,culture,clinicDoor,points,entrance,heading,gateway,screenWall,segmentDistance,insideBlock} from '../../src/world/map/layout.js'
import {plan} from '../../src/world/map/official-plan.js'
import {buildingPalette} from '../../src/world/buildings/building-palette.js'

const refs=JSON.parse(readFileSync('data/manifests/field-references.json','utf8'))
const folder='art/campus/references/field'
mkdirSync(folder,{recursive:true})
for(const [key,r] of Object.entries(refs)){
  const file=key+extname(r.file)
  copyFileSync('data/surveys/'+r.file,folder+'/'+file)
  r.file=file
}
writeFileSync('data/manifests/campus-references.json',JSON.stringify(refs,null,2)+'\n')
const links=keys=>keys.map(key=>`[${archive[key][0]}](${archive[key][1]})`).join('、')
const shot=key=>`[${key}](../../data/manifests/campus-references.json)`
const labels={2:'一栋',3:'一栋',4:'二栋',5:'二栋',9:'北座',16:'三栋',17:'四栋',18:'五栋',19:'三栋',20:'四栋',21:'五栋',26:'南座',27:' B',28:' C',29:'中座',30:' E',31:'南座',32:' G'}
const rows=footprints.slice().sort((a,b)=>(a.site<0?90:a.site)-(b.site<0?90:b.site)).map(b=>{
  const s=buildingRecord(b)
  const text=b.ring.map(([x,z],j)=>{const end=b.ring[(j+1)%b.ring.length];return Math.hypot(end[0]-x,end[1]-z)})
  const source=(b.planBox?'[总图](../../src/world/map/plan.json)、':'')+links(s.refs)+(s.design===null?'':'、'+shot('design-'+String(s.design).padStart(2,'0')))
  const id=String(b.id).length<9?'relation':'way'
  const levels=b.estimated||[25,33,34,35,37,38,39,6,23].includes(b.site)||b.link?'推估':b.site===24?'地图':'类型或地图'
  const link=b.estimated?'独立估算':`[${b.id}](https://www.openstreetmap.org/${id}/${b.id})`
  return `| ${s.name}${labels[b.site]||''} | ${link} | ${Math.max(...text).toFixed(1)} | ${b.levels}（${levels}） | ${source} | ${s.uncertainty} |`
})
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]).toFixed(1)
const shells=footprints.filter(b=>!b.link)
const name=b=>buildingRecord(b).name+(labels[b.site]||'')
const edges=b=>[b.ring,...b.holes].flatMap(r=>r.map((p,i)=>[p,r[(i+1)%r.length]]))
const lines=new Map(shells.map(b=>[b,edges(b)]))
const side=([x,z],[u,v],[p,q])=>(u-x)*(q-z)-(v-z)*(p-x)
function gap(left,right){
  if(insideBlock(left,...right.ring[0])||insideBlock(right,...left.ring[0]))return 0
  let best=Infinity
  for(const [a,b] of lines.get(left))for(const [c,d] of lines.get(right)){
    if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)return 0
    best=Math.min(best,segmentDistance(...a,c,d),segmentDistance(...b,c,d),segmentDistance(...c,a,b),segmentDistance(...d,a,b))
  }
  return best
}
const bearings=Array.from({length:45},(_,id)=>{
  const {yaw,block:b}=id===22?{yaw:heading(towerLanding,tower)}:entrance(id)
  const angle=Math.round(yaw*1800/Math.PI+3600)%3600/10
  const direction=['北','东北','东','东南','南','西南','西','西北'][Math.round(angle/45)%8]
  const title=id===22?'凌云塔':id===44?'学术厅':name(b)
  const finish={confirmed:'色系可辨','type-based':'局部或同类推定',unconfirmed:'待核'}[buildingPalette(id).confidence]
  const source=[8,9,11].includes(id)?'玩家标点与楼间门廊':[15,23,39,40].includes(id)?'按玩家更正朝珠江大道，具体开间推定':id===12?'总图楼间入口推定':id===14?'玩家指认':id===22?'朝文化广场':id===35?'总图南阶及实景侧阶':id===44?'东翼推定':b.estimated?'轮廓及门位估算':'门位推定'
  const nearest=b&&shells.filter(other=>other!==b).map(other=>[name(other),gap(b,other)]).sort((a,b)=>a[1]-b[1])[0]
  const size=!b?'塔身另建':id===44?'共用图书馆':`${b.box.w.toFixed(1)} × ${b.box.d.toFixed(1)}`
  const spacing=!b||id===44?'不单列':`${nearest[0]} ${nearest[1].toFixed(1)}`
  return `| ${id} | ${title} | ${direction} ${angle.toFixed(1)}° | ${source} | ${size} | ${spacing} | ${finish} |`
})
const summary=`# 顺德校区建筑定位与实景依据

[十处实景建模](Reconstruction-evidence.md) · [取景对照](../../media/campus.html) · [北大门](../../Shunde-Explorer.html#north) · [塔前广场](../../Shunde-Explorer.html#lingyun) · Blender（本機 art/campus/blender/Shunde-Campus.blend）

## 塔、广场与医务室

塔心按[校方总平面规划图](${plan.page})的内八角形中心估算（原图像素 4259、3776），与原始地图中塔的点位相差 ${distance(tower,points.find(p=>p.name==='凌云塔').point)} 米。文化广场沿用地图标点 ${points.find(p=>p.point===culture).id}，门诊部轮廓 1347453885 按总图校准。按模型平面直线距离，塔心至广场标点 ${distance(tower,culture)} 米，广场标点至门诊部推定门口 ${distance(culture,clinicDoor)} 米，塔心至门口 ${distance(tower,clinicDoor)} 米。从塔前平台经广场、珠江大道过街处至门诊的步道水平长度为 ${towerWalkLength.toFixed(1)} 米。门诊入口、路口位置和广场形状仍待实测。详见[双图对照](../../Shunde-Explorer.html#marked)和[实拍记录](Tower-evidence.md)。

${links(['plan','map','square','clinic'])}。另见 ${shot('plan-01')} 和 ${shot('designland-06')}。后者是塔的设计效果图，医务室的一楼位置来自新生指南，缺少能核实外墙招牌的正面照片。

## 北门、旗台、运动场

- 北大门使用地图轮廓 1580039819、校方正面照、中拱和侧门的像素比例，以及工作区视频 BV1Sm41197KE 第 218 秒。${links(['gate','stone'])}。照壁正面校名和侧画取自场景 02，背面碑文采用校方图版。照壁距离、瓦件和柱础尺寸尚待测量。另见 ${shot('design-12')}、${shot('project-11')}。
- 行政楼前广场结合中轴、场景 03 和 10、DJI_0846 及${links(['flag'])}估算。旗台位于广场靠教学区一端，清辉路在广场两侧接入。旗杆、旗面尺寸和台阶层数是模型参数。参考 ${shot('flag-00')}。
- 运动场依球场 1580045776 的中心和朝向，配合${links(['track'])}。栏杆依用户现场描述补入。八道跑道、栏高、杆距和八个开口是可通行的近似设计。参考 ${shot('track-00')}。

## 入口方向与楼间距

以下按游戏入口编号排列，与校图红色编号分开。朝向是从门内朝外看，以模型正北为 0°，向东顺时针增加。角度、小数位和楼间距均来自模型，便于复算。照片不能证实的部分仍需到现场核查。北门中心至照壁中心约 ${distance([gateway.x,gateway.z],[screenWall.x,screenWall.z])} 米，沿入校方向先过珠江大道。详见[校图记录](Guide-evidence.md)、[建筑配色](Building-colors.md)与[宿舍门位](Residence-evidence.md)。

外框按东西、南北方向量取，斜楼的外框会大于楼体本身。最近间距采用 43 组楼体平面轮廓间的最短距离，计入内院边界，排除连廊、独立门楼、屋檐、台阶与道路。共墙或相交记为零。春草、春风、春霖和春晖列园门方向，尺寸仍按所配楼体计算。

综合馆与西侧楼在总图上沿一段折线相接。两条描边只隔约两个图像像素，表中的极小间距不能用于判定墙体间是否有通道。康复楼、医工楼的斜向墙长另见[分区记录](Faculty-evidence.md)。

| 编号 | 建筑 | 朝向 | 门位依据 | 外框（米） | 最近楼体与间距（米） | 主色依据 |
| ---: | --- | --- | --- | --- | --- | --- |
${bearings.join('\n')}

## 逐栋清单

以下 ${rows.length} 组包括 39 组已有楼体、9 组连接体和 4 组估算轮廓（医工楼、第二食堂、教职工周转房、学生宿舍）。学术厅暂与图书馆东翼共用轮廓。门楼与凌云塔另列于上方。最长边是轮廓一段直线边的投影长度。工程表可确认建筑类别，部分层数仅能对应到楼群。design 为设计方案，project 为工程页配图，均不可直接认定为当前实景。校图 43 个编号见[导览图核对](Guide-evidence.md)。

| 游戏配对 | OSM 轮廓 | 最长边（米） | 层数 | 依据 | 仍待核实 |
| --- | --- | ---: | --- | --- | --- |
${rows.join('\n')}

## 素材索引

共 ${Object.keys(refs).length} 个校方数据附件，其中包括设计图、工程相册、示意图与校园活动报道，并非同样数量的独立立面实拍。详见 [原始页面与图片地址](../../data/manifests/campus-references.json)。原始图像由校方及拍摄者保留权利，仅作本地取景参考。地图数据来自 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，使用 ODbL 1.0。
`
writeFileSync('docs/campus/Campus-evidence.md',summary)
console.log('Register',rows.length,'footprints and',Object.keys(refs).length,'public attachments')
