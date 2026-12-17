import sources from '../sources.json'
import {teachingRooms} from './teaching-rooms.js'
import {gateway,entrance,heading,hong,mixPoint,tower,dock,towerLanding,culture,clinicDoor,trackPoint,screenWall,shopDoor,wishPoint,stands,guixin,stairApproach} from './layout.js'
export {ground,limits,dock} from './layout.js'

const assets = import.meta.glob('./photos/*', { eager: true, import: 'default' })
export function photo(key) {
  const [title, page, path] = sources[key]
  const url = page === 'teaching' ? 'https://www.smu.edu.cn/info/1139/25439.htm'
    : page === 'lecture' ? 'https://www.smu.edu.cn/info/1140/55829.htm'
    : page === 'guide' ? 'https://news.smu.edu.cn/info/1014/95716.htm'
    : page === 'map' ? 'https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm'
    : page === 'student' ? 'https://portal.smu.edu.cn/xsc/info/1002/1689.htm'
    : `https://www.smu.edu.cn/info/1033/${page}.htm`
  return { title, url, src: assets[`./photos/${key}.${path.split('.').pop()}`] }
}
const classroom=['101 阶梯教室','202 教室','303 讨论室']
const labs=['示教室','研讨室','教师办公室']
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
  ['如意坊','shop',['一楼 7-Eleven','一楼饼屋','二楼小吃街']],
  ['倚水居门诊部','clinic',['候诊区','服务台']],
  ...['学生公寓 A','学生公寓 B','学生公寓 C','春风园中座','学生公寓 E','春风园南座','学生公寓 G'].map(name=>[name,'dorm']),
  ['春华堂塔楼','class',['共享自习室','研讨室']],['秋实堂塔楼','lab',labs],
  ['紫荆坛','rotunda',['圆厅','二楼会议室','校景展廊']],['图书馆中心楼','library',['典藏书库','环形阅览室']],
  ['综合馆西侧楼','gym',['主球场','社团活动室']],['泳池附楼','gym',['服务台','休息厅']],
  ['东区教学楼','class',classroom],['医工楼','class',['阶梯教室','北塔会议厅','讨论室','南塔一楼 S1-12 学术报告厅']],
  ['第二食堂','food',['一楼餐厅','二楼餐厅']],['教职工周转房','staff',['公共休息厅','接待室']],['学生宿舍','dorm'],
  ['学术厅','hall',['学术报告厅','会前休息区']]
].map(([name,type,rooms],id)=>({name,type,rooms,id,...(id===22?{x:towerLanding[0],z:towerLanding[1],yaw:heading(towerLanding,tower)}:entrance(id))}))
const mid=mixPoint(...hong.points,.5)
export const danceRoom='一楼舞房'
export function teachingFloor(name){
  if(name===danceRoom)return 1
  if(name.startsWith('二楼'))return 2
  const m=name.match(/^(?:([1-7])F|\d([1-7])\d\d\b)/)
  return m?Number(m[1]||m[2]):null
}
export const places = [
  ['北大门',gateway,['gate','overview','aerial'],'从北大门进校，跨过珠江大道可见独立照壁，正面为校名，另一面为《顺德新园记》。'],
  ['行政楼',sites[0],['admin'],'行政楼北侧是升旗广场，沿东西两侧的步道可以绕往图书馆。'],
  ['紫荆坛',stairApproach(35),['plaza'],'位于行政楼与图书馆之间，正面石阶分两段通往圆厅。'],
  ['图书馆',stairApproach(1),['library'],'图书馆外侧的步道环绕内院与中央建筑。'],
  ['景湖',{...dock,yaw:1.3},['lake','west','sunrise','regatta'],'沿湖可以望见虹桥与凌云塔。划船码头为游戏设施。'],
  ['虹桥',{x:mid[0],z:mid[1],yaw:heading(...hong.points)},['bridge'],'校方总平面图标为十七孔桥。从牡丹亭过桥，另一端通往凌云塔。'],
  ['凌云塔',sites[22],['tower'],'塔前是学生文化广场，穿过广场、越过珠江大道可到倚水居一楼的门诊部。'],
  ['春华堂',sites[2],['spring','springPassage','lecture'],'春华堂位于中轴西侧，北接翰林路。'],
  ['秋实堂',sites[3],['autumn'],'实验楼群位于中轴东侧，与春华堂相对。'],
  ['综合馆',sites[7],['arena'],'综合馆位于校区西北侧，南面是运动区。'],
  ['春风园',sites[9],['chunfeng','colleges','dorm','dorm2'],'德风书院所在园区。北、中、南座是游戏方位称呼，实际栋号及门牌待核。']
].map(([name,{x,z,yaw=0},photos,description],id)=>({name,x,z,yaw,photos,description,id}))

