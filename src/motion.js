import {MathUtils,Vector3} from 'three'

// Metres, seconds, radians. Radius is the minimum turn radius.
export const speeds={
  walk:{cruise:1.7,max:2,accel:7.9,brake:10,turn:9},
  run:{cruise:4.5,max:6.2,accel:8,brake:12,turn:7.5},
  board:{cruise:3.4,max:6.8,accel:2.8,coast:.72,brake:4.5,radius:1.75,turn:2.3},
  bike:{cruise:5.1,max:9,accel:3.3,coast:.65,brake:5.9,radius:2.1,turn:2},
  scooter:{cruise:6.8,max:11.3,accel:3.75,coast:1.25,brake:7,radius:2.6,turn:1.85,reverse:1.6},
  car:{cruise:9,max:16,accel:4.2,coast:1.1,brake:8.6,radius:4.6,turn:1.38,reverse:3.2},
  boat:{cruise:2,max:4,accel:1.35,coast:.45,brake:1.65,radius:2.8,turn:1.05},
  swim:{cruise:1.24,max:2.1,accel:1.54,coast:.97,brake:2,radius:.55,turn:2.3}
}
const {clamp,damp,smoothstep}=MathUtils,up=new Vector3(0,1,0)
const approach=(a,b,rate)=>a+clamp(b-a,-rate,rate)
const delta=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function controller(velocity){
  const goal=new Vector3()
  let speed=0,turn=0,sprint=0
  function reset(){speed=turn=sprint=0;velocity.setScalar(0)}
  function advance({mode,x,z,yaw,heading,boost,brake,wet,surface,air,brisk=false,strafe=false},dt){
    const foot=mode==='walk',water=mode==='boat'||mode==='swim',motor=mode==='car'||mode==='scooter'
    const running=foot&&boost&&z<-.05
    const p=speeds[running?'run':mode]
    const grip=foot||water?1:(wet?.77:1)*(surface==='grass'?.74:1)
    const road=foot||water?1:surface==='grass'?(mode==='board'?.36:.64):surface==='stone'?.95:1
    const input=Math.min(1,Math.hypot(x,z))
    sprint=running?sprint+dt:0
    const top=road*(foot?brisk&&!running?p.max:p.cruise+(p.max-p.cruise)*smoothstep(sprint,1.1,3.3):boost?p.max:p.cruise)
    let braking=!!brake,rotation=0
    if(foot){
      goal.set(x,0,z).clampLength(0,1).applyAxisAngle(up,-yaw).multiplyScalar(top)
      const decel=velocity.dot(goal)<0||velocity.lengthSq()>goal.lengthSq()
      goal.sub(velocity).clampLength(0,(decel?p.brake:p.accel)*dt*(air?.32:1))
      velocity.add(goal);speed=velocity.length()
      if(speed>.06||strafe){
        const angle=delta((strafe?yaw:Math.atan2(velocity.x,-velocity.z))-heading)
        rotation=clamp(angle*(1-Math.exp(-18*dt)),-p.turn*dt,p.turn*dt)
      }
    }else{
      // Motor vehicles use throttle and steering. Other rides aim toward camera-relative input.
      const angle=delta(yaw+Math.atan2(x,-z)-heading)
      const reverse=motor&&z>0
      const target=motor?-clamp(z,-1,1)*(reverse?p.reverse:top):top*input
      const opposing=motor?speed*target<0:input>.05&&Math.abs(angle)>2.45&&speed>1.1
      braking=braking||opposing||Math.abs(target)>0&&Math.abs(speed)>Math.abs(target)+.15
      const rate=braking?p.brake:!target?p.coast:p.accel
      speed=approach(speed,brake||opposing?0:target,rate*grip*dt)
      if(motor){
        turn=damp(turn,clamp(x,-1,1),9*grip,dt)
        rotation=turn*clamp(speed/p.radius,-p.turn,p.turn)*grip*dt
      }else{
        const limit=(speed<1.2?(water?1.1:3.9):Math.min(p.turn,speed/p.radius))*grip
        rotation=input?clamp(angle,-limit*dt,limit*dt):0
        turn=damp(turn,rotation/(dt*limit),10,dt)
      }
      const next=heading+rotation
      velocity.set(Math.sin(next)*speed,0,-Math.cos(next)*speed)
    }
    return {speed,rotation,steering:-turn,braking,running}
  }
  return {reset,advance}
}

// Only discontinuities in local height shorten a step. Smooth slopes and landings keep the regular gait.
export function stepSurface(sample,x,z,heading){
  const dx=Math.sin(heading)*.14,dz=-Math.cos(heading)*.14
  let y=sample(x-dx*3,z-dz*3),slope=0,change=0
  for(let i=-2;i<=3;i++){
    const next=sample(x+dx*i,z+dz*i),rise=next-y
    if(i>-2)change=Math.max(change,Math.abs(rise-slope))
    y=next;slope=rise
  }
  return change>.045
}
