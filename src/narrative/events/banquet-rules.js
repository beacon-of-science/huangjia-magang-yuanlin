import script from './banquets.json' with {type:'json'}

export const {characters,tables,layout,endings,fixed}=script
const ruyi={site:24,room:'二楼小吃街',floor:2,x:1.86,z:2.03}
export const appointments=[
  {...ruyi,from:18,to:21,clue:'在图书馆自习室拾到饭卡，交还综合馆主球场的阿岑。'},
  {site:14,room:'一楼自选餐厅',floor:1,x:1.86,z:3.34,from:16.5,to:19.5,clue:'4102 考满分，或及格后帮小满校对回程。'},
  {...ruyi,from:20.5,to:22.5,clue:'和陈宇航单挑获胜，或完整打完连续两场败局。'}
]
const row=n=>layout.findIndex(line=>line.includes(n))
const neighbors=(a,b)=>row(a)===row(b)&&Math.abs(a-b)===1
const aisle=n=>n===4||n===6
export function seatRules(index,{c,f,s,m,z,u,y,l,r}){
  if(index===0)return {c:c===2,f:aisle(f),s:s+f===7}
  if(index===1)return {m:row(m)===0&&neighbors(m,z),z:z===2,u:u+m===7,s:s===6}
  return {y:aisle(y),c:c+y===7,l:row(l)===0&&neighbors(l,c),r:neighbors(l,r)&&r===l-1,s:aisle(s)}
}
export function ready(index,seats){
  const places=Object.keys(tables[index].ask).map(id=>seats[id])
  return new Set(places).size===places.length&&places.every(n=>[1,2,3,4,6].includes(n))&&
    Object.values(seatRules(index,seats)).every(Boolean)
}
export function place(seats,id,n){
  if(n===fixed.me||id==='me')return
  const other=Object.keys(seats).find(k=>seats[k]===n)
  if(other){
    if(seats[id])seats[other]=seats[id]
    else delete seats[other]
  }
  seats[id]=n
}
export function hint(index,seats){
  const match=sol=>Object.keys(sol).filter(id=>seats[id]===sol[id]).length
  const solution=tables[index].sol.reduce((a,b)=>match(a)>=match(b)?a:b)
  const id=Object.keys(solution).find(id=>seats[id]!==solution[id])
  if(id)place(seats,id,solution[id])
  return id
}
export function onTime(index,hour){
  const {from,to}=appointments[index]
  return hour>=from&&hour<to
}
export function atTable(index,state){
  const {site,room,x,z}=appointments[index]
  return state.inside?.site.id===site&&state.inside.room===room&&Math.hypot(state.pos.x-x,state.pos.z-z)<1.55
}
export function canAttend(state){
  return state.mode==='walk'&&!state.activity&&!state.meal&&!state.eating&&!state.rest&&!state.seat&&
    !state.fall&&!state.swim&&!state.air&&!state.boat&&!state.aerial&&!state.wheelOpen&&!state.memory.get('security:wanted')
}

// Original saves accept booleans and numbers. A reshoot changes the latest
// photographer but never removes an earlier photo from the album.
export function banquetBook(memory){
  const get=key=>memory.get('dinner:'+key),set=(key,value=true)=>memory.set('dinner:'+key,value)
  function grade(score){
    if(score===4)set('perfect')
    if(score>=3)set('passed')
  }
  grade(memory.get('exam'))
  if(memory.get('exam:perfect'))grade(4)
  function basket(won){
    const losses=won?0:(get('losses')||0)+1
    set('losses',losses)
    if(won)set('won')
    if(losses>=2)set('rematch')
    return won||losses>=2
  }
  function route(index){
    if(index===0)return memory.get('returned')?'card':null
    if(index===1)return get('perfect')?'perfect':get('proof')?'proof':null
    return memory.get('clubBasketWins')>0||get('won')?'win':get('rematch')?'rematch':null
  }
  const proofAvailable=()=>get('passed')&&!route(1)
  function proof(answer){
    if(!proofAvailable()||answer!==0)return false
    set('proof');return true
  }
  const latest=i=>get('latest'+i)
  const collected=id=>!!get('photo'+id)
  const seen=id=>!!get('ending'+id)
  function ending(){
    const choices=tables.map((_,i)=>latest(i))
    if(!choices.every(n=>n===0||n===1))return null
    const count=choices.filter(Boolean).length
    return count===0?0:count===3?2:1
  }
  function shoot(index,choice){
    if(!tables[index]||!route(index)||![0,1].includes(choice))return
    set('photo'+(2*index+choice));set('latest'+index,choice)
    return ending()
  }
  function unlock(id){
    if(id===3?[0,1,2].some(seen):id===ending()&&id!==null)set('ending'+id)
  }
  function revisit(id){
    const [i,lines]=({
      captain:[0,['汤都俾面饮晒，下次帮佢叫碗净汤。','今次我画两粒云吞，俾阿穗认领。']],
      lecture:[1,['想揾阿穗？放大只碗。','她后来有冇戴眼镜睇相？']],
      'chen-yuhang':[2,['阿洛用把声补咗第六拍，你听到未？','原来鱼蛋都可以打二传。']]
    })[id]||[]
    if(id==='tan-sui'&&seen(3))return '阿穗先把书袋放在地上。「今次我都坐低。」'
    return lines?.[latest(i)]||''
  }
  return {grade,basket,route,proofAvailable,proof,shoot,latest,collected,ending,seen,unlock,revisit}
}
