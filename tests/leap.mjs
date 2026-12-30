// 右昌大怒神：慢慢開，四個輪子都貼著路；開快了會飛，飛完落得下來，車底不會陷進路面，也不會像皮球一樣彈
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie,hand} from '../js/open.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)},pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const K=TRACKS.kh,t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')));t.line=new Line(t,JSON.parse(await readFile(new URL(K.dir+'line.json',ROOT))))
const out=[]
for(const[car,v,far]of[['tsubame',12,0],['tsubame',29,1],['shihu',34,1],['okami',34,1]]){
 const R=new Race(t,t.line,{car,rival:car==='kitsune'?'tsubame':'kitsune',rain:false,level:1,mode:'normal',seed:3});R.solo=true;R.phase='race';R.time=14
 const c=R.p;c.tr=hand(t,c);c.reset(14222,1.6,v);R.r.reset(26,-2,0);let low=9,top=0,air=0,len=0,after=0,down=0
 for(let i=0;i<9/DT&&c.s<14330;i++){const o=t.pos(c.s+9,1.6),a=Math.atan2(o.z-c.z,o.x-c.x)-c.psi,e=Math.atan2(Math.sin(a),Math.cos(a));R.step(DT,{st:Math.max(-1,Math.min(1,e*2.2)),thr:c.spd<v?.6:.1,brk:c.spd>v+2?.4:0,hb:0,cl:0})
  const h=c.y-c.zcg-t.land.y(c.x,c.z);low=Math.min(low,h);top=Math.max(top,h);if(down)after=Math.max(after,h)
  for(const e of R.ev)if(e.t==='leap'&&e.air>air){air=e.air;len=e.len;down=1;after=0}R.ev.length=0}
 ok(c.s>=14330,car+' gets down on the other side '+c.s.toFixed(0));ok(low>-.27,car+' does not sink into the road '+low.toFixed(2))
 if(far){ok(air>.55&&len>15,`${car} flies at ${(v*3.6).toFixed(0)} km/h: ${air.toFixed(2)} s`);ok(top>.3&&top<4,'as high as a jump is '+top.toFixed(2));ok(after<.55,'and does not bounce like a ball '+after.toFixed(2))}else ok(air<.35,car+' stays on the road when he goes slowly '+air.toFixed(2))
 out.push(`${car} ${(v*3.6).toFixed(0)} km/h: ${air.toFixed(2)} s, ${len.toFixed(0)} m`)}
console.log('leap',out.join(' · '))
