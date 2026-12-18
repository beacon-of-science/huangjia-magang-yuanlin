import * as T from 'three'
import {part} from '../../actors/avatar/avatar-mesh.js'

export const outfits=[['校服白',0xfffbef],['晴空蓝',0x97d5ea],['珊瑚红',0xea7866],['竹青',0x66ae94],['暖黄',0xffd575]]
export function wardrobe(root,memory){
  // The shirt and arms are different meshes. Only recolour the original cloth vertices.
  const originals=new Map(),target=new T.Color()
  let selected=outfits[memory.get('shirt')]?memory.get('shirt'):0
  const meshes=['Torso','LeftShoulder','RightShoulder'].map(id=>root.getObjectByName(id).children.find(o=>o.isMesh))
  function update(){
    for(const mesh of meshes){
      const geometry=mesh.geometry,color=geometry.attributes.color
      let record=originals.get(geometry)
      if(!record){
        const indices=[]
        for(let i=0;i<color.count;i++)if(target.fromBufferAttribute(color,i).getHex()===outfits[0][1])indices.push(i)
        originals.set(geometry,record={indices,applied:0})
      }
      if(selected===record.applied)continue
      target.setHex(outfits[selected][1])
      for(const i of record.indices)color.setXYZ(i,target.r,target.g,target.b)
      color.needsUpdate=true;record.applied=selected
    }
  }
  return {update,wear(n){selected=n;memory.set('shirt',n);update()}}
}

const styles=['留空','绿植','笔筒','水杯','复习卡']
const draw=[null,({line,egg})=>{
  line(0xb96542,[0,0,0],[0,.106,0],.053,.068)
  for(let i=0;i<7;i++)egg(i%2?0x7cb640:0x28735b,.038*Math.sin(i),.155,.042*Math.cos(i),.028,.079,.025,[.52*Math.cos(i),0,-.52*Math.sin(i)])
},({line})=>{
  line(0x346875,[0,0,0],[0,.11,0],.046)
  for(let i=-1;i<=1;i++)line([0xba4336,0xe1ad35,0xf0ebda][i+1],[0,.073,0],[i*.041,.187+i*.013,.014*i],.006)
},({line,add})=>{
  line(0xf4c967,[0,0,0],[0,.115,0],.049)
  add(0xf4c967,new T.TorusGeometry(.035,.009,6,16),new T.Vector3(.04,.063,0))
},({block})=>{
  for(let i=0;i<5;i++)block(i%2?0xeee5cb:0xc99489,0,.003+i*.006,0,.126,.006,.113,0,[0,i*.06,0])
}]
export function deskDecor(h){
  const desks=h.locations.filter(p=>p.kind==='desk')
  if(!desks.length)return
  const slots=[]
  for(const p of desks)for(const [index,label] of ['左侧','右侧'].entries()){
    const key=`smu:decor:${h.site.id}:${h.room}:${p.id}:${index}`
    const side=Math.sign(p.x),group=new T.Group()
    group.position.set(p.x+side*(index?1.19:1.15),.679,p.z+side*(index?.32:-.32))
    group.name='DeskDecor';h.scene.add(group)
    const options=draw.map((fn,i)=>{
      if(!fn)return null
      const m=part(group,'DeskItem'+i,fn);m.visible=false;return m
    })
    let value=index?1:2
    try{const n=Number(localStorage.getItem(key)??value);if(styles[n])value=n}catch{}
    const show=n=>{value=n;options.forEach((m,i)=>{if(m)m.visible=i===n})}
    show(value)
    slots.push({label:p.label+' · '+label,get value(){return value},choose(n){show(n);try{localStorage.setItem(key,n)}catch{}}})
  }
  // Desk pieces use the shared student material and mesh cache.
  const dispose=h.dispose,items=h.scene.children.filter(o=>o.name==='DeskDecor')
  h.dispose=()=>{for(const item of items)item.removeFromParent();dispose()}
  h.decor={slots,styles}
}
