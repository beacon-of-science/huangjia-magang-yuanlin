import {createElement,Images,Flower2,Grid3X3,Trophy,Check,Pause,Play,Eye,RotateCcw} from 'lucide'
import './campus-arcade.css'

const games={
  memory:['地标翻牌','bridge',Images,memoryGame],
  rhythm:['花雨节拍','lake',Flower2,rhythmGame],
  puzzle:['校园拼影','spring',Grid3X3,puzzleGame]
}
const landmarks={bridge:'虹桥',library:'图书馆',spring:'春华堂',gate:'北大门',lake:'景湖',plaza:'紫荆坛'}
const glyph=icon=>createElement(icon,{'aria-hidden':'true'})
const record=id=>'arcade:'+id+':best'
const best=(memory,id)=>Math.max(0,Number(memory.get(record(id)))||0)
function shuffle(values){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[values[i],values[j]]=[values[j],values[i]]
  }
  return values
}

export function arcadeMenu(root,photo,memory,open){
  for(const [id,[title,key,icon]] of Object.entries(games)){
    const button=document.createElement('button'),high=best(memory,id)
    button.id='free-'+id
    button.innerHTML=`<img alt="" draggable="false"><span>${title}</span>${high?`<small>最佳 ${high}</small>`:''}`
    button.querySelector('img').src=photo(key).src
    button.querySelector('span').prepend(glyph(icon))
    button.onclick=()=>open(id);root.append(button)
  }
}

// One dialog owns the pause state. Each round owns its own input, clocks and
// animation callbacks, even when the player leaves halfway through a flip.
export function playArcade(id,{panel,cmd,back,close,photo,memory,audio}){
  const [title,scene,,play]=games[id]
  panel('arcade','Play',title,`<section id="campusArcade" class="ca-${id}" tabindex="-1">
    <div class="ca-bar"><span class="ca-status"></span><span class="ca-score">得分 <b>0</b></span>
      <span class="ca-best" aria-label="个人最佳"><b></b></span><button class="ca-tool" hidden></button></div>
    <div class="ca-progress"><i></i></div>
    <div class="ca-field"><img class="ca-landscape" alt="" draggable="false"><div class="ca-board"></div>
      <div class="ca-result" hidden><div><h3></h3><strong></strong><p></p>
        ${cmd('ca-replay','RotateCcw','再玩一次',true)}${cmd('ca-games','Play','自由活动')}
        <button id="ca-exit">继续漫游</button></div></div>
    </div></section>`,back)
  const root=document.getElementById('campusArcade'),find=s=>root.querySelector(s),dialog=root.closest('dialog')
  const board=find('.ca-board'),tool=find('.ca-tool'),result=find('.ca-result'),high=find('.ca-best b')
  const landscape=find('.ca-landscape')
  landscape.src=photo(scene).src
  high.before(glyph(Trophy));high.textContent=best(memory,id)
  let controller,timer,frame,previousPhoto
  function stop(){controller?.abort();clearTimeout(timer);cancelAnimationFrame(frame)}
  function start(){
    stop();controller=new AbortController()
    const {signal}=controller
    let score=0,done=false
    result.hidden=true;board.replaceChildren();tool.hidden=true;tool.onclick=null
    root.focus({preventScroll:true})
    function show(text,points,fraction){
      find('.ca-status').textContent=text;score=Math.max(0,points);find('.ca-score b').textContent=score
      find('.ca-progress i').style.transform=`scaleX(${fraction})`
    }
    function delay(fn,ms){clearTimeout(timer);timer=setTimeout(fn,ms)}
    function action(icon,label,fn){
      tool.hidden=false;tool.title=label;tool.setAttribute('aria-label',label)
      tool.replaceChildren(glyph(icon));tool.onclick=fn
    }
    function finish(summary){
      if(done)return
      done=true;stop();tool.hidden=true;tool.onclick=null
      const before=best(memory,id)
      if(score>before)memory.set(record(id),score)
      high.textContent=best(memory,id)
      audio.chime(659,.28,.055,988)
      result.querySelector('h3').textContent=score>before?'刷新个人最佳':'本局结束'
      result.querySelector('strong').textContent=score+' 分'
      result.querySelector('p').textContent=summary
      delay(()=>{result.hidden=false;find('#ca-replay').focus({preventScroll:true})},720)
    }
    const controls={board,signal,show,delay,action,finish,photo,chime:audio.chime,
      next:fn=>{frame=requestAnimationFrame(fn)},cancel:()=>cancelAnimationFrame(frame),
      nextPhoto(){
        const keys=['bridge','library','spring','gate','plaza'].filter(key=>key!==previousPhoto)
        previousPhoto=shuffle(keys)[0];return previousPhoto
      }}
    const keydown=play(controls)
    dialog.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
      e.stopPropagation();keydown?.(e)
    },{signal})
  }
  find('#ca-replay').onclick=start;find('#ca-games').onclick=back;find('#ca-exit').onclick=close
  start();return stop
}

