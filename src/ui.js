import { createElement,Layers,MapPin,Map as MapIcon,VolumeX,Volume2,Sun,Sunset,Camera,Pause,Bike,BookOpen,MapPinned,Tags,Plus,Minus,Search,
  Moon,Building2,DoorOpen,LogOut,CloudSun,Cloud,CloudRain,CloudFog,MessageCircle,Ship,ScanEye,
  ArrowUpFromLine,Footprints,X,Check,ChevronLeft,ChevronRight,Flag,Download,Navigation,
  LocateFixed,Play,RotateCcw,Images,Expand,Shrink,Image as ImageIcon,Ruler,Undo2,Trash2,NotebookPen,FolderOpen } from 'lucide'
import { places,photo,viewpoint,fieldViews,fieldView,danceRoom,teachingFloor } from './places.js'
import { maps } from './map.js'
import {guide as mapGuide,guideMatch} from './guide.js'
import originalGuide from './guide-original.jpg'
import { sites } from './places.js'
import { roomNames } from './interior.js'
import {studySeats} from './library.js'
import {linksFrom} from './teaching-access.js'
import {navigator,street} from './routes.js'
import {autumnWings,springWings,chunfengSites,culture,stadium,screenWall,flagBase,shopDoor,wishPoint} from './layout.js'

const icons={Layers,MapPin,Map:MapIcon,VolumeX,Volume2,Sun,Sunset,Camera,Pause,Bike,BookOpen,ArrowUpFromLine,Footprints,MapPinned,Tags,Plus,Minus,Search,
  Moon,Building2,DoorOpen,LogOut,CloudSun,Cloud,CloudRain,CloudFog,MessageCircle,Ship,ScanEye,
  X,Check,ChevronLeft,ChevronRight,Flag,Download,Navigation,LocateFixed,Play,RotateCcw,Images,Expand,Shrink,ImageIcon,Ruler,Undo2,Trash2,NotebookPen,FolderOpen}
const $=s=>document.querySelector(s)
const aliases='學学 樓楼 館馆 圖图 雲云 壇坛 華华 實实 園园 暉晖 語语 風风 軒轩 醫医 復复 運运 動动 場场 門门 診诊 棟栋 區区 書书 總总 務务 網网 絡络 辦办 閱阅 覽览 體体 綜综 會会 議议 廳厅 碼码 頭头 東东 離离 討讨 論论 習习 觀观 臺台 階阶 師师 進进 報报 檔档 驗验 廚厨 計计 機机 數数 電电 一1 二2 三3 四4 五5'
const searchChars=new Map(aliases.split(' ').map(pair=>[pair[0],pair[1]]))
const searchable=text=>Array.from(text.normalize('NFKC').replace(/\s/g,'').toLowerCase(),c=>searchChars.get(c)||c).join('')
function icon(name){return createElement(icons[name],{'aria-hidden':'true'})}
function decorate(){
  document.querySelectorAll('[data-i]').forEach(e=>e.replaceWith(icon(e.dataset.i)))
  document.querySelectorAll('button[title]').forEach(e=>e.setAttribute('aria-label',e.title))
}
function soundscape(){
  let ctx,level,last=0
  function chime(hz=600,len=.16,vol=.09,end=hz){
    if(!ctx||!level.gain.value)return
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
    oscillator.frequency.setValueAtTime(hz,t);oscillator.frequency.exponentialRampToValueAtTime(end,t+len)
    gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.00001,t+len)
    oscillator.connect(gain).connect(level);oscillator.start();oscillator.stop(t+len)
  }
  function toggle(on){
    if(!ctx){
      ctx=new AudioContext();level=ctx.createGain();level.connect(ctx.destination)
      const buf=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate), data=buf.getChannelData(0)
      let n=0
      for(let i=0;i<data.length;i++){n=n*.974+.012*(Math.random()-.5);data[i]=n*(.31+.11*Math.sin(i/data.length*6.28))}
      const wind=ctx.createBufferSource();wind.buffer=buf;wind.loop=true;wind.connect(level);wind.start()
    }
    ctx.resume();level.gain.value=on?1:0;chime(740)
  }
  function step(t,speed,bike){
    if(speed>.6&&t-last>(bike?.25:Math.max(.22,.56-speed*.046))){chime(bike?221:103,.12,bike?.019:.083,43);last=t}
  }
  return {toggle,chime,step}
}

