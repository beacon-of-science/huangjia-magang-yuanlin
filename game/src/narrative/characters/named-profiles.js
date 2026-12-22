import {market} from '../../gameplay/shopping/commerce-catalog.js'
import {legacyHair} from '../../actors/wardrobe/hair-styles.js'
import {deyue,trackPoint} from '../../world/map/layout.js'

// Exterior coordinates use campus metres. Interior coordinates are local to one room.
const outside=(label,x,z,yaw=Math.PI,end)=>({label,x,z,yaw,end})
const room=(label,site,name,x,z,yaw=Math.PI)=>({label,site,room:name,x,z,yaw})
export const stops={
  stacks:{...room('图书馆 · 自习室窗边',1,'自习室',-6.05,4.92,1.52),seat:'A01'},
  borrowing:room('图书馆 · 借阅服务台',1,'借阅服务台',1.91,1.4),
  library:outside('图书馆前廊',6.3,-493.8),
  court:outside('室外篮球场',456.8,-245,Math.PI,[463.2,-245]),
  arena:room('综合馆 · 主球场',7,'主球场',4.9,13.2),
  badminton:room('综合馆 · 羽毛球室',7,'羽毛球室',-4.22,6.5),
  chunhua:outside('春华堂一栋楼前',59.25,-249.2,Math.PI,[65.1,-249.2]),
  lecture:room('春华堂一栋 · 1201 教室',2,'1201 教室',3.2,-8.55),
  office:room('春华堂二栋 · 教师休息室',5,'教师休息室',1.15,3.26),
  qiushi:outside('秋实堂一栋楼前',-124,-286.4,-1.46),
  practice:room('秋实堂三栋 · 临床技能实验室',19,'2F 临床技能实验室',.1,5.42),
  bridge:outside('得月桥',deyue.bounds.x+1.44,deyue.bounds.z+.55,.38),
  square:outside('升旗广场',-4.88,-328,.4,[-10.84,-328]),
  chuncao:outside('春草园东门',374,-505.6,Math.PI/2),
  reading:room('春草园 · 书院阅览室',8,'书院阅览室',-.4,3.1),
  track:outside('田径场西直道',...trackPoint(-55,-17),Math.PI,trackPoint(-55,17)),
  field:outside('田径场西入口',...trackPoint(-57,3.1),1.5),
  studio:room('秋实堂一栋 · 一楼舞房',3,'一楼舞房',2.56,2.74),
  voice:room('秋实堂一栋 · 五楼数字语音室',3,'5F 数字语音室',.86,4.36,1.98),
  club:room('综合馆 · 社团活动室',7,'社团活动室',2.17,2.5),
  lab:room('秋实堂四栋 · 局解实验室',20,'2F 局解实验室',.25,5.65),
  anatomyClass:room('秋实堂四栋 · 二楼解剖实验室',20,'2F 局解实验室',-.32,2.1,2.59),
  east:outside('秋实堂四栋楼前',-247.85,-256.8,-1.54),
  physics:room('秋实堂二栋 · 物理实验室',4,'1F 物理实验室',.68,-6.48),
  ruyi:outside('如意坊南门',446.8,-434.92,0),
  snacks:room('如意坊 · 二楼小吃街',24,'二楼小吃街',-4.26,4.62,-1.72),
  drinks:room('如意坊 · 冷饮柜旁',24,market,1.52,-5.5),
  gate:outside('北门值勤岗旁',9.65,19.8,Math.PI),
  patrol:outside('北门内侧巡逻道',5.3,18.8,Math.PI,[5.3,37.2]),
  tao:outside('陶然轩南门',351.4,-425.1,0),
  lunch:room('陶然轩 · 一楼自选餐厅',14,'一楼自选餐厅',4.17,-2.63),
  checkout:room('可玛特超市 · 收银台',24,market,-2.96,3.92),
  aisles:room('可玛特超市 · 日用品区',24,market,-4.95,-1.9,1.57),
  parking:outside('西广场停车场',201.5,-56.3,1.6),
  cycles:outside('北门单车停放区',15.48,20.64,1.6)
}

function look(face,female,hair,layer,lower,bag,skin,age,build,...accessories){
  return {face,female,hair:legacyHair(hair,female),layer,lower,bag,skin,age,build,accessories}
}

