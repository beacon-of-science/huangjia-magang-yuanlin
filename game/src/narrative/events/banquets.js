import {appointments,atTable,banquetBook,canAttend,characters,endings,fixed,hint,layout,onTime,place,ready,seatRules,tables} from './banquet-rules.js'
import './banquets.css'

const $=id=>document.getElementById(id)
const clock=h=>`${Math.floor(h)}:${h%1?'30':'00'}`
const hours=({from,to})=>`${clock(from)} – ${clock(to)}`
const guests=i=>Object.keys(tables[i].ask)
const colors={c:'#de785a',s:'#498e8a',f:'#c66e90',m:'#e8ae47',z:'#445874',u:'#72a68c',y:'#b64b41',l:'#364d49',r:'#746790',me:'#167362'}
function portrait(id){
  const long=['s','m','f','u'].includes(id),specs=['s','l'].includes(id)
  const hair=long?'M9 39Q5 7 23 7Q45 4 40 39Z':'M10 25Q5 8 17 9L13 5Q41 2 38 25Z'
  return `<svg class="bq-face" aria-hidden="true" viewBox="0 0 48 48" style="color:${colors[id]}">
    <circle cx="24" cy="24" r="24" fill="currentColor" opacity=".2"/>
    <path d="${hair}" fill="#322f35"/><path d="M7 46Q11 32 24 33T41 46Z" fill="currentColor"/>
    <rect x="12" y="11" width="24" height="25" rx="11" fill="${['c','l','y'].includes(id)?'#eeb187':'#ffdab9'}"/>
    <path d="${['m','u','z','r','y'].includes(id)?'M10 22Q9 6 24 7T38 22L27 15L25 20L22 15L19 20Z':'M11 23Q7 5 27 7Q38 7 38 22L29 14Q23 21 11 23'}" fill="#322f35"/>
    ${id==='y'?'<path d="M10 16Q24 13 38 16L38 19Q24 16 10 19Z" fill="#fff4dd"/>':''}
    ${id==='u'?'<path d="M28 11h10v3H28Z" fill="#77c6bb"/>':''}
    <g stroke="#342f37" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M19 24v1m10-1v1m-8 4q3 3 6 0"/>
    ${specs?'<circle cx="18.5" cy="24" r="4.6"/><circle cx="29.5" cy="24" r="4.6"/><path d="M23 24h2"/>':''}
    ${id==='r'?'<path d="M8 24C5 0 43 0 40 24M9 21v7m30-7v7" stroke-width="4"/>':''}</g>
    ${id==='f'?'<circle cx="34" cy="10" r="5" fill="#f39aba"/>':''}</svg>`
}
function group(index,absent){
  return `<div class="bq-group">${[...guests(index),'me'].filter(id=>id!==absent).map(id=>`<span>${portrait(id)}${characters[id]}</span>`).join('')}</div>`
}

