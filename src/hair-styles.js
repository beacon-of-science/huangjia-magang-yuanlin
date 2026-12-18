// The guide numbers select the original strand paths, never storage indices.
export const hairStyles={
  M:[['M01','自然蓬松中分',0],['M02','清爽碎发',1],['M03','三七侧分',6],['M04','蓬松微卷',5],['M05','运动短发',3],['M06','清爽露额',9]],
  F:[['F01','高马尾',0],['F02','低马尾',1],['F03','丸子头',2],['F04','齐肩短发',3],['F05','柔顺长直发',5],['F06','微卷披肩发',6]]
}
export const cuts=[hairStyles.M,hairStyles.F].map(list=>list.map(([,label])=>label))
export const hairId=(index,female)=>hairStyles[female?'F':'M'][index]?.[0]??(female?'F01':'M01')
const legacy=[[0,0,2,4,4,3,2,1,0,5],[0,1,2,3,3,4,5,5,0,3,5,1]]
export const legacyHair=(index,female)=>legacy[+!!female][index]??0
export const closetKey='smu:closet:1'
export function migrateHair(memory,storage){
  const female=!!memory.get('female')
  if(!memory.get('hairV2')){
    memory.set('hair',legacyHair(memory.get('hair'),female))
    memory.set('hairV2',true)
  }
  try{
    storage??=localStorage
    if(storage.getItem(closetKey+':hairV2'))return
    const sets=JSON.parse(storage.getItem(closetKey)||'[]')
    if(!Array.isArray(sets))return
    for(const entry of sets)if(entry&&Number.isInteger(entry.hair))entry.hair=legacyHair(entry.hair,entry.female??female)
    if(sets.length)storage.setItem(closetKey,JSON.stringify(sets))
    storage.setItem(closetKey+':hairV2','1')
  }catch{/* A blocked or corrupt storage area must not prevent play. */}
}
