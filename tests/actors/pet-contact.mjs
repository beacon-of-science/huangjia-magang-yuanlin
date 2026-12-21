import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {Matrix4,Scene,Vector3} from 'three'
import {prepareAvatar,student} from '../../src/actors/player/people.js'
import {prepareCats,campusCats} from '../../src/actors/animals/campus-cats.js'
import {petContact} from '../../src/actors/animation/pet-contact.js'

globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>PNG.sync.read(Buffer.from(await blob.arrayBuffer()))
await Promise.all([prepareAvatar(),prepareCats()])
const scene=new Scene(),cats=campusCats(scene),hero=student(scene,0xfffbef,0x244357,true)
const model=hero.avatar.model,at=name=>model.getObjectByName(name),palm=at('RPalm')
const look=hero.root.getObjectByName('Portrait').userData,state={pos:hero.root.position,hour:10,speed:0}
const pos=o=>o.getWorldPosition(new Vector3()),pad=()=>palm.localToWorld(new Vector3(0,.075,0))
const actions={pet:3.6,paw:3.2,play:4.2,feed:5.2,call:2.8}
const samples={pet:[.7,1.6,2.5],paw:[1.1,1.6,2.1],play:[.6,1.4,2.6],feed:[.5,.7,.9]}
const worst={pet:0,paw:0,play:0,feed:0},indices=new WeakMap()
let frames=0,checks=0,clock=5,maxWrist=0,maxHold=0

// Compare the rendered skin, not just the wrist and paw joint origins.
function vertices(mesh,pattern){
  if(!indices.has(mesh))indices.set(mesh,new Map())
  const cache=indices.get(mesh),key=pattern.source
  if(!cache.has(key)){
    const ids=[],attr=mesh.geometry.attributes.skinIndex
    for(let i=0;i<attr.count;i++)if(pattern.test(mesh.skeleton.bones[attr.getX(i)].name))ids.push(i)
    cache.set(key,ids)
  }
  return cache.get(key)
}
function contact(cat,action,hand){
  const skin=cat.model.getObjectByName('Mantle'),v=new Vector3()
  const item=action==='play'?'Handle':action==='feed'?'Bowl':null
  let gap=Infinity
  if(item){
    const prop=cat.root.getObjectByName(item)
    const matrix=new Matrix4().copy(prop.matrixWorld).invert().multiply(hand.matrixWorld)
    for(const i of vertices(hand,/^R(Palm|Digit)/)){
      const {x,y,z}=hand.getVertexPosition(i,v).applyMatrix4(matrix)
      const d=item==='Handle'?Math.max(Math.hypot(x,z)-.016,Math.abs(y)-.071):
        Math.max(Math.hypot(x,z)-.111,y-.055,-y)
      gap=Math.min(gap,d)
    }
  }else{
    const points=vertices(skin,action==='pet'?/^Head$/:/^PawFrontR$/)
      .map(i=>skin.getVertexPosition(i,new Vector3()).applyMatrix4(skin.matrixWorld))
    for(const i of vertices(hand,/^R(Palm|Digit)/)){
      hand.getVertexPosition(i,v).applyMatrix4(hand.matrixWorld)
      for(const p of points)if(Math.abs(p.x-v.x)<.03)gap=Math.min(gap,v.distanceToSquared(p))
    }
    gap=Math.sqrt(gap)
  }
  checks++;worst[action]=Math.max(worst[action],Math.abs(gap))
  assert(Math.abs(gap)<.006,`${cat.name} ${action} ${hand.name} contact ${gap} m`)
}

