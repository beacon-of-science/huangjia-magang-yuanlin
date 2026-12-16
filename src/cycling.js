// Local forward is -Z. Positive travel turns a wheel about -X.
export const wheelRadius=.356,gearRatio=3.5,crankRadius=.17,hubHeight=.35
export const thigh=.416,shin=.385,hipY=1.033,hipZ=.135,soleOffset=.108,pedalHalf=.018
export const crankAngle=distance=>distance/(gearRatio*wheelRadius)
const acos=x=>Math.acos(Math.max(-1,Math.min(1,x)))

export function legPose(angle,side){
  const pedalY=hubHeight+side*crankRadius*Math.cos(angle)
  const pedalZ=-side*crankRadius*Math.sin(angle)
  const down=hipY-(pedalY+soleOffset+pedalHalf),forward=hipZ-(pedalZ+.055)
  const d=Math.hypot(down,forward)
  const hip=Math.atan2(forward,down)+acos((d*d+thigh*thigh-shin*shin)/(2*d*thigh))
  const knee=-acos((d*d-thigh*thigh-shin*shin)/(2*thigh*shin))
  return {hip,knee,ankle:-hip-knee,pedalY,pedalZ}
}