function gridKeys(buttons,columns){
  return e=>{
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key]
    if(!step)return
    e.preventDefault()
    const index=buttons.indexOf(document.activeElement)
    buttons[index<0?0:(index+step+buttons.length)%buttons.length].focus({preventScroll:true})
  }
}

// A stamped line drawing of the three-bay campus gate, shared by all backs.
const stamp=`<svg viewBox="0 0 112 68" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
  <path d="M8 56h96M12 51h88M22 51V32h68v19M33 51V33m46 18V33M40 51v-6a16 15 0 0 1 32 0v6M46 51v-6a10 10 0 0 1 20 0v6"/>
  <path d="M12 21q15 4 22-10h44q7 14 22 10l-8 7H20zM22 21h68M40 11l-6 10m16-10-2 10m14-10 2 10m8-10 6 10M28 6h56M26 61h60"/>
</svg>`

function memoryGame({board,photo,show,delay,finish,action,chime,signal}){
  const keys=Object.keys(landmarks),deck=[...keys,...keys],cards=[]
  let preview=true,locked=false,first=-1,turns=0,matches=0,streak=0,score=0
  const status=()=>show(`配对 ${matches}/6 · ${turns} 次`,score,matches/6)
  function flip(i,up){
    const card=cards[i]
    card.classList.toggle('ca-up',up)
    card.setAttribute('aria-label',`${i+1} 号 · ${up?landmarks[deck[i]]:'未翻开'}`)
  }
  function begin(){
    if(!preview)return
    preview=false;cards.forEach((_,i)=>flip(i,false));status()
    action(RotateCcw,'重新发牌',()=>deal())
  }
  function pick(i){
    if(locked||preview||cards[i].classList.contains('ca-up'))return
    flip(i,true);chime(430+i*12,.09,.035)
    if(first<0){first=i;return}
    const other=first;first=-1;turns++
    if(deck[other]===deck[i]){
      matches++;score+=100+20*streak++;chime(690+streak*40,.22,.05)
      for(const j of [other,i]){
        cards[j].classList.add('ca-found');cards[j].setAttribute('aria-disabled','true')
      }
      if(matches===6)score+=Math.max(0,18-turns)*10
      status();if(matches===6)finish(`集齐 6 处地标 · 翻牌 ${turns} 次`)
    }else{
      locked=true;streak=0;status()
      delay(()=>{flip(i,false);flip(other,false);locked=false},720)
    }
  }
  function deal(){
    preview=true;locked=false;first=-1;turns=matches=streak=score=0
    shuffle(deck);show('记忆时间',0,0)
    cards.forEach((card,i)=>{
      card.className='ca-card';card.removeAttribute('aria-disabled')
      card.querySelector('img').src=photo(deck[i]).src
      card.querySelector('b').textContent=landmarks[deck[i]];flip(i,true)
    })
    action(Play,'开始翻牌',begin);delay(begin,3100)
  }
  for(let i=0;i<deck.length;i++){
    const card=document.createElement('button')
    card.innerHTML=`<span class="ca-back">${stamp}</span><span class="ca-face"><img draggable="false" alt=""><b></b></span>`
    card.querySelector('.ca-face').append(glyph(Check))
    card.addEventListener('click',()=>pick(i),{signal});cards.push(card);board.append(card)
  }
  deal()
  return e=>gridKeys(cards,getComputedStyle(board).gridTemplateColumns.split(' ').length)(e)
}

