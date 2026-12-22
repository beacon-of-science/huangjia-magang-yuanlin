import './medical-story.css'
import {available} from '../memories/encounters.js'
const chambers=['右心房','左心房','右心室','左心室']
const say=(name,text)=>`<p class="ms-say"><b>${name}</b><span>${text}</span></p>`

// Frontal schematic. Anchor the four native controls in the illustration's coordinate system.
function heart(visited){
  const parts=[
    [111,118,'M81 95 Q88 74 119 82 Q149 86 152 113 L153 140 Q107 163 78 138 Q70 122 81 95Z'],
    [220,119,'M185 143 L186 112 Q191 81 221 85 C255 84 268 107 256 140 Q222 152 185 143Z'],
    [131,195,'M83 153 Q124 170 156 153 C168 178 174 214 207 250 Q113 227 92 185Z'],
    [221,197,'M186 155 Q226 164 254 150 C265 183 257 225 240 247 Q202 229 186 155Z']
  ]
  return `<figure class="ms-heart" aria-label="心脏正面示意图，图左为身体右侧，图右为身体左侧">
    <svg viewBox="0 0 340 286" aria-hidden="true">
      <defs>
        <linearGradient id="ms-wall" x2=".7" y2="1"><stop stop-color="#ffcab4"/><stop offset="1" stop-color="#c5675a"/></linearGradient>
        <linearGradient id="ms-blue" x2=".6" y2="1"><stop stop-color="#3d809d"/><stop offset="1" stop-color="#abdcd9"/></linearGradient>
        <linearGradient id="ms-red" x2=".6" y2="1"><stop stop-color="#c25552"/><stop offset="1" stop-color="#ffbba0"/></linearGradient>
      </defs>
      <g fill="none" stroke-linejoin="round">
        <path stroke="#a64c44" stroke-width="14" d="M159 44L148 17 M180 41V10 M201 42L209 16"/>
        <path stroke="#dc7865" stroke-width="9" d="M159 44L148 17 M180 41V10 M201 42L209 16"/>
        <path stroke="#aa5049" stroke-width="33" d="M152 107 Q126 33 180 37 T218 103"/>
        <path stroke="#ec8974" stroke-width="27" d="M152 107 Q126 33 180 37 T218 103"/>
        <path stroke="#ffb8a1" stroke-linecap="round" stroke-width="4" d="M143 58 Q155 19 203 37"/>
        <path stroke="#366a81" stroke-width="30" d="M86 37 Q92 116 74 208 M173 114 Q158 54 249 53"/>
        <path stroke="#75b2c6" stroke-width="24" d="M86 37 Q92 116 74 208 M173 114 Q158 54 249 53"/>
        <path stroke="#c6edf3" stroke-width="4" d="M81 38L81 80 M188 65Q205 49 249 48"/>
        <path stroke="#b25950" stroke-width="21" d="M244 108L286 85 M245 127L294 116"/>
        <path stroke="#ef957e" stroke-width="15" d="M244 108L286 85 M245 127L294 116"/>
      </g>
      <path fill="url(#ms-wall)" stroke="#a54e48" stroke-width="3" d="M68 97 C85 56 141 67 167 89 C214 52 257 73 274 115 C293 157 273 247 246 270 C222 279 125 241 88 194 Q52 150 68 97Z"/>
      ${parts.map(([, ,path],i)=>`<path d="${path}" fill="url(#ms-${i%2?'red':'blue'})" stroke="${i%2?'#9e463d':'#366780'}" stroke-width="2.5"/>`).join('')}
      <path fill="#fff1d5" stroke="#ab6655" d="M95 149L118 148L112 166Z M145 147L123 149L140 165Z M197 149L216 151L202 168Z M246 145L220 151L238 164Z"/>
      <path stroke="#ffd2ad" stroke-width="3" fill="none" stroke-linecap="round" d="M167 122Q168 199 223 255 M270 148Q274 202 245 254"/>
      <g font-size="14" font-weight="600" fill="#385b55"><text x="12" y="29">身体右</text><text x="285" y="29">身体左</text></g>
      <path stroke="#7d9f94" fill="none" d="M12 39H55 M285 39H328 M13 39L19 34 M13 39L19 44 M327 39L321 34 M327 39L321 44"/>
    </svg>
    ${parts.map(([x,y],i)=>{
      const letter='ABCD'[i],done=visited.includes(i)
      return `<button id="ms-part${i}" style="left:${x/340*100}%;top:${y/286*100}%" aria-label="${letter}，图${i%2?'右':'左'}${i<2?'上':'下'}${done?'，已找到'+chambers[i]:''}" aria-pressed="${done}">${done?'<i data-i="Check"></i>':letter}</button>`
    }).join('')}
  </figure>`
}

