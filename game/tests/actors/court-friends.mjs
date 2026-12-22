import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {PNG} from 'pngjs'
import {Scene,Triangle,Vector3} from 'three'
import {campusSocial} from '../../src/actors/npc/campus-social.js'
import {prepareAvatar} from '../../src/actors/avatar/avatar-runtime.js'

// This import path and the first nearby visit must work without a browser or CSS loader.
await prepareAvatar()
const social=campusSocial(new Scene(),null,[])
const atCourt={pos:new Vector3(460,0,-245),quality:2,hour:10.5,crowdDensity:1}
social.update(0,1/60,atCourt)
assert.equal(social.court.people.length,3)
assert.equal(social.court.ball.geometry.parameters.radius,.12)

// A positive gap between the two arm meshes along X separates every triangle.
// The ideal sphere encloses the rotating ball mesh, including between its vertices.
function checkContact(court,fps){
  const arms=court.people.slice(0,2).map((player,i)=>{
    const mesh=player.root.getObjectByName(i?'ArmsF':'ArmsM')
    const points=Array.from({length:mesh.geometry.attributes.position.count},()=>new Vector3())
    return {mesh,points,index:mesh.geometry.index.array}
  })
  const ball=court.ball,radius=ball.geometry.parameters.radius,tri=new Triangle(),closest=new Vector3()
  const result={fps,armCrossings:0,ballCrossings:0,flightCrossings:0,minArmGap:Infinity,minBallGap:Infinity,maxGripGap:0}
  for(let n=0;n<=13*fps;n++){
    const t=n/fps
    court.update(t,1/fps,atCourt);court.group.updateMatrixWorld(true)
    let gap=Infinity,separation=0
    for(const [id,{mesh,points,index}] of arms.entries()){
      assert(mesh.visible)
      let edge=-Infinity,left=Infinity,right=Infinity
      for(let i=0;i<points.length;i++){
        const v=mesh.getVertexPosition(i,points[i]).applyMatrix4(mesh.matrixWorld)
        edge=Math.max(edge,id?-v.x:v.x)
      }
      separation-=edge
      const center=ball.position
      for(let i=0;i<index.length;i+=3){
        const a=points[index[i]],b=points[index[i+1]],c=points[index[i+2]]
        if(Math.min(a.x,b.x,c.x)>center.x+.13||Math.max(a.x,b.x,c.x)<center.x-.13)continue
        tri.set(a,b,c).closestPointToPoint(center,closest)
        const d=closest.distanceTo(center)-radius
        if(closest.z<center.z)left=Math.min(left,d)
        else right=Math.min(right,d)
      }
      gap=Math.min(gap,left,right)
      if(id===court.owner&&t<8)result.maxGripGap=Math.max(result.maxGripGap,left,right)
    }
    if(separation<result.minArmGap){result.minArmGap=separation;result.armTime=t}
    if(gap<result.minBallGap){result.minBallGap=gap;result.ballTime=t}
    if(separation<=0)result.armCrossings++
    if(gap<=0){result.ballCrossings++;if(court.owner==null)result.flightCrossings++}
  }
  console.log(result)
  assert(result.minArmGap>0&&result.minBallGap>0&&result.maxGripGap<.002,'Arm or ball contact failed')
}
checkContact(social.court,120)

