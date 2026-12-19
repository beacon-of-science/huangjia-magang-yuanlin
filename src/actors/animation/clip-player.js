import {AnimationMixer,MathUtils} from 'three'

const states={
  'Slow Walk':'Walk','Fast Walk':'FastWalk','Walk Start':'Walk','Walk Stop':'Stop',
  'Run Stop':'Stop','Hard Stop':'Stop','Strafe Left':'Strafe','Strafe Right':'Strafe',
  'Turn Left':'Turn','Turn Right':'Turn','Turn Around L':'Turn','Turn Around R':'Turn',
  'Get Up':'GetUp','Stairs Up':'StairsUp','Stairs Run':'StairsUp','Stairs Down':'StairsDown',Tread:'Swim',
  'Seated Idle':'Sit','Seated Talk':'Sit',Talk:'Interaction'
}

// The distance integrator supplies the gait phase. The mixer must never advance
// independently, even when several renders or a paused LOD share a timestamp.
export function clipPlayer(model,library){
  const mixer=new AnimationMixer(model),actions=new Map(),active=[]
  for(const clip of library){
    if(actions.has(clip.name)||!(clip.duration>0))throw Error('Invalid animation: '+clip.name)
    const action=mixer.clipAction(clip)
    action.paused=true;action.enabled=false;action.play()
    actions.set(clip.name,action)
  }
  let weight=0,state='Idle',clipName=null
  function begin(){
    for(const action of active)action.enabled=false
    active.length=0;weight=0;clipName=null
  }
  function sample(name,w,u){
    if(w<.00001)return
    const action=actions.get(name)
    if(!action)throw Error('Missing animation: '+name)
    action.enabled=true;action.setEffectiveWeight(w)
    action.time=MathUtils.clamp(u,0,.999999)*action.getClip().duration
    active.push(action)
    if(w>weight){weight=w;clipName=name;state=states[name]??name}
  }
  function loop(name,time,w,offset=0){
    const length=actions.get(name).getClip().duration
    sample(name,w,MathUtils.euclideanModulo(time/length+offset,1))
  }
  const idle=(time,w,offset)=>loop('Idle',time,w,offset)
  function drive(action,vehicle){
    begin()
    if(vehicle==='car')state='Drive'
    else if(vehicle||action==='ride'||action==='row')state='Ride'
    else if(action==='sit')state='Sit'
    else if(action==='fall')state='Fall'
    else if(action==='getUp')state='GetUp'
    else if(action==='standUp')state='StandUp'
    else state='Interaction'
  }
  return {mixer,begin,sample,loop,idle,drive,get state(){return state},get clip(){return clipName}}
}

// Bind timing to the identity, not the renderer slot which may be reused by a different NPC.
export function actorTiming(id,style){
  let seed=2166136261
  for(const c of `${id}/${style}`)seed=Math.imul(seed^c.charCodeAt(0),16777619)
  const fraction=(seed>>>0)/4294967296
  return {offset:fraction,breath:.94+(seed&255)*.12/255,blink:3.15+((seed>>>8)&255)*.007,
    cadence:.982+((seed>>>16)&255)*.036/255}
}