const facts=['从全身回来的血经上、下腔静脉进入右心房。','从肺回来的血沿肺静脉进入左心房。','右心室把血泵入肺动脉，送往肺。','左心室把血泵入主动脉，送往全身。']
const questions=[['从脚趾出发，沿下腔静脉回到哪个心腔？',0],['肺静脉的下一站是哪里？',1],['血液要去肺，负责泵出的是哪一站？',2],['主动脉的起点是哪里？',3]]

export function examRecord(memory){
  if(!memory.has('exam'))return null
  const points=memory.get('exam')*25,failed=points<60
  const failures=memory.get('exam:failures')??Number(failed)
  const result=failed?'挂科 · 待补考':memory.get('exam:retaken')?'补考通过':'通过'
  return {points,failed,failures,result}
}

export function encounters({state,panel,cmd,close,start,dinner}){
  const m=state.memory,{get,set}=m
  const eligible=id=>available(id,state,m)
  function show(title,body,options=[],icon='MessageCircle'){
    const buttons=options.map(([id,text])=>cmd('ms-'+id,null,text)).join('')
    panel('encounter',icon,title,`<section id="med-story">${body}<div class="ms-choices">${buttons}</div></section>`)
    for(const [id,,action] of options)document.getElementById('ms-'+id).onclick=action
  }
  const reply=(name,text)=>show(name,say(name,text),[['leave','回去逛逛',close]])
  const invite=()=>dinner?[['dinner','约饭',dinner.overview],['later','迟啲先',close]]:[]
  const proof=()=>dinner?.book.proofAvailable()?[['proof','帮小满校对纸条',()=>dinner.proof(()=>open('lecture'))]]:[]
  function play(kind){close();start(kind)}
  function model(i){
    if(i!=null){set('part'+i);set('model')}
    const visited=chambers.flatMap((_,j)=>get('part'+j)?[j]:[])
    show('局解实验室 · 心脏模型',`<div class="ms-model">${heart(visited)}<div class="ms-task"><b>${chambers[i]||'四个心腔'}</b><p>${facts[i]||'台签上写着一行小字：想象自己正站在对方的面前。'}</p>${say('助教',get('teaching')?'孩子们还记得你那堂课。咱们也给模型配个故事吧。':'白天去春华堂 4102，靠过道的后排有随堂期末卷。')}</div></div>`,[],'Heart')
    chambers.forEach((_,j)=>document.getElementById('ms-part'+j).onclick=()=>model(j))
  }
  function exam(index=0,score=0,review=[]){
    const previous=examRecord(m)
    if(index===questions.length){
      set('exam',score)
      set('exam:failures',(previous?.failures||0)+Number(score*25<60))
      set('exam:retaken',!!previous?.failed)
      dinner?.book.grade(score)
      const record=examRecord(m)
      const summary=`<b>${record.result}　·　及格线 60 分　·　累计挂科 ${record.failures} 次</b>`
      const note=score===4?'你那张心脏路线图借我抄一份？我请你吃双皮奶。':'卷子对着模型看一遍，错的地方反倒记得牢。'
      return show(`期末考 · ${record.points} 分`,summary+say('小满',note)+review.map(text=>`<p>${text}</p>`).join(''),
        [...(score===4?invite():score===3?proof():[]),['retry',record.failed?'参加补考':'再做一份',()=>exam()],['leave','收好试卷',close]])
    }
    const [text,answer]=questions[(index*3+1)%4]
    show(previous?.failed?'4102 · 补考':'4102 · 期末考试',`<b>${m.school||'南医'} · 循环系统　${index+1} / 4</b><p>${text}</p>`,chambers.map((c,j)=>['answer'+j,c,()=>exam(index+1,score+Number(answer===j),answer===j?review:[...review,facts[answer]])]),'NotebookPen')
  }
  function captain(){
    const known=get('captain');set('captain')
    const choices=[]
    if(get('card')&&!get('returned'))choices.push(['return','把饭卡交给他',()=>{
      set('returned');show('阿岑',say('阿岑','照片是我，背面那个歪歪扭扭的篮球也是我画的。走，请你去如意坊吃饭！'),[...invite(),['leave','回去逛逛',close]])
    }])
    if(eligible('cup'))choices.push(['cup','参加院际五球赛',()=>play('cup')])
    choices.push(['practice','一起练投篮',()=>play('basket')])
    const greeting=get('returned')?'我这次把卡挂脖子上了，打球都摘不下来。':known?'你有没有在图书馆看到一张画了篮球的饭卡？':'我叫阿岑，刚从图书馆跑过来，饭卡居然不见了。'
    show('综合馆 · 阿岑',say('阿岑',dinner?.book.revisit('captain')||greeting)+say('阿岑',m.has('cup')?`上回你进了 ${get('cup')} 个，隔壁院又来约球了！`:'下午四点起，练过一轮的同学就能报名院际赛了。'),choices)
  }
  function volunteer(){
    const trial=()=>show('支教队 · 十分钟试讲',say('小朋友','血液从肺里出来，坐哪一班车回心脏？'),[
      ['in','坐肺静脉，到左心房',()=>{set('teaching');reply('小朋友','我知道了！像校巴回到车站。下次我来当司机，你来当乘客。')}],
      ['out','坐肺动脉出发',()=>show('试讲 · 举手提问',say('小朋友','那趟车是开往肺的吧？我要坐回程的！'),[['again','换个说法',trial]])]])
    show('支教队 · 备课桌',say('队长',get('teaching')?'上次听课的小朋友寄来了一张手绘校巴图。今天愿意再和他们连线吗？':`${m.school||'南医'}的同学，正好！山里的孩子最爱问为什么，你能把循环系统讲成一趟校巴吗？`),[['teach','接通线上课堂',trial],['write','帮忙画教具',()=>{set('poster');reply('队长','两条彩线，一张车票。下次连线，我就拿这张图来讲。')}]])
  }
  function cat(cat,pet){
    const id='care'+cat.id,stage=get(id)||0
    const choices=[['pet','陪它玩一会儿',pet]]
    const stamp='fieldCat'+cat.id
    const count=()=>Array.from({length:8},(_,i)=>get('fieldCat'+i)).filter(Boolean).length
    const record=()=>{
      const known=get(stamp),note=known?`上次在${cat.place}见过它。`:`在${cat.place}发现了${cat.name}。`
      const options=['亲人','慢热','贪玩','安静','好奇','爱跟人','警觉','活泼'].filter(s=>s!==cat.home.trait)
      const traits=[options[(cat.id+2)%7],options[(cat.id+5)%7]]
      traits.splice((cat.id+1)%3,0,cat.home.trait)
      show('校猫观察册 · '+count()+'/8',say('志愿者',note+`它是一只${cat.home.coat}。你还记得它档案里的性格吗？`),traits.map((trait,i)=>['trait'+i,trait,()=>{
        if(trait!==cat.home.trait)return show('再观察一下',say('志愿者',`档案里写的是「${cat.home.trait}」。再试一次吧。`),[['retry','重新记录',record],['watch','陪它玩',pet]])
        set(stamp);const n=count()
        const next=Array.from({length:8},(_,i)=>state.fieldCats?.[(i+cat.id+1)%8]).find(other=>other&&!get('fieldCat'+other.id))
        show(n===8?'校猫观察员 · 全部集齐':`校猫观察册 · ${n}/8`,say('志愿者',`${cat.name}的档案已确认。`+(next?`下一站去${next.place}找${next.name}，它的性格是「${next.home.trait}」。`:'八份档案都齐了，记得常回来看看。')),[['visit','陪它玩',pet],['leave','收好观察册',close]])
      }]),'NotebookPen')
    }
    if(stage!==2)choices.push(['field',`观察册 ${count()}/8${get(stamp)?' · 已记录':''}`,record])
    if(stage===1)choices.push(['rescue','和志愿者一起接猫',()=>show('校猫档案 · '+cat.name,say('志愿者','这只是我们跟踪的未绝育校猫。外出箱已经放好了，它好像认得你的声音。'),[
      ['call','蹲下来轻轻叫它',()=>{set(id+'At',state.hour);set(id,2);reply('志愿者',`${cat.name}自己钻进了外出箱。合作动物医院会安排检查和绝育，等兽医确认恢复后，我们会送它回来。`)}],['wait','等它自己靠近',pet]] )])
    if(stage===2)choices.splice(0,1,['check','问问恢复情况',()=>reply('志愿者','它在医院休养。换个时段再来，我们约在原地见。')])
    if(stage===3)choices.push(['visit','翻看回访记录',()=>reply('志愿者','已经绝育，恢复良好。这次它一出箱就去找上回晒太阳的地方了。')])
    show(cat.name+' · '+cat.place,say('志愿者',stage===3?'它还认得你。':stage===2?'外出箱带走了，地上只留下一串爪印。':'我们在做校园猫绝育回访，它肯让你靠近了，愿意来搭把手吗？'),choices,'Heart')
  }
  function open(id,invitations=[]){
    if(id==='model')return model()
    if(id==='captain')return captain()
    if(id==='card')return show('自习室 · 书页里的饭卡',say('你',get('captain')?'背面画了个篮球，这就是阿岑找的那张！':'卡上写着阿岑，背面贴了一张综合馆主球场的预约单。'),[['take','收好，遇到失主时归还',()=>{set('card');state.inside.card.visible=false;close()}],['leave','先放在这里',close]])
    if(id==='lecture'){
      const greeting=m.has('exam')?`你上次考了 ${get('exam')*25} 分，要再对对答案吗？`:'我把血流画成了校巴路线。自习过或者摸过局解室模型，白天就能在这里试试期末卷。'
      return show('4102 · 小满的复习纸条',say('小满',dinner?.book.revisit(id)||greeting),[...proof(),['read','展开纸条',()=>{set('study');reply('小满','右心室出发去肺，回到左心房。左心室出发去全身，回到右心房。记住回程就不怕坐错车。')}]])
    }
    if(!eligible(id))return
    if(id==='exam')return exam()
    if(id==='service')return volunteer()
    if(id==='patrol')return show('学生队 · 校道值勤',say('值勤同学','刚才你撞到同学了。过路口得慢下来，先一起把散落的书收好吧。'),[['help','停车道歉，帮忙捡书',()=>{set('incident',false);set('helped');reply('同学','谢谢，实验记录一张没少。下次可别这么赶了。')}]])
    if(id==='student')return show('学生队 · 路口轮值',say('队员',get('duty')?'又来换班啦，今天你来带新人？':'天快黑了，自行车和行人挤在一起。你来帮我看一下路口？'),[['duty','先让行人通过',()=>{set('duty');reply('队员','最后一拨同学也过街了。臂章先给你留着，明天见。')}]])
    const [title,name,text,action]={
      dragon:['景湖 · 差一名桨手','鼓手阿泽',m.has('dragon')?`上次合拍 ${get('dragon')} 次。老位置，桨给你留着呢！`:'穿白衣服的同学！对，就是你！我们队友去考试了，你被临时征用了。救生衣都给你拿好了。','接过桨，上龙舟'],
      dance:['秋实堂 · 街舞队','阿乔',m.has('dance')?`上回你踩中了 ${get('dance')} 拍。今天站我旁边，一起跳！`:'刚好缺一个人排双人镜面。第一遍跟我踩拍子，第二遍你来带，怎么样？','加入合练'],
      race:['田径场 · 院际短跑','发令员',`跑得挺快啊！${m.school||'南医'}的名额还空着，要上场跑六十米吗？`,'站上起跑线']
    }[id]
    show(title,say(name,text),[['join',action,()=>play(id)],...invitations,['leave','下次再来',close]])
  }
  return {open,cat,eligible,exam,volunteer}
}