export function interfaceFor(trees,state,api){
  decorate()
  $('#count').textContent=`${state.visited.size} / ${places.length}`
  const {hud,full}=maps(trees,state),dialog=$('#overlay'),modal=$('#modal'),audio=soundscape()
  const guide=navigator()
  function mark(p){
    if(state.aerial)api.aerial()
    if(state.lookout)api.travel(sites[22])
    if(state.inside)api.travel(state.inside.shop?shopDoor:state.inside.site)
    if(state.deck)api.travel(sites[state.deck.start.site])
    if(state.boat)api.sail()
    state.target=state.target===p?null:p
    state.route=guide(state.pos,state.target)
    close()
  }
  const close=()=>dialog.close()
  const imageCredit=p=>`<a class="credits" href="${p.url}" target="_blank" rel="noopener">南方医科大学 · 原图出处 ↗</a>`
  const cmd=(id,i,label,primary=false)=>`<button id="${id}" class="cmd ${primary?'primary':''}">${i?`<i data-i="${i}"></i>`:''}${label}</button>`
  let focused='',lastToast=null,muted=true,oldKey='',clearMap
  function panel(id,i,title,body,back){
    clearMap?.();clearMap=null
    api.clear();state.paused=true;focused=id
    dialog.className=id==='pause'?'compact':''
    modal.innerHTML=`<header class="head">${back?'<button id="back" class="xbtn" title="返回"><i data-i="ChevronLeft"></i></button>':`<i data-i="${i}"></i>`}<h2>${title}</h2><button class="xbtn" id="close" title="关闭"><i data-i="X"></i></button></header>${body}`
    if(back)$('#back').onclick=back
    $('#close').onclick=close;decorate()
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
  }
  dialog.addEventListener('close',()=>{clearMap?.();clearMap=null;state.paused=false;focused='';modal.replaceChildren();api.clear()})
  dialog.onclick=e=>{if(e.target===dialog)close()}
  function journal(){
    const origin=state.inside?.site||state.pos
    const items=places.map(p=>`<button class="item" data-place="${p.id}"><img src="${photo(p.photos[0]).src}" alt="${p.name}实景"><span><i data-i="${state.visited.has(p.id)?'Check':'MapPin'}"></i>${p.name}<small>${Math.round(Math.hypot(origin.x-p.x,origin.z-p.z))} m</small></span></button>`).join('')
    panel('journal','BookOpen',`探索足迹　${state.visited.size} / ${places.length}`,`<section class="list">${items}</section>`)
    modal.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>detail(places[Number(b.dataset.place)],journal))
  }
  function detail(p,back=journal,index=0){
    const key=p.photos[index],shot=photo(key),len=p.photos.length
    const lecture=key==='lecture',corridor=key==='springPassage'
    const target=lecture?sites[17]:corridor?sites[5]:p
    const text=lecture?'卫生管理学院的课堂实拍。模型按照片布置投影幕、绿板和阶梯座位。':corridor?'学生处拍摄的教学走廊。楼栋和拍摄楼层待核实。':p.description
    panel('place','Images',lecture||corridor?shot.title:p.name,`
      <img class="real" src="${shot.src}" alt="${shot.title}">
      <div class="row"><p>${text}</p>${len>1?`<button id="prev" title="上一张" class="xbtn"><i data-i="ChevronLeft"></i></button>${index+1} / ${len}<button id="next" title="下一张" class="xbtn"><i data-i="ChevronRight"></i></button>`:''}</div>
      <div class="foot">${imageCredit(shot)}${cmd('compare','Images','实景参照')}${cmd('pin','Flag',state.target===target?'取消标记':'标记目的地')}${cmd('travel','Navigation','快速前往',true)}</div>`,back)
    function go(compare){
      if(lecture)api.enter(sites[17],'4102 教室',1)
      else if(corridor)api.crossGallery(linksFrom(5).find(g=>g.exits.some(e=>e.site===33)),sites[5])
      else api.travel(compare?viewpoint(p):p)
      if(compare)state.vista={x:state.pos.x,z:state.pos.z,landmark:p,index,expanded:true}
      close()
    }
    $('#compare').onclick=()=>go(true)
    if(len>1){$('#prev').onclick=()=>detail(p,back,(index-1+len)%len);$('#next').onclick=()=>detail(p,back,(index+1)%len)}
    $('#pin').onclick=()=>mark(target)
    $('#travel').onclick=()=>go(false)
  }
  function campus(){
    panel('map','Map','校园地图',`<div class="mapWork"><div id="bigmap"></div><div class="guideRail"><label class="search"><i data-i="Search"></i><input id="guideSearch" type="search" placeholder="编号、建筑或园林" aria-label="搜索校图地标"></label><div id="guideList"></div><p id="guideEmpty" hidden>没有相符的地标</p></div></div><div class="foot">${cmd('original','ImageIcon','校方原图')}${cmd('sites','Building2','建筑')}${cmd('book','BookOpen','探索足迹',true)}</div>`)
    $('#sites').onclick=buildings
    clearMap=full($('#bigmap'),goToGuide,mark);decorate()
    $('#original').onclick=()=>reference(campus)
    $('#book').onclick=journal
  }
  function goToGuide(p){api.travel(p);cameraLabel();close()}
  function reference(back,key='map'){
    const source=photo(key),other=key==='map'?'teaching':'map'
    const school=key==='map'
    panel('atlas','Map',source.title,`<div class="zoom"><div class="atlasPaper"><img id="atlas" alt="${source.title}" src="${school?originalGuide:source.src}"></div></div><div class="foot">${imageCredit(source)}${school?cmd('mapGuide','MapPinned','地标目录'):''}${cmd('otherPlan','Map',photo(other).title)}</div>`,back)
    $('#otherPlan').onclick=()=>reference(back,other)
    if(school){
      $('#mapGuide').onclick=campus
      for(const p of mapGuide){
        const target=document.createElement('button')
        target.className='atlasPin';target.title=`${p.code} ${p.name}`;target.dataset.key=p.key
        target.style.left=`${p.u/2048*100}%`;target.style.top=`${p.v/1533*100}%`
        target.onclick=()=>goToGuide(p);$('.atlasPaper').append(target)
      }
      decorate()
    }
    $('#atlas').onclick=e=>{
      const image=e.currentTarget,box=image.closest('.zoom')
      const x=e.offsetX/image.width,y=e.offsetY/image.height
      image.classList.toggle('large');box.scrollTo(x*image.width-box.clientWidth/2,y*image.height-box.clientHeight/2)
    }
  }
  function pause(){
    panel('pause','Pause','漫游暂停',cmd('resume','Play','继续漫游',true)+cmd('atlasBtn','Map','校园地图')+cmd('home','RotateCcw','返回北门')+(document.fullscreenEnabled?cmd('full',document.fullscreenElement?'Shrink':'Expand',document.fullscreenElement?'退出全屏':'全屏'):''))
    $('#resume').onclick=close;$('#home').onclick=()=>{api.travel();close()};$('#atlasBtn').onclick=campus
    if($('#full'))$('#full').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();close()}
  }
  function capture(){
    const src=api.photo();audio.chime(1190,.092,.13,220)
    panel('capture','Camera',$('#place').textContent,`<img class="capture" src="${src}" alt="校园留影"><div class="foot">${cmd('save','Download','下载照片',true)}</div>`)
    $('#save').onclick=()=>{const link=document.createElement('a');link.download=`南医-${$('#place').textContent}-${Date.now()}.jpg`;link.href=src;link.click()}
  }
  function buildings(){
    const categories=[['校园地标',[0,1,35,22,36,6,44]],['教学区',[2,5,16,17,18,33,3,4,19,20,21,34,23,40,39]],['生活与运动',[14,41,24,25,7,37,38,10,42]],['学生宿舍',[8,9,11,12,13,15,26,27,28,29,30,31,32,43]]]
    const groups=categories.map(([title,ids],n)=>`<section class="district"><h3>${title}</h3><div class="grid">${ids.map(i=>cmd('site'+i,'Building2',sites[i].name)).join('')}${n===0?cmd('dock','Ship','景湖码头',true):''}</div></section>`)
    const views=Object.entries(fieldViews).map(([id,[name]])=>cmd('field-'+id,'MapPin',name)).join('')
    panel('directory','Building2','校园建筑',`<label class="search"><i data-i="Search"></i><input id="findSite" aria-label="搜索建筑或房间" placeholder="建筑、部门或房间" type="search"></label><section class="district"><h3>户外取景</h3><div class="stops">${views}</div></section>${groups.join('')}<p id="noSites" hidden>找不到相符的建筑</p>`,campus)
    for(const id of Object.keys(fieldViews))$('#field-'+id).onclick=()=>{api.travel(fieldView(id));cameraLabel();close()}
    $('#noSites').insertAdjacentHTML('beforebegin',`<section class="district" id="officialStops"><h3>校图编号</h3><div class="stops">${mapGuide.map(p=>cmd('poi'+p.key,'MapPin',p.code+' '+p.name)).join('')}</div></section>`)
    for(const p of mapGuide)$('#poi'+p.key).onclick=()=>goToGuide(p)
    const teachingGroup=$('#site3').closest('.district')
    teachingGroup.insertAdjacentHTML('beforeend',`<div class="stops">${cmd('danceHall','DoorOpen','秋实堂一楼舞房')}</div>`);decorate()
    $('#danceHall').onclick=()=>{api.enter(sites[3],danceRoom,1);close()}
    $('#findSite').oninput=event=>{
      const term=searchable(event.target.value)
      for(const p of mapGuide)$('#poi'+p.key).hidden=!guideMatch(p,event.target.value)&&!searchable(p.name+' '+p.aliases).includes(term)
      $('#danceHall').hidden=!searchable('秋实堂一楼舞房 舞蹈室 形体室 排练室').includes(term)
      for(const [id,[name,,,,aliases]] of Object.entries(fieldViews))$('#field-'+id).hidden=!searchable(name+' '+aliases).includes(term)
      for(const site of sites){
        const options=[site.name,...(site.rooms||['宿舍','学生公寓',...roomNames(site,1)])]
        if(site.id===0)options.push('新政楼','行政办公楼')
        if(site.id===1)options.push('顺德馆','顺德分馆','学习','自习','自修')
        if(site.id===6)options.push('学术会议中心','培训中心')
        if(site.id===8)options.push('博雅书院')
        if(site.id===11)options.push('春零园','尚进书院','春霖园东门')
        if(site.id===12)options.push('知行书院')
        if(site.id===14)options.push('第一食堂','一饭','陶然轩南门')
        if(site.id===41)options.push('二饭','二食堂')
        if(site.id===3)options.push('机房','电脑房','电脑室','電腦房','電腦室')
        if(site.id===20)options.push('解剖实验室','解剖教室','局部解剖','系统解剖','揭破实验')
        if(chunfengSites.includes(site.id))options.push('德风书院','春风原',site.id===9?'春风园北座':site.name)
        if(site.id===25)options.push('医务室','门诊部')
        if(site.id===23)options.push('康复医学院','康复教学综合楼')
        if(site.id===24)options.push('711','7-11','便利店','红阿姨','紅阿姨')
        if(site.id===40)options.push('生物医学工程学院','医工学院','醫工樓')
        $('#site'+site.id).hidden=!options.some(text=>searchable(text).includes(term))
      }
      $('#dock').hidden=!searchable('景湖码头划船').includes(term)
      for(const group of modal.querySelectorAll('.district'))group.hidden=!group.querySelector('button:not([hidden])')
      $('#noSites').hidden=!!modal.querySelector('.district:not([hidden])')
    }
    for(const s of sites)$('#site'+s.id).onclick=()=>rooms(s,1)
    $('#dock').onclick=()=>{api.travel(places[4]);close()}
  }
  function rooms(site,floor,selected=0){
    const dorm=site.type==='dorm',names=roomNames(site,floor)
    const levels=dorm?`<div class="row floors">${Array.from({length:site.block.levels},(_,n)=>cmd('floor'+(n+1),'',`${n+1} 楼`,n+1===floor)).join('')}</div>`:''
    panel('directory','Building2',site.name,`<p class="note">${site.inferred?'楼名与位置配对待核实 · ':''}${dorm?'四人宿舍 · 房号与格局为游戏设置':'室内与部门位置为游戏设置'}</p>${levels}<div class="grid">${names.map((name,i)=>cmd('room'+i,'DoorOpen',name)).join('')}</div><div class="foot">${dorm?cmd('dormPic','Images','宿舍实景'):''}${cmd('front','MapPin','楼前')}${cmd('lobby','Building2','进入大堂',true)}</div>`,buildings)
    names.forEach((room,i)=>$('#room'+i).onclick=()=>{api.enter(site,room,floor);close()})
    $('#front').insertAdjacentHTML('beforebegin',cmd('routeTo','Flag',state.target===site?'取消标记':'步行路线'));decorate()
    const wings=autumnWings.includes(site.id)?autumnWings:springWings.includes(site.id)?springWings:null
    if(wings){
      const floors=[...new Set([1,...names.map(teachingFloor).filter(Boolean),...(linksFrom(site.id).length?[2]:[])])].sort((a,b)=>a-b)
      const blockButtons=wings.map((id,i)=>cmd('teachingWing'+id,'',`${i+1} 栋`,id===site.id)).join('')
      const floorButtons=[0,...floors].map(n=>cmd('teachingFloor'+n,'',n?`${n} 楼`:'全部',selected===n)).join('')
      $('.note').textContent=wings===springWings?'春华堂 · 门牌参考校方资料，走廊与桌椅布局为模拟设置。':'秋实堂 · 舞房设在一楼，具体栋号待核实。'
      $('.note').insertAdjacentHTML('afterend',`<div class="row floors">${blockButtons}</div><div class="row floors">${floorButtons}</div>`)
      for(const id of wings)$('#teachingWing'+id).onclick=()=>rooms(sites[id],1)
      for(const n of [0,...floors])$('#teachingFloor'+n).onclick=()=>rooms(site,n||floor,n)
      for(const [i,name] of names.entries()){
        const level=teachingFloor(name)
        $('#room'+i).hidden=!!selected&&level!==selected
        if(!level)$('#room'+i).append(' · 楼层待核')
      }
      if(wings===autumnWings&&selected<=1){
        $('.grid').insertAdjacentHTML('beforeend',cmd('danceHall','DoorOpen','秋实堂一楼舞房'))
        $('#danceHall').onclick=()=>{api.enter(site,danceRoom,1);close()}
      }
      $('#routeTo').insertAdjacentHTML('beforebegin',cmd('teachingPhoto','Images','楼群实景'));decorate()
      const classroom=site.id===17&&state.inside?.room==='4102 教室'
      if(classroom)$('#teachingPhoto').lastChild.textContent='4102 实景'
      $('#teachingPhoto').onclick=()=>detail(places[wings===springWings?7:8],()=>rooms(site,floor,selected),classroom?2:0)
    }
    if(!selected||selected===2)for(const gallery of linksFrom(site.id)){
      const to=gallery.exits.filter(e=>e.site!==site.id).map(e=>sites[e.site].name.slice(3)).join('、')
      const id='link'+gallery.id
      $('#routeTo').insertAdjacentHTML('beforebegin',cmd(id,'Footprints','二层连廊 · '+to));decorate()
      $('#'+id).onclick=()=>{api.crossGallery(gallery,site);close()}
    }
    if(chunfengSites.includes(site.id)){
      $('.note').textContent='德风书院 · 座别按地图方位暂称，楼号、房号和室内配置为游戏设置。'
      $('.note').insertAdjacentHTML('afterend',`<div class="row floors">${chunfengSites.map((id,j)=>cmd('wing'+id,'',['北座','中座','南座'][j],site.id===id)).join('')}${cmd('outside','Images','入口实景')}</div>`)
      for(const id of chunfengSites)$('#wing'+id).onclick=()=>rooms(sites[id],Math.min(floor,sites[id].block.levels))
      $('#outside').onclick=()=>detail(places[10],()=>rooms(site,floor))
      decorate()
    }
    if(site.id===24||site.id===11){
      $('#routeTo').insertAdjacentHTML('beforebegin',cmd('routeShop','Navigation','到便利店'));decorate()
      $('#routeShop').onclick=()=>mark(shopDoor)
    }
    if(site.type==='library'){
      $('.note').textContent='顺德校区图书馆 · 游戏座号与学习空间布局为模拟设置'
      $('#routeTo').insertAdjacentHTML('beforebegin',cmd('libraryPhoto','Images','图书馆实景')+cmd('selectSeat','BookOpen','自助选座',true));decorate()
      $('#selectSeat').onclick=()=>selectSeat(site,state.inside?.site===site&&state.inside?.seats.length?state.inside.room:'自习室')
      $('#libraryPhoto').onclick=()=>detail(places[3],()=>rooms(site,floor))
    }
    if(autumnWings.includes(site.id)){
      $('#routeTo').insertAdjacentHTML('beforebegin',cmd('wingPlan','Map','教室分布图'));decorate()
      $('#wingPlan').onclick=()=>reference(()=>rooms(site,floor,selected),'teaching')
    }
    $('#routeTo').onclick=()=>mark(site)
    $('#front').onclick=()=>{api.travel(site);close()}
    $('#lobby').onclick=()=>{api.enter(site,'',floor);close()}
    if(dorm){
      for(let i=1;i<=site.block.levels;i++)$('#floor'+i).onclick=()=>rooms(site,i)
      $('#dormPic').onclick=()=>{
        const src=photo('dorm')
        panel('dormPic','Images','学生处 · 宿舍实景',`<div class="pair"><img src="${src.src}" alt="学生宿舍"><img src="${photo('dorm2').src}" alt="宿舍内景"></div><div class="foot">${imageCredit(src)}</div>`,()=>rooms(site,floor))
      }
    }
  }
  function selectSeat(site,room){
    const areas=site.rooms.flatMap(name=>name==='研讨室'?Array.from({length:7},(_,i)=>`研讨室 ${i+1}`):studySeats(name).length?[name]:[])
    if(!areas.includes(room))room=areas[0]
    const seats=studySeats(room)
    panel('directory','BookOpen','自助选座',`<div class="seat-area"><select id="readingArea" aria-label="学习区域">${areas.map(a=>`<option ${a===room?'selected':''}>${a}</option>`).join('')}</select><span>游戏座位 · ${seats.length} 席</span></div><section id="seats" class="${seats.length===4?'small':''}">${seats.map(s=>cmd('seat-'+s.id,'',s.id)).join('')}</section>`,()=>rooms(site,1))
    $('#readingArea').onchange=e=>selectSeat(site,e.target.value)
    for(const s of seats)$('#seat-'+s.id).onclick=()=>{api.takeSeat(site,room,s.id);close()}
  }
  function directory(){if(state.inside)rooms(state.inside.site,state.inside.floor);else if(state.lookout)rooms(sites[22],1);else buildings()}
  function auntie(){
    const greeting=state.weather===2?'外面下雨了，先在店里歇会儿吧。':state.hour<10?'早呀！第一节课前，记得吃点热乎的。':state.hour>=18?'这么晚还去自习啊？记得早点回去休息。':'从春霖园过来的吧？饭团刚热好，豆浆也还有。'
    panel('talk','MessageCircle','红阿姨',`<p class="speech" id="reply"></p><div class="grid">${cmd('breakfast','Sun','来份饭团和豆浆')}${cmd('askTree','MapPin','许愿树在哪儿？')}${cmd('askStudy','BookOpen','去图书馆自习')}${cmd('bye','Check','谢谢阿姨')}</div>`)
    dialog.className='compact';$('#reply').textContent=greeting
    $('#breakfast').onclick=()=>{
      $('#reply').textContent='拿好啦，小心烫。别光顾着赶路，慢慢吃。'
      $('#breakfast').textContent='已拿到早餐';$('#breakfast').disabled=true;audio.chime(712)
    }
    $('#askTree').onclick=()=>{
      $('#reply').textContent='去校图上 16 号湿地公园，沿倚云居那边的小路上坡。看见树枝上挂着小红牌的那棵，就是许愿树啦。'
      $('#askTree').textContent='带我到上山的路口';$('#askTree').onclick=()=>{api.travel(fieldView('wish'));close()}
      $('#bye').textContent='标记步行路线';$('#bye').onclick=()=>mark(wishPoint)
    }
    $('#askStudy').onclick=()=>mark(sites[1]);$('#bye').onclick=close
  }
  function wish(){
    panel('wish','Tags','树下的许愿牌',`<form id="wishForm"><textarea id="wishText" maxlength="40" rows="3" aria-label="心愿" placeholder="写下心愿"></textarea><div class="row"><p id="wishInfo">仅保存在本机</p><output id="wishCount"></output></div><div class="foot">${state.wish?'<button id="unhang" type="button" class="cmd" title="取下许愿牌"><i data-i="Trash2"></i>取下</button>':''}<button id="hang" type="submit" class="cmd primary"><i data-i="Check"></i>挂上许愿牌</button></div></form>`)
    dialog.className='compact'
    const text=$('#wishText');text.value=state.wish
    text.oninput=()=>{$('#wishCount').value=`${text.value.length} / 40`;$('#hang').disabled=!text.value.trim()}
    text.oninput()
    const finish=value=>{
      const saved=api.hangWish(value);audio.chime(875)
      if(saved)close();else $('#wishInfo').textContent='浏览器未开放存储，仅在本次漫游有效。'
    }
    $('#wishForm').onsubmit=e=>{e.preventDefault();if(text.value.trim())finish(text.value.trim())}
    if($('#unhang'))$('#unhang').onclick=()=>finish('')
  }
  const outdoors=[['迎新志愿者','我刚从行政楼回来。要一起去学生办吗？',1],['摄影社同学','我想去桥顶拍一张塔影。',5],['图书馆助理','今天的还书车已经回到图书馆了。',3],['校园向导','我最常在紫荆坛和朋友碰头。',2],['课代表','春华堂的同学已经下课了。',7],['划艇社同学','木栈道旁就是码头，船还系在那里。',4],['校史志愿者','沿着虹桥向西就是凌云塔。',6],['篮球队员','我们待会在综合馆练球。',9],['实验课助教','我要回秋实堂整理今天的课堂笔记。',8]]
  outdoors.push(['书院同学','我刚从宿舍骑过来，待会到图书馆借本书。',3],['美术社同学','我们在湖边画塔影。黄昏的水面会变成金色。',4])
  function talk(i){
    const h=state.inside
    const lines={office:['值班老师','今天想去哪个部门办事？'],library:['图书管理员','想找一个安静的位置吗？可以去自习室看看。'],dorm:h?.room?['室友','我挑了靠阳台的床。书桌旁边还有位置放你的书。']:['书院助理','你要找哪个房间？我这里有楼层名录。'],food:['食堂师傅','烧味刚出炉，还有新煲的糖水。'],gym:['校队队长','下课后我们在球场集合。'],tower:['讲解员','楼上的展览有景湖和校园航拍。'],lab:['实验课老师','今天的研讨在楼里举行。']}
    if(h?.site.type==='dorm'&&h.room&&!h.room.includes('宿舍'))lines.dorm=['书院同学','一楼有几间共用的活动室，楼上是寝室。']
    lines.clinic=['前台工作人员','候诊区在大厅旁边。']
    lines.shop=['店员','文具和课本在两边的架子上。']
    lines.rotunda=['展廊志愿者','圆厅里有一圈校园照片，从门口沿着柱子走一圈就能看到。']
    lines.staff=['值班老师','这里是教工公寓，前面是公共休息区。']
    const [name,words,dest]=i<0?lines[h.site.type]||['同班同学','我来找自习的位置，一起看看教室吧。']:outdoors[i]
    panel('talk','MessageCircle',name,`<p class="speech">${words}</p><div class="foot">${cmd('bye','Check','再见')}${cmd('showDir',i<0?'Building2':'Flag',i<0?'楼层与房间':'标记'+places[dest].name,true)}</div>`)
    dialog.className='compact';$('#bye').onclick=close;$('#showDir').onclick=()=>{if(i<0)directory();else{state.target=places[dest];close()}}
  }
  const skies=[['晴天','Sun'],['多云','Cloud'],['阵雨','CloudRain'],['薄雾','CloudFog']]
  const ref=$('#referencePhoto')
  let currentView=null
  $('#photoToggle').onclick=()=>ref.classList.toggle('expanded')
  $('#photoClose').onclick=()=>{ref.hidden=true}
  $('#photoLarge').onclick=()=>{if(currentView)detail(currentView.landmark,journal,currentView.index||0)}
  function updateReference(pos){
    if(state.vista&&Math.hypot(pos.x-state.vista.x,pos.z-state.vista.z)>24)state.vista=null
    if(currentView===state.vista)return
    currentView=state.vista;ref.hidden=!currentView
    if(!currentView)return
    const p=currentView.landmark,shot=photo(p.photos[currentView.index||0])
    ref.classList.toggle('expanded',!!currentView.expanded)
    $('#photoToggle span').textContent=p.photos[currentView.index]==='lecture'?'4102 实景':`${p.name}实景`
    $('#photoLarge img').src=shot.src;$('#photoLarge img').alt=shot.title
  }
  function cameraLabel(){
    const button=$('#view')
    button.title=state.first?'第三人称':state.bike&&!state.sideView?'单车侧视':'第一人称'
    button.setAttribute('aria-label',button.title)
    button.classList.toggle('active',state.first||state.sideView)
  }
  const actions={
    aerial:api.aerial,reference:()=>reference(),
    view(){
      if(state.bike&&!state.first&&!state.sideView)state.sideView=true
      else{state.first=!state.first;state.sideView=false}
      cameraLabel()
    },
    directory,leave:api.leave,interact(){state.near?.act()},
    weather(){
      panel('weather','CloudSun','校园天气',`<div class="grid">${skies.map(([label,i],n)=>cmd('sky'+n,i,label,state.weather===n)).join('')}</div>`)
      skies.forEach(([,i],n)=>$('#sky'+n).onclick=()=>{state.weather=n;$('#weather').replaceChildren(icon(n?i:'CloudSun'));close()})
    },
    map:campus,journal,pause,snap:capture,jump:api.jump,
    sound(){
      muted=!muted;audio.toggle(!muted);$('#sound').replaceChildren(icon(muted?'VolumeX':'Volume2'))
      $('#sound').title=muted?'打开音效':'关闭音效';decorate()
    },
    time(){
      const h=state.hour;state.hour=h<6||h>=19?10.5:h>=17?21:17.75
    },
    bike(){
      if(state.boat||state.inside||state.lookout||state.deck)return
      state.bike=!state.bike;state.sideView=false;cameraLabel()
      $('#bike').classList.toggle('active',state.bike);$('#bike').title=state.bike?'下车':'骑单车'
      $('#run').title=state.bike?'切换加速':'切换奔跑';decorate();audio.chime(860)
    },
    run(){state.run=!state.run;$('#run').classList.toggle('active',state.run)}
  }
  for(const [id,fn] of Object.entries(actions))$('#'+id).onclick=()=>{fn();document.activeElement?.blur()}
  function shortcut(key){
    if(dialog.open){if(key===focused)close();return}
    actions[key]?.()
  }
  function visit(p){
    const toast=$('#toast');audio.chime(659,.51);setTimeout(()=>audio.chime(987,.6),125)
    toast.innerHTML=`<i data-i="Check"></i>${state.visited.size===places.length?'校景已集齐':`已到访 · ${p.name}`}<i data-i="ChevronRight"></i>`;decorate()
    toast.onclick=()=>detail(p);toast.hidden=false;clearTimeout(lastToast);lastToast=setTimeout(()=>toast.hidden=true,3100)
  }
  $('#marker').onclick=()=>{
    if(!state.target)return
    if(state.target===shopDoor||state.target===wishPoint||state.target.guide){
      const p=state.target
      panel('target','Navigation',p.name,`<div class="foot">${cmd('unpin','Flag','取消标记')}${cmd('jumpStop','MapPin','快速前往',true)}</div>`)
      $('#unpin').onclick=()=>mark(p);$('#jumpStop').onclick=()=>{api.travel(p);close()};return
    }
    if(sites.includes(state.target))rooms(state.target,1)
    else detail(state.target,campus)
  }
  function update(t,speed){
    const {pos,yaw,target,visited}=state
    updateReference(pos)
    const {inside,near,boat,hour}=state
    if(!state.bike&&$('#bike').classList.contains('active')){
      state.sideView=false;cameraLabel();$('#bike').title='骑单车';$('#run').title='切换奔跑';decorate()
    }
    const timeText=[Math.floor(hour),Math.floor(hour*60)%60].map(n=>String(n).padStart(2,'0')).join(':')
    if($('#time b').textContent!==timeText){$('#time b').textContent=timeText;$('#time svg').replaceWith(icon(hour<6||hour>=19?'Moon':hour>=17?'Sunset':'Sun'))}
    $('#leave').hidden=!inside&&!state.deck;$('#bike').hidden=!!inside||boat||!!state.deck;$('#jump').hidden=boat||!!state.deck;$('#bike').classList.toggle('active',state.bike)
    document.body.classList.toggle('lookout',state.lookout)
    const action=$('#interact');action.hidden=!near
    if(near&&action.dataset.label!==near.label){
      const glyph=near.seat||near.label==='自助选座'?'BookOpen':/交谈|阿姨/.test(near.label)?'MessageCircle':near.label.includes('许愿')?'Tags':near.label.includes('船')||boat?'Ship':'DoorOpen'
      action.dataset.label=near.label;action.replaceChildren(icon(glyph),near.label)
    }
    if(inside||boat||near)$('#toast').hidden=true
    document.body.classList.toggle('indoor',!!inside)
    document.body.classList.toggle('onDeck',!!state.deck)
    if(state.lookout){
      $('#place').textContent='凌云塔 · 观景台';$('#marker').hidden=true;hud();return
    }
    if(inside){
      $('#place').textContent=inside.room===danceRoom?'秋实堂 · 一楼舞房':inside.site.name+' · '+(inside.room||`${inside.floor} 楼大堂`)
      $('#marker').hidden=true;audio.step(t,speed,false);return
    }
    let nearest,dist=Infinity
    for(const p of places){
      const d=Math.hypot(p.x-pos.x,p.z-pos.z)
      if(d<dist){dist=d;nearest=p}
      if(d<6){
        if(state.target===p)state.target=null
        if(!visited.has(p.id)){
          visited.add(p.id);visit(p)
          try{localStorage.setItem('smu:places',JSON.stringify([...visited]))}catch{}
        }
      }
    }
    if(near)$('#toast').hidden=true
    const district=pos.x>310?'生活与运动区':pos.x< -240?'东区':pos.z< -630?'湿地公园':Math.abs(pos.x)<35?'中轴线':'校园步道'
    const garden=mapGuide.find(p=>p.category==='园林'&&Math.hypot(pos.x-p.x,pos.z-p.z)<13)
    if(state.field&&Math.hypot(pos.x-state.field.x,pos.z-state.field.z)>9)state.field=null
    const area=Math.hypot(pos.x-wishPoint.x,pos.z-wishPoint.z)<16?'许愿树':Math.hypot(pos.x-shopDoor.x,pos.z-shopDoor.z)<13?'如意坊 · 7-Eleven':Math.hypot(pos.x-culture[0],pos.z-culture[1])<24?'文化广场':Math.hypot(pos.x-screenWall.x,pos.z-screenWall.z)<13?'照壁':
      Math.hypot(pos.x-flagBase.x,pos.z-flagBase.z)<22?'升旗广场':Math.hypot(pos.x-stadium.x,Math.max(0,Math.abs(pos.z-stadium.z)-stadium.halfStraight))<56?'田径场':''
    const name=state.deck?.gallery.name||state.vista?.landmark.name||state.field?.name||area||garden?.name||(boat?'景湖 · 划船':dist<12?nearest.name:near?.label.startsWith('进入')?near.label.slice(2):dist<46?nearest.name:street(pos.x,pos.z)||district)
    if($('#place').textContent!==name)$('#place').textContent=name
    const counter=`${visited.size} / ${places.length}`
    if($('#count').textContent!==counter)$('#count').textContent=counter
    if(target&&(sites.includes(target)||target===wishPoint||target===shopDoor||target.guide)&&Math.hypot(pos.x-target.x,pos.z-target.z)<4)state.target=null
    state.route=guide(pos,state.target)
    const marker=$('#marker');marker.hidden=!state.target
    if(state.target){
      const [x,z]=state.route?.next||[target.x,target.z]
      const dx=x-pos.x,dz=z-pos.z,a=Math.atan2(dx,-dz)-yaw
      const length=state.route?.remaining??Math.hypot(dx,dz)
      const angle=Math.atan2(Math.sin(a),Math.cos(a)),key=`${target.name} · ${state.route?'':'直线 '}${Math.ceil(length)} m`
      if(key!==oldKey){marker.replaceChildren(icon('Navigation'),key);oldKey=key}
      marker.firstChild.style.transform=`rotate(${angle-pi/4}rad)`
      const offset=Math.max(0,innerWidth/2-marker.offsetWidth/2-12)
      marker.style.left=`${innerWidth/2+Math.max(-offset,Math.min(offset,angle*innerWidth*.23))}px`
    }
    audio.step(t,speed,state.bike);hud()
  }
  return {shortcut,update,talk,directory,selectSeat,wish,auntie,campus}
}
const pi=Math.PI
