import {createElement,LogOut,Play,RotateCcw,Trophy} from 'lucide'
import {courtMatch,racketMatch} from './club-courts.js'
import {danceMeet,dragonMeet,lakeSwim,trailRun} from './club-meets.js'
import {clubStory} from './club-stories.js'
import './club-games.css'

export const clubActivities=[
  {kind:'clubDance',title:'街舞社合练',venue:'秋实堂一栋',site:3,room:'一楼舞房',goal:'跟许欣怡跳完两组八拍，合拍 10 次过关',
    npcId:'xu-xinyi',npcName:'许欣怡',invite:'五、六、七、八！镜子前刚好空了一个位置，要不要和我排一段双人舞？'},
  {kind:'clubBattle',title:'街舞社挑战',venue:'秋实堂一栋',site:3,room:'一楼舞房',goal:'四轮接力，跟随变拍赢下对舞',
    npcId:'xu-xinyi',npcName:'许欣怡',invite:'我把四段副歌接在一起了，一段比一段快。来场对舞，看看谁能跟到最后？'},
  {kind:'clubBasket',title:'篮球单挑',venue:'综合馆',site:7,room:'主球场',goal:'错开防守投篮，换防封盖，先得 6 分',
    npcId:'chen-yuhang',npcName:'陈宇航',invite:'刚练完罚球，正缺个人防我。打半场吗？六分定胜负，你先攻。'},
  {kind:'clubBadminton',title:'羽毛球单打',venue:'综合馆',site:7,room:'羽毛球室',goal:'踩准击球点，调动对手，先得 5 分',
    npcId:'liang-jiawen',npcName:'梁嘉文',invite:'我把相机架在场边了。陪我打局单打，看看能不能拍到扣杀那一瞬？'},
  {kind:'clubTable',title:'乒乓球擂台',venue:'综合馆',site:7,room:'社团活动室',goal:'落台后变线回球，先得 5 分',
    npcId:'zhou-yuan',npcName:'周予安',invite:'这一章终于背完了。我去拿球拍，咱们在这儿打个五分擂台？'},
  {kind:'clubTrail',title:'校园定向越野',venue:'运动场',site:null,room:null,goal:'沿赛道穿过五个打卡门，集齐接力章',
    npcId:'huang-zixuan',npcName:'黄子轩',invite:'今天不绕圈了。从田径场穿出去，一路跑过五个打卡点，跟我试试？'},
  {kind:'clubDragon',title:'龙舟队竞渡',venue:'景湖',site:null,room:null,goal:'听鼓手号令，左右桨协力冲线',
    npcId:'a-ze',npcName:'阿泽',invite:'岸边还有一件救生衣，船上还差一位桨手。上船跟大伙儿划一程吗？'},
  {kind:'clubSwim',title:'景湖游泳赛',venue:'景湖',site:null,room:null,goal:'左右交替划水，及时换气，抢先游完 40 米',
    npcId:'a-ze',npcName:'阿泽',invite:'今天的赛道从这儿到红浮标，正好四十米。咱俩各占一条泳道，比一场？'}
]
const games={clubDance:danceMeet,clubBattle:danceMeet,clubBasket:courtMatch,clubBadminton:racketMatch,
  clubTable:racketMatch,clubTrail:trailRun,clubDragon:dragonMeet,clubSwim:lakeSwim}
export const isClubGame=kind=>Object.hasOwn(games,kind)

function controls(activity){
  const panel=document.createElement('section')
  panel.id='clubGame';panel.dataset.kind=activity.kind;panel.ariaLabel=activity.title
  panel.innerHTML=`<header><div><h2></h2><span class="cg-best"></span></div>
    <button type="button" class="cg-exit" aria-label="退出比赛">退出</button></header>
    <div class="cg-score"><strong></strong><span></span></div>
    <div class="cg-deck"><div class="cg-brief">
      <div class="cg-story" aria-live="polite"><b></b><span></span></div>
      <div class="cg-cue" role="status"></div></div>
      <div class="cg-meter" hidden><i></i><b></b></div>
      <div class="cg-actions"></div></div>`
  const find=s=>panel.querySelector(s),exit=find('.cg-exit'),best=find('.cg-best')
  find('h2').textContent=activity.title
  exit.prepend(createElement(LogOut));best.append(createElement(Trophy),document.createElement('span'))
  const buttons=[-1,0,1].map(dir=>{
    const b=document.createElement('button')
    b.type='button';b.dataset.dir=dir
    b.append(document.createElement('span'),document.createElement('kbd'))
    b.lastChild.textContent=['A / ←','空格','D / →'][dir+1]
    find('.cg-actions').append(b)
    return b
  })
  document.body.append(panel)
  const aside=document.createElement('span')
  aside.className='cg-aside';aside.hidden=true;best.after(aside)
  return {panel,exit,buttons,best:best.lastChild,aside,story:find('.cg-story'),score:find('strong'),stat:find('.cg-score span'),cue:find('.cg-cue'),
    meter:find('.cg-meter'),zone:find('.cg-meter i'),marker:find('.cg-meter b')}
}