// Use the game's real ball texture, near-detail student skins and surveyed courts.
const probe={name:'court-practice',enforce:'pre',transform(_,id){
  if(id.endsWith('/src/core/main.js'))return `
    import * as T from 'three'
    import {courtFriends} from '../actors/npc/court-friends.js'
    import {prepareAvatar} from '../actors/avatar/avatar-runtime.js'
    import {sportsFields} from '../world/props/sports.js'
    import {kit} from '../shared/utils/draw.js'
    import {fields,contains,walkable} from '../world/map/layout.js'
    import {courtBarrier} from '../world/props/court-fencing.js'
    prepareAvatar().then(()=>{window.courts={T,courtFriends,kit,sportsFields,contains,walkable,courtBarrier,
      ring:fields.find(f=>f.id===1580045778).ring}})`
}}
const {output}=await build({configFile:false,logLevel:'error',plugins:[probe,viteSingleFile()],build:{write:false,emptyOutDir:false}})
const html=output.find(o=>o.fileName==='index.html').source
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const errors=[],page=await browser.newPage({viewport:{width:960,height:540}})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort())
  await page.goto('https://court.test/');await page.waitForFunction(()=>!!window.courts,null,{timeout:60000})
  const stats=await page.evaluate(()=>{
    const {T,courtFriends,kit,sportsFields,contains,walkable,courtBarrier,ring}=window.courts
    const scene=new T.Scene(),k=kit(scene),v=new T.Vector3()
    sportsFields(k);k.finish()
    const friends=courtFriends(scene),state={pos:new T.Vector3(460,0,-245),hour:10.5,weather:0,quality:2,crowdDensity:1}
    const stats={passes:0,contacts:0,holds:0,badBounds:0,maxJump:0,minGrip:1,maxGrip:0,handGap:0,apex:0,restHeights:[],gates:[]}
    function tick(t,dt=1/60){friends.update(t,dt,state);friends.group.updateMatrixWorld(true)}
    for(const gate of [{quiet:true},{inside:{}},{crowdDensity:0},{quality:0},{weather:2},{weather:4},{weather:5},{weather:7},
      {raining:true},{hour:5},{hour:13},{hour:22},{pos:new T.Vector3()}]){
      friends.update(0,0,{...state,...gate});stats.gates.push(!friends.group.visible)
    }
    if(friends.people.length)throw Error('Premature allocation')
    tick(0)
    const {people,ball}=friends,last=ball.position.clone()
    const skins=people.slice(0,2).map((p,i)=>p.root.getObjectByName(i?'ArmsF':'ArmsM'))
    function points(mesh,center,max){
      const pts=[]
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){
        mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
        if(v.distanceToSquared(center)<max*max)pts.push(v.clone())
      }
      return pts
    }
    let prev,passStart,passPeak
    for(let n=0;n<=780;n++){
      const t=n/60;tick(t)
      if(!friends.group.visible||people.length!==3||!ball.visible)throw Error('Missing cast')
      const {phase,owner}=friends
      for(const [i,p] of people.entries()){
        const {x,z}=p.root.position
        if(!walkable(x,z)||courtBarrier(x,z,.34)||contains(ring,x,z)!==(i<2))stats.badBounds++
      }
      const c=ball.position
      stats.maxJump=Math.max(stats.maxJump,last.distanceTo(c));last.copy(c)
      if(phase==='pass'){
        if(prev!=='pass'){passStart=c.y;passPeak=c.y;stats.passes++}
        passPeak=Math.max(c.y,passPeak)
      }else if(prev==='pass'){
        const rise=passPeak-passStart
        if(!(rise>.45&&rise<.53))throw Error('Incorrect pass arc '+rise)
        stats.apex=Math.max(stats.apex,passPeak)
      }
      if(owner!=null){
        stats.holds++
        const surface=points(skins[owner],c,.18)
        const d=Math.min(...surface.map(a=>a.distanceTo(c)))
        stats.minGrip=Math.min(stats.minGrip,d);stats.maxGrip=Math.max(stats.maxGrip,d)
      }
      if(phase==='highFive'){
        const palm=people[0].hands[1].palm.localToWorld(new T.Vector3(0,.039,0))
        const [a,b]=skins.map(m=>points(m,palm,.08))
        let gap=Infinity
        for(const u of a)for(const w of b)gap=Math.min(gap,u.distanceTo(w))
        if(!Number.isFinite(gap))throw Error('No hand contact geometry')
        stats.handGap=Math.max(gap,stats.handGap);stats.contacts++
      }
      if(n%60===0)stats.restHeights.push(people[2].root.getObjectByName('Pelvis').getWorldPosition(v).y)
      prev=phase
    }
    const id=ball.uuid
    for(const gate of [{quiet:true},{quality:0},{crowdDensity:0},{hour:23},{weather:4},{inside:{}},{pos:new T.Vector3()}]){
      friends.update(14,.05,{...state,...gate});let found=false
      friends.group.traverseVisible(o=>{if(o.isMesh)found=true});stats.gates.push(!found)
      tick(14)
      if(!friends.group.visible||friends.ball.uuid!==id||friends.people.length!==3)throw Error('Reactivation leak')
    }
    state.crowdFocus=new T.Vector3(434,0,-246);tick(14.1)
    if(!people[0].root.getObjectByName('CampusLOD1M').visible)throw Error('LOD not applied')
    state.crowdFocus=null;tick(14.2)
    if(!skins[0].visible)throw Error('Near skin not restored')
    const camera=new T.PerspectiveCamera(46,16/9,.05,80),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(960,540);document.body.replaceChildren(renderer.domElement);document.body.style.cssText='margin:0;display:block'
    scene.background=new T.Color(0xc6e3ef)
    const sun=new T.DirectionalLight(0xfff4dd,2.1);sun.position.set(4,10,6)
    scene.add(sun,new T.HemisphereLight(0xffffff,0xffedce,1.75))
    window.frameCourt=(name)=>{
      const [time,x,y,z,tx,ty,tz]={pass:[1,461.36,2,-242.7,461.36,1,-247.28],five:[10.25,461.36,1.48,-244.75,461.36,1.18,-247.28],
        seat:[11,465.4,1.4,-244.5,467.8,.85,-246.35]}[name]
      tick(14+time);camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);renderer.render(scene,camera)
    }
    return stats
  })
  console.log(stats)
  for(const name of ['pass','five','seat']){
    await page.evaluate(name=>window.frameCourt(name),name)
    const shot=await page.locator('canvas').screenshot(),{data,width,height}=PNG.sync.read(shot),colors=new Set()
    for(let y=height/4;y<height*.75;y+=4)for(let x=width/4;x<width*.75;x+=4)colors.add(data.readUInt32BE((y*width+x)*4))
    assert(colors.size>160,name+' blank')
    if(process.argv.includes('--preview'))console.log('FRAME '+name+' '+shot.toString('base64'))
  }
  assert.equal(stats.badBounds,0);assert(stats.gates.every(Boolean))
  assert.equal(stats.passes,4);assert(stats.maxJump<.15)
  assert(stats.contacts>=8&&stats.handGap<.005)
  assert(stats.holds>600&&stats.minGrip>.118&&stats.maxGrip<.122)
  assert(stats.restHeights.every(y=>y>.53&&y<.62))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