// Viewing positions are chosen for composition, separately from the physical door triggers.
const views=[
  [gateway.x,46,0,-.185],[-5,-337,.186,-.197],[.2,-486,Math.PI,-.158],
  [sites[1].x,-466,0,-.202],[62,-419.4,1.13,-.047],[72,-415,1.34,-.075],
  [...culture,heading(culture,tower),-.301],[60,-239,0,-.217],
  [-60,-237,0,-.225],[404,-37,Math.PI/2,-.195],[sites[9].x,-509.5,0,-.114]
]
export function viewpoint(p){
  const [x,z,yaw,pitch]=views[p.id]
  return {x,z,yaw,pitch,landmark:p}
}

const trackEntry=trackPoint(-56,0),lookAcross=mixPoint(towerLanding,culture,.15),zijingSteps=stairApproach(35)
const inFront=(id,d)=>[sites[id].x-d*Math.sin(sites[id].yaw),sites[id].z+d*Math.cos(sites[id].yaw)]
const chunlinExit=[sites[11].x,sites[11].z]
export const fieldViews={
  avenue:['南方大道',[27.4,-61],-.009,-.066,'中轴 景观绿地'],
  north:['北大门',[gateway.x,46],0,-.183,'校门 大门'],
  screen:['照壁',[screenWall.x,screenWall.z+12],0,-.072,'牌匾 校名 石碑'],
  inscription:['顺德新园记',[screenWall.x,screenWall.z-12],Math.PI,-.066,'顺德新园记 碑文'],
  flag:['升旗广场',[-7.64,-340.6],.301,-.219,'国旗 行政楼前 新政楼前'],
  zijing:['紫荆坛前阶',[zijingSteps.x,zijingSteps.z],zijingSteps.yaw,zijingSteps.pitch,'图书馆前 紫荆坛 紫金坛 石阶 楼梯'],
  library:['图书馆前廊',[sites[1].x,-492],0,-.304,'顺德馆 阅览 自习'],
  chunhua:['春华堂楼前',inFront(2,34),sites[2].yaw,-.249,'翰林路 教学楼'],
  qiushi:['秋实堂楼前',inFront(3,28),sites[3].yaw,-.293,'实验楼'],
  gallery:['春华堂连廊',[146.4,-303.5],.053,-.136,'清辉路 架空廊'],
  eastGallery:['秋实堂连廊',[-163.6,-291.1],-1.51,-.094,'实验楼 连廊'],
  courtyard:['春风园天井',[sites[9].x,sites[9].point[1]-11.5],Math.PI/2,-.194,'德风书院 内院'],
  rehab:['康复楼前',inFront(23,24),sites[23].yaw,-.246,'康复医学院'],
  bme:['医工楼前',inFront(40,21),sites[40].yaw,-.284,'生物医学工程学院'],
  chunlin:['春霖园门前',chunlinExit,heading(chunlinExit,[shopDoor.x,shopDoor.z]),-.043,'春霖 春零 如意坊路口'],
  chunlinGate:['春霖园东门',inFront(11,13),sites[11].yaw,-.17,'尚进书院 春零园 两栋之间'],
  taoran:['陶然轩南门',inFront(14,16),sites[14].yaw,-.205,'陶然轩 食堂'],
  guixin:['桂馨亭',[guixin[0],guixin[1]-9],Math.PI,-.194,'陶然轩门前 候车亭'],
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
  clinic:['倚水居楼前',[212.2,-585],.009,-.176,'校医院']
}
export function fieldView(key){
  const [name,[x,z],yaw,pitch]=fieldViews[key]
  return {key,name,x,z,yaw,pitch,field:true}
}
