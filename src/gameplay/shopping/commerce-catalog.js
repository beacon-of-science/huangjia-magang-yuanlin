export const bank='一楼中国银行自助银行',market='一楼可玛特超市',seven='一楼 7-Eleven'
export const sections={drinks:'冷藏饮料',snacks:'休闲零食',quick:'方便食品',daily:'日用百货',study:'文具数码',sport:'运动用品',fresh:'牛奶面包',ice:'雪糕冰柜'}

// Prices and balances are whole virtual yuan. Stable IDs keep saves independent of labels.
export const goods=[
  ['water','矿泉水',2,'drinks','drink',0x3289bf],['cola','可乐',3,'drinks','drink',0xc53932],
  ['tea','凉茶',5,'drinks','drink',0xb47a22],['milk','牛奶',4,'fresh','drink',0x6f9bc5],
  ['bread','面包',6,'fresh','eat',0xe8a550],['chips','薯片',7,'snacks','eat',0xefb124],
  ['biscuits','苏打饼干',5,'snacks','eat',0xb76041],['nori','海苔饭团',6,'quick','eat',0x2c6f57],
  ['noodles','泡面',5,'quick','eat',0xc34732],['cart','车仔面',9,'quick','eat',0xda7026],
  ['fish','鱼蛋',8,'quick','eat',0xa95532],['oden','关东煮',10,'quick','eat',0xb7864b],
  ['hot-noodles','招牌汤面',12,'quick','eat',0xe8a14b],['chicken-set','炸鸡块套餐',15,'quick','eat',0xc57638],
  ['ice','雪糕',4,'ice','eat',0x88bdab],['umbrella','雨伞',25,'daily','umbrella',0x37668b],
  ['book','笔记本',8,'study','read',0x398376],['pens','文具套装',12,'study','write',0xd79548],
  ['racket','羽毛球拍',68,'sport','hold',0x518385],['ball','篮球',89,'sport','hold',0xd96a27],
  ['phones','耳机',120,'study','wear',0x43495c],['camera','相机',699,'study','photo',0x35444f]
].map(([id,name,price,section,action,color])=>({id,name,price,section,action,color}))
export const items=Object.fromEntries(goods.map(p=>[p.id,p]))
export const available=(store,section)=>goods.filter(p=>p.section===section&&
  (store===market||!['racket','ball','phones','camera'].includes(p.id)))
