// Local forward is -Z. Positive travel turns a wheel about -X.
export const wheelRadius=.356,gearRatio=3.5,crankRadius=.17,hubHeight=.35
export const thigh=.416,shin=.385,hipY=1.033,hipZ=.135,soleOffset=.108,pedalHalf=.018
export const shoeCenter=.055,pedalX=.114
export const crankAngle=distance=>distance/(gearRatio*wheelRadius)
export function roadPitch(root,floor,half=.56){
  if(!floor)return 0
  const {x,z}=root.position,a=root.rotation.y,dx=Math.sin(a)*half,dz=Math.cos(a)*half
  const rise=floor(x-dx,z-dz)-floor(x+dx,z+dz)
  return Math.atan2(Math.max(-half*.64,Math.min(half*.64,rise)),2*half)
}

// Both the rendered oar and the wrist solve use the same shaft space.
export function oarTransform(side,phase,position,rotation){
  position.set(side*.65,.63,-.15)
  rotation.set(0,side*.54*Math.sin(phase),-side*(.32+.136*Math.cos(phase)),'XYZ')
}
const acos=x=>Math.acos(Math.max(-1,Math.min(1,x)))

// Sagittal two-link IK shared by pedalling, foot placement and seated poses.
export function solveLeg(down,forward,pitch=0,out={}){
  const d=Math.max(1e-8,Math.hypot(down,forward))
  out.hip=Math.atan2(forward,down)+acos((d*d+thigh*thigh-shin*shin)/(2*d*thigh))
  out.knee=-acos((d*d-thigh*thigh-shin*shin)/(2*thigh*shin))
  out.ankle=pitch-out.hip-out.knee
  return out
}

export function legPose(angle,side,out={}){
  out.pedalY=hubHeight+side*crankRadius*Math.cos(angle)
  out.pedalZ=-side*crankRadius*Math.sin(angle)
  return solveLeg(hipY-out.pedalY-soleOffset-pedalHalf,hipZ-out.pedalZ-shoeCenter,0,out)
}
