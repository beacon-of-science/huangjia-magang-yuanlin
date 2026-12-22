import sources from '../../../data/manifests/sources.json'
import {markedGates} from './sketch.js'
import {scenicPoints,deyue,ruyiPassage} from './layout.js'
import {bank,market,seven} from '../../gameplay/shopping/commerce-catalog.js'
import {teachingRooms} from '../interiors/teaching-rooms.js'
import {homes,catView} from '../../actors/animals/campus-cats.js'
import {swanView} from '../../actors/animals/black-swans.js'
import {herdView} from '../../actors/animals/wetland-herd.js'
import {gateway,entrance,heading,hong,mixPoint,tower,dock,towerLanding,culture,clinicDoor,trackPoint,screenWall,shopDoor,wishPoint,stands,stairApproach,collegeGardens,clinicCrossing} from './layout.js'
export {ground,limits,dock} from './layout.js'

const assets = import.meta.glob('./photos/{lake,aerial,bridge,gate,spring,plaza,library}.jpg', { eager: true, import: 'default' })
export function photo(key) {
  const [title, page, path] = sources[key]
  if(page==='local')return {title,credit:path,src:assets[`./photos/${key}.jpg`]}
  const url = page === 'film' ? 'https://www.bilibili.com/video/BV1Sm41197KE/?t='+ (key==='towerRise'?78:75)
    : page === 'teaching' ? 'https://www.smu.edu.cn/info/1139/25439.htm'
    : page === 'lecture' ? 'https://www.smu.edu.cn/info/1140/55829.htm'
    : page === 'guide' ? 'https://news.smu.edu.cn/info/1014/95716.htm'
    : page === 'map' ? 'https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm'
    : page === 'student' ? 'https://portal.smu.edu.cn/xsc/info/1002/1689.htm'
    : page === 'autumnScene' ? 'https://www.smu.edu.cn/info/1140/29399.htm'
    : `https://www.smu.edu.cn/info/1033/${page}.htm`
  return { title, url, film:page==='film',src: assets[`./photos/${key}.${path.split('.').pop()}`] }
}
const classroom=['101 阶梯教室','202 教室','303 讨论室']
export const sites=[
  ['行政楼','office',['综合办','教学办','学生办','总务办','保卫办','财务办','网络中心','会议室']],
  ['图书馆','library',['借阅服务台','三楼中文社科书库','自习室','医学书库','二楼电子阅览区','单人学习舱','研讨室','四楼赠书专区']],
  ['春华堂一栋','class',teachingRooms[2]],['秋实堂一栋','lab',teachingRooms[3]],
  ['秋实堂二栋','lab',teachingRooms[4]],['春华堂二栋','class',teachingRooms[5]],
  ['教室及教学技能培训中心','hall',['报告厅','教学技能培训室','学术交流室','会议室']],['综合馆','gym',['主球场','健身房','社团活动室']],
  ['春草园','dorm'],['春风园','dorm'],['倚云居','staff',['教工休息室','教工公寓标间','二楼爱心妈妈小屋']],
  ['春霖园','dorm'],['春晖园','dorm'],['春语园','dorm'],['陶然轩','food',['一楼自选餐厅','二楼风味档口','三楼风味档口']],['道康苑','dorm'],
  ['春华堂三栋','class',teachingRooms[16]],['春华堂四栋','class',teachingRooms[17]],['春华堂五栋','class',teachingRooms[18]],
  ['秋实堂三栋','lab',teachingRooms[19]],['秋实堂四栋','lab',teachingRooms[20]],['秋实堂五栋','lab',teachingRooms[21]],
  ['凌云塔','tower',['塔下展厅','校史陈列室','观景台']],
  ['康复楼','class',['阶梯教室','示教室','阅览室']],
  ['如意坊','shop',[seven,'一楼饼屋','二楼小吃街',market,bank]],
  ['倚水居门诊部','clinic',['候诊区','服务台']],
  ...['春草园南座','学生公寓 B','学生公寓 C','春风园中座','学生公寓 E','春风园南座','学生公寓 G'].map(name=>[name,'dorm']),
  ['春华堂塔楼','class',['共享自习室','研讨室']],['秋实堂塔楼','lab',teachingRooms[34]],
  ['紫荆坛','rotunda',['圆厅','二楼会议室','校景展廊']],['图书馆中心楼','library',['典藏书库','环形阅览室']],
  ['综合馆西侧楼','gym',['主球场','社团活动室']],['泳池附楼','gym',['服务台','休息厅']],
  ['东区教学楼','class',classroom],['医工楼','class',['阶梯教室','北塔会议厅','讨论室','南塔一楼 S1-12 学术报告厅']],
  ['第二食堂','food',['一楼餐厅','二楼餐厅']],['教职工周转房','staff',['公共休息厅','接待室']],['学生宿舍','dorm'],
  ['学术厅','hall',['学术报告厅','会前休息区']]
].map(([name,type,rooms],id)=>({name,type,rooms,id,via:markedGates.get(id)?.approach,...(id===22?{x:towerLanding[0],z:towerLanding[1],yaw:heading(towerLanding,tower)}:entrance(id))}))
// The existing shopDoor still serves 7-Eleven. These two approaches line up with
// ruyiShops in residence-portals.js, measured in the south porch's local frame.
export const commerceDoors=[[-8.92,bank],[11.28,market]].map(([offset,room])=>{
  const [x,z]=ruyiPassage.at(offset,2.26)
  return {x,z,room}
})
const mid=mixPoint(...hong.points,.5)
export const danceRoom='一楼舞房'
// Keep the original search labels. Floors for the unnumbered rooms are game assignments.
const unnumberedFloors=new Map([[danceRoom,1],['心理咨询室',1],['示教室',1],['研讨室',2],['教师办公室',3]])
export function teachingFloor(name){
  if(unnumberedFloors.has(name))return unnumberedFloors.get(name)
  if(name.startsWith('二楼'))return 2
  const m=name.match(/^(?:([1-7])F|\d([1-7])\d\d\b)/)
  return m?Number(m[1]||m[2]):null
}
export const places = [
  ['北大门',gateway,['gate','overview','aerial'],'从北大门进校，跨过珠江大道可见独立照壁，正面为校名，另一面为《顺德新园记》。'],
  ['行政楼',sites[0],['admin'],'行政楼北侧是升旗广场，沿东西两侧的步道可以绕往图书馆。'],
  ['紫荆坛',stairApproach(35),['plaza'],'位于行政楼与图书馆之间，正面石阶分两段通往圆厅。'],
  ['图书馆',stairApproach(1),['library'],'图书馆外侧的步道环绕内院与中央建筑。'],
  ['景湖',{...dock,yaw:Math.PI/2},['lake','west','sunrise','regatta'],'图书馆广场东西两侧都有临水石阶。西阶旁停着龙舟。'],
  ['虹桥',{x:mid[0],z:mid[1],yaw:heading(...hong.points)},['bridge'],'校方总平面图标为十七孔桥。从牡丹亭旁的草地走到桥头，过桥通往凌云塔。'],
  ['凌云塔',sites[22],['towerFront','towerRise','tower'],'塔前是学生文化广场，穿过广场、越过珠江大道可到倚水居一楼的门诊部。'],
  ['春华堂',sites[2],['spring','springPassage','lecture'],'春华堂位于中轴西侧，北接翰林路。'],
  ['秋实堂',sites[3],['autumn'],'实验楼群位于中轴东侧，与春华堂相对。'],
  ['综合馆',sites[7],['arena'],'综合馆位于校区西北侧，南面是运动区。'],
  ['春风园',sites[9],['chunfeng','colleges','dorm','dorm2'],'德风书院所在园区。从春草园东门沿路向南可到春风园西门。']
].map(([name,{x,z,yaw=0,via},photos,description],id)=>({name,x,z,yaw,via,photos,description,id}))

