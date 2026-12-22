import delta from '../../../data/medical/hmaide-delta.json' with {type:'json'}
import {drawCards} from './medical-bank.js'
import {practiceView} from './medical-practice.js'
export {memoryKey} from './medical-bank.js'

// Stable course and card keys keep the notebook usable when the question order changes.
export const courses={phys:'生理学',chem:'生物化学',path:'病理学',mechanism:'病理生理学',anatomy:'解剖学'}
const syllabus={
  phys:[
    ['pace','正常心脏的节律通常从哪里发出？','窦房结','房室结','浦肯野纤维','窦房结的自律性通常最高。兴奋先传到心房，再经房室结下传。'],
    ['valve','心室等容收缩时，房室瓣和半月瓣怎样？','都关闭','都开放','只有半月瓣开放','心室压力已超过心房，还没超过动脉。容积不变，压力升高。'],
    ['flow','每分钟心输出量等于什么？','每搏输出量乘心率','每搏输出量除以心率','心率乘收缩压','每次泵出的血量乘每分钟搏动次数，单位就变成了毫升每分钟。'],
    ['sodium','典型神经轴突动作电位快速上升的主要离子流是？','钠离子内流','钾离子外流','氯离子内流','电压门控钠通道开放，使膜内电位迅速上升。'],
    ['lung','安静吸气时膈肌如何变化？','收缩并下降','舒张并上升','收缩并上升','收缩使膈顶下降，胸腔容积增大，空气进入肺。'],
    ['filter','肾小球滤液最先进入哪个空间？','肾小囊腔','集合管','肾盂','血浆中的水和部分小分子通过滤过屏障进入肾小囊腔，再流向近端小管。']
  ],
  chem:[
    ['glycolysis','糖酵解主要在细胞的哪里进行？','细胞质基质','线粒体基质','细胞核','从葡萄糖到丙酮酸的反应在细胞质基质中进行。'],
    ['yield','一分子葡萄糖经糖酵解净生成几分子 ATP？','2','4','6','前半段消耗 2 个，后半段生成 4 个，净得 2 个。'],
    ['ribosome','翻译时负责合成多肽的结构是？','核糖体','溶酶体','中心体','核糖体读取 mRNA 上的密码子，tRNA 递送相应氨基酸。'],
    ['dna','DNA 链延长时新链的合成方向是？','5′ 到 3′','3′ 到 5′','两个方向都能延长','新核苷酸连接在新链的 3′ 羟基上，前导链和后随链均如此。'],
    ['oxygen','有氧呼吸中呼吸链末端的电子受体是？','氧','二氧化碳','葡萄糖','氧接受电子，并与质子结合生成水。'],
    ['enzyme','酶加快反应，主要改变了什么？','降低活化能','改变反应平衡常数','提高反应的自由能差','酶提供活化能较低的反应途径，不改变反应的平衡常数。']
  ],
  path:[
    ['size','心肌细胞体积增大属于哪一种适应？','肥大','增生','化生','肥大指细胞体积增加，增生才指细胞数目增多。'],
    ['death','细胞缩小、染色质凝集并形成小体，最符合什么过程？','凋亡','脂肪变','细胞水肿','凋亡小体可被邻近细胞或吞噬细胞清除，通常没有明显炎症。'],
    ['scar','肉芽组织的典型构成是？','新生毛细血管和成纤维细胞','成熟软骨和骨组织','大量成熟脂肪细胞','新生血管和增生的成纤维细胞参与修复，其间可见炎症细胞。'],
    ['heart','典型心肌梗死的主要坏死类型是？','凝固性坏死','液化性坏死','脂肪坏死','缺血造成的凝固性坏死可暂时保留组织轮廓，脑梗死是常见例外。'],
    ['acute','典型急性化脓性炎症中常见哪种白细胞？','中性粒细胞','嗜碱性粒细胞','浆细胞','中性粒细胞迅速进入组织，脓液中可见大量变性坏死的中性粒细胞。'],
    ['tumour','哪一项最能直接说明肿瘤具有恶性行为？','发生远处转移','体积较大','表面光滑','转移意味着肿瘤细胞在不相连续的部位形成了新的病灶。']
  ],
  mechanism:[
    ['edema','血浆白蛋白显著减少，什么变化有利于水肿形成？','血浆胶体渗透压下降','血浆胶体渗透压升高','淋巴回流增加','毛细血管内吸引水分的力量减弱，组织间液容易积聚。'],
    ['vent','单纯肺泡通气不足使二氧化碳潴留，首先趋向哪种紊乱？','呼吸性酸中毒','呼吸性碱中毒','代谢性碱中毒','二氧化碳分压升高使碳酸系统中的氢离子增多，pH 趋于下降。'],
    ['anemia','单纯贫血时，即使动脉氧分压正常，哪项仍可下降？','动脉血氧含量','环境氧分压','氧分子量','血红蛋白是血液运输氧的主要载体，氧分压主要反映溶解氧。'],
    ['pump','缺氧使 ATP 供应不足，钠钾泵受抑后细胞易出现什么？','细胞水肿','细胞脱水','染色体加倍','钠离子在细胞内积聚，水随渗透梯度进入细胞。'],
    ['fever','发热上升期即使体温升高也会感觉冷，原因是？','体温调定点上移','体温调定点下移','产热完全停止','当前体温仍低于新的调定点，机体可通过寒战增加产热。'],
    ['loss','大量丢失富含碳酸氢根的肠液，直接倾向于哪种变化？','代谢性酸中毒','呼吸性碱中毒','代谢性碱中毒','丢失碳酸氢根意味着缓冲碱减少。判断原发变化时先看丢失的成分。']
  ],
  anatomy:[
    ['apex','心尖主要由哪一个心腔形成？','左心室','右心房','左心房','在模型上找到指向左前下方的心尖，再向上追踪左心室。'],
    ['lung','肺静脉将血液送回哪个心腔？','左心房','右心房','右心室','血液由肺静脉入左心房，再经二尖瓣进入左心室。'],
    ['mitral','二尖瓣位于哪里？','左心房与左心室之间','右心房与右心室之间','左心室与主动脉之间','右侧房室口是三尖瓣，左侧房室口是二尖瓣。'],
    ['trachea','正常成人的气管在食管哪一侧？','前方','后方','正下方','观察颈部正中矢状面，气管在前，食管在后。'],
    ['radius','标准解剖姿势下，桡骨位于前臂哪侧？','拇指侧','小指侧','两骨正中','掌心向前时桡骨在外侧，尺骨在内侧。'],
    ['diaphragm','胸腔和腹腔之间的主要分隔结构是？','膈','腹直肌','胸大肌','膈呈穹隆状，食管、主动脉等通过不同的孔裂。']
  ]
}
// Keep v1.01 ordering, field names and IDs available to old saves and callers.
export const cards=Object.entries(syllabus).flatMap(([course,rows])=>rows.map(([key,question,answer,b,c,why])=>{
  const id=course+'-'+key,choices=[answer,b,c]
  return {id,course,question,answer,choices,why,year:'original',subject:courses[course],type:'single',
    prompt:question,options:choices.map((text,i)=>({id:'ABC'[i],text})),correctId:'A',explanation:why,
    otherSources:delta.originalSources[id]||[]}
}))
export const questionBank=cards.concat(delta.questions)

export function practiceSet(memory,course,random=Math.random){
  const mode=course==='wrong'?'wrong':course==='all'?'mixed':'single'
  return drawCards(cards,memory,{mode,subject:courses[course]},random)
}

export function medicalNotebook(context){
  return practiceView(context,cards,questionBank,courses)
}
