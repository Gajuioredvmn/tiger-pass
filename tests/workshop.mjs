// The workshop page: every part has its place, its drawing and its figures; the eye stays inside the four walls;
// what the pen draws is what the page says; a pull takes about as long as a breath whichever car stands on the rollers.
import assert from 'node:assert/strict';
import {CARS,TUNE,TUNE_DEF,WHEELS,PAINTS,buildSpec,stats} from '../js/cars.js';
import {STOCK,dyno} from '../js/bench.js';
import {PAGE,Garage} from '../js/garage.js';
import {GEO} from '../js/carview.js';
const {MET,SHOW,SPOTS,EYE,ICON,NAMES,RIMS,LIV,RIM}=PAGE,ids=Object.keys(CARS);

// --- every part of the car can be pointed at, seen, read and measured ---
const at=new Map(SPOTS.tune.map(s=>[s[0],s]));
assert.deepEqual([...at.keys()].sort(),Object.keys(TUNE).sort(),'one place on the car for every part');
for(const k in TUNE){assert.ok(EYE[k],'the eye knows where to look: '+k);assert.equal(ICON[k].length,TUNE[k].o.length,'a drawing for each choice: '+k);assert.ok(ICON[k].every(t=>t.length>40));
 assert.ok(SHOW[k].length>=2&&SHOW[k].length<=3,'two or three figures: '+k);for(const m of SHOW[k]){assert.ok(MET[m],m);assert.ok(m in STOCK.tsubame||['hp','kg','wide'].includes(m),'measured, not made up: '+m);}
 if(NAMES[k])assert.equal(NAMES[k].length,TUNE[k].o.length);}
for(const s of SPOTS.look)assert.ok(EYE[s[0]],s[0]);
assert.equal(RIMS.length,WHEELS.length);assert.equal(LIV.length,4);assert.equal(RIM.length,4);
// words on one side never share a row
for(const m in SPOTS)for(const sd of[0,1]){const r=SPOTS[m].filter(s=>s[1]===sd).map(s=>s[2]);assert.equal(new Set(r).size,r.length);}
// the lines end on the car, not in the air beside it
for(const id of ids){const G=GEO[id],L=CARS[id].L;for(const m in SPOTS)for(const s of SPOTS[m]){const[x,y,z]=s[4](G,L);assert.ok(Math.abs(x)<=L/2+.16&&y>=.05&&y<=G.cab[2]+.05&&Math.abs(z)<=.98,id+' '+s[0]+' '+[x,y,z]);}}

// --- the paper says what the page says ---
for(const id of ids)for(const engine of[0,1,2])for(const pipe of[0,1,2]){const t={...TUNE_DEF,engine,pipe},d=dyno(id,t),s=stats(buildSpec(id,t)),top=Math.max(...d.p.map(q=>q[1]));
 assert.ok(Math.abs(top-s.ps)<=1.01,`${id} ${engine}${pipe}: paper ${top.toFixed(1)}, page ${s.ps}`);assert.ok(d.p.every(q=>q.every(Number.isFinite))&&d.p[0][0]===1500&&d.p.at(-1)[0]<=d.lim);}

// --- the rest runs without a screen: a stand-in for the page ---
const el=()=>new Proxy({classList:{add(){},remove(){},toggle(){},contains:()=>false},style:{},dataset:{},textContent:'',className:'',innerHTML:''},{get:(o,k)=>k in o?o[k]:()=>null,set:(o,k,v)=>(o[k]=v,true)});
const mk=(id,tune)=>{const p=Object.create(Garage.prototype),log=[];const els={};Object.assign(p,{g:{S:{car:id,tune:{[id]:tune},look:{},best:{},track:'tiger',mode:'normal'},I:{thr:0},race:{cars:[{sp:buildSpec(id,{...TUNE_DEF,...tune})}]},v:{cars:[{geo:GEO[id]}],fx:{puff(){log.push('smoke');},fire(){log.push('flame');}},shop:{place(){}}}},o:{sfx:k=>log.push(k),snd:{send:m=>log.push(m.t)}},q:s=>els[s]||(els[s]=el()),paper(){},screen(){},press:0,bv:0,log,els});
 const t={...TUNE_DEF,...tune},sp=buildSpec(id,t),A=dyno(id,t);p.D={ph:'tie',t:0,ca:.7,rpm:0,thr:0,sp,A,B:A,pen:0,from:0,best:0,om:0,sm:0,top:Math.max(...A.p.map(q=>q[1])),old:100,nm:Math.max(...A.p.map(q=>q[2])),onm:100,same:false,res:{a:{},b:{}},row:0,rowT:0};return p;};
