import {createElement,Pause,Play} from 'lucide'

const $=id=>document.getElementById(id)
const books=[
  {id:'maps',name:'校园建筑观察手记',pages:[
    ['从塔下看广场','站在凌云塔前，先找一个不随视角变化的参照点。塔心、广场标点和门诊部入口就是三个候选点。\n\n把三点连起来，会看到广场标点稍稍偏离塔心到门诊入口的直线。沿路走过的距离和地图上量到的直线距离，哪一个更长？'],
    ['总平面上的一厘米','比例尺为 1∶2000 时，原图上的 1 厘米相当于地面的 20 米。电子版会被屏幕缩放，量它时需要先用已知长度校准。\n\n试算一下，纸面上的 54 毫米对应多少米？先换成 0.054 米，再乘 2000，得到 108 米。'],
    ['为什么天井会消失','在楼顶向下看，宿舍外墙围成一个长方形。如果只描外边界，内部的天井会和屋顶一起被填满。\n\n沿着天井边缘再描一圈，用外轮廓围出的面积减去内轮廓的面积，就得到了这个楼层的平面投影面积。'],
    ['站在哪儿拍的？','从门外看，两侧檐柱离镜头越近，画面里就显得越粗。比较照片与模型前，先把视线高度、地平线和门洞中线对齐。\n\n同一张照片可能对应多种焦距和拍摄距离。换到斜侧面再拍一张，可以帮助判断柱子与墙面的相对进深。']
  ]},
  {id:'stats',name:'统计学随读',pages:[
    ['一组步行时间','五次步行记录分别为 6、7、7、8、22 分钟。把它们从小到大排列，排在中间的观察值是 7 分钟。\n\n五次共用了 50 分钟，平均值为 10 分钟。若最后一次在路上停下拍照，哪一个数更接近日常的步行时间？'],
    ['先看分母','上午有 12 个空座，下午有 8 个空座。上午开放 60 个座位，下午开放 32 个。\n\n上午的空座比例为 20%，下午为 25%。比较不同时段之前，先弄清楚当时有哪些座位开放。'],
    ['把问题说清楚','想知道一周里图书馆什么时候最安静，可以先规定同一间阅览室、同一取样时长和固定的测量位置。\n\n如果每次都只在周五傍晚观察，得到的记录更适合描述周五傍晚。试着写一份覆盖其他时段的观察计划。']
  ]}
]

