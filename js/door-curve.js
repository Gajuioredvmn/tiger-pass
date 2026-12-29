// Both directions use the same gesture clock, even at variable frame rates.
import {MathUtils} from '../lib/three.module.min.js'
const {lerp,clamp}=MathUtils

// Contact keys live on the skeleton's timeline. A rate is the number of
// real seconds per second on that timeline. Blend neighbouring rates
// linearly and invert their integral. This keeps velocity continuous at
// every mark, including when a phone skips a frame during the handoff.
export function doorClock(keys){
 const times=[0]
 for(let i=2;i<keys.length;i+=2)
  times.push(times.at(-1)+(keys[i]-keys[i-2])*(keys[i+1]+keys[i-1])*.5)
 const duration=times.at(-1)
 function at(time){
  if(time<=0)return 0
  if(time>=duration)return keys.at(-2)
  let k=0
  while(time>times[k+1])k++
  const i=k*2,d=time-times[k],rate=keys[i+1]
  const slope=(keys[i+3]-rate)/(keys[i+2]-keys[i])
  return keys[i]+2*d/(rate+Math.sqrt(rate*rate+2*slope*d))
 }
 return {duration,at}
}

// Monotonic cubic interpolation with a shared tangent at every key.
// A foot that's waiting for support may not drift past its landing.
export function path(t,...keys){
 if(t<=keys[0])return keys[1]
 const last=keys.length-2
 if(t>=keys[last])return keys[last+1]
 let i=0
 while(t>keys[i+2])i+=2
 const slope=n=>(keys[n+3]-keys[n+1])/(keys[n+2]-keys[n])
 const tangent=n=>{
  if(n===0||n===last)return 0
  const a=slope(n-2),b=slope(n)
  return a*b>0?2*a*b/(a+b):0
 }
 const d=keys[i+2]-keys[i],u=(t-keys[i])/d
 return lerp(keys[i+1],keys[i+3],u*u*(3-2*u))+d*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+2))
}

// Uniform cubic B-splines. Position channels are millimetres, angles
// milliradians. The control points have a 100 ms spacing plus one
// guard on either end. Don't interpolate through the handles themselves.
export function sample(data,stride,seconds){
 const frame=seconds*10,k=clamp(Math.floor(frame),0,data.length/stride-4)
 const s=frame-k,a=(1-s)**3,b=4-6*s*s+3*s*s*s,d=s*s*s,c=6-a-b-d
 return n=>{
  const i=k*stride+n
  return (a*data[i]+b*data[i+stride]+c*data[i+2*stride]+d*data[i+3*stride])/6000
 }
}

// Project both pole directions onto the same joint plane. A long
// elbow or knee hint must not override the other pose during a fade.
export function blendPole(root,end,pole,guide,weight){
 const axis=end.clone().sub(root).normalize()
 const project=v=>v.addScaledVector(axis,-axis.dot(v)).normalize()
 const goal=project(guide.sub(root))
 return weight>=1?goal:project(pole).lerp(goal,weight)
}