for(const id of ids)for(const tune of[{},{engine:1,pipe:2},{engine:2}])for(const dt of[1/60,1/28]){const p=mk(id,tune),D=p.D;let t=0;while(D.ph==='tie'&&t<5){p.spin(dt);t+=dt;}assert.ok(t>1&&t<3,'ready soon');
 p.press=1;t=0;let peak=0;while(D.ph!=='done'&&t<12){const s=p.spin(dt);t+=dt;peak=Math.max(peak,s.om);assert.ok(Number.isFinite(s.om)&&D.rpm<=D.sp.eng.lim+1);}
 assert.ok(t>2.6&&t<8,`${id} ${JSON.stringify(tune)}: a pull of ${t.toFixed(1)} s`);assert.ok(p.log.includes('flame')&&p.log.includes('pop'));assert.ok(peak*GEO[id].R*3.6<300,'the rollers stay below three hundred');
 p.press=0;for(let q=0;q<9;q+=dt)p.spin(dt);assert.ok(D.row===8&&p.log.includes('stamp')&&D.rpm<D.sp.eng.idle*1.6,'figures printed, engine idling');
 // a second go begins with a clean sheet
 p.press=1;for(let q=0;q<.4;q+=dt)p.spin(dt);assert.equal(D.ph,'run');assert.equal(D.row,0);p.press=0;p.spin(dt);assert.equal(D.ph,'fall','let go too early: no figure');}
// lifting at the red line is as good as waiting for the limiter
{const p=mk('tsubame',{}),D=p.D;for(let q=0;q<3;q+=.016)p.spin(.016);p.press=1;while(D.rpm<D.sp.eng.red)p.spin(.016);p.press=0;p.spin(.016);assert.equal(D.ph,'done');}
// front, rear or all four turn on the rollers
for(const id of ids){const p=mk(id,{});for(let q=0;q<3;q+=.02)p.spin(.02);const s=p.spin(.02),d=p.D.sp.drive;assert.equal(s.front,d!=='RWD');assert.equal(s.rear,d!=='FWD');}

// --- the eye never leaves the room, however far the finger pulls ---
{const cam={x:0,y:0,z:0},p=mk('okami',{});Object.assign(p,{on:true,t:9,drag:0,dy:0,bob:0,snap:0,stop:0,cat:null,mode:'tune',D:null,v:{...EYE.tune,at:[...EYE.tune.at],up:0,left:0},cam:{p:{x:0,y:0,z:0},q:{x:0,y:0,z:0}},wires(){}});const U=new Proxy({},{get:()=>({value:{set(){}}})});
 Object.assign(p.g.v,{shop:{on:true,step(){},stand:()=>({})},look:c=>Object.assign(cam,c),cam:{projectionMatrix:{elements:new Array(16).fill(0)},projectionMatrixInverse:{copy(){return{invert(){}};}}},post:{U},room(){}});p.g.v.fx.U={uSmokeK:{}};p.g.v.cars[0].parts={};
 for(const k in EYE){p.cat=['tune','look'].includes(k)?null:k;p.eye=()=>EYE[k];for(let a=-7;a<7;a+=.13){p.drag=a;p.dy=Math.sin(a*3)*1.3;for(let i=0;i<40;i++)p.draw(.05);assert.ok(Math.abs(cam.z)<4.75&&cam.x>-5.4&&cam.x<5.95&&cam.y>.2&&cam.y<3.1,`${k} ${a.toFixed(2)}: ${cam.x.toFixed(2)} ${cam.y.toFixed(2)} ${cam.z.toFixed(2)}`);}}}
console.log('workshop: parts, paper, pull and walls all right');