// Keep journal IDs stable. The additional gates have their own photo stops.
const inFront=(id,d)=>[sites[id].x-d*Math.sin(sites[id].yaw),sites[id].z+d*Math.cos(sites[id].yaw)]
const gateViews={8:'chuncao',9:'chunfengGate',11:'chunlinGate',12:'chunhui'}
const gatePhotos={8:['chuncao','colleges'],9:places[10].photos,11:['colleges'],12:['chunhui','colleges']}
export const gateReferences=new Map(Object.entries(gateViews).map(([id,key])=>{
  const site=sites[id],direction=site.link.face==='east'?'东':'西'
  return [site.id,site.id===9?places[10]:{name:site.name,x:site.x,z:site.z,yaw:site.yaw,via:site.via,photos:gatePhotos[id],key,
    description:`${site.name}${direction}门位于两座宿舍之间。${site.id===11?'实拍组图右下为春霖园。':''}门廊尺寸按照片比例估算。`}]
}))
const views=[
  [gateway.x,46,0,-.185],[-5,-337,.186,-.197],[.2,-486,Math.PI,-.158],
  [sites[1].x,-466,0,-.202],[dock.x,dock.z,Math.PI/2,.151],[72,-415,1.34,-.075],
  [...culture,heading(culture,tower),-.301],[60,-239,0,-.217],
  [-60,-237,0,-.225],[404,-37,Math.PI/2,-.195],[...sites[9].via,sites[9].yaw,-.075]
]
export function viewpoint(p){
  if(p.key)return {...fieldView(p.key),landmark:p,expanded:true}
  const [x,z,yaw,pitch]=views[p.id]
  return {x,z,yaw,pitch,landmark:p,expanded:true}
}

