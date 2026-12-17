import './comic-club.css'

const ink='#182943',paper='#fff9e8',sun='#ffb552',pink='#f57469'
const things=['纸飞机','纸星星'],places=['凌云塔','景湖'],recipients=['自习室','画桌']
const titles=['靠窗的座位','星光借阅证','湖面上的航线','捞星星的人',
  '塔尖的回信','摘星速写','逆风返航','一湖碎金']

// Original ink drawings in a shared 320 x 178 frame. Each cut has its own
// screen tone so the whole page can also be read at once in the club archive.
function sky(id,late){
  return `<defs>
    <linearGradient id="cc-sky${id}" x2="0" y2="1"><stop stop-color="${late?'#31466b':'#ee7c7b'}"/><stop offset=".73" stop-color="${late?'#907698':'#ffbd76'}"/><stop offset="1" stop-color="#ffe0a3"/></linearGradient>
    <pattern id="cc-dot${id}" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".92" fill="${ink}"/></pattern>
    </defs><path fill="url(#cc-sky${id})" d="M0 0H320V178H0Z"/>
    <circle cx="237" cy="83" r="48" fill="${late?'#fff5c8':'#fff3b6'}"/>
    <path fill="${paper}" opacity=".64" d="M0 29L94 38L0 40M97 57L238 66L137 65M320 85L169 94L320 90M111 91L17 86L0 91Z"/>
    <path fill="url(#cc-dot${id})" opacity=".24" d="M0 0H320V11L0 79ZM0 158L320 93V178H0Z"/>
    <path fill="#9c5667" d="M0 118H19V96H43V103H65V115H94V88H99V108H119V95H130V100H145V123H184V113H210V108H238V117H285V102H294V89H316V110H320V178H0Z"/>`
}

