import {entrance,gateway,screenWall,flagBase,gardenCenters,ground,tower,towerLanding,culture,heading,stadium,wishPoint} from './layout.js'
import {markedGates} from './sketch.js'

// Red marker centres on the 2048 x 1533 visitor illustration. It is a perspective drawing,
// so the playable positions are independently registered to the campus, in metres.
const guideData=[
  [1,'北大门',768,1213,[gateway.x,29],null,'校门'],
  [2,'照壁',737,1024,[screenWall.x,screenWall.z+12],null,'顺德新园记 牌匾 石碑'],
  [3,'教室及教学技能培训中心',356,1154,6,null,'学术会议中心 培训中心'],
  [4,'生物医学工程学院',382,836,40,null,'医工楼 生医工'],
  [5,'康复医学院',472,720,23,null,'康复楼'],
  [6,'东广场',668,946],[7,'西广场',1094,926],
  [8,'春华堂',1073,862,2,null,'教学楼'],[9,'秋实堂',632,866,3,null,'实验楼'],
  [10,'行政楼广场',944,811,[flagBase.x-8,flagBase.z+4],null,'升旗台 国旗 新政楼前'],
  [11,'行政楼',833,735,0,null,'新政楼'],[12,'紫荆坛',922,701,35,null,'图书馆前 紫金坛 紫荆坛楼梯'],
  [13,'图书馆',970,590,1,null,'顺德馆 自习'],[14,'学术厅',894,622,44,null,'报告厅'],
  [15,'冬岭',950,519],
  [16,'湿地公园',664,560,[-211,-629],'东区','湿地 东岸'],
  [16,'湿地公园',1244,512,[wishPoint.x,wishPoint.z+13],'西区','湿地 西岸 许愿树 许愿牌'],
  [17,'凌云塔',1256,598,towerLanding],[18,'文化广场',1322,624,culture,null,'学生文化广场'],
  [19,'倚云居',1411,520,10],[20,'倚水居',1468,550,25,null,'医务室 门诊部 校医院'],
  [21,'第二食堂',1504,468,41,null,'二饭 二食堂'],
  [22,'春风园（德风书院）',1562,560,9,null,'春风园西门'],[23,'春草园（博雅书院）',1536,660,8,null,'春草园东门'],
  [24,'春霖园（尚进书院）',1670,700,11,null,'春零园 春霖园东门'],[25,'春晖园（知行书院）',1851,712,12,null,'春晖园东门'],
  [26,'陶然轩',1458,766,14,null,'食堂 一饭 南门'],[27,'如意坊',1597,772,24,null,'便利店 711 红阿姨'],
  [28,'篮球场、排球场',487,650,[-310,-530],'东区'],[28,'篮球场、排球场',1589,904,[451,-223],'西区'],
  [29,'网球场、羽毛球场',566,646,[-262,-532],'东区'],[29,'网球场、羽毛球场',1516,934,[452,-126],'西区'],
  [30,'运动场',1702,966,[stadium.x-55,stadium.z],'','体育场 操场 田径场 看台 足球场'],
  [31,'香山',1354,1019],[32,'综合馆（体育馆）',1503,1068,7],[33,'游泳池',1704,1064,[606,19]],
  [34,'学生宿舍',1718,550,43],[35,'杏园',1702,490],[36,'教职工周转房',1838,458,42],
  [37,'玫瑰园',1496,852],[38,'百果园',1324,512],[39,'校庆林',776,560],
  [40,'黄花风铃林',706,470,null,null,'黄花风铃木'],[41,'沁园',490,978],[42,'李园',473,1147],[43,'桃园',1066,1150]
]
const categories=['地标','教学','生活','运动','园林']
export const guide=guideData.map(([number,title,u,v,place,part,aliases=''])=>{
  const code=String(number).padStart(2,'0'),key=code+(part?part==='东区'?'e':'w':'')
  const name=title+(part?' · '+part:''),short=title.split('（')[0].replace('教室及教学技能培训中心','培训中心').replace('生物医学工程学院','医工楼')
  const site=typeof place==='number'?place:null,door=site===null?null:entrance(site)
  const [x,z]=door?[door.x,door.z]:place||gardenCenters[number]
  const [ax,az]=number===17?tower:number===1?[gateway.x,gateway.z]:number===2?[screenWall.x,screenWall.z]:number===30?[stadium.x,stadium.z]:
    door?.link||number===26||number===14?door.point:door?[door.block.box.x,door.block.box.z]:[x,z]
  const height=door?.link?5.8:number===17?46.5:number===1?17:number===12?28:number===14?9:door?Math.min(32,door.block.levels*3.72+4):ground(x,z)+4.5
  const yaw=door?.yaw??([17,18].includes(number)?heading([x,z],tower):number===30?Math.PI/2:key==='16e'?1.42:0)
  const category=categories[gardenCenters[number]&&number>7||number===16?4:[3,4,5,8,9,13,14].includes(number)?1:
    [28,29,30,32,33].includes(number)?3:number>=19?2:0]
  return {key,code,number,title,name,short,part,aliases,category,u,v,site,x,z,yaw,via:markedGates.get(site)?.approach,pitch:key==='16w'?-.385:door?.link?-.098:door?-.22:-.11,
    anchor:[ax,height,az],field:true,guide:true,estimated:!!door?.block.estimated||!!gardenCenters[number]||[3,14,16].includes(number)||part==='东区'}
})
export const guideByKey=new Map(guide.map(p=>[p.key,p]))
export const guideMatch=(p,text)=>{
  const q=text.trim().normalize('NFKC').replace(/号$/,'')
  return !q||(/^\d+$/.test(q)?p.number===Number(q):`${p.name} ${p.aliases} ${p.category}`.includes(q))
}