// Each day entry is [hour, stop, activity, optional rainy stop, rainy activity].
// An empty stop ends a shift. The string IDs are persisted in the encounter log.
export const profiles=[
  {id:'lin-zhixia',name:'林知夏',role:'临床医学生',trait:'细心，偏爱窗边的座位',speed:1.14,height:1.65,tint:0xb1bfab,
    appearance:look(1,true,0,0,0,0xceb899,0xedc6a5,21,.97,'glasses','watch'),
    day:[[7.5,'library','read'],[8,'stacks','read'],[11.75,'tao','notes','lunch','notes'],[14,'borrowing','notes'],[16,'stacks','read'],[21.75]],
    hello:'我叫林知夏。自习室靠窗那一排，傍晚刚好有一条光落在书脊上。',rain:'雨点敲窗的声音刚好盖过翻书声。',
    lines:['我用三种颜色的书签。红色是还没懂的，今天总算少了一张。','下次复习要不要互相出题？我每次给别人讲一遍，才发现哪里没弄懂。','等我看完这一页，就去借阅台续借。']},
  {id:'chen-yuhang',name:'陈宇航',role:'医学生 · 篮球队',trait:'爽快，爱练罚球',speed:1.48,height:1.84,tint:0xc45945,
    appearance:look(2,false,4,4,2,null,0xd59c75,21,1.06,'headphones'),
    day:[[6.5,'court','dribble','arena','dribble'],[8.5,'chunhua','stretch'],[11.75,'tao','stretch'],[14,'arena','dribble'],[16.5,'court','dribble','arena','dribble'],[20.5]],
    hello:'陈宇航，临床的。你也打球吗？我今天还差三个罚球。',rain:'外场打滑，我把球带去综合馆。',
    lines:['我以前一紧张就砸篮板。现在先拍两下球，等自己静下来再投。','三对三还缺个人。你想打后卫还是往篮下跑？','综合馆里听得到球鞋和地板摩擦的声音，特别带劲。']},
  {id:'zhou-yuan',name:'周予安',role:'同级同学',trait:'慢热，随身带着课本',speed:1.21,height:1.76,tint:0xe8dfcf,
    appearance:look(3,false,1,1,1,0x263a5e,0xe3b591,20,.99,'watch'),
    day:[[7.2,'chunhua','notes','lecture','notes'],[8.25,'lecture','read'],[11.7,'chunhua','notes'],[13,'library','read','borrowing','read'],[14,'chunhua','notes'],[16,'club','notes'],[18,'borrowing','notes'],[20.5]],
    hello:'咱们好像上过同一节课？我叫周予安，常坐倒数第三排。',rain:'还好带了书套，教材没淋湿。',
    lines:['夹在这页的是上次的课堂小测。我把错的题换了个问法，你要试试吗？','春华堂一栋的讨论室挺好找的，咱们可以去那里对笔记。','这本书比看上去沉多了。我最近都把习题册留在宿舍。']},
  {id:'su-qing',name:'苏晴',role:'护理学生',trait:'温和，善于倾听',speed:1.12,height:1.63,tint:0x87bdbb,
    appearance:look(4,true,4,2,1,0x695d57,0xf2c3a5,20,.96,'card'),
    day:[[7.4,'qiushi','listen','practice','listen'],[8.3,'practice','notes'],[11.6,'tao','listen','lunch','listen'],[14,'qiushi','listen','practice','listen'],[18,'ruyi','listen'],[21]],
    hello:'我是护理的苏晴。刚下课吗？有空的话，我们聊一会儿吧。',rain:'屋檐下还有空位，先躲躲雨吧。',
    lines:['今天两个人搭档练沟通，我才发现留几秒空白，对方才有机会把话讲完。','秋实堂三栋的教室我终于认全了。第一周我还走错过楼。','这几天有什么开心的小事吗？我很乐意听。']},
  {id:'liang-jiawen',name:'梁嘉文',role:'摄影爱好者',trait:'耐心，爱拍夕阳',speed:1.26,height:1.73,tint:0x53736a,
    appearance:look(5,false,5,2,0,0x574843,0xdba882,22,1.02,'glasses'),
    day:[[6,'bridge','camera','library','camera'],[9,'square','camera','borrowing','camera'],[13,'library','camera'],[16,'bridge','camera','library','camera'],[18.5,'badminton','stretch'],[21.5]],
    hello:'我是梁嘉文。等夕阳挪到塔尖那儿，我就按快门。',rain:'雨后的倒影很亮，镜头得先擦一擦。',
    lines:['从得月桥上往塔那边看，水面刚好能收进画面下半截。','我喜欢先想好要留下谁，再看背景留多少。','今天最满意的是一张没对准焦的照片，跑过去的人笑得特别开心。']},
  {id:'he-yutong',name:'何雨桐',role:'爱猫学生',trait:'有耐心，熟悉校园猫咪',speed:1.07,height:1.62,tint:0xdeafa1,
    appearance:look(6,true,7,1,0,0x947563,0xeabb99,20,.99,'watch'),
    day:[[6.5,'chuncao','watch','reading','read'],[9,'reading','read'],[12,'ruyi','watch'],[14,'reading','notes'],[16.5,'chuncao','watch','reading','read'],[21]],
    hello:'我叫何雨桐。春草园门口那只橘猫叫蛋挞，你见过它吗？',rain:'下雨天我会去看看猫碗里有没有积水。',
    lines:['蛋挞要是把尾巴竖起来，常常是打算过来蹭你的裤脚。','在图书馆广场碰到墨墨，别追它。坐一会儿，它可能自己走过来。','我给每只猫都留了一页观察记录。下次一起去认认？']},
  {id:'huang-zixuan',name:'黄子轩',role:'运动爱好者',trait:'自律，习惯傍晚跑步',speed:1.55,height:1.8,tint:0x248a85,
    appearance:look(7,false,3,4,2,null,0xc79068,22,1.04,'watch'),
    day:[[6.2,'field','stretch','arena','stretch'],[7,'track','jog','arena','stretch'],[8.5,'chunhua','timer'],[12],[15,'field','timer','arena','stretch'],[16.5,'track','jog','arena','stretch'],[19.5,'field','stretch'],[20.5]],
    hello:'我叫黄子轩。刚跑完一组，陪我慢慢走两步？',rain:'今天把跑表暂停了，去室内活动一下。',
    lines:['我最喜欢西边这段直道。傍晚跑过去，能看到看台一点点暗下来。','以前我每圈都盯着表，现在更喜欢听自己的脚步声。','今天最后一圈打算和朋友一起跑，不计时。']},
  {id:'xu-xinyi',name:'许欣怡',role:'舞蹈社成员',trait:'活泼，总在默数节拍',speed:1.34,height:1.69,tint:0xb6a2ce,
    appearance:look(8,true,2,4,1,0x5b495f,0xf1c5ab,21,.94,'headphones'),
    day:[[8,'qiushi','beat'],[12,'club','beat'],[15,'studio','dance'],[21.5]],
    hello:'五、六、七、八！啊，你好，我是舞蹈社的许欣怡。',rain:'雨点的节奏挺有意思，我想拿来做开场。',
    lines:['这段副歌我老是抢半拍。刚才对着镜子练，总算跟上大家了。','秋实堂一栋一楼有间舞房，傍晚我们常在那里排练。','我想让最后一个动作停在灯暗下去之前，像按下暂停一样。']},
  {id:'lu-jingming',name:'陆景明',role:'研究生',trait:'严谨，喜欢整理记录',speed:1.32,height:1.78,tint:0xf3f7fc,
    appearance:look(9,false,7,5,1,null,0xe5b391,25,1.03,'badge','glasses'),
    day:[[7.5,'east','check'],[8,'lab','check'],[12,'library','read','borrowing','check'],[14,'lab','check'],[18.5,'east','notes'],[20]],
    hello:'我是陆景明，在秋实堂读研。白大褂口袋里装的全是便签。',rain:'下雨了，我先把记录本收进文件夹。',
    lines:['今天我把一整页草图重新画了，连自己都看不懂的缩写可真不少。','去秋实堂四栋二楼看过模型吗？换个角度看，和书上很不一样。','回去前我会把明天要问导师的问题写下来。现在有三条了。']},
  {id:'fang-xiaotong',name:'方晓彤',role:'学生',trait:'好奇，喜欢尝新口味',speed:1.29,height:1.67,tint:0xe6b66c,
    appearance:look(10,true,9,3,3,0xe4d5bd,0xe7b9a3,20,.98,'card'),
    day:[[7,'drinks','tea'],[9,'ruyi','tea','drinks','tea'],[11.5,'drinks','tea'],[13,'ruyi','tea','drinks','tea'],[16.5,'drinks','tea'],[19,'ruyi','tea'],[22]],
    hello:'你好呀，我是方晓彤！刚才还在纠结选凉茶还是牛奶。',rain:'一下雨我就想买点热乎的，再挑一盒牛奶带回去。',
    lines:['可玛特的冷柜在最里面。今天试试凉茶吧？','你喝饮料会留最后一口吗？我每次都舍不得。','我跟室友轮流选下午茶。她上次选了海苔饭团配可乐。']},
  {id:'prof-chen',name:'陈老师',role:'春华堂教师',trait:'健谈，喜欢用比喻',speed:1.17,height:1.74,tint:0x7f9fb7,
    appearance:look(11,false,6,2,1,null,0xd3a786,47,1.08,'glasses','watch'),
    day:[[7.5,'chunhua','teach'],[8,'lecture','teach'],[11.5,'office','notes'],[14,'lecture','teach'],[16.5,'chunhua','teach'],[18.25]],
    hello:'你好，我是陈老师。今天我们在春华堂聊了聊心脏。',rain:'雨声大，我刚好练练不用话筒讲课。',
    lines:['你知道心脏的瓣膜像什么吗？像只朝一个方向开的门，能让血液按方向流动。','画循环系统时，我喜欢先画一个圈，再顺着它标出心脏和肺的位置。','同一张图，试试讲给没上过这节课的人听。卡住的地方就值得再看一眼。']},
  {id:'prof-li',name:'李老师',role:'实验课教师',trait:'沉稳，重视观察',speed:1.19,height:1.68,tint:0xe8edef,
    appearance:look(12,true,1,5,1,null,0xddb295,42,1.05,'badge','glasses'),
    day:[[7.5,'qiushi','brief'],[8,'physics','brief'],[11.75,'office','check'],[14,'lab','brief'],[17,'qiushi','brief'],[18]],
    hello:'我是李老师。第一次来秋实堂？我带的实验课在二栋。',rain:'进楼先收好雨伞，别把走廊地面弄滑了。',
    lines:['二栋一楼是物理实验室，二楼是电子电工实验室。别背着包爬错楼啦。','四栋二楼的展示区有骨骼模型，可以从不同角度观察。','我批记录时最爱看到同学们把意外的现象也画出来。']},
  {id:'wang',name:'王叔',role:'校园保安',trait:'热心，熟悉北门的路',speed:1.23,height:1.72,tint:0x325577,
    appearance:look(13,false,2,2,1,null,0xc78c68,51,1.12,'cap','badge'),
    day:[[0,'patrol','patrol'],[6,'gate','guard'],[19,'patrol','patrol']],
    hello:'叫我王叔就行。白天我在北门值勤，晚上就沿校道巡一巡。',rain:'门口的地砖湿了，过马路慢些。',
    lines:['从北门进来一直往南，先看到照壁，再往里就是南方大道。','骑车经过门岗时记得放慢速度，这里常有同学横穿。','晚上巡到这里，总能看见几扇自习室的窗还亮着。']},
  {id:'fang-auntie',name:'芳姨',role:'陶然轩食堂员工',trait:'爽朗，记得大家的口味',speed:1.01,height:1.57,tint:0xd88059,
    appearance:look(14,true,3,0,1,null,0xe0a27c,49,1.1,'cap','badge'),
    day:[[6,'lunch','serve'],[10,'tao','serve','lunch','serve'],[11,'lunch','serve'],[14],[16.5,'lunch','serve'],[19.5,'tao','serve'],[20.5]],
    hello:'同学，吃过了吗？我是芳姨，在陶然轩一楼帮忙。',rain:'下雨天进来坐吧，等雨停了再走。',
    lines:['今天一楼有肠粉和白切鸡。想多尝几样，就去中间的自选餐窗口。','甜品在最边上的窗口，双皮奶刚端出来。','去二楼也行，那里有牛腩粉和煲仔饭。']},
  {id:'lin-clerk',name:'小林',role:'可玛特超市店员',trait:'利落，熟悉每排货架',speed:1.31,height:1.64,tint:0x268276,
    appearance:look(15,true,5,0,1,null,0xf0c199,26,1,'badge','watch'),
    day:[[7,'aisles','stock'],[9,'checkout','scan'],[13,'aisles','stock'],[14,'checkout','scan'],[21,'aisles','stock'],[22.5]],
    hello:'欢迎光临，我是小林。购物篮在入口右边，收银台在左边。',rain:'需要雨伞的话，可以去日用百货区看看。',
    lines:['牛奶和面包可以一起买，冷藏饮料在尽头的玻璃柜。','想买笔记本吗？文具数码和运动用品都在右边。','挑好了就到收银台扫码，可以用校园卡，也可以付现金。']},
  {id:'jie',name:'阿杰',role:'自行车维修员',trait:'直爽，爱琢磨车子',speed:1.37,height:1.75,tint:0x93643c,
    appearance:look(16,false,8,0,0,null,0xc88e68,32,1.09,'cap','watch'),
    day:[[6.5,'cycles','repair'],[9,'parking','repair'],[12.5],[14,'parking','repair'],[17.5,'cycles','repair'],[20]],
    hello:'我是阿杰。自行车骑着不顺？说说看，是哪儿在响？',rain:'雨天地滑，提前一点减速，别猛捏车闸。',
    lines:['上车前捏捏两边刹车，再看看轮胎有没有瘪。','单车适合在树荫下慢慢骑。赶时间骑小电驴，也别忘了头盔。','我喜欢看人试完车回头笑一下，就知道问题找对了。']},
  {id:'prof-bi',name:'毕老师',role:'解剖学教师',trait:'爱用粉笔在掌心画图',speed:1.16,height:1.73,tint:0xf4f5ee,
    appearance:look(18,false,6,5,1,null,0xe5b391,49,1.04,'glasses','badge','watch'),
    day:[[0,'anatomyClass','teach']],
    hello:'我是毕老师。先别翻书，伸出自己的右手，掌心朝前。你摸到桡骨了吗？',rain:'雨衣挂在门边，来这边看模型。',
    lines:['图上画的左右，要站在模型的角度看。先找心尖，再找左心室。','你们老说“生理生化，必有一挂”。今天先把最怕的那道题讲给我听。','局解课有一条规矩，先认方向，再认结构。下课后也别忘了向大体老师致敬。']},
  {id:'tan-sui',name:'谭穗',role:'大四学生 · 毕业册摄影',trait:'爱拍合照散场的那一刻',speed:1.18,height:1.66,tint:0xd68b72,
    appearance:look(19,true,1,1,0,0x744a3b,0xecc1a1,22,.98,'glasses','watch'),
    day:[[14,'bridge','camera','library','camera'],[17,'snacks','camera'],[20]],
    hello:'我叫谭穗，叫我阿穗就好。大四了，在给大家拍毕业册。你刚才回头笑的那张，想看看吗？',rain:'等阵，我先擦擦眼镜。刚才还以为是镜头起雾了。',
    lines:['我说拍完了，大家就开始互相理头发、搭肩膀。这时候我会再按一次快门。','大一那年我们在得月桥排了一长队。昨天翻到那张照片，光看书包我就认出了每个人。','去如意坊吃云吞面，我总把书袋搁在旁边的凳子上。腾出两只手，才好拍到第一口热气。']},
  {id:'luo-ziyan',name:'骆子言',role:'校园广播剪辑',trait:'随手记下校园里的节拍',speed:1.27,height:1.77,tint:0x487e98,
    appearance:look(20,false,7,2,1,0x343f4b,0xdca17d,21,1.01,'headphones'),
    day:[[15,'voice','listen'],[18,'ruyi','listen','voice','listen'],[21]],
    hello:'骆子言，广播站剪片的。耳机里喊我阿洛的，是上一届的师姐。她留了段试音给我。',rain:'雨声太密，今晚就在语音室把这段剪完。',
    lines:['试音的时候师姐说，喂，阿洛，听唔听到？有时我戴上耳机，还会应她一声。','如意坊南门那扇门，推开吱一声，关上又是另一个调。上周的片头就用了这两声。','剪采访最难的是留多久的停顿。有个人想了好几秒，才说舍不得。我把那几秒都留下了。']}
]

const sayings={
  'lin-zhixia':'生理生化必有一挂？我和室友约好了，一人讲生理，一人讲生化。谁也别挂。',
  'zhou-yuan':'病理病生九死一生。病理看“变成了什么样”，病生追问“为什么会这样”。',
  'chen-yuhang':'今天背臂丛，明天打篮球。每次投篮都在想，是谁在支配我的三头肌？',
  'su-qing':'室友问我有没有对象。我说有，明天早八，研究对象是心动周期。',
  'lu-jingming':'一到期末，图书馆里最常听到的不是翻书声，是“这也要背？”'
}
for(const person of profiles)if(sayings[person.id])person.lines.unshift(sayings[person.id])

export function routine(profile,hour,raining){
  let slot
  for(let i=profile.day.length-1;i>=0;i--){
    if(profile.day[i][0]<=hour){slot=profile.day[i];break}
  }
  if(!slot?.[1])return null
  const offset=raining&&slot[3]?3:1
  return {stop:stops[slot[offset]],activity:slot[offset+1]}
}