function puzzleGame({board,nextPhoto,photo,show,finish,action,chime,signal}){
  const key=nextPhoto(),src=photo(key).src,tiles=[],order=Array.from({length:9},(_,i)=>i)
  // Any two pieces can trade places, so every permutation is solvable.
  do shuffle(order);while(order.some((n,i)=>n===i))
  let selected=null,moves=0,hints=0,preview=false,drag
  function layout(){
    let right=0
    order.forEach((slot,i)=>{
      const tile=tiles[i],correct=slot===i
      tile.style.left=`${slot%3*100/3}%`;tile.style.top=`${Math.floor(slot/3)*100/3}%`
      tile.setAttribute('aria-label',`第 ${slot+1} 格${correct?' · 已归位':''}`)
      tile.classList.toggle('ca-correct',correct);right+=Number(correct)
    })
    show(`${landmarks[key]} · ${right}/9 · ${moves} 步`,Math.max(right*12,right*130-moves*12-hints*45),right/9)
    if(right===9){board.classList.add('ca-solved');finish(`${landmarks[key]} · ${moves} 步 · 看图 ${hints} 次`)}
  }
  function select(tile){
    selected?.classList.remove('ca-selected');selected=tile;tile?.classList.add('ca-selected')
  }
  function pick(tile){
    if(preview||selected===tile){select(null);return}
    if(!selected){select(tile);chime(520,.1,.03);return}
    const a=tiles.indexOf(selected),b=tiles.indexOf(tile)
    ;[order[a],order[b]]=[order[b],order[a]]
    moves++;select(null);layout();chime(order[a]===a||order[b]===b?880:392,.15,.04)
  }
  board.classList.remove('ca-solved','ca-preview')
  order.forEach((_,i)=>{
    const tile=document.createElement('button'),image=new Image()
    image.draggable=false;image.alt='';image.src=src
    image.style.left=`${-(i%3)*100}%`;image.style.top=`${-Math.floor(i/3)*100}%`
    tile.append(image,glyph(Check));tiles.push(tile);board.append(tile)
    tile.addEventListener('click',e=>{if(!e.detail)pick(tile)},{signal})
    tile.addEventListener('pointerdown',e=>{
      if(preview||!e.isPrimary||e.button!==0)return
      tile.setPointerCapture(e.pointerId);drag=tile
    },{signal})
    tile.addEventListener('pointerup',e=>{
      if(!e.isPrimary||drag!==tile)return
      drag=null
      const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('button')
      if(!tiles.includes(to))return
      if(to!==tile)select(tile)
      pick(to)
    },{signal})
    tile.addEventListener('pointercancel',()=>{drag=null},{signal})
  })
  const reference=new Image();reference.src=src;reference.alt=landmarks[key];reference.draggable=false;board.append(reference)
  function toggle(){
    preview=!preview;select(null);board.classList.toggle('ca-preview',preview)
    if(preview)hints++
    action(preview?Grid3X3:Eye,preview?'返回拼图':'查看原图',toggle);layout()
  }
  action(Eye,'查看原图',toggle);layout()
  return e=>gridKeys(order.map((_,slot)=>tiles[order.indexOf(slot)]),3)(e)
}

const blossom=`<svg viewBox="-32 -32 64 64" aria-hidden="true">
  ${Array.from({length:5},(_,i)=>`<path transform="rotate(${72*i})" fill="currentColor" stroke="#fff4d4" stroke-width="1.5" d="M0 4C-19-7-14-33-4-28L0-24 4-28C14-33 19-7 0 4Z"/>`).join('')}
  <circle r="8" fill="#ffcf53" stroke="#fff7cb" stroke-width="3"/></svg>`

