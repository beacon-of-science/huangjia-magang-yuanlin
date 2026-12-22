import './named-social.css'
import {Vector3} from 'three'
import {createElement,Camera,Footprints,Hand,MessageCircle,MapPin,X,Clock3,BookOpen,Flag,ShoppingBag} from 'lucide'
import {stops} from '../../narrative/characters/named-profiles.js'
import {banquetBook} from '../../narrative/events/banquet-rules.js'

const icon=glyph=>createElement(glyph,{'aria-hidden':'true'})
function clock(hour){
  const m=Math.round(hour*60)
  return [Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':')
}

export function social({state,camera,lens,hero,clear,follow,photo,stopFollowing,getCompanion,onLesson,invitations}){
  const dialog=document.querySelector('#overlay'),modal=document.querySelector('#modal'),memory=state.memory
  const key=(p,action)=>`named:${p.id}:${action}`
  const count=(p,action)=>memory.get(key(p,action))||0
  const mark=(p,action)=>memory.set(key(p,action),count(p,action)+1)
  let observer,indicator
  function companion(p){
    indicator?.remove();indicator=null
    if(!p)return
    const b=document.createElement('button')
    b.type='button';b.id='named-companion';b.className='glass'
    b.title=`结束与${p.profile.name}的同行`;b.setAttribute('aria-label',b.title)
    b.append(icon(Footprints),`${p.profile.name} · 同行中`,icon(X))
    b.onclick=stopFollowing;document.querySelector('#game').append(b);indicator=b
  }
  function stopWatching(){observer?.disconnect();observer=null}
  // The existing camera owns timers, JPEG encoding and album storage. Its review
  // receives a fresh object URL only after a successful exposure.
  function watchShot(p){
    const panel=document.querySelector('#photography'),img=panel?.querySelector('#ph-review img')
    if(!img)return
    const point=new Vector3()
    function inFrame(root){
      point.copy(root.position);point.y+=1.37;point.project(camera)
      return Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1
    }
    stopWatching()
    observer=new MutationObserver(()=>{
      if(!lens.active||!img.getAttribute('src')||!p.root.visible||!panel.querySelector('#ph-npc').checked||!panel.querySelector('#ph-player').checked)return
      if(inFrame(p.root)&&inFrame(hero.root))mark(p,'photo')
    })
    observer.observe(img,{attributes:true,attributeFilter:['src']})
  }
  function open(p){
    if(dialog.open||lens.active||!p.root.visible||p.root.position.distanceToSquared(state.pos)>9)return
    const {profile}=p,known=count(p,'hello'),talks=count(p,'chat'),photos=count(p,'photo'),walks=count(p,'walk')
    const again=photos?'上次那张合照我还记得呢。':walks?'上次一起走的那段路真不错。':talks?'又见面啦！上回我们还聊了一会儿。':known?'又见面了，今天过得怎么样？':profile.hello
    const next=profile.day.find(slot=>slot[0]>state.hour)
    const place=next&&stops[state.raining&&next[3]||next[1]]
    clear();state.paused=true;dialog.className='compact named-dialog'
    modal.innerHTML=`<header class="head"><h2>${profile.name}</h2><button id="close" class="xbtn" aria-label="关闭" title="关闭"></button></header>
      <p class="named-role">${profile.role} · ${profile.trait}</p>
      <p class="speech" id="named-reply" aria-live="polite"></p>
      <div class="named-place"><span>${p.stop.label}</span>${next?`<span>${clock(next[0])} ${place?'去'+place.label:'休息'}</span>`:''}</div>
      <div class="named-actions"></div>`
    const close=modal.querySelector('#close'),reply=modal.querySelector('#named-reply')
    close.append(icon(X));close.onclick=()=>dialog.close()
    modal.querySelector('.head').prepend(icon(MessageCircle))
    modal.querySelectorAll('.named-place span').forEach((el,i)=>el.prepend(icon(i?Clock3:MapPin)))
    const revisit=banquetBook(memory).revisit(p.id)
    reply.textContent=revisit||again+(state.raining?profile.rain:'')
    if(revisit&&p.id==='tan-sui'){
      const bag=icon(ShoppingBag);bag.classList.add('named-bookbag');reply.prepend(bag)
    }
    function action(id,glyph,text,fn){
      const b=document.createElement('button');b.type='button';b.id='named-'+id;b.className='cmd'
      b.append(icon(glyph),text);b.onclick=fn;modal.querySelector('.named-actions').append(b)
      return b
    }
    const hello=action('hello',Hand,'打招呼',()=>{
      mark(p,'hello');hello.disabled=true
      reply.textContent=known||talks||photos||walks?`${state.hour<11?'早上':state.hour<14?'中午':state.hour<18?'下午':'晚上'}好！${profile.rain&&state.raining?profile.rain:profile.lines[(talks+known)%profile.lines.length]}`:
        `你好呀！${next&&place?`我${clock(next[0])}会去${place.label}，路上见。`:'很高兴认识你，下次见面记得叫我。'}`
      p.greet=true
    })
    action('chat',MessageCircle,'聊一聊',()=>{
      reply.textContent=profile.lines[count(p,'chat')%profile.lines.length];mark(p,'chat');p.talking=true
    }).classList.add('primary')
    for(const [kind,title,ask] of invitations?.(p)??[])action(kind,Flag,title,ask)
    if(p.id==='prof-bi'&&onLesson)action('lesson',BookOpen,memory.get('med:anatomy-pass')?'换一科抽问':'解剖课随堂问答',()=>{
      mark(p,'lesson');onLesson()
    })
    action('photo',Camera,'一起合照',()=>{
      dialog.close()
      if(!photo(p)){
        dialog.showModal();reply.textContent='这边有点挤，往旁边走几步再拍吧。'
      }
    })
    const together=getCompanion()===p
    action('walk',Footprints,together?'结束同行':'同行一会儿',()=>{
      if(together)stopFollowing()
      else{follow(p);mark(p,'walk')}
      dialog.close()
    })
    dialog.showModal()
  }
  return {open,companion,watchShot,stopWatching}
}