const trackEntry=trackPoint(-56,0),lookAcross=mixPoint(towerLanding,culture,.15),zijingSteps=stairApproach(35)
const chunlinExit=[sites[11].x,sites[11].z]
const animalView=(name,{x,z,yaw,pitch},aliases)=>[name,[x,z],yaw,pitch,aliases]
export const animalViews={
  swans:animalView('景湖黑天鹅',swanView(),'黑天鹅 天鵝 东阶 湖边 动物'),
  herd:animalView('湿地公园 · 小牛小羊',herdView(),'湿地东区 湿地公园东区 小牛 小羊 牛羊 校庆林 黄花风铃林 动物'),
  ...Object.fromEntries(homes.map((home,i)=>['cat'+i,animalView('校园猫 · '+home.name,catView(home),home.place+' 小猫 猫咪 校猫 动物')]))
}
export const fieldViews={
  ...animalViews,
  avenue:['南方大道',[27.4,-61],-.009,-.066,'中轴 景观绿地'],
  north:['北大门',[gateway.x,46],0,-.183,'校门 大门'],
  screen:['照壁',[screenWall.x,screenWall.z+17],0,-.072,'牌匾 校名 石碑'],
  inscription:['顺德新园记',[screenWall.x,screenWall.z-12],Math.PI,-.066,'顺德新园记 碑文'],
  flag:['升旗广场',[3.6,-329.4],0,-.151,'国旗 行政楼前 新政楼前'],
  zijing:['紫荆坛前阶',[zijingSteps.x,zijingSteps.z],zijingSteps.yaw,zijingSteps.pitch,'图书馆前 紫荆坛 紫金坛 石阶 楼梯'],
  library:['图书馆前廊',[sites[1].x,-492],0,-.304,'顺德馆 阅览 自习'],
  chunhua:['春华堂楼前',inFront(2,34),sites[2].yaw,-.249,'翰林路 教学楼'],
  qiushi:['秋实堂楼前',inFront(3,28),sites[3].yaw,-.293,'实验楼'],
  gallery:['春华堂连廊',[146.4,-303.5],.053,-.136,'清辉路 架空廊'],
  eastGallery:['秋实堂连廊',[-163.6,-291.1],-1.51,-.094,'实验楼 连廊'],
  courtyard:['春风园天井',[sites[9].block.box.x,sites[9].block.box.z],Math.PI/2,-.194,'德风书院 内院'],
  chuncao:['春草园东门',sites[8].via,sites[8].yaw,-.069,'春草 博雅书院 入口 宿舍门'],
  chunfengGate:['春风园西门',sites[9].via,sites[9].yaw,-.075,'春风 德风书院 入口 宿舍门'],
  garden:['春风菜园',[318,-520],0,.36,'春风园 草地 菜地 种菜 種菜 菜園 蔬菜 菜畦'],
  chunhui:['春晖园东门',inFront(12,5.7),sites[12].yaw,-.073,'春晖 知行书院 入口 宿舍门'],
  ...Object.fromEntries(collegeGardens.map(({key,name,point,yaw,aliases})=>[key,[name,point,yaw,-.064,aliases]])),
  rehab:['康复楼前',inFront(23,24),sites[23].yaw,-.246,'康复医学院'],
  bme:['医工楼前',inFront(40,21),sites[40].yaw,-.284,'生物医学工程学院'],
  chunlin:['春霖园门前',chunlinExit,heading(chunlinExit,[shopDoor.x,shopDoor.z]),-.043,'春霖 春零 如意坊路口'],
  chunlinGate:['春霖园东门',inFront(11,11.5),sites[11].yaw,-.116,'尚进书院 春零园 两栋之间'],
  taoran:['陶然轩南门',inFront(14,16),sites[14].yaw,-.205,'陶然轩 食堂'],
  ruyi:['如意坊南门',inFront(24,20),sites[24].yaw,-.163,'饭堂 食堂 南门 小吃街'],
  deyueLake:['得月桥上',mixPoint(...deyue.points,.5),heading(mixPoint(...deyue.points,.5),tower),.041,'得月桥 望凌云塔 虹桥'],
  ...Object.fromEntries(scenicPoints.map(({key,name,point,yaw,pitch,aliases})=>[key,[name,point,yaw,pitch,aliases]])),
  wetland:['湿地公园西区',[112,-697],0,-.06,'湿地公园 芙蓉亭 栈道 许愿树'],
  wetlandEast:['湿地公园东区',[-211,-629],1.42,-.048,'湿地公园 水岸'],
  seven:['如意坊便利店',[shopDoor.x,-432.3],Math.PI,-.119,'711 7-11 7-Eleven 红阿姨'],
  wish:['许愿树下',[wishPoint.x,wishPoint.z+13],0,-.385,'许愿牌 祈福树 山丘 山坡 16号湿地公园'],
  basketball:['篮球场',[460,-245],0,-.051,'篮球架'],
  tennis:['网球场',[461,-190],0,-.076,'网球网'],
  badminton:['羽毛球场',[454,-122],0,-.051,'羽毛球网'],
  arena:['综合馆前',inFront(7,27),sites[7].yaw,-.217,'体育馆'],
  track:['田径场',trackEntry,Math.PI/2,.042,'操场 运动场 护栏 体育场 看台'],
  stands:['西侧看台',stands[1].local(5.27,stands[1].aisles[1]),-Math.PI/2+stands[1].yaw,.157,'体育场 观众席'],
  stairs:['看台楼梯',stands[1].local(-stands[1].depth/2-2,stands[1].aisles[1]),Math.PI/2+stands[1].yaw,-.23,'运动场 看台入口'],
  lingyun:['文化广场',culture,heading(culture,tower),-.292,'文化广场 塔前广场'],
  across:['凌云塔下',lookAcross,heading(lookAcross,clinicDoor),-.043,'塔前'],
  crossing:['珠江大道过街处',clinicCrossing,heading(clinicCrossing,clinicDoor),-.088,'凌云塔到门诊 斑马线'],
  clinic:['倚水居楼前',[clinicDoor[0],clinicDoor[1]+23],sites[25].yaw,-.176,'校医院 门诊部']
}
const referenceByView={north:0,flag:1,zijing:2,library:3,chunhua:7,qiushi:8,arena:9,lingyun:6,hongqiao:5}
const landscapePhotos={
  mudan:['mudan','从教学区向凌云塔走，牡丹亭在右手边的树丛旁。两层绿瓦屋檐和红砖铺地按航拍画面重建。'],
  hongqiao:['bridgeApproach','从春华堂上空朝凌云塔看，亭顶位于桥头步道右侧。'],
  westSteps:['lakeSteps','从紫荆坛上空看向图书馆，画面右侧为西阶，左侧为东阶。台阶尺寸为模型估计。'],
  eastSteps:['lakeSteps','图书馆广场两侧各有一处亲水台阶，底端接近水面。'],
  yiyuanWall:['yiyuanWall','校方《南医秋色》中的月洞门、瓦檐、竹林和远处塔影。墙线和开口尺度为模型估算。'],
  deyue:['deyue','从得月桥上能看见虹桥与凌云塔。石栏与青石铺面取自得月桥全景，桥宽和水下结构按模型估计。'],
  dragon:['regatta','校方影像记录了景湖龙舟活动。龙舟在西阶边的停泊位置按玩家描述布置。']
}
export function fieldView(key){
  const [name,[x,z],yaw,pitch]=fieldViews[key]
  const gate=Object.keys(gateViews).find(id=>gateViews[id]===key)
  const picture=landscapePhotos[key]
  const reference=picture?{name,key,x,z,yaw,pitch,field:true,garden:true,photos:key==='hongqiao'?['bridgeApproach','mudan','bridge']:[picture[0]],description:picture[1]}:
    gateReferences.get(Number(gate))||places[referenceByView[key]]
  return {key,name,x,z,yaw,pitch,field:true,reference}
}
