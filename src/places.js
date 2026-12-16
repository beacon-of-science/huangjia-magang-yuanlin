import sources from '../sources.json'
import {gateway,entrance,heading,hong,mixPoint,tower,dock,altar,towerLanding,culture,clinicDoor,trackPoint,screenWall} from './layout.js'
export {ground,limits,dock} from './layout.js'

const assets = import.meta.glob('./photos/*', { eager: true, import: 'default' })
export function photo(key) {
  const [title, page, path] = sources[key]
  const url = page === 'teaching' ? 'https://www.smu.edu.cn/info/1139/25439.htm'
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
  ['图书馆','library',['借阅服务台','人文阅览室','医学书库','自习室']],
  ['春华堂一栋','class',['1201 教室','讨论室','自习室']],['秋实堂一栋','lab',['1F 维修室','2F 计算机实验室','3F 计算机实验室','5F 数字语音室']],
  ['秋实堂二栋','lab',['1F 物理实验室','2F 电子电工实验室']],['春华堂二栋','class',['2208 教室管理中心','2308 教室管理中心','2403 教室','2408 教室管理中心']],
  ['学术会议中心','hall',['报告厅','学术交流室','会议室']],['综合馆','gym',['主球场','健身房','社团活动室']],
  ['春草园','dorm'],['春风园','dorm'],['倚云居','staff',['教工休息室','教工公寓标间','二楼爱心妈妈小屋']],
  ['春霖园','dorm'],['春晖园','dorm'],['春语园','dorm'],['陶然轩','food',['一楼自选餐厅','二楼风味档口','三楼风味档口']],['道康苑','dorm'],
  ['春华堂三栋','class',['3101 教室','1F 自习室','2F 自习室','二楼爱心妈妈小屋']],
  ['春华堂四栋','class',['4102 教室','4202 教室','讨论室']],
  ['春华堂五栋','class',['5103 教室','讨论室','自习室']],
  ['秋实堂三栋','lab',['1F 中医诊断实验室','2F 临床技能实验室','3F 化学实验室','4F 基础化学实验室']],
  ['秋实堂四栋','lab',['2F 局解实验室','3F 系解实验室']],
  ['秋实堂五栋','lab',['1F 形态学实验室','2F 形态学实验室','3F 病原微生物实验室','4F 机能学实验室','5F 生化实验室']],
  ['凌云塔','tower',['塔下展厅','校史陈列室','观景台']],
  ['康复医学院','class',['阶梯教室','示教室','阅览室']],
  ['如意坊','shop',['一楼便利店','一楼饼屋','二楼小吃街']],
  ['倚水居门诊部','clinic',['候诊区','服务台']],
  ...['学生公寓 A','学生公寓 B','学生公寓 C','春风园中座','学生公寓 E','春风园南座','学生公寓 G'].map(name=>[name,'dorm']),
  ['春华堂塔楼','class',['共享自习室','研讨室']],['秋实堂塔楼','lab',labs],
  ['紫荆坛','rotunda',['圆厅','二楼会议室','校景展廊']],['图书馆中心楼','library',['典藏书库','环形阅览室']],
  ['运动区东馆','gym',['主球场','社团活动室']],['泳池附楼','gym',['服务台','休息厅']],
  ['东区教学楼','class',classroom]
].map(([name,type,rooms],id)=>({name,type,rooms,id,...(id===22?{x:towerLanding[0],z:towerLanding[1],yaw:heading(towerLanding,tower)}:entrance(id))}))
const mid=mixPoint(...hong.points,.5)
export const places = [
  ['北大门',gateway,['gate','overview','aerial'],'北大门内有独立照壁，正面为校名，另一面为《顺德新园记》。两侧通道连接珠江大道。'],
  ['行政楼',sites[0],['admin'],'行政楼北侧是升旗广场，沿东西两侧的步道可以绕往图书馆。'],
  ['紫荆坛',{x:altar.x,z:altar.z-36,yaw:Math.PI},['plaza'],'位于行政楼与图书馆之间。沿水岸望向圆形建筑，可见重檐与石阶。'],
  ['图书馆',sites[1],['library'],'图书馆外侧的步道环绕内院与中央建筑。'],
  ['景湖',{...dock,yaw:1.3},['lake','west','sunrise','regatta'],'沿湖可以望见虹桥与凌云塔。划船码头为游戏设施。'],
  ['虹桥',{x:mid[0],z:mid[1],yaw:heading(...hong.points)},['bridge'],'校方总平面图标为十七孔桥。从牡丹亭过桥，另一端通往凌云塔。'],
  ['凌云塔',sites[22],['tower'],'塔前是学生文化广场，穿过广场、越过珠江大道可到倚水居一楼的门诊部。'],
  ['春华堂',sites[2],['spring'],'春华堂位于中轴西侧，北接翰林路。'],
  ['秋实堂',sites[3],['autumn'],'实验楼群位于中轴东侧，与春华堂相对。'],
  ['综合馆',sites[7],['arena'],'综合馆位于校区西北侧，南面是运动区。'],
  ['春风园',sites[9],['chunfeng','colleges','dorm','dorm2'],'德风书院所在园区。北、中、南座是游戏方位称呼，实际栋号及门牌待核。']
].map(([name,{x,z,yaw=0},photos,description],id)=>({name,x,z,yaw,photos,description,id}))

// Viewing positions are chosen for composition, separately from the physical door triggers.
const views=[
  [gateway.x,46,0,-.185],[1,-324,0,-.147],[.2,-486,Math.PI,-.158],
  [1,-461,0,-.18],[62,-419.4,1.13,-.047],[72,-415,1.34,-.075],
  [...culture,heading(culture,tower),-.301],[60,-239,0,-.217],
  [-60,-237,0,-.225],[476,32,-.12,-.195],[sites[9].x,-509.5,0,-.114]
]
export function viewpoint(p){
  const [x,z,yaw,pitch]=views[p.id]
  return {x,z,yaw,pitch,landmark:p}
}

const trackEntry=trackPoint(-56,0),lookAcross=mixPoint(towerLanding,culture,.15)
export const fieldViews={
  avenue:['南方大道',[27.4,-61],-.009,-.066,'中轴 景观绿地'],
  north:['北大门',[gateway.x,46],0,-.183,'校门 大门'],
  screen:['照壁',[screenWall.x,-6.7],0,-.072,'牌匾 校名'],
  inscription:['顺德新园记',[screenWall.x,-31],Math.PI,-.066,'顺德新园记 碑文'],
  flag:['升旗广场',[-8.25,-320.7],.19,-.174,'国旗 行政楼前'],
  track:['田径场',trackEntry,Math.PI/2,.042,'操场 运动场 护栏 体育场 看台'],
  lingyun:['文化广场',culture,heading(culture,tower),-.292,'文化广场 塔前广场'],
  across:['凌云塔下',lookAcross,heading(lookAcross,clinicDoor),-.043,'塔前'],
  clinic:['倚水居楼前',[212.2,-585],.009,-.176,'校医院']
}
export function fieldView(key){
  const [name,[x,z],yaw,pitch]=fieldViews[key]
  return {name,x,z,yaw,pitch,field:true}
}
