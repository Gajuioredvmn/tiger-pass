// Two phones find each other by a four-digit channel and then talk directly, phone to phone. This file knows nothing about cars.
//
//   const L=new Link({host,code,ver},on)   host:true opens a channel, host:false calls one
//   L.say(o)     arrives for certain, in order (JSON)
//   L.wave(buf)  arrives at once or not at all (ArrayBuffer, first byte 8 or more)
//   L.now()      seconds on the one clock both phones share
//   on: ready(code) the channel is ours · up() · down() · msg(o) · wave(DataView) · fail(why) · step(text)
//
// To find each other the phones need a meeting place. Two kinds are tried at the same time, either may be down: the free PeerJS exchange, and public MQTT
// boards, where everything is sealed with the channel number first. They carry the introduction and nothing else; the race never passes through them.
const VOICE='ichizan-niko-',qs=typeof location==='undefined'?new URLSearchParams():new URLSearchParams(location.search);
const TEST=qs.get('peer'),BOARD=qs.get('mqtt');// ?peer=127.0.0.1:9000 meets on a test exchange of one's own, ?mqtt=ws://127.0.0.1:9001 on a board of one's own
export const ICE=TEST||BOARD?[]:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']},{urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'}];
export const BOARDS=BOARD?[BOARD]:TEST?[]:['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const clock=()=>performance.now()/1000,rnd=n=>Array.from({length:n},()=>'abcdefghijkmnpqrstuvwxyz23456789'[Math.random()*32|0]).join('');
export const newCode=()=>String(1000+Math.random()*9000|0);

/** the PeerJS exchange: everybody there has a name, letters are passed on by name */
class Exchange{
 constructor(name,h){this.name=name;this.key=rnd(12);this.h=h;this.n=0;this.open();}
 open(){if(this.dead)return;clearTimeout(this.tm);let ws;const u=(TEST?'ws://'+TEST:'wss://0.peerjs.com')+`/peerjs?key=peerjs&id=${this.name}&token=${this.key}&version=1.5.4`;
  try{ws=this.ws=new WebSocket(u);}catch(e){this.later();return;}
  ws.onmessage=e=>{if(this.ws!==ws)return;let m;try{m=JSON.parse(e.data);}catch(_){return;}this.h.tap&&this.h.tap('收到 '+m.type+(m.src?' '+String(m.src).slice(-8):'')+(m.payload&&m.payload.k?' '+m.payload.k:m.payload&&m.payload.msg?' '+m.payload.msg:''));
   if(m.type==='OPEN'){this.up=true;this.n=0;this.h.up(this);}else if(m.type==='ID-TAKEN')this.h.taken(this);else if(m.type==='EXPIRE')this.h.none(this);else if(m.type==='ERROR')ws.close();else if(m.payload&&m.src)this.h.got(m.payload,this,m.src);};
  ws.onclose=e=>{if(this.ws===ws){this.up=false;this.h.tap&&this.h.tap('配對站關線 '+e.code+(e.reason?' '+e.reason:''));this.later();}};
  clearInterval(this.hb);this.hb=setInterval(()=>{if(ws.readyState===1)ws.send('{"type":"HEARTBEAT"}');},5000);}
 later(){if(!this.dead){clearTimeout(this.tm);this.tm=setTimeout(()=>this.open(),Math.min(9000,600*2**this.n++));}}
 send(o,to){if(this.up&&this.ws.readyState===1){this.ws.send(JSON.stringify({type:'OFFER',payload:o,dst:to}));this.h.tap&&this.h.tap('送出 '+o.k+' 給 '+String(to).slice(-8));}}
 wake(){if(!this.dead&&(!this.ws||this.ws.readyState>1)){this.n=0;this.open();}}
 close(){this.dead=true;clearInterval(this.hb);clearTimeout(this.tm);const w=this.ws;this.ws=null;if(w)try{w.close();}catch(e){}}
}

// ---- just enough MQTT 3.1.1 to leave and read notes on a public board ----
const te=typeof TextEncoder==='undefined'?null:new TextEncoder(),td=te&&new TextDecoder();
const str=s=>{const b=te.encode(s);return[b.length>>8,b.length&255,...b];};
const pkt=(t,b)=>{const l=[];let n=b.length;do{let d=n%128;n=n/128|0;if(n)d|=128;l.push(d);}while(n);const o=new Uint8Array(1+l.length+b.length);o[0]=t;o.set(l,1);o.set(b,1+l.length);return o;};
class Board{
 constructor(url,seal,host,h){this.url=url;this.seal=seal;this.host=host;this.h=h;this.n=0;this.open();}
 open(){if(this.dead)return;clearTimeout(this.tm);let ws,buf=new Uint8Array(0);try{ws=this.ws=new WebSocket(this.url,'mqtt');}catch(e){this.later();return;}ws.binaryType='arraybuffer';
  const topic=this.seal.topic+(this.host?'/h':'/g');
  ws.onopen=()=>ws.send(pkt(0x10,[...str('MQTT'),4,2,0,60,...str('ich'+rnd(14))]));
  ws.onmessage=e=>{if(this.ws!==ws)return;const a=new Uint8Array(e.data),c=new Uint8Array(buf.length+a.length);c.set(buf);c.set(a,buf.length);buf=c;
   for(;;){let n=0,m=1,i=1;for(;i<buf.length;i++){n+=(buf[i]&127)*m;m*=128;if(!(buf[i]&128))break;}if(i>=buf.length||buf.length<i+1+n)return;const t=buf[0]>>4,q=buf[0]>>1&3,b=buf.slice(i+1,i+1+n);buf=buf.slice(i+1+n);
    if(t===2){if(b[1]){ws.close();return;}ws.send(pkt(0x82,[0,1,...str(topic),0]));}
    else if(t===9){this.up=true;this.n=0;this.h.up(this);}
    else if(t===3){const k=(b[0]<<8|b[1])+2+(q?2:0);this.seal.open(b.slice(k)).then(o=>o&&this.h.got(o,this),()=>{});}}};
  ws.onclose=e=>{if(this.ws===ws){this.up=false;this.h.tap&&this.h.tap('備用站關線 '+this.url.split('/')[2]+' '+e.code);this.later();}};
  clearInterval(this.hb);this.hb=setInterval(()=>{if(ws.readyState===1)ws.send(new Uint8Array([0xC0,0]));},25000);}
 later(){if(!this.dead){clearTimeout(this.tm);this.tm=setTimeout(()=>this.open(),Math.min(15000,1500*2**this.n++));}}
 send(o){const ws=this.ws;if(this.up)this.seal.shut(o).then(b=>{if(ws.readyState===1)ws.send(pkt(0x30,[...str(this.seal.topic+(this.host?'/g':'/h')),...b]));},()=>{});}
 wake(){if(!this.dead&&(!this.ws||this.ws.readyState>1)){this.n=0;this.open();}}
 close(){this.dead=true;clearInterval(this.hb);clearTimeout(this.tm);const w=this.ws;this.ws=null;if(w)try{w.close();}catch(e){}}
}
/** notes on a public board are sealed: only somebody who knows the channel number finds and reads them */
async function makeSeal(code){const S=crypto.subtle,b=te.encode(VOICE+code);const h=new Uint8Array(await S.digest('SHA-256',b)),topic='ichizan/'+Array.from(h.slice(0,10),v=>v.toString(16).padStart(2,'0')).join('');
 const k=await S.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:te.encode(topic),iterations:60000},await S.importKey('raw',b,'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 return{topic,async shut(o){const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await S.encrypt({name:'AES-GCM',iv},k,te.encode(JSON.stringify(o)))),r=new Uint8Array(12+c.length);r.set(iv);r.set(c,12);return r;},
  async open(b){return JSON.parse(td.decode(await S.decrypt({name:'AES-GCM',iv:b.slice(0,12)},k,b.slice(12))));}};}