export function studyDesk(onLeave,pageSound){
  const title=$('bookTitle'),note=$('studyNote'),pause=$('focusPause'),panel=$('study')
  const local=new Map()
  const load=key=>{try{return local.get(key)??localStorage.getItem(key)??''}catch{return local.get(key)??''}}
  function message(text){$('deskMessage').hidden=!text;$('deskMessage').textContent=text}
  function save(key,value){
    local.set(key,value)
    try{localStorage.setItem(key,value)}catch{message('浏览器存储不可用，笔记仅在本次打开期间保留。')}
  }
  let book=books.find(b=>b.id===load('smu:reading'))||books[0],elapsed=0,since=null,generation=0
  const pageKey=()=>`smu:desk:${book.id}`
  let page=parseInt(load(pageKey()),10)||0
  const noteKey=()=>`${pageKey()}:${page}`
  function render(index){
    page=Math.min(book.pages.length-1,Math.max(0,index))
    const [name,text]=book.pages[page]
    $('chapterTitle').textContent=name;$('passage').textContent=text
    $('readingPage').scrollTop=0;note.value=load(noteKey())
    $('pageCounter').value=`${page+1} / ${book.pages.length}`
    $('previousPage').disabled=!page;$('nextPage').disabled=page===book.pages.length-1
    save(pageKey(),String(page))
  }
  function choose(index){
    title.selectedIndex=index;book=books[index];message('')
    if(!book.id.startsWith('file:'))save('smu:reading',book.id)
    render(parseInt(load(pageKey()),10)||0)
  }
  function writing(on){
    note.hidden=!on;$('readingPage').hidden=on;$('noteToggle').setAttribute('aria-pressed',String(on))
    if(on)note.focus()
  }
  books.forEach(b=>title.add(new Option(b.name,b.id)))
  title.value=book.id
  title.onchange=()=>{choose(title.selectedIndex);title.blur();writing(false)}
  $('previousPage').onclick=()=>{pageSound();render(page-1)};$('nextPage').onclick=()=>{pageSound();render(page+1)}
  $('noteToggle').onclick=()=>writing(note.hidden)
  note.oninput=()=>save(noteKey(),note.value)
  $('openText').onclick=()=>$('textFile').click()
  $('textFile').onchange=async e=>{
    const file=e.target.files[0],token=++generation
    e.target.value=''
    if(!file)return
    if(file.size>2*1024*1024||!file.name.toLowerCase().endsWith('.txt'))return message('请选择不超过 2 MB 的 TXT 文件。')
    try{
      const raw=await file.text()
      if(token!==generation||panel.hidden)return
      const text=raw.replace(/\r\n?/g,'\n').trim()
      if(!text||text.includes('\u0000'))return message('讲义没有可阅读的内容，请检查文件编码。')
      const pages=[],name=file.name.slice(0,-4)
      let cursor=0
      while(cursor<text.length){
        let end=Math.min(cursor+520,text.length)
        if(end<text.length){
          const last=Math.max(text.lastIndexOf('\n',end-1),text.lastIndexOf('。',end-1))
          if(last>cursor+240)end=last+1
          if(/[\uD800-\uDBFF]/.test(text[end-1]))end--
        }
        pages.push([name,text.slice(cursor,end)]);cursor=end
      }
      const id=`file:${file.name}:${file.size}:${file.lastModified}`
      let index=books.findIndex(b=>b.id===id)
      if(index<0){index=books.length;books.push({name,id,pages});title.add(new Option(name,id))}
      choose(index);writing(false)
    }catch{message('无法读取这份讲义。')}
  }
  const totalKey='smu:study:ms',pomodoro=$('pomodoro')
  let total=Number(load(totalKey))||0,posted=0,deadline=0,saved=total
  const clock=seconds=>[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  const duration=()=>elapsed+(since===null?0:performance.now()-since)
  function tick(force=false){
    const now=duration(),text=clock(Math.floor(now/1000))
    total+=Math.max(0,now-posted);posted=now
    if(force||total-saved>=10000){save(totalKey,String(Math.floor(total)));saved=total}
    if($('focusTime').textContent!==text)$('focusTime').textContent=text
    const label=`累计 ${Math.floor(total/60000)} 分钟`
    if($('studyTotal').value!==label)$('studyTotal').value=label
    const time=new Date().toTimeString().slice(0,5)
    if($('wallTime').textContent!==time)$('wallTime').textContent=time
    if(deadline&&now>=deadline){deadline=0;message('专注 25 分钟，休息一下吧。');pageSound();running(false)}
    const left=deadline?clock(Math.ceil((deadline-now)/1000)):'25 分钟'
    if(pomodoro.lastElementChild.textContent!==left)pomodoro.lastElementChild.textContent=left
    pomodoro.setAttribute('aria-pressed',String(!!deadline))
  }
  pomodoro.onclick=()=>{deadline=deadline?0:duration()+1500000;message('');running(true)}
  addEventListener('pagehide',()=>{if(!panel.hidden)tick(true)})
  function running(on){
    if(since!==null)elapsed+=performance.now()-since
    since=on?performance.now():null
    pause.replaceChildren(createElement(on?Pause:Play,{'aria-hidden':'true'}))
    pause.title=on?'暂停计时':'继续计时';pause.setAttribute('aria-label',pause.title);tick()
  }
  pause.onclick=()=>running(since===null)
  $('standUp').onclick=onLeave
  function open(seat){
    panel.hidden=false;document.body.classList.add('studying');$('seatNumber').textContent=seat.kind==='desk'?seat.label:seat.id+' 座'
    writing(false);message('');render(page);elapsed=posted=deadline=0;since=null;running(true)
  }
  function close(){
    generation++;running(false);tick(true);document.activeElement?.blur();panel.hidden=true;document.body.classList.remove('studying')
  }
  return {open,close,tick}
}
