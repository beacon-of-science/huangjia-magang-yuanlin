import {chunfengSites,autumnWings} from '../map/layout.js'

// Sources are attached at their actual resolution: a design for a complex cannot identify an individual wing.
export const archive={
  map:['校方平面图','https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm'],
  plan:['首期规划','https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm'],
  built:['首期工程表与竣工图','https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm'],
  design:['建筑效果图','https://portal.smu.edu.cn/hqbzb/info/1731/17011.htm'],
  gate:['北大门','https://www.smu.edu.cn/info/1033/1043.htm'],
  stone:['顺德新园记','https://portal.smu.edu.cn/nydw/info/1012/1015.htm'],
  flag:['升旗仪式','https://news.smu.edu.cn/info/1012/132966.htm'],
  track:['校运会','https://www.smu.edu.cn/info/1139/56699.htm'],
  square:['塔前文化广场','https://news.smu.edu.cn/info/1014/24886.htm'],
  clinic:['倚水居一楼','https://m.sohu.com/a/917093177_121124526/'],
  student:['学生处校园游记','https://portal.smu.edu.cn/xsc/info/1002/1689.htm'],
  library:['图书馆','https://www.smu.edu.cn/info/1033/1033.htm'],
  libraryGuide:['图书馆资源与服务导览（第 69 至 71 页）','https://fxxjy.smu.edu.cn/userfiles/files/2022/2d02b2de41974e2.pdf#page=69'],
  rehab:['康复楼图版','https://portal.smu.edu.cn/__local/7/D9/DD/D671CBD5E102229766476D8BC90_187E0D09_1AF0B.jpg'],
  bme:['医工楼图版','https://portal.smu.edu.cn/__local/E/4C/CC/2C8CC9320D2C6020FCB445B72FC_EB169061_57852.png'],
  furniture:['宿舍家具标注图','https://news.smu.edu.cn/__local/8/D5/A0/284BA30391DE0A976FEB5E1F849_9EC2BBCB_8965.jpeg'],
  spring:['春华堂','https://www.smu.edu.cn/info/1033/1041.htm'],
  autumn:['秋实堂','https://www.smu.edu.cn/info/1033/1031.htm'],
  arena:['综合馆','https://www.smu.edu.cn/info/1033/1027.htm'],
  rotunda:['紫荆坛','https://www.smu.edu.cn/info/1033/1036.htm'],
  dorm:['四书院与楼栋示意图','https://www.smu.edu.cn/info/1139/25439.htm'],
  guide:['南医生活指南','https://news.smu.edu.cn/info/1014/95716.htm']
}

export function buildingRecord(block){
  const i=block.site
  const item=(name,kind,refs,design,uncertainty)=>({name,kind,refs,design,uncertainty})
  if(i===0)return item('行政楼','admin',['built','flag','student'],1,'升旗台坐标、阶数及窗格')
  if(i===1||i===36)return item(i===1?'图书馆':'图书馆中心楼','library',['library','built','libraryGuide'],2,'拱高、台阶数及楼层布局未实测')
  if(i===35)return item('紫荆坛','rotunda',['rotunda','map'],null,'总图两段台阶和圆台定位，级数、栏杆分段与高程推估')
  if([2,5,16,17,18,33].includes(i))return item(i===33?'春华堂塔楼':'春华堂','teaching',['spring','built','guide'],0,i===5?'原图层重复标第四栋，暂配二栋':'楼群实景，逐栋门窗未核实')
  if(autumnWings.includes(i)||i===34)return item(i===34?'秋实堂塔楼':'秋实堂','lab',['autumn','dorm','built'],null,'按分布图配对，窗列和入口估计')
  if(i===6)return item('教室及教学技能培训中心','meeting',['plan','map'],10,'导览图 03 配对，原公开地图名称为学术会议中心，立面待核')
  if(i===7)return item('综合馆','arena',['arena','built','map'],null,'总图东侧凹口与场馆前道路推定入口，屋架细节待核')
  if(i===14)return item('陶然轩','dining',['guide','built','map'],5,'据玩家反馈将大门设于南立面，门廊尺度待核')
  if(i===11)return item('春霖园','residence',['map','guide'],6,'据玩家反馈将东门设于两栋之间，楼栋配对和门楼尺度待核')
  if(i===26)return item('春草园','residence',['guide','dorm','map'],6,'玩家指认春草园门廊南侧楼体，南座为方位称呼')
  if(i===41)return item('第二食堂','dining',['map'],null,'导览图 21，位置、尺度与层数为估算')
  if(i===42)return item('教职工周转房','staff',['map'],null,'导览图 36，位置、尺度与层数为估算')
  if(i===43)return item('学生宿舍','residence',['map'],null,'导览图 34，位置、楼栋数量、尺度与层数为估算')
  if(i===24)return item('如意坊','service',['guide','map'],null,'南侧沿街开门，入口和便利店开间为推估')
  if(i===25)return item('倚水居门诊部','clinic',['plan','clinic'],null,'确认一楼用途，招牌、入口、楼高和后立面待核')
  if(i===10)return item('倚云居','staff',['map','built'],8,'教工宿舍类型对照，阳台开间待核')
  if(i===37||i===38)return item(i===37?'综合馆西侧楼':'泳池附楼','sport',['map','plan','built'],null,'地图有轮廓，独立楼名及楼高未核实')
  if(i===40)return item('医工楼','faculty',['bme','map'],null,'独立估算轮廓，坐标、中庭、立面尺寸待核')
  if(i===23)return item('康复楼','faculty',['rehab','map'],null,'门廊、竖窗及塔楼高度按图估计')
  if(i===39)return item('东区教学楼','faculty',['map','plan'],null,'用地轮廓，当前各楼层用途待核')
  if(block.link)return item(block.id===1580039824?'行政楼至紫荆坛连接体':block.id===1580069562?'东区连接体':block.id<1500000000?'春华堂连接体':'秋实堂连接体','link',['plan','map'],null,'轮廓可定位，架空高度和开放程度待核')
  if(chunfengSites.includes(i))return item('春风园','chunfeng',['dorm','guide','built','furniture'],6,'北中南为方位标示，同一张入口照片无法证实三座门面')
  if([8,11,12].includes(i))return item(['春草园','春霖园','春晖园'][[8,11,12].indexOf(i)],'residence',['guide','dorm','map'],6,'书院园区配对，未确定实际楼号')
  if(i===13||i===15)return item(i===13?'春语园':'道康苑','residence',['guide','map'],null,'地图楼名，逐窗外观待核')
  return item('学生公寓','residence',['built','map'],6,'仅有公寓类型和轮廓，字母代号为游戏暂称')
}
