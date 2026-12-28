// Only the free hand gestures. Never displace a palm that's supporting
// the driver on the door or wheel. The points are on the dressed rig.
import {contacts} from './reach-points.js'
import {performArm} from './gesture.js'
import {rise} from './driver-manner.js'

const inbound={
 tsubame:['strap',.018,.529,.815,1.373],
 shihu:['apron',.124,.543,.763,1.307],
 mikado:['phones',.059,.589,.843,1.382]
}
// Wait for the free wrist to clear the open glass before lifting it
// across the face. The other hand finishes guiding the door shut.
const outbound={
 tsubame:['strap',3.568,4.196,4.66,5.409],
 shihu:['apron',3.493,4.043,4.411,5.236],
 kitsune:['fringe',3.939,4.65,4.743,5.457],
 mikado:['glasses',3.865,4.595,4.721,5.452]
}
export function personalTouch(f,t,chest,leaving){
 const id=f.actor.id,cue=(leaving?outbound:inbound)[id]
 if(!cue||id==='tsubame'&&f.U.mailAway?.value)return
 const [key,a,b,c,d]=cue
 if(t<=a||t>=d)return
 const w=rise(a,b,t)*(1-rise(c,d,t))
 // A longer sweep to the brow puts most of the elbow bend in the
 // middle of the lift. Ease off there too, on both halves of the reach.
 const weight=key==='fringe'||key==='glasses'?w+.67*w*(1-w)*(.5-w):w
 const pin=contacts[id][0][key]
 performArm(f,8,chest,[{angles:pin[1],weight,pin,strength:1,wristLimit:.52},null])
}