function rhythmGame({board,show,action,finish,chime,signal,next,cancel}){
  const keys=['KeyD','KeyF','KeyJ','KeyK'],tones=[392,494,587,784],lanes=[]
  const cue=document.createElement('button'),feedback=document.createElement('output')
  cue.className='ca-cue';cue.append(glyph(Play),'开始演奏');feedback.className='ca-feedback'
  const notes=[],travel=1620,windowMs=205
  let time=0,origin=0,playing=false,hits=0,chain=0,peak=0,score=0,played=0
  const status=()=>show(`连击 ${chain} · ${played}/${notes.length}`,score,played/notes.length)
  function judge(note,delta){
    if(note){note.done=true;note.el.remove();played++}
    let word
    if(delta<=windowMs){
      hits++;chain++;peak=Math.max(peak,chain)
      const perfect=delta<=86
      score+=(perfect?100:65)+Math.min(chain-1,10)*5
      word=perfect?'完美':'合拍'
      chime(tones[note.lane],.24,.085)
    }else{
      chain=0;word=note?'错过':'早了'
      if(!note)score=Math.max(0,score-15)
    }
    status();feedback.textContent=word
    feedback.animate([{opacity:1,transform:'translateY(6px)'},{opacity:0,transform:'translateY(-24px)'}],{duration:540,fill:'forwards'})
  }
  function hit(lane){
    if(!playing)return
    const now=performance.now()-origin
    const note=notes.find(n=>!n.done&&n.lane===lane&&Math.abs(n.at-now)<=windowMs)
    judge(note,note?Math.abs(note.at-now):Infinity)
    lanes[lane].animate([{backgroundColor:'#fff6c46b'},{backgroundColor:'transparent'}],{duration:210})
  }
  keys.forEach((key,i)=>{
    const lane=document.createElement('button')
    lane.className='ca-lane';lane.title=`花道 ${i+1} · ${key.slice(-1)}`
    lane.setAttribute('aria-label',lane.title);lane.setAttribute('aria-keyshortcuts',key.slice(-1))
    lane.innerHTML='<span class="ca-aim">'+blossom+'</span>'
    lane.addEventListener('pointerdown',e=>{if(!e.button)hit(i)},{signal})
    lane.addEventListener('click',e=>{if(!e.detail)hit(i)},{signal})
    lanes.push(lane);board.append(lane)
  })
  // Four phrases, each a little faster. The clock is independent of the
  // paused campus simulation, and pointer input uses the same absolute time.
  let at=travel
  for(const beat of [660,585,520,455])for(let bar=0;bar<2;bar++){
    for(const lane of shuffle([0,1,2,3])){
      const el=document.createElement('span');el.className='ca-note';el.innerHTML=blossom
      notes.push({at,lane,el});at+=beat
    }
  }
  board.append(cue,feedback);status()
  function draw(){
    time=performance.now()-origin
    for(const note of notes){
      if(note.done||note.at-time>travel)continue
      if(time-note.at>windowMs){judge(note,Infinity);continue}
      if(!note.el.parentNode)lanes[note.lane].append(note.el)
      note.el.style.top=`${83+(time-note.at)/travel*88}%`
    }
    if(played===notes.length){
      playing=false;finish(`命中 ${hits}/${notes.length} · 最高连击 ${peak}`)
    }else next(draw)
  }
  function pause(){
    if(!playing)return
    playing=false;cancel();time=performance.now()-origin
    cue.hidden=false;cue.replaceChildren(glyph(Play),'继续演奏');cue.focus({preventScroll:true})
    action(Play,'继续演奏',resume)
  }
  function resume(){
    if(playing)return
    playing=true;cue.hidden=true;origin=performance.now()-time
    board.tabIndex=-1;board.focus({preventScroll:true});action(Pause,'暂停演奏',pause);draw()
  }
  cue.addEventListener('click',resume,{signal});cue.focus({preventScroll:true})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()},{signal})
  return e=>{
    const lane=keys.indexOf(e.code)
    if(lane>=0){e.preventDefault();if(!e.repeat)hit(lane)}
    if(e.code==='Space'&&e.target===board){e.preventDefault();if(!e.repeat)pause()}
  }
}