function light(star,x,y,scale,angle){
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round">
    ${star?`<path fill="${sun}" d="M0-45L14-16L47-12L23 10L29 42L0 26L-29 42L-23 10L-47-12L-14-16Z"/>
      <path fill="#fff0ad" d="M0-45L0 1L-14-16ZM0 1L47-12L23 10ZM0 1L-29 42L0 26Z" stroke="none"/>
      <path fill="none" stroke-width="1.2" d="M-14-16L23 10M14-16L-23 10M-23 10H23"/>`:
      `<path fill="${paper}" d="M-58-27L66-19L-36 33L-25 4Z"/><path fill="${sun}" d="M-25 4L66-19L-36 33L-12 10Z"/>
      <path fill="#ff8566" d="M-12 10L66-19L-3 22Z"/>`}
    </g>`
}

function artist(smile){
  return `<g stroke="${ink}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
    <path fill="${ink}" d="M60 103Q43 49 88 23Q139-4 167 52L183 97L169 93L175 113Q128 139 46 117L60 97L43 102Z"/>
    <path fill="#39777c" d="M45 178L50 141Q55 128 90 118L132 112L164 131L189 178Z"/>
    <path fill="#ffbc9b" d="M95 96L91 122L115 146L132 123L129 94Z"/>
    <path fill="${paper}" d="M88 116L115 140L91 151L73 124ZM115 140L133 115L151 130L136 151Z"/>
    <path fill="${pink}" d="M106 144L116 139L126 144L122 151L134 178H108L113 152Z"/>
    <path fill="#ffd5b1" d="M78 66Q68 60 67 74Q66 90 82 90Q92 111 120 117Q152 111 158 83L156 47L108 32L76 47Z"/>
    <path fill="${ink}" d="M72 70Q39 38 99 18Q163 4 165 71Q145 57 136 39L138 61L116 39Q114 57 95 66L101 48L78 80L80 99Q68 87 72 70Z"/>
    <path fill="#396477" stroke="none" d="M68 53Q78 20 122 24L101 29L106 32L86 37L91 31ZM139 29L155 43L149 32Z"/>
    <path stroke="${sun}" stroke-width="4" d="M67 52L82 43M71 59L86 50"/>
    <path stroke="#c97664" d="M125 82L128 87H125M89 85L87 89M95 86L93 90M145 86L143 90M151 85L149 89"/>
    ${smile?`<path fill="none" stroke-width="3.2" d="M94 77Q102 66 112 75M134 75Q141 67 148 75"/><path fill="${pink}" d="M111 95L134 93Q125 111 111 95Z"/>`:
      `<path fill="${paper}" d="M91 73Q103 64 114 72Q105 86 91 73ZM133 72Q143 65 150 72Q144 83 133 72Z"/>
      <path stroke-width="8" d="M107 72V76M144 72V75"/><path stroke="white" d="M108 71H109M145 71H146"/><path fill="none" d="M118 99Q122 95 128 98"/>`}
    <path fill="${paper}" d="M128 139L214 112L244 179H146Z"/><path fill="none" stroke-width="1.3" d="M141 144L209 123L218 144L149 165ZM173 135L182 154M153 173L222 151"/>
    <path fill="#ffcb9c" d="M98 177L116 156L125 135Q130 131 131 140L131 148L141 146Q152 155 143 165L132 172L129 179"/>
    <path fill="${sun}" d="M100 126L106 130L149 179H139L100 133Z"/>
    </g>`
}

function frame(index,version){
  const star=version&1,lake=version&2,home=version&4
  const object=things[star]
  let art='',line=''
  if(index===0||index===3&&home){
    const reply=index===3
    line=reply?'“原来这一格，画的是我呀。”':'“糟了，最后一格的光跑了！”'
    art=`<path fill="${ink}" d="M0 0H24V178H0ZM200 0H206V178H200ZM0 125H320V134H0ZM304 0H320V178H304Z"/>
      ${artist(reply)}${reply?light(star,248,92,.79,-18):`<path stroke="#fff6b1" stroke-width="4" fill="none" d="M198 145Q273 131 254 77T303 31"/>
      <path fill="${paper}" d="M275 24L293 33L280 50L302 40L310 58L311 36L320 23L302 27L298 8L292 27Z"/>`}`
  }else if(index===1){
    line=`一折，再一折。晚霞变成了${object}。`
    art=`<path fill="${ink}" d="M0 0L134 44L0 14M0 21L93 52L0 29M320 0L250 34L301 0M320 118L277 109L320 131M0 163L104 130L36 178H0Z"/>
      <path fill="${paper}" d="M-5 76Q58 143 165 92Q87 156-5 106ZM85 65L96 60L101 42L106 60L120 65L105 69L101 86L96 69Z"/>
      ${light(star,199,83,1.52,-13)}<text x="30" y="84" transform="rotate(-13 30 84)" font-size="32" font-weight="900" fill="${ink}">咻!</text>`
  }else if(index===2){
    line=lake?'景湖晃了一下，多出两个太阳。':'凌云塔的风，把晚霞举高了一点。'
    art=lake?`<path fill="#3b767d" d="M0 114H320V178H0Z"/>
      <path fill="${sun}" d="M186 117H284L245 123L272 126L210 129L236 132H183L224 124Z"/>
      <path stroke="#ffdfab" stroke-width="2" d="M12 122H94M56 128H130M158 120H178M226 136H301M109 134H165"/>
      <path fill="${ink}" d="M0 79Q86 76 147 117H114Q57 94 0 121ZM0 71L41 66L80 72L135 98V102L80 78L41 72L0 76Z"/>
      <path stroke="${ink}" stroke-width="4" d="M18 67V91M49 68V87M80 73V96M108 86V100"/>`:
      `<path fill="${ink}" d="M0 134L92 98L184 127V178H0Z"/>${[0,1,2,3,4].map(i=>`<g transform="translate(90 ${128-i*21}) scale(${1-i*.115})">
        <path fill="#b44838" stroke="${ink}" stroke-width="3" d="M-42 0H42V26H-42Z"/><path stroke="#ffd280" stroke-width="6" d="M-25 3V18M-8 3V18M9 3V18M26 3V18"/>
        <path fill="${ink}" d="M-62-10Q-38-4 0-29Q39-5 62-10L49 3H-49Z"/></g>`).join('')}
        <path stroke="${ink}" stroke-width="4" d="M90 36V10"/>`
    art+=`<path fill="none" stroke="${paper}" stroke-dasharray="7 5" stroke-width="3" d="M-10 40Q30 5 136 70T222 55"/>${light(star,231,56,.69,12)}`
  }else{
    line='“同学，这边还有个亮着的座位。”'
    art=`<path fill="${ink}" d="M0 23H298V178H0Z"/>
      ${[0,1,2,3].map(i=>`<path fill="${i===2?'#ffdf92':'#497588'}" d="M${i*73+7} 35h64v94h-64Z"/>`).join('')}
      <path fill="${ink}" d="M0 57H293V63H0ZM55 115Q56 96 75 94A17 17 0 1 1 97 94Q112 96 116 115H243V123H0V115ZM164 132V95H201V132Z"/>
      <path fill="#ffcf80" d="M106 113L131 100L151 113Z"/>${light(star,184,78,.42,-8)}`
  }
  return `<figure><svg viewBox="0 0 320 178" aria-hidden="true">${sky(index,index===3)}${art}</svg><figcaption>${line}</figcaption></figure>`
}

const page=version=>`<div class="cc-page">${[0,1,2,3].map(i=>frame(i,version)).join('')}</div>`
const byline=version=>[things[version&1],places[version>>1&1],recipients[version>>2]].join(' · ')

export function comicClub({state,panel,cmd,close}){
  // The three binary choices index a page. One bit per published page lets
  // later visits recover every edition from a single numeric memory entry.
  const published=()=>state.memory.get('comic')&255
  const collection=()=>titles.flatMap((_,i)=>published()&(1<<i)?[i]:[])

  function show(title,content,options,back){
    const actions=options.map(([id,label,,icon,primary])=>cmd('cc-'+id,icon,label,primary)).join('')
    panel('encounter','NotebookPen',title,`<section id="comic-club">${content}
      <div class="cc-actions">${actions}</div></section>`,back)
    for(const [id,,action] of options)document.getElementById('cc-'+id).onclick=action
  }

  function intro(){
    const count=collection().length
    const words=count===8?'八张稿子，八种晚霞。社刊封底就用你的四格了，来挑一张吧！':
      count?'上次的稿子我都收好了。今天窗外的云不一样，再画个版本？':
      '我是阿禾。社刊今晚截稿，我画了半天，只有开头这一格。窗边那束光刚好落在纸上，你说，能把它折起来吗？'
    const options=[['start',count?'再画一版':'接过画笔',()=>draw(0,0),'NotebookPen',true]]
    if(count)options.push(['archive',`作品集 · ${count}/8`,archive,'BookOpen'])
    options.push(['leave','回去逛逛',close])
    show('动漫社 · 借一格晚霞',`<div class="cc-opening">${frame(0,0)}<div><b>阿禾</b><p>${words}</p></div></div>`,options)
  }

  function draw(step,version){
    const prompts=['第一笔，把光折成什么？',`这只${things[version&1]}飞出了综合馆。下一格，画哪儿？`,
      `${places[version>>1&1]}的天快黑了。最后，把这束光送给谁？`]
    const choices=[['折一架纸飞机','折一颗纸星星'],['飞过凌云塔','掠过景湖'],['送给自习的同学','送回阿禾的画桌']]
    const options=choices[step].map((label,i)=>['pick'+i,label,()=>{
      const next=version|i<<step
      if(step===2)proof(next)
      else draw(step+1,next)
    }])
    show('借一格晚霞 · 分镜',`<div class="cc-opening">${frame(step,version)}<div>
      <b>第 ${step+2} 格 / 4</b><p>${prompts[step]}</p></div></div>`,options,
      step?()=>draw(step-1,version&((1<<(step-1))-1)):intro)
  }

  function proof(version){
    const saved=published()&(1<<version)
    const save=()=>{
      state.memory.set('comic',published()|(1<<version))
      read(version,true)
    }
    show('试读 · '+titles[version],page(version),[
      ['revise','改最后一格',()=>draw(2,version&3),'Undo2'],
      saved?['read','已收录，回看作品',()=>read(version),'BookOpen',true]:['save','收进作品集',save,'Check',true]
    ],()=>draw(2,version&3))
  }

  function read(version,fresh=false){
    const feedback=version&4?'阿禾收起铅笔，把画纸对着灯看了好久。“第一次有人把画画的我也画进去了。”':
      '阿禾翻到最后一格，悄悄添了一把椅子。“等我交完稿，也去坐一会儿。”'
    const note=fresh?`<p class="cc-note">${feedback}</p>`:''
    show('《'+titles[version]+'》',page(version)+note,[
      ['archive','作品集 · '+collection().length+'/8',archive,'BookOpen'],
      ['again','再画一版',()=>draw(0,0),'RotateCcw'],['done','合上画册',close,'Check',true]
    ],archive)
  }

  function archive(){
    const works=collection()
    const entries=works.map(i=>`<button type="button" data-edition="${i}">
      <strong>${titles[i]}</strong><span>${byline(i)}</span><i data-i="ChevronRight"></i></button>`).join('')
    show('动漫社 · 作品集',`<div class="cc-index">${entries}</div>`,[
      ['new','再画一版',()=>draw(0,0),'NotebookPen',true],['done','合上画册',close]
    ],intro)
    for(const button of document.querySelectorAll('#comic-club [data-edition]')){
      button.onclick=()=>read(Number(button.dataset.edition))
    }
  }
  intro()
}
