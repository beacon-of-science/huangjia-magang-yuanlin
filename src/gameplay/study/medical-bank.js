export const memoryKey=card=>'med:'+card.id
export const yearNames={original:'原版',1:'大一',2:'大二',all:'全部年级'}
export const roundSizes=[6,12,24]

export function migrateProgress(memory,original){
  const offsets=new Map()
  original.forEach((card,index)=>{
    const n=offsets.get(card.course)||0
    offsets.set(card.course,n+1)
    const key=memoryKey(card)
    if(memory.has(key))return
    for(const id of [index,`${card.course}:${n}`,`${card.course}-${n}`]){
      const old=memory.get('med:'+id)
      if(old===1||old===-1){memory.set(key,old);break}
    }
  })
}

export function progress(memory,items){
  let mastered=0,wrong=0
  for(const card of items){
    const state=memory.get(memoryKey(card))
    if(state===1)mastered++
    if(state===-1)wrong++
  }
  return {total:items.length,mastered,wrong}
}

function shuffle(items,random){
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]]
  }
  return items
}

export function eligibleCards(items,memory,{year='all',subject='',mode='mixed'}={}){
  return items.filter(card=>(year==='all'||String(card.year)===String(year)||card.otherSources?.some(s=>String(s.year)===String(year)))&&
    (mode==='mixed'||(!subject&&mode==='wrong')||card.subject===subject)&&
    (mode!=='wrong'||memory.get(memoryKey(card))===-1))
}

export function drawCards(items,memory,filters={},random=Math.random){
  const count=roundSizes.includes(filters.count)?filters.count:6
  const groups=[[],[],[]]
  for(const card of eligibleCards(items,memory,filters)){
    const state=memory.get(memoryKey(card))
    groups[state===-1?0:state===1?2:1].push(card)
  }
  return groups.flatMap(group=>shuffle(group,random)).slice(0,count)
}

export function orderDependent(text){
  return /以上|上述|前述|均[对對错錯]|[A-Z]\s*(?:和|与|與|及|或|、|,|\+|&|至|到|~|-)\s*[A-Z]|(?:选项|選項)\s*[A-Z]|[A-Z]\s*(?:项|項|均|都)|(?:all|none) of the above/i.test(text.normalize('NFKC'))
}

export function answerOptions(card,random=Math.random){
  const picks=card.options.slice()
  return card.fixedOrder||orderDependent(card.prompt)||picks.some(o=>orderDependent(o.text))?picks:shuffle(picks,random)
}

export function startRound(items,memory,filters={},random=Math.random){
  const queue=drawCards(items,memory,filters,random)
  let index=0,hits=0,answered=false
  // Only a completed original anatomy lesson can award the chalk when the score opens.
  const lesson=filters.lesson&&queue.length===6&&queue.every(c=>c.year==='original'&&c.course==='anatomy')
  return {
    get card(){return queue[index]},get index(){return index},get hits(){return hits},total:queue.length,
    answer(id){
      const card=queue[index]
      if(answered||!card?.options.some(option=>option.id===id))return
      answered=true
      const right=id===card.correctId
      if(right)hits++
      memory.set(memoryKey(card),right?1:-1)
      return right
    },
    next(){
      if(!answered)return false
      answered=false
      if(++index===queue.length){
        memory.set('med:rounds',(memory.get('med:rounds')||0)+1)
        if(lesson&&hits>=4)memory.set('med:anatomy-pass',true)
      }
      return true
    }
  }
}