export function banquets({state,panel,cmd,close,journal,api,audio,cleanup}){
  const book=banquetBook(state.memory)
  const busy=()=>!canAttend(state)||api.dinnerBlocked?.()
  const available=i=>atTable(i,state)&&book.route(i)&&onTime(i,state.hour)&&!busy()
  const effect=id=>audio.cue(id)
  const title=i=>book.route(i)==='proof'?'试讲庆功':tables[i].tag
  function view(name,body,back,album=false){
    panel(album?'dinnerAlbum':'dinner','Utensils',name,`<section id="banquet">${body}</section>`,back)
  }
  function overview(){
    const entries=tables.map((t,i)=>{
      const a=appointments[i],route=book.route(i),done=book.latest(i)!=null
      return `<article class="bq-row">${portrait(guests(i)[0])}<div><b>${t.name} · ${title(i)}</b>
        <p>${t.place}　${hours(a)}</p><small>${done?'掌镜 · '+(book.latest(i)?'你':'阿穗'):route?onTime(i,state.hour)?'正在等你':'已约好':a.clue}</small></div>
        ${route?cmd('bq-go'+i,'MapPin',done?'再赴约':'前往'):i===1&&book.proofAvailable()?cmd('bq-proof','NotebookPen','校对纸条'):'<i data-i="LockKeyhole"></i>'}</article>`
    }).join('')
    const photos=tables.flatMap((t,i)=>t.photo.map(([label],j)=>{
      const id=i*2+j
      return book.collected(id)?cmd('bq-photo'+id,'Camera',label):`<span>相片 0${id+1}</span>`
    }))
    const last=book.ending()
    view('饭局',`${entries}<p role="status" id="bq-note"></p>
      <h3>毕业册 · ${photos.filter((_,i)=>book.collected(i)).length} / 6</h3><div class="bq-photos">${photos.join('')}</div>
      <div class="foot">${endings.map(([label],i)=>book.seen(i)||last===i?cmd('bq-end'+i,'BookOpen',label):'').join('')}</div>`,journal,true)
    tables.forEach((_,i)=>{
      const button=$('bq-go'+i)
      if(button)button.onclick=()=>{
        if(busy()){$('bq-note').textContent='请先结束当前活动、同行或用餐，再赴约。';return}
        close();api.goDinner(appointments[i]);effect('page')
      }
    })
    if($('bq-proof'))$('bq-proof').onclick=()=>proof(overview)
    photos.forEach((_,id)=>{if($('bq-photo'+id))$('bq-photo'+id).onclick=()=>photo(Math.floor(id/2),id%2,true)})
    endings.forEach((_,i)=>{if($('bq-end'+i))$('bq-end'+i).onclick=()=>ending(i)})
  }
  function proof(back=overview){
    if(!book.proofAvailable())return overview()
    view('小满的试讲纸条',`<p class="bq-text">${portrait('m')}「从肺回到心脏，回程该怎么写？」</p>
      <div class="bq-choices">${cmd('bq-vein',null,'肺静脉到左心房')}${cmd('bq-artery',null,'肺动脉到右心房')}</div><p id="bq-proof-note" role="status"></p>`,back)
    $('bq-artery').onclick=()=>{$('bq-proof-note').textContent='小满在回程旁画了个圈。「再想想，从肺里回来呢？」'}
    $('bq-vein').onclick=()=>{
      if(!book.proof(0))return
      view('试讲庆功','<p class="bq-text">小满「改啱张纸喇，请你食双皮奶。」</p>'+inviteButtons())
      bindInvite()
    }
  }
  function inviteButtons(){return `<div class="foot">${cmd('bq-later',null,'迟啲先')}${cmd('bq-yes','Utensils','约饭',true)}</div>`}
  function bindInvite(){
    $('bq-later').onclick=close
    $('bq-yes').onclick=overview
  }
  function offer(add){
    if(!(state.inside?.site.id===14||state.inside?.site.id===24)||busy())return
    const i=appointments.findIndex((_,i)=>book.route(i)&&atTable(i,state))
    if(i!==-1)add(appointments[i],1.55,'饭局 · 查看约定',arrive)
  }
  function arrive(){
    const here=tables.map((_,i)=>i).filter(i=>atTable(i,state)&&book.route(i))
    if(!here.length||busy())return
    view('桌边的约定',here.map(i=>`<article class="bq-row">${portrait(guests(i)[0])}<div><b>${tables[i].name}</b><p>${hours(appointments[i])} · ${title(i)}</p></div>
      ${available(i)?cmd('bq-start'+i,'Utensils','赴约',true):'<small>时段外</small>'}</article>`).join(''),overview)
    for(const i of here)if($('bq-start'+i))$('bq-start'+i).onclick=()=>{
      if(!available(i))return arrive()
      seating(i)
    }
  }
  function seating(index){
    const t=tables[index],ids=guests(index),seats={}
    const intro={proof:'小满「改啱张纸喇，请你食双皮奶。」',rematch:'陈宇航「坐低先，我画畀你睇，点样甩开我。」'}[book.route(index)]||t.intro
    const row=line=>line.map(n=>`<button data-chair="${n}" ${n===fixed.me?'disabled':''}><span>${n}</span><strong></strong></button>`).join('')
    view(t.name,`<p class="bq-intro">${intro}</p><div class="bq-puzzle">
      <div class="bq-people">${ids.map(id=>`<button data-guest="${id}">${portrait(id)}<span><b>${characters[id]}</b>${t.ask[id]}</span><em></em></button>`).join('')}</div>
      <div class="bq-plan"><small>窗边</small><div>${row(layout[0])}</div><b>${t.place}</b><div>${row(layout[1])}</div><small>走道</small></div></div>
      <div class="foot">${cmd('bq-clear','RotateCcw','清空')}${cmd('bq-hint','Lightbulb','提示')}${cmd('bq-eat','Utensils','开饭',true)}</div>`,arrive)
    let selected=ids[0]
    const people=[...document.querySelectorAll('[data-guest]')],chairs=[...document.querySelectorAll('[data-chair]')]
    function draw(){
      const rules=seatRules(index,seats)
      for(const b of people){
        const id=b.dataset.guest
        b.setAttribute('aria-pressed',selected===id)
        b.dataset.met=rules[id]
        b.querySelector('em').textContent=rules[id]?'符合':seats[id]?'换位':'待坐'
      }
      for(const b of chairs){
        const n=Number(b.dataset.chair),id=n===fixed.me?'me':ids.find(k=>seats[k]===n)
        b.querySelector('strong').innerHTML=id?portrait(id)+characters[id]:'空位'
        b.setAttribute('aria-label',`${n} 号 · ${characters[id]||'空位'}`)
      }
      $('bq-eat').disabled=!ready(index,seats);$('bq-hint').disabled=!$('bq-eat').disabled
    }
    function changed(){selected=ids.find(id=>!seats[id])||null;effect('seat');draw()}
    for(const b of people)b.onclick=()=>{selected=b.dataset.guest;draw()}
    for(const b of chairs)b.onclick=()=>{
      const n=Number(b.dataset.chair)
      if(!selected){selected=ids.find(k=>seats[k]===n);draw();return}
      place(seats,selected,n);changed()
    }
    $('bq-clear').onclick=()=>{for(const id of ids)delete seats[id];changed()}
    $('bq-hint').onclick=()=>{hint(index,seats);changed()}
    $('bq-eat').onclick=()=>{if(ready(index,seats))meal(index)}
    effect('page');draw()
  }
  function meal(index){
    const t=tables[index]
    view(t.name,`${group(index)}<p class="bq-text">${t.story}</p><div class="bq-choices">${t.choice.map((text,i)=>cmd('bq-shoot'+i,'Camera',text)).join('')}</div>`)
    effect('meal');if(index===2)effect('chairs')
    let taken=false
    t.choice.forEach((_,j)=>$('bq-shoot'+j).onclick=()=>{
      if(taken)return
      taken=true;book.shoot(index,j);photo(index,j,false)
    })
  }
  function photo(index,j,review){
    const [name,text]=tables[index].photo[j],last=book.ending()
    view(name,`<p class="bq-credit">${tables[index].place} · ${j?'你':'阿穗'}掌镜</p>${group(index,j?'me':'s')}<p class="bq-text">${text}</p>
      <div class="foot">${cmd('bq-save','BookOpen',review?'返回相簿':'收进毕业册',true)}</div>`,overview,true)
    effect(review?'page':'photo')
    $('bq-save').onclick=()=>!review&&last!==null?ending(last):overview()
  }
  function ending(id){
    book.unlock(id)
    if(!book.seen(id))return overview()
    const [name,text]=endings[id]
    view(name,`${id===3?'<p class="bq-credit">六声椅脚，一声快门</p>'+group(2):''}<p class="bq-text">${text}</p>
      <div class="foot">${cmd('bq-book','BookOpen','毕业册')}${id===3?'':cmd('bq-move','Timer','另约如意坊 · 挪开书袋',true)}</div><p id="bq-note" role="status"></p>`,overview,true)
    effect(id===3?'six':'page');$('bq-book').onclick=overview
    if(id!==3)$('bq-move').onclick=()=>{
      if(busy()){$('bq-note').textContent='请先结束当前活动、同行或用餐，再赴约。';return}
      view('如意坊二楼 · 另一次聚餐',`${group(2)}<p class="bq-text">阿穗把相机搁在两本书上。</p><div class="foot">${cmd('bq-count','Timer','开始十秒倒数',true)}</div>`,()=>ending(id),true)
      $('bq-count').onclick=countdown
    }
  }
  function countdown(){
    view('如意坊二楼 · 合照',`${group(2)}<p id="bq-timer" role="timer">10</p><div class="foot">${cmd('bq-skip','Camera','跳过等待')}</div>`,null,true)
    const timer=$('bq-timer'),until=performance.now()+10000
    function finish(){if(timer.isConnected&&$('overlay').open)ending(3)}
    const tick=setInterval(()=>{
      const n=Math.ceil((until-performance.now())/1000)
      if(n<=0)finish();else timer.textContent=n
    },200)
    cleanup(()=>clearInterval(tick));$('bq-skip').onclick=finish
  }
  return {book,overview,proof,offer}
}
