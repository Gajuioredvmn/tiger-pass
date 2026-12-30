import {numberScooters,reserveParking} from '../js/parked-scooters.js'

// Match the final poses used by buildFolk, including the six stalls
// left empty where rows double up. Never mutate the loaded pack.
export function parkingOf(pk){
 const slots=pk.h.r.map(([a,n],j)=>[a,n,pk.h.k[j].n]).filter(row=>/^sc[ABC]$/.test(row[2]))
 const p=pk.get(pk.h.f).slice(),off=new Uint8Array(pk.h.n)
 numberScooters(slots,p,off)
 return {slots,p,off,reserve:ground=>reserveParking(slots,p,off,ground)}
}
