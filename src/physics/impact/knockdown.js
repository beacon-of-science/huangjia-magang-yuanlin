import {npcFlight} from './npc-flight.js'

// Player, volunteers and route walkers use the same impulse and joint solver
// as pooled residents. The regular animation pass supplies the recovery pose.
export function knockdown(person,world,direction,force,side=1,hit={}){
  const {root}=person
  const reaction=npcFlight(root,world,{...hit,normal:direction,impactSpeed:force,side})
  if(!reaction)return {duration:0,update:()=>true,parts:[],peak:0,travel:0}
  reaction.capture(person.avatar?.model||root.getObjectByName('CampusAvatar'))
  let phase=0
  function update(t,dt){
    const done=reaction.update(dt)
    const speed=reaction.stage==='stumble'?1.03:0
    phase+=dt*6
    person.animate(t,phase,speed,false,0,false,false,false,null,{forward:-1,ik:false})
    if(!person.avatar)person.detail?.(t,2)
    const model=person.avatar?.model||root.getObjectByName('CampusAvatar')
    if(model){
      reaction.apply(model)
      model.userData.correctClothing?.()
      for(const sex of ['M','F']){
        const face=model.getObjectByName('Face'+sex)
        if(face?.visible)face.morphTargetInfluences[face.morphTargetDictionary.Startle]=Math.max(0,1-reaction.elapsed/.68)
      }
    }
    return done
  }
  return {duration:reaction.duration,stage:reaction.stage,update,parts:reaction.parts,
    impactClip:reaction.impactClip,get recoveryClip(){return reaction.recoveryClip},
    get peak(){return reaction.peak},get air(){return reaction.air},get travel(){return reaction.travel},get faceUp(){return reaction.faceUp}}
}
