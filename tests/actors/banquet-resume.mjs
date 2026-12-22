import assert from 'node:assert/strict'
import {appointments} from '../../src/narrative/events/banquet-rules.js'
import {stops} from '../../src/narrative/characters/named-profiles.js'
import {run} from './named-probe.mjs'

await run(async({page,tick,shot})=>{
  const actor=id=>page.evaluate(id=>{
    const p=ng.named.people.find(p=>p.id===id)
    return {uuid:p.root.uuid,visible:p.root.visible,placed:p.placed,stop:p.stop?.label??null,
      position:p.root.position.toArray(),attached:!!p.root.parent}
  },id)
  const exit=async()=>{
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!ng.state.paused)
    await tick()
  }
  async function attend(index,hour,mobile=false){
    await page.evaluate(({site,room,floor,x,z,hour})=>{
      const {state,enter,sites,go}=ng
      Object.assign(state,{hour,timeScale:0,weather:0,rain:0,crowdDensity:1,quiet:false})
      state.memory.set('returned');state.memory.set('clubBasketWins',1)
      enter(sites[site],room,floor);go(x,z)
    },{...appointments[index],hour})
    await tick()
    await page.waitForFunction(()=>ng.state.near?.label.includes('饭局'))
    const before=await actor('tan-sui')
    if(mobile)await page.tap('#interact')
    else await page.keyboard.press('e')
    await page.click('#bq-start'+index)
    await page.waitForSelector('[data-guest=s]')
    const time=await page.evaluate(()=>ng.time)
    await tick()
    assert(await page.evaluate(time=>{
      const dialog=document.querySelector('#overlay'),backdrop=getComputedStyle(dialog,'::backdrop')
      return dialog.matches(':modal')&&ng.state.paused&&ng.time===time&&backdrop.backgroundColor.startsWith('rgb(')
    },time))
    assert.deepEqual(await actor('tan-sui'),before)
    return before
  }

  const sui=await attend(0,18.5)
  assert(sui.visible&&sui.stop===stops.snacks.label)
  await shot('banquet-paused')
  await exit()
  assert.deepEqual(await actor('tan-sui'),sui)

  await attend(0,19.99)
  await page.evaluate(()=>{ng.state.hour=20})
  await tick()
  assert((await actor('tan-sui')).visible)
  await exit()
  const off=await actor('tan-sui')
  assert(!off.placed&&!off.visible&&!off.attached&&off.stop===null)

  await page.setViewportSize({width:390,height:844})
  await attend(2,20.5,true)
  assert.equal(await page.locator('[data-guest=r] b').innerText(),'阿洛')
  await shot('banquet-mobile-paused')
  await page.evaluate(()=>Object.assign(ng.state,{weather:4,rain:.8}))
  await exit()
  await page.evaluate(stop=>ng.enter(ng.sites[stop.site],stop.room),stops.voice)
  await tick()
  const luo=await actor('luo-ziyan')
  assert(luo.visible&&luo.stop===stops.voice.label)
  await page.evaluate(()=>Object.assign(ng.state,{weather:0,rain:0}))
  await tick()
  assert(!(await actor('luo-ziyan')).attached)
  await page.evaluate(stop=>ng.travel({x:stop.x,z:stop.z+2}),stops.ruyi)
  await tick()
  const outside=await actor('luo-ziyan')
  assert(outside.visible&&outside.stop===stops.ruyi.label&&outside.uuid===luo.uuid)
  await page.evaluate(stop=>{
    const {state,enter,sites,go,ui}=ng
    const book=ui.dinner.book
    book.grade(4);book.shoot(0,0);book.shoot(1,0);book.shoot(2,1);book.unlock(1);book.unlock(3)
    state.hour=18;enter(sites[stop.site],stop.room);go(stop.x+.72,stop.z)
  },stops.snacks)
  await page.waitForFunction(()=>ng.state.near?.label.includes('谭穗'))
  await page.tap('#interact');assert.match(await page.innerText('#named-reply'),/书袋放在地上.*今次我都坐低/)
  assert(await page.isVisible('.named-bookbag'));await shot('sui-epilogue');await exit()
  for(const [id,line] of [['captain','汤都俾面饮晒'],['lecture','放大只碗']]){
    await page.evaluate(id=>ng.ui.story.open(id),id)
    assert((await page.innerText('#med-story')).includes(line));await exit()
  }
  await page.evaluate(stop=>{ng.state.hour=15;ng.enter(ng.sites[stop.site],stop.room);ng.go(stop.x+.85,stop.z)},stops.arena)
  await page.waitForFunction(()=>ng.state.near?.label.includes('陈宇航'))
  await page.tap('#interact');assert.match(await page.innerText('#named-reply'),/原来鱼蛋都可以打二传/);await exit()
  console.log('Banquet overlay, pause, same-shift return, shift end and rainy voice-room return passed')
})
