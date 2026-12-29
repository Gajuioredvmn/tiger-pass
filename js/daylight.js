// In free driving, clock zero is local noon. Reversing, stepping out of
// the car and streaming a second map must not reset the sky.
export const period=720
const day=[
 [0,'day'],[110,'day'],[158,'dusk'],[170,'dusk'],[222,'night'],
 [502,'night'],[536,'dusk'],[551,'dusk'],[609,'day'],[period,'day']
]
const taipei=[...day.slice(0,4),[186,'eve'],[196,'eve'],...day.slice(4)]
// In Nan Fang Ao the artist's "dusk" is sunrise over the fishing port.
const port=[...day.slice(0,2),[174,'eve'],[196,'eve'],...day.slice(4)]
const depart={day:0,dusk:162,eve:186,night:362}
// Some routes use the twilight light map for sunrise. On the others
// the same internal selection is a sunset. The sign matters even if
// the first frame is cloudy and the sun is still below the horizon.
const morning=new Set(['beiyi','nfa','suhua','hehuan','alishan'])
export const isDawn=(track,tod)=>tod==='dusk'&&morning.has(track)
const rad=Math.PI/180
const sinLat=Math.sin(23.7*rad),cosLat=Math.cos(23.7*rad)
const clamp=x=>Math.max(0,Math.min(x,1))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function sundial(S,continuation){
 if(S.dayCycle===false||!Object.hasOwn(depart,S.tod))return null
 return continuation??(isDawn(S.track,S.tod)?536:depart[S.tod])
}

// East, up, south. A fixed season for the island. A bright moon rises
// shortly after sunset the first evening. Subsequent nights use a
// 29.53-day phase cycle. The sky moves even when the camera is still.
function orbit(angle,declination){
 const tilt=Math.sin(declination),r=Math.cos(declination)
 const meridian=r*Math.cos(angle)
 return {x:-r*Math.sin(angle),y:cosLat*meridian+sinLat*tilt,z:sinLat*meridian-cosLat*tilt}
}
export function daylight(kit,seconds){
 const marks=kit.id==='nfa'?port:kit.tod?.eve?taipei:day
 const t=((seconds%period)+period)%period
 let i=0
 while(i<marks.length-2&&t>=marks[i+1][0])i++
 const [a,from]=marks[i],[b,to]=marks[i+1]
 const weight=from===to?0:smooth(a,b,t)
 const angle=t*2*Math.PI/period
 const hour=angle+seconds/period*(2*Math.PI/365.25)
 const lag=.13+2*Math.PI*(seconds/period-.5)/29.53
 const solar=orbit(angle,-7*rad),lunar=orbit(angle-Math.PI-lag,4*rad)
 const phase=(1+Math.cos(lag))*.5
 // Always keep the shader's directional light above the horizon.
 // Shift from the western to the eastern horizon in the dimmest
 // interval of twilight, independently of the two visible discs.
 const sunAz=Math.atan2(solar.z,solar.x),moonAz=Math.atan2(lunar.z,lunar.x)
 const moon=smooth(168,200,t)*(1-smooth(512,552,t))
 let az=moon?moonAz:sunAz
 if(moon>0&&moon<1){
  // Choose the winding once per transition. Re-choosing the shortest
  // arc every frame can flip a shadow when the bodies are opposite.
  const offset=(t<360?184:532)-t
  const center=angle-Math.PI-lag+offset*2*Math.PI/period*(1-1/29.53)
  const p=orbit(center,4*rad)
  const turn=Math.atan2(p.z,p.x)-(t<360?Math.PI:0)
  const rotation=moonAz-sunAz+2*Math.PI*Math.round((Math.atan2(Math.sin(turn),Math.cos(turn))-moonAz+sunAz)/(2*Math.PI))
  az=sunAz+rotation*moon
 }
 const el=Math.asin(Math.max(.053,solar.y+(lunar.y-solar.y)*moon))
 const c=Math.cos(el)
 return {from,to,weight,t,hour,solar,lunar,sunAz,moon,phase,az,el,
  light:{x:Math.cos(az)*c,y:Math.sin(el),z:Math.sin(az)*c},
  moonlight:phase*smooth(-.01,.15,lunar.y)*moon,
  direct:smooth(-.016,.173,solar.y),
  stars:smooth(.034,.245,-solar.y)}
}

// Called even between the slower probes. Rotating a unit ray about
// celestial north keeps every pair of stars at a constant separation.
export function trackSky(U,sun,k){
 U.uSolar.value.copy(sun.solar)
 U.uLuna.value.copy(sun.lunar)
 U.uStarTurn.value.set(Math.cos(sun.hour),Math.sin(sun.hour),sinLat,cosLat)
 U.uSunDir.value.copy(sun.light)
 U.uStar.value=sun.stars*(1-smooth(.08,.85,k))
 U.uDisc.value.w=smooth(-.014,.057,sun.solar.y)*(1-smooth(.12,.89,k))
}

// Lights, panoramas and probes do not need to be repainted every frame.
export function skyChange(a,b,step){
 if(!a||!b)return a!==b
 return a.from!==b.from||a.to!==b.to||Math.abs(a.weight-b.weight)>=step||
  Math.abs(a.t-b.t)>=(step>.01?9:.54)
}
