import {clubActivities} from '../sports/club-games.js'

const $=id=>document.getElementById(id)
const promotion=[['班群接龙',60,16],['食堂门口摆摊',180,36],['校园广播与海报',260,54]]
const support=[['摄影组跟拍',140,8],['志愿者引导和补给',210,15],['雨棚和备用场地',290,12]]
const budget=600
const index=(memory,id,size)=>{
  const value=memory.get('union:'+id)
  return Number.isInteger(value)&&value>=0&&value<size?value:0
}
export function planFor(memory,weather){
  const activity=clubActivities[index(memory,'kind',clubActivities.length)]
  const publicity=promotion[index(memory,'promo',promotion.length)],team=support[index(memory,'team',support.length)]
  const outdoor=activity.site===null,rain=outdoor&&[2,4,5,7].includes(weather)
  const covered=team===support[2],base=outdoor?160:110
  const cost=base+publicity[1]+team[1]
  const invited=12+publicity[2]+team[2]+(memory.get('med:anatomy-pass')?6:0)
  return {activity,publicity,team,base,cost,rain,covered,attendance:Math.round(invited*(rain&&!covered?.6:1))}
}

export function settleEvent(memory,kind,won){
  if(!memory.get('union:booked'))return
  const activity=clubActivities[index(memory,'kind',clubActivities.length)]
  if(kind!==activity.kind)return
  const turnout=memory.get('union:attendance')+(won?6:0)
  memory.set('union:booked',false)
  memory.set('union:events',(memory.get('union:events')||0)+1)
  memory.set('union:last',clubActivities.indexOf(activity))
  memory.set('union:crowd',turnout)
  memory.set('union:best',Math.max(turnout,memory.get('union:best')||0))
  return `学生会收到 ${turnout} 份签到，活动已记入日记。`
}

export function studentLife({state,panel,cmd,close,back,go}){
  const memory=state.memory
  function stroll(){
    const visits=[['mudan','牡丹亭的座位'],['herd','湿地牧场'],['swans','景湖黑天鹅'],['cat0','去看校猫'],['seven','红阿姨的夜宵'],['anatomy','秋实堂 · 毕老师'],['summit','凌云塔观景台'],['basketball','球场与田径场']]
    panel('stroll','MapPin','校园奇遇',`<div class="grid">${visits.map(([id,title])=>cmd('find-'+id,'Footprints',title)).join('')}</div>`,back)
    for(const [id] of visits)$('find-'+id).onclick=()=>{close();go(id)}
  }
  function union(){
    const plan=planFor(memory,state.weather),{activity,base,cost,rain,covered,attendance}=plan
    const booked=memory.get('union:booked')
    const select=(id,label,items)=>`<label>${label}<select id="union-${id}" ${booked?'disabled':''}>${items.map((name,i)=>`<option value="${i}" ${index(memory,id,items.length)===i?'selected':''}>${name}</option>`).join('')}</select></label>`
    const option=([name,price])=>`${name} · ${price} 元`
    const last=clubActivities[memory.get('union:last')]
    const recap=last?`上次的${last.title}有 ${memory.get('union:crowd')} 人签到。`:'许欣怡把笔递给你。“这次你来当总策划？宣传和后勤一共就这些经费。”'
    const venue=activity.venue+' '+(activity.room||'')
    const note=booked?`已有 ${memory.get('union:attendance')} 人报名。记得去${venue}找${activity.npcName}碰头。`:cost>budget?`经费还差 ${cost-budget} 元。调整宣传或后勤方案。`:`预计 ${attendance} 人到场。${rain?(covered?'已经备好避雨处。':'下雨会影响户外活动出席率。'):''}`
    panel('union','NotebookPen','学生会 · 活动策划',`<p class="speech">${recap}</p><div class="unionPlan"><b>${activity.title} · ${activity.npcName}</b>${select('promo','宣传',promotion.map(option))}${select('team','后勤',support.map(option))}<p>${venue} · 场务 ${base} 元</p><progress max="${budget}" value="${Math.min(cost,budget)}"></progress><b>社团经费 ${cost} / ${budget} 元</b><p role="status">${note}</p></div><div class="foot">${booked?cmd('union-cancel','RotateCcw','撤回策划'):cmd('union-swap','RotateCcw','换份申请')}${cmd('union-next','Check',booked?'收好策划表':'发布招募',true)}</div>`)
    for(const key of ['promo','team'])$('union-'+key).onchange=e=>{memory.set('union:'+key,Number(e.target.value));union()}
    if(!booked)$('union-swap').onclick=()=>{memory.set('union:kind',(clubActivities.indexOf(activity)+1)%clubActivities.length);union()}
    if(booked)$('union-cancel').onclick=()=>{memory.set('union:booked',false);union()}
    $('union-next').disabled=cost>budget
    $('union-next').onclick=()=>{
      if(booked)return close()
      memory.set('union:attendance',attendance);memory.set('union:booked');union()
    }
  }
  return {union,stroll}
}