// The host owns room transitions, Escape and Space/E. Additional direction
// keys belong to the active match only. All clocks use the host's simulation dt.
export function createClubGames(ctx){
  const {kind,state,hero,host,camera,finish}=ctx
  const activity=clubActivities.find(a=>a.kind===kind)
  if(!activity)throw Error('Unknown club event '+kind)
  const scene=state.inside?.scene??ctx.scene
  const memory=state.memory,story=clubStory(kind,memory)
  const saved=[hero.root,host?.root,camera].filter(Boolean).map(o=>({
    o,p:o.position.clone(),rotation:o===camera?o.quaternion.clone():o.rotation.clone(),visible:o.visible
  }))
  const fov=camera.fov
  const game=games[kind]({...ctx,scene,activity,chime:ctx.chime??(()=>{})})
  const ui=controls(activity)
  let mode='ready',best=memory?.get(kind+'Best')??0,time=0,replyTime=0
  let plays=memory?.get(kind+'Plays')??0,wins=memory?.get(kind+'Wins')??0
  if(host&&kind!=='clubDance'&&kind!=='clubBattle')host.root.visible=false
  hero.root.visible=true
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
  function prompt(label,icon,line){
    ui.panel.dataset.mode=mode;ui.meter.hidden=true
    ui.story.dataset.line=line;ui.story.firstChild.textContent=activity.npcName;ui.story.lastChild.textContent=story[line]
    ui.story.hidden=false;ui.aside.hidden=true;ui.best.parentElement.hidden=false
    for(const [i,b] of ui.buttons.entries())b.hidden=i!==1
    ui.buttons[1].firstChild.replaceChildren(createElement(icon),label)
    text(ui.best,`最佳 ${best}`)
  }
  function complete({score,won,summary}){
    mode='done';best=Math.max(score,best)
    const first=won&&wins===0
    plays++;if(won)wins++
    memory?.set(kind,score);memory?.set(kind+'Best',best)
    memory?.set(kind+'Plays',plays)
    if(won)memory?.set(kind+'Wins',wins)
    text(ui.score,first?'首胜':won?'胜出':'挑战结束');text(ui.stat,`${score} 分`);text(ui.cue,summary)
    prompt('再来一局',RotateCcw,first?'first':won?'win':'loss')
    ctx.chime?.(won?660:277,.35,.08,won?1046:165)
    const invited=ctx.onResult?.({kind,score,best,won,summary})
    if(kind==='clubBasket'&&invited&&ctx.onDinner){
      const row=document.createElement('div')
      row.className='cg-dinner'
      for(const [name,action] of [['约饭',ctx.onDinner],['迟啲先',()=>row.remove()]]){
        const button=document.createElement('button');button.textContent=name;button.onclick=action;row.append(button)
      }
      ui.story.after(row)
    }
  }
  function update(t,dt){
    if(mode==='disposed'||state.paused)return
    time=t
    const view=game.update(t,mode==='play'?dt:0)
    if(mode!=='play')return
    if(view.result)return complete(view.result)
    if(replyTime>0){
      replyTime=Math.max(0,replyTime-dt)
      if(!replyTime){ui.aside.hidden=true;ui.best.parentElement.hidden=false}
    }
    text(ui.score,view.score);text(ui.stat,view.stat);text(ui.cue,view.cue)
    ui.panel.dataset.phase=view.phase
    for(const [i,b] of ui.buttons.entries()){
      b.hidden=!view.buttons[i]
      text(b.firstChild,view.buttons[i]||'')
      b.classList.toggle('cg-lit',view.focus===i-1)
    }
    ui.meter.hidden=view.meter==null
    if(!ui.meter.hidden){
      const [left,right]=view.zone??[0,0]
      ui.zone.style.left=100*left+'%';ui.zone.style.width=100*(right-left)+'%'
      ui.marker.style.left=100*Math.max(0,Math.min(1,view.meter))+'%'
    }
  }
  function press(direction=0){
    if(mode==='disposed'||state.paused||![-1,0,1].includes(direction))return
    if(mode!=='play'){
      if(direction)return
      if(mode==='done'){
        ui.aside.textContent=`${activity.npcName} · ${story.again}`
        ui.aside.hidden=false;ui.best.parentElement.hidden=true;replyTime=2.4
      }
      mode='play';ui.panel.dataset.mode=mode;ui.story.hidden=true
      ui.panel.querySelector('.cg-dinner')?.remove()
      game.reset(plays);ctx.chime?.(440,.13,.06,659)
    }else game.press(direction)
    update(time,0)
  }
  function key(event){
    if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return
    const direction={KeyA:-1,ArrowLeft:-1,KeyD:1,ArrowRight:1,ArrowUp:0,KeyW:0}[event.code]
    if(direction===undefined)return
    event.preventDefault()
    if(!event.repeat)press(direction)
  }
  function dispose(){
    if(mode==='disposed')return
    mode='disposed';window.removeEventListener('keydown',key);ui.panel.remove()
    for(const b of [...ui.buttons,ui.exit])b.onclick=b.onpointerdown=null
    game.dispose()
    for(const {o,p,rotation,visible} of saved){
      o.position.copy(p);o.visible=visible
      if(o===camera)o.quaternion.copy(rotation)
      else o.rotation.copy(rotation)
    }
    camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
    hero.animate(time,0,0,false,0)
  }
  window.addEventListener('keydown',key)
  ui.buttons.forEach((b,i)=>{
    // Score the contact, not the release of a long tap. Keyboard and assistive
    // clicks have no pointer click count and must still activate the control.
    b.onpointerdown=e=>{if(e.button===0&&e.isPrimary)press(i-1)}
    b.onclick=e=>{if(e.detail===0)press(i-1)}
  })
  ui.exit.onclick=()=>{dispose();finish()}
  game.reset(plays);update(0,0);text(ui.score,activity.venue);text(ui.stat,activity.room||'社团联赛')
  text(ui.cue,activity.goal);prompt('开始',Play,plays?'rematch':'intro')
  return {press,update,dispose,get mode(){return mode}}
}