for(const female of [false,true])for(const cat of cats.cats){
  const fps=[30,60,120][cat.id%3],sex=female?'F':'M',long=cat.id%2===1
  const hand=at((long?'Hands':'Arms')+sex),paw=cat.legs.find(l=>l.front&&l.s>0).paw
  look.setGender(female);look.layer=long?2:0;look.bag=cat.id%3?0:4
  hero.root.position.copy(cat.anchor);state.pet=cat;cat.playerStroke=true
  function tick(t){
    cats.update(t,state);petContact(hero,cat,t)
    hero.root.updateMatrixWorld(true);cat.root.updateMatrixWorld(true)
    assert(hero.root.visible&&model.visible&&hand.visible&&at('Face'+sex).visible&&at('Soles'+sex).visible)
    assert(!cat.root.getObjectByName('Pet')?.visible,'Detached hand visible')
    assert.equal(hero.avatar.player.clip,'Crouch')
    assert(Math.abs(hero.root.rotation.y-cat.root.rotation.y-Math.PI/2)<1e-6)
    const offset=hero.root.position.clone().sub(cat.anchor).applyAxisAngle(new Vector3(0,1,0),-cat.root.rotation.y)
    assert(Math.abs(offset.x-.573)<1e-6&&Math.abs(offset.z-.185-.206*cat.root.scale.x)<1e-6)
    assert(pos(at('Pelvis')).y-cat.anchor.y<.45)
    for(const side of ['L','R']){
      const ankle=pos(at(side+'Ankle'))
      assert(Math.abs(ankle.y-cat.anchor.y-.108*model.scale.x)<.001)
    }
    assert(palm.matrixWorld.elements.every(Number.isFinite));frames++
    return pad()
  }
  tick(clock)
  for(const [key,duration] of Object.entries(actions)){
    let last=pad(),high=-Infinity,low=Infinity,swats=0
    const trust=cat.trust
    assert.equal(cats.interact(cat,key,clock),duration)
    assert.equal(cat.trust,Math.min(5,trust+(key==='feed'?2:1)))
    const toy=cat.root.getObjectByName('Teaser'),bowl=cat.root.getObjectByName('Bowl')
    for(let frame=0;frame<=Math.ceil(duration*fps)+1;frame++){
      const u=frame/fps,p=tick(clock+u)
      assert(last.distanceTo(p)*fps<4,`${key} palm discontinuity at ${u}`);last=p
      if(key==='paw'){
        const wrist=pos(palm),forearm=wrist.clone().sub(pos(at('RForearm')))
        const bend=forearm.angleTo(p.clone().sub(wrist))*180/Math.PI
        maxWrist=Math.max(maxWrist,bend)
        if(u>=1.05&&u<=2.19)maxHold=Math.max(maxHold,bend)
        assert(bend<30,`${cat.name} wrist bent ${bend} degrees at ${u}s`)
      }
      if(samples[key]?.some(s=>frame===Math.round(s*fps)))contact(cat,key,hand)
      if(key==='paw'&&u>=1.05&&u<=2.19){
        const normal=palm.localToWorld(new Vector3(-1,0,0)).sub(pos(palm)).normalize()
        assert(normal.y>.94&&p.y<pos(paw).y&&p.distanceTo(pos(paw))<.079,'Paw not supported')
      }
      if(key==='play'&&u>.5&&u<3.65){
        assert(toy.visible&&!bowl.visible)
        const grip=toy.getObjectByName('Handle'),ball=pos(toy.getObjectByName('Ball'))
        assert(p.distanceTo(pos(grip))<.067)
        if(cat.legs.some(l=>l.front&&pos(l.paw).distanceTo(ball)<.094*cat.root.scale.x))swats++
      }
      if(key==='feed'&&u>.46&&u<4.24){
        assert(bowl.visible&&!toy.visible)
        if(u<.55)assert(bowl.position.y>.05)
        if(u>1.34){
          assert.equal(bowl.position.y,0)
          const mouth=bowl.worldToLocal(pos(cat.mouth))
          assert(Math.hypot(mouth.x,mouth.z)<.085&&mouth.y>.05&&mouth.y<.11)
        }
      }
      if(key==='call'&&u>.47&&u<2.2){
        high=Math.max(high,p.y);low=Math.min(low,p.y)
        assert.equal(cat.motion,'Call');assert(cat.body.rotation.y>.3)
      }
    }
    if(key==='play')assert(swats>0,'Paws missed the teaser')
    if(key==='call')assert(high-low>.085,'Missing beckoning gesture')
    assert(!cat.action&&!bowl.visible&&!toy.visible)
    clock+=duration+.25
  }
  let previous=pad()
  for(const key of ['play','feed','paw','call','pet']){
    cats.interact(cat,key,clock)
    for(let i=0;i<fps;i++){
      const p=tick(clock+i/fps)
      assert(p.distanceTo(previous)*fps<4,`${key} interrupted reach jumped`)
      previous=p
    }
    clock++
  }
  cats.cancel(cat);tick(clock)
  for(const key of ['Teaser','Bowl','Pet'])assert(!cat.root.getObjectByName(key).visible)
  cat.playerStroke=false
  for(const key of ['pet','paw']){
    cats.interact(cat,key,clock);cats.update(clock+1.5,state)
    const fallback=cat.root.getObjectByName('Pet')
    assert(fallback.visible)
    if(key==='paw')assert(pos(fallback).distanceTo(pos(paw))<.035)
    cats.cancel(cat);assert(!fallback.visible);clock+=2
  }
}

const bench=cats.cats[4]
state.pet=bench;bench.playerStroke=true;bench.jump=1
bench.anchor.set(bench.home.x+1.02,.5445,bench.home.z)
hero.root.position.copy(bench.anchor);cats.interact(bench,'paw',clock)
for(let i=0;i<100;i++){
  const t=clock+i/60
  cats.update(t,state);petContact(hero,bench,t)
  assert.equal(hero.root.position.y,bench.home.y,'Player followed bench leap into the air')
}
assert(!bench.jump&&!bench.flight&&bench.action==='paw')
hero.root.updateMatrixWorld(true);bench.root.updateMatrixWorld(true)
contact(bench,'paw',at('HandsF'))
assert(maxHold<20,`Wrist bent ${maxHold} degrees holding the paw`)
console.log('Pet contacts passed',{frames,checks,maxWrist,maxHold,worstMm:Object.fromEntries(Object.entries(worst).map(([key,d])=>[key,+(1000*d).toFixed(2)]))})
