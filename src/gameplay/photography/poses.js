import {createElement,Armchair,ChevronsDown,BedSingle,MoveUp,Moon,Shirt,BrickWall,Fence,
  Hand,HandMetal,Smile,Smartphone,Phone,BookOpen,Backpack,Umbrella,GlassWater,Music,Camera,
  ChevronLeft,ChevronRight,PersonStanding} from 'lucide'

const groups=['休息','表情与动作','随身物品']
export const poses=[
  ['sit','坐下',Armchair,0],['crouch','蹲下',ChevronsDown,0],['lie','躺下',BedSingle,0],
  ['stretch','伸懒腰',MoveUp,0],['yawn','打哈欠',Moon,0],['wall','靠墙',BrickWall,0],['rail','靠栏杆',Fence,0],
  ['wave','挥手',Hand,1],['peace','比耶',HandMetal,1],['smile','微笑',Smile,1],
  ['photo','拍照',Camera,1],['dance','跳舞',Music,1],['pockets','双手插袋',Shirt,1],
  ['phone','看手机',Smartphone,2],['call','打电话',Phone,2],['read','看书',BookOpen,2],
  ['backpack','背书包',Backpack,2],['umbrella','撑伞',Umbrella,2],['drink','喝水',GlassWater,2]
].map(([id,label,icon,group])=>({id,label,icon,group}))

export function poseWheel(state,{onChange}={}){
  const dialog=document.createElement('dialog'),hub=document.createElement('div')
  dialog.className='poseWheel';dialog.setAttribute('aria-label','快捷动作')
  hub.className='poseHub'
  const label=document.createElement('strong')
  label.setAttribute('aria-live','polite')
  let group=0,items=[]
  function button(icon,text,action){
    const b=document.createElement('button')
    b.type='button';b.title=text;b.setAttribute('aria-label',text)
    b.append(createElement(icon,{'aria-hidden':'true'}));b.onclick=action
    return b
  }
  const reset=button(PersonStanding,'站立',()=>select(null))
  reset.append('站立')
  hub.append(label,button(ChevronLeft,'上一组',()=>show(group-1)),reset,
    button(ChevronRight,'下一组',()=>show(group+1)))
  dialog.append(hub);document.body.append(dialog)
  function show(index){
    group=(index+groups.length)%groups.length
    label.textContent=groups[group]
    for(const item of items)item.remove()
    items=poses.filter(p=>p.group===group).map(({icon,label,id},i,list)=>{
      const angle=2*Math.PI*i/list.length,b=button(icon,label,()=>select(id))
      b.className='poseChoice';b.dataset.pose=id;b.append(label)
      b.setAttribute('aria-pressed',String(state.pose===id))
      b.style.left=`${50+36*Math.sin(angle)}%`;b.style.top=`${50-36*Math.cos(angle)}%`
      dialog.append(b)
      return b
    })
  }
  function open(){
    if(dialog.open)return
    show(poses.find(p=>p.id===state.pose)?.group??group)
    dialog.showModal()
    const selected=items.find(b=>b.dataset.pose===state.pose)||items[0]
    selected.focus()
  }
  function close(){dialog.close()}
  function select(id){
    if(id!==null&&!poses.some(p=>p.id===id))return false
    state.pose=id;close();onChange?.(id)
    return true
  }
  dialog.onclick=e=>{if(e.target===dialog)close()}
  dialog.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Escape')return close()
    if(e.key==='PageDown'||e.key==='PageUp')show(group+(e.key==='PageDown'?1:-1))
    else if(e.key.startsWith('Arrow')){
      const i=items.indexOf(document.activeElement),next=e.key==='ArrowRight'||e.key==='ArrowDown'
      items[i<0?0:(i+(next?1:-1)+items.length)%items.length].focus()
      e.preventDefault();return
    }else return
    e.preventDefault();items[0].focus()
  }
  return {open,close,toggle:()=>dialog.open?close():open(),select,
    get isOpen(){return dialog.open},destroy(){close();dialog.remove()}}
}
