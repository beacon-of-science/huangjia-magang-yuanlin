export const colleges=['基础医学院','中医药学院','生物医学工程学院','药学院','公共卫生学院','护理学院','检验与生物技术学院','卫生管理学院','外国语学院','法医学院','第一临床医学院','第二临床医学院','康复医学院','口腔医学院','广东省人民医院临床医学院','深圳临床医学院']
const key='smu:encounters:v2'
export function memories(){
  const log=new Map()
  try{
    for(const [id,value] of JSON.parse(localStorage.getItem(key)||'[]')){
      if(typeof id==='string'&&(typeof value==='boolean'||Number.isFinite(value)))log.set(id,value)
    }
  }catch{}
  function set(id,value=true){
    if(log.get(id)===value)return
    log.set(id,value)
    try{localStorage.setItem(key,JSON.stringify([...log]))}catch{}
  }
  return {set,get:id=>log.get(id),has:id=>log.has(id),get school(){return colleges[log.get('school')]}}
}

// Eligibility is evaluated at the encounter, including after changing the time or weather.
export function available(id,{hour,weather,mode},m){
  switch(id){
    case 'dragon':return hour>=7&&hour<19&&[0,1,6,8].includes(weather)&&mode==='walk'
    case 'dance':return hour>=17&&hour<23
    case 'comic':return hour>=16&&hour<23
    case 'exam':return hour>=8&&hour<17&&(m.get('study')||m.get('model'))
    case 'service':return hour>=8&&hour<19&&(m.get('model')||m.get('study')||m.get('returned'))
    case 'race':return hour>=7&&hour<19&&![2,4,5,7].includes(weather)&&mode==='walk'&&m.get('ran')
    case 'cup':return hour>=16&&hour<22&&(m.has('basket')||m.get('trained'))
    case 'patrol':return m.get('incident')
    case 'student':return hour>=16&&hour<20&&!m.get('incident')
  }
  return false
}
