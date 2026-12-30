// Production street meshes. Check measurements after quantization, not just
// the input templates. Y is vertical after undoing the side-stand lean.
import assert from 'node:assert/strict'
import {scooterSpec,parkedScooters} from '../js/parked-scooters.js'

const variants=[ // code, trim, wheelbase (mm), radii (mm), headlamp
 ['scA',0,1252,216,216,46],['scB',1,1290,229.4,236.4,44],
 ['scB',0,1250,208,208,40],['scA',1,1290,229.4,236.4,48],['scC',0,1390,217,217,47]
]
const close=(a,b,e,msg)=>assert.ok(Math.abs(a-b)<=e,msg+' '+a+' vs '+b)
const instruments=new Set()
for(const [id,t,base,fr,rr,lamp] of variants){
 const {name,lean,disc}=scooterSpec(id,t)
 const levels=parkedScooters(id,t)
 for(const [j,l]of levels.entries()){
  const {p,n,c,i}=l
  assert.equal(p.length,n.length)
  assert.equal(c.length,p.length)
  assert.equal(l.u.length*2,p.length)
  const shells=new Map(), axles=[[],[]],foot=[],outlet=[]
  const at=k=>p[k]*l.sc*1000
  for(let k=0;k<p.length;k+=4){
   const type=p[k+3],x=at(k),y=at(k+1),z=at(k+2)
   assert.ok(Math.hypot(n[k],n[k+1],n[k+2])>=123)
   const v=[x*Math.cos(lean)+y*Math.sin(lean),y*Math.cos(lean)-x*Math.sin(lean),z]
   if(type===(j?35:32))axles[+(z>0)].push(v)
   if(type===8){
    assert.equal(c[k+3],10,name+' plate')
    assert.ok(v[0]*(.5-l.u[k/2]/32000)>0,name+' reversed number plate')
   }
   // +Z points forward. Looking past the rear tyre the rider's left
   // is +X. Height Y is in world space for contact with the road.
   if(v[0]>230&&v[1]<60&&z<0)foot.push(y)
   if(type===43&&c[k]<10&&z<-base*.5-62)outlet.push(v[0])
   if(!shells.has(type))shells.set(type,[])
   shells.get(type).push(v)
  }
  const range=(vs,axis)=>[Math.min(...vs.map(p=>p[axis])),Math.max(...vs.map(p=>p[axis]))]
  const centres=axles.map((vs,side)=>{
   const [lo,hi]=range(vs,2)
   assert.ok(hi>lo)
   if(!j){
    const r=side?fr:rr
    close((hi-lo)/2,r,.2,name+' tyre radius')
    close(range(vs,1)[0],0,2,name+' tyre contact')
   }
   return (lo+hi)/2
  })
  if(j<2)close(centres[1]-centres[0],base,.2,name+' wheelbase')
  if(j===0){
   assert.ok(shells.has(lamp),name+' headlamp')
   assert.ok(lean<0&&foot.length>0,name+' leans onto left stand')
   close(Math.min(...foot),0,.25,name+' stand foot')
   assert.ok(outlet.length>=8&&Math.max(...outlet)<-140,name+' silencer on right')
   const dial=[],rotor=shells.get(41).filter(v=>v[2]>0)
   const [len,dia]=({city:[1795,190],tour:[1850,226],classic:[1780,180],sport:[1815,268],van:[1910,205]})[name]
   const [width,fore,back]=({city:[700,88.9,88.9],tour:[695,110,120],classic:[690,90,90],sport:[680,110,120],van:[715,100,100]})[name]
   const points=[...shells.values()].flat(),span=range(points,0),extent=range(points,2)
   close(span[1]-span[0],width,.5,name+' bar width')
   for(const [wheel,nominal] of [[axles[1],fore],[axles[0],back]]){
    const [lo,hi]=range(wheel,0)
    close(hi-lo,nominal,1,name+' tyre section')
   }
   close(extent[1]-extent[0],len,2.5,name+' length')
   close(2000*disc,dia,.01,name+' nominal front disc')
   const rearDisc=shells.get(41).filter(v=>v[2]<0)
   if(name==='sport'){
    const d=rearDisc.map(([,y,z])=>2*Math.hypot(y-rr,z+base*.5))
    close(Math.max(...d),220,.3,'rear brake rotor diameter')
    assert.ok(Math.min(...d)>155)
   }else assert.equal(rearDisc.length,0)
   for(let k=0;k<p.length;k+=4)if(p[k+3]===39){
    const x=at(k)*Math.cos(lean)+at(k+1)*Math.sin(lean)
    dial.push([x,l.u[k/2]/32000])
    instruments.add(c[k])
   }
   assert.ok(dial.length>=10)
   for(const [x,u] of dial)assert.ok(Math.abs(x)<.2||x*(.5-u)>0,name+' scale mirrored from saddle')
   assert.ok(rotor.length>=40)
   const radii=rotor.map(([,y,z])=>Math.hypot(y-fr,z-base*.5)/disc/1000)
   close(Math.min(...radii),.731,.002,name+' rotor aperture')
   close(Math.max(...radii),1,.002,name+' rotor diameter')
   for(let k=0;k<i.length;k+=3)if(p[i[k]*4+3]===41){
    const a=i[k]*4,b=i[k+1]*4,d=i[k+2]*4
    assert.ok(Math.max(Math.abs(at(a+2)-at(b+2)),Math.abs(at(b+2)-at(d+2)),
     Math.abs(at(d+2)-at(a+2)))<disc*440,name+' disc covering spokes')
   }
   const [a,b]=range(shells.get(4),0)
   assert.ok(a<-240&&b>240,name+' mirrors')
   const seat=shells.get(31)
   if(name==='city')close(range(seat.filter(p=>Math.abs(p[2]+360)<1),1)[1],755,3,'seat height')
   assert.ok(range(shells.get(8),2)[1]<-base/2,name+' plate behind axle')
  }
  const v=k=>p.subarray(4*k,4*k+3)
  for(let k=0;k<i.length;k+=3){
   const a=v(i[k]),b=v(i[k+1]),d=v(i[k+2])
   const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=d[0]-a[0],w=d[1]-a[1],r=d[2]-a[2]
   assert.ok(Math.hypot(y*r-z*w,z*u-x*r,x*w-y*u)>=3,name+' degenerate triangle '+k/3)
  }
 }
 console.log(name,base+' mm',levels.map(l=>l.i.length/3).join(' / '))
}
assert.deepEqual([...instruments].sort((a,b)=>a-b),[32,64,96,128,160])
