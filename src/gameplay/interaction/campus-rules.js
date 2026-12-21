// Incident timing uses active simulation seconds. Pausing cannot burn a penalty.
export function campusRules(memory,pursuit,notice){
  const incidents=new Map()
  let wanted=!!memory.get('security:wanted'),far=0,ban=memory.get('security:ban')||0
  function expire(t){
    for(const [person,at] of incidents)if(t-at>=90)incidents.delete(person)
  }
  function report(person,t){
    expire(t)
    incidents.set(person,t)
    far=0
    if(wanted)return
    if(incidents.size<3){notice(`校卫提醒 · 已撞飞 ${incidents.size}/3 名同学，请减速。`);return}
    wanted=true;memory.set('security:wanted',true)
    notice('保安正在追赶你！停车接受处理，或拉开距离甩开追捕。')
  }
  function settle(caught){
    pursuit.reset();incidents.clear();wanted=false;far=0
    memory.set('security:wanted',false)
    if(caught){
      ban=30;memory.set('security:ban',ban)
      memory.set('security:caught',(memory.get('security:caught')||0)+1)
    }else notice('已脱离追捕。经过人群时请慢行。')
  }
  function update(t,dt,state){
    expire(t)
    if(ban>0){
      ban=Math.max(0,ban-dt);memory.set('security:ban',Math.ceil(ban))
      if(!ban)notice('禁驾结束，可以使用载具了。')
    }
    if(!wanted)return {label:ban?`暂时禁驾 · ${Math.ceil(ban)} 秒`:''}
    const {caught,distance}=pursuit.update(t,dt,state)
    if(caught){settle(true);return {caught:true,label:'暂时禁驾 · 30 秒'}}
    far=Number.isFinite(distance)&&distance>28?far+dt:0
    if(far>=8){settle(false);return {label:''}}
    const detail=far?`脱离还需 ${Math.ceil(8-far)} 秒`:Number.isFinite(distance)?`相距 ${Math.ceil(distance)} 米`:'正在搜寻'
    return {label:`保安追捕 · ${detail}`}
  }
  return {report,update,get banned(){return Math.ceil(ban)},get wanted(){return wanted}}
}

// P doubles as the camera key. Hold that shortcut briefly until a second letter disambiguates it.
export function secretSequence(photo,summon){
  let prefix='',timer
  function reset(){clearTimeout(timer);prefix=''}
  function press(code){
    const letter=code.startsWith('Key')?code.slice(3).toLowerCase():''
    if(!letter||!'panzer'.startsWith(prefix+letter)){
      const pending=prefix==='p'
      reset()
      if(pending){photo();return true}
      if(letter!=='p')return false
    }
    clearTimeout(timer);prefix+=letter
    if(prefix==='panzer'){reset();summon()}
    else timer=setTimeout(()=>{const pending=prefix==='p';reset();if(pending)photo()},prefix==='p'?500:1300)
    return true
  }
  return {press,reset}
}