export class Link{
 constructor(o,on){this.o=o;this.on=on;this.host=!!o.host;this.code=o.code||newCode();this.id=rnd(12);this.roads=[];this.live=false;this.dead=false;this.n=0;this.off=0;this.synced=false;this.rtt=0;this.sm=[];this.heard=0;this.t0=clock();this.early=[];this.log=[];this.seen={};
  this.meet();this.tm=setInterval(()=>this.beat(),250);this.wk=()=>{if(!document.hidden)for(const r of this.roads)r.wake();};if(typeof document!=='undefined')document.addEventListener('visibilitychange',this.wk);}
 note(t){this.log.push(`${(clock()-this.t0).toFixed(1)}s ${t}`);if(this.log.length>40)this.log.shift();this.on.step&&this.on.step(t);}
 /** go to the meeting places */
 meet(){for(const r of this.roads)r.close();this.roads=[];const code=this.code,h={tap:this.o.tap,up:r=>{this.note((r instanceof Exchange?'配對站':'備用站')+'連上了');if(this.host&&!this.told){this.told=1;this.on.ready(this.code);}if(!this.host){if(!this.pc)this.dial();else this.knock(r);}},
   taken:()=>{if(this.host&&!this.live&&!this.o.code){this.note('號碼有人用，換一個');this.code=newCode();this.told=0;this.meet();}},none:()=>{this.seen.none=clock();},got:(m,r,src)=>this.got(m,r,src)};
  const via=this.o.via;/* the check page tries one kind at a time */if(via!=='board')this.roads.push(new Exchange(this.host?VOICE+code:VOICE+'g-'+this.id,h));
  if(via!=='exchange'&&BOARDS.length&&typeof crypto!=='undefined'&&crypto.subtle)makeSeal(code).then(s=>{if(!this.dead&&this.code===code)for(const u of BOARDS)this.roads.push(new Board(u,s,this.host,h));},()=>{});}
 out(o,road,to){for(const r of road?[road]:this.roads)r.send(o,to||(this.host?this.peer:VOICE+this.code));}
 // ---- the straight line ----
 make(){this.drop();const pc=this.pc=new RTCPeerConnection({iceServers:ICE});this.wait=[];
  const c=this.c=pc.createDataChannel('c',{negotiated:true,id:0}),s=this.s=pc.createDataChannel('s',{negotiated:true,id:1,ordered:false,maxRetransmits:0});s.binaryType=c.binaryType='arraybuffer';
  const go=()=>{if(this.pc===pc&&c.readyState==='open'&&s.readyState==='open'&&!this.live){this.live=true;this.heard=clock();this.sm=[];this.synced=false;this.pings=0;this.note('接上了');for(let i=0;i<8;i++)setTimeout(()=>this.ping(),i*45);}};
  c.onopen=s.onopen=go;c.onclose=()=>{if(this.pc===pc)this.lost();};
  c.onmessage=e=>{if(this.pc!==pc)return;this.heard=clock();let o;try{o=JSON.parse(e.data);}catch(_){return;}if(o&&typeof o==='object')this.up_?this.on.msg(o):this.held.push(o);};
  s.onmessage=e=>{if(this.pc!==pc||!(e.data instanceof ArrayBuffer)||!e.data.byteLength)return;this.heard=clock();const v=new DataView(e.data),k=v.getUint8(0);if(k===1){if(v.byteLength<9)return;const b=new DataView(new ArrayBuffer(17));b.setUint8(0,2);b.setFloat64(1,v.getFloat64(1));b.setFloat64(9,clock());this.wave(b.buffer);}else if(k===2){if(v.byteLength>=17)this.pong(v.getFloat64(1),v.getFloat64(9));}else if(this.up_)this.on.wave(v);};
  pc.onicecandidate=e=>{if(this.pc===pc&&e.candidate&&e.candidate.candidate)this.out({k:'ice',g:this.g||this.id,n:this.n,c:e.candidate.toJSON()});};
  pc.onconnectionstatechange=()=>{if(this.pc!==pc)return;const s=pc.connectionState;if(s==='failed'){this.note('接不上，再試');if(this.live)this.lost();else if(!this.host)this.dial();}else if(s==='connecting')this.note('找到朋友，接線中');};
  this.held=[];return pc;}
 drop(){const pc=this.pc;this.pc=null;if(pc)try{pc.close();}catch(e){}}
 dial(){if(this.dead||this.host)return;this.n++;this.at=clock();const pc=this.make(),n=this.n;pc.createOffer().then(d=>pc.setLocalDescription(d)).then(()=>{if(this.pc===pc&&n===this.n)this.knock();}).catch(e=>this.note('出錯 '+e.message));}
 /** tell the other phone where we can be reached; said again until it answers */
 knock(road){const d=this.pc&&this.pc.localDescription;if(d&&!this.live&&!this.host)this.out({k:'offer',g:this.id,n:this.n,v:this.o.ver,sdp:d.sdp},road);}
 got(o,road,src){if(this.dead||!o||typeof o!=='object')return;
  if(this.host){
   if(o.k==='offer'&&typeof o.sdp==='string'){
    if(o.v!==this.o.ver){this.out({k:'ver',g:o.g,v:this.o.ver},road,src);this.on.fail('ver',o.v);return;}
    if(this.live&&o.g!==this.g){this.out({k:'full',g:o.g},road,src);return;}
    if(src)this.peer=src;
    if(this.pc&&o.g===this.g&&o.n===this.n){const d=this.pc.localDescription;if(d&&!this.live)this.out({k:'answer',g:o.g,n:o.n,sdp:d.sdp},road,src);return;}
    if(this.live)this.lost();this.g=o.g;this.n=o.n;this.note('朋友來敲門');const pc=this.make();
    pc.setRemoteDescription({type:'offer',sdp:o.sdp}).then(()=>{this.flushIce(pc);return pc.createAnswer();}).then(d=>pc.setLocalDescription(d)).then(()=>{if(this.pc===pc)this.out({k:'answer',g:o.g,n:o.n,sdp:pc.localDescription.sdp});}).catch(e=>this.note('出錯 '+e.message));
   }else if(o.k==='ice')this.ice(o);
  }else if(o.g===this.id){
   if(o.k==='answer'&&o.n===this.n&&this.pc&&this.pc.signalingState==='have-local-offer'){const pc=this.pc;this.seen.answer=1;pc.setRemoteDescription({type:'answer',sdp:o.sdp}).then(()=>this.flushIce(pc)).catch(e=>this.note('出錯 '+e.message));}
   else if(o.k==='ice')this.ice(o);
   else if(o.k==='full'){this.close();this.on.fail('full');}
   else if(o.k==='ver'){this.close();this.on.fail('ver',o.v);}}}
 ice(o){const me=this.host?this.g:this.id;if(!o.c)return;if(o.g!==me||o.n!==this.n||!this.pc){if(this.host){this.early.push(o);if(this.early.length>60)this.early.shift();}return;}if(this.pc.remoteDescription)this.pc.addIceCandidate(o.c).catch(()=>{});else this.wait.push(o.c);}
 flushIce(pc){if(this.pc!==pc)return;const me=this.host?this.g:this.id;for(const c of this.wait.splice(0).concat(this.early.filter(o=>o.g===me&&o.n===this.n).map(o=>o.c)))pc.addIceCandidate(c).catch(()=>{});this.early=[];}
 // ---- one clock: the host's. The quickest answers tell the time best ----
 ping(){if(!this.live)return;const b=new DataView(new ArrayBuffer(9));b.setUint8(0,1);b.setFloat64(1,clock());this.wave(b.buffer);}
 pong(t0,th){const t=clock(),r=t-t0;if(!(r>=0&&r<5))return;this.sm.push({r,o:th+r/2-t});if(this.sm.length>24)this.sm.shift();this.rtt=this.rtt?this.rtt+(r-this.rtt)*.15:r;
  const b=[...this.sm].sort((a,b)=>a.r-b.r).slice(0,5).map(q=>q.o).sort((a,b)=>a-b),w=this.host?0:b[b.length>>1],d=w-this.off;if(!this.synced||Math.abs(d)>.25)this.off=w;else this.off+=Math.max(-.0015,Math.min(.0015,d));
  if(!this.synced&&this.sm.length>=5){this.synced=true;this.up_=true;this.note(`來回 ${Math.round(b.length&&Math.min(...this.sm.map(q=>q.r))*1000)} 毫秒`);this.on.up();for(const o of this.held.splice(0))this.on.msg(o);}}
 now(){return clock()+this.off;}
 beat(){if(this.dead)return;const t=clock();
  if(this.live){this.ping();if(t-this.heard>4)this.lost();return;}
  if(this.host)return;
  if(this.pc&&t-(this.at||0)>14){this.dial();return;}
  if((this.kn=(this.kn||0)+1)%9===0)this.knock();
  if(!this.warned&&t-this.t0>13&&!this.up_){const any=this.roads.some(r=>r.up);this.warned=1;this.on.fail(!any?'offline':this.seen.answer?'blocked':'nobody');}}
 lost(){if(!this.live)return;this.live=false;this.synced=false;const was=this.up_;this.up_=false;this.note('斷線了');this.drop();if(was)this.on.down();if(!this.host&&!this.dead){this.t0=clock();this.warned=1;setTimeout(()=>{if(!this.live&&!this.dead)this.dial();},400);}}
 say(o){if(this.live&&this.c.readyState==='open')try{this.c.send(JSON.stringify(o));return true;}catch(e){}return false;}
 wave(b){const s=this.s;if(this.live&&s.readyState==='open'&&s.bufferedAmount<6000)try{s.send(b);}catch(e){}}
 close(){if(this.dead)return;this.dead=true;clearInterval(this.tm);if(typeof document!=='undefined')document.removeEventListener('visibilitychange',this.wk);const pc=this.pc;this.pc=null;this.live=false;setTimeout(()=>{if(pc)try{pc.close();}catch(e){}for(const r of this.roads)r.close();},260);}
}
