// The friend on the other end: a dashboard radio on the choose-your-rival page. Open a channel or dial one, see who answers, say when you are ready.
// What happens on the line is duel.js; this only shows it and presses its buttons.
import {CARS} from './cars.js';
const H=s=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild;};
export const SITE='https://gajuioredvmn.github.io/tiger-pass/';
/** inside a Claude page nothing may be sent out: the battle lives on the site of its own */
export const shut=()=>typeof window!=='undefined'&&(!!window.claude||/claudeusercontent|claude\.ai$/.test(location.host));
// ---- seven little lamps for a figure ----
const SEG=['M12 4H38L32 11H18Z','M40 6V33L34 29V13Z','M40 37V64L34 57V41Z','M12 66H38L32 59H18Z','M10 37V64L16 57V41Z','M10 6V33L16 29V13Z','M13 35L18 31H32L37 35L32 39H18Z'],ON={0:63,1:6,2:91,3:79,4:102,5:109,6:125,7:7,8:127,9:111,'-':64,' ':0};
export const lamps=t=>`<svg viewBox="0 0 ${t.length*50} 70" aria-label="${t}">${[...t].map((c,i)=>`<g transform="translate(${i*50} 0) skewX(-5)">${SEG.map((d,k)=>`<path d="${d}" class="${(ON[c]??0)>>k&1?'l':''}"/>`).join('')}</g>`).join('')}</svg>`;
const WHY={nobody:['沒人回應','請朋友先開頻道，再看一次號碼'],blocked:['接不上','找到朋友了。換到同一個 Wi-Fi 再試'],offline:['沒有網路','連不到配對站，看一下網路'],full:['頻道滿了','已經有兩個人在裡面'],ver:['版本不同','兩邊都重新整理，拿到同一版再連']};
const MOOD={pick:'在挑車',tune:'在改車',load:'在上山的路上',look:'在看成績單'};
export class Radio{
 /** o: play(k,opt) sounds; cb: call(host,code) · hang() · share() · duel() the running session or null · name(road) */
 constructor(root,cb,o){this.cb=cb;this.o=o;this.mode='';this.num='';
  const e=this.e=H(`<div class="radio"><i class="ant"></i><div class="lcd"><div class="num"></div><p class="msg"></p><i class="sig"><b></b><b></b><b></b><b></b></i></div><i class="spk"></i><i class="knob"></i><div class="low"></div></div>`);root.append(e);this.$=q=>e.querySelector(q);
  addEventListener('keydown',v=>{if(this.mode!=='dial'||!this.shown())return;if(/^\d$/.test(v.key))this.key(v.key);else if(v.key==='Backspace'){v.stopImmediatePropagation();this.key('<');}});}
 shown(){return this.e.offsetParent!==null;}
 tap(k='tok',v=.2,r=1.1){this.o.play(k,{v,r});}
 low(html,key){if(this.lk===key)return false;this.lk=key;this.$('.low').innerHTML=html;this.$('.low').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>this.press(b.dataset.a,b.dataset.v)));return true;}
 press(a,v){if(a==='open'){this.tap('detent',.5);this.mode='';this.cb.call(true);}else if(a==='dial'){this.tap('detent',.5);this.mode='dial';this.num='';this.draw();}else if(a==='key')this.key(v);else if(a==='hang'){this.tap('thud',.2,1.4);this.mode='';this.cb.hang();this.draw();}else if(a==='share'){this.tap();this.cb.share();}else if(a==='site')window.open(SITE,'_blank','noopener');else if(a==='check')window.open('tools/net.html','_blank','noopener');}
 key(v){this.tap('tok',.24,v==='<'?.8:1+.03*(+v||10));if(v==='<')this.num=this.num.slice(0,-1);else if(this.num.length<4)this.num+=v;if(this.num.length===4){const c=this.num;this.mode='';this.cb.call(false,c);}this.draw();}
 say(num,msg,sub=''){const a=this.$('.num'),k=num;if(this.nk!==k){this.nk=k;a.innerHTML=lamps(num);}const m=this.$('.msg');const t=msg+(sub?'\n'+sub:'');if(this.mk!==t){this.mk=t;m.innerHTML='';const b=document.createElement('b');b.textContent=msg;m.append(b);if(sub)m.append(document.createTextNode(sub));}}
 draw(){const D=this.cb.duel(),e=this.e;let st='off';
  if(shut()){this.say('----','雙人對戰','這一頁連不出去，要用 GitHub 版才能玩');this.low(`<button class="big" data-a="site">打開 GitHub 版</button>`,'site');}
  else if(!D){if(this.mode==='dial'){st='dial';this.say(this.num.padEnd(4,'-'),'輸入朋友的頻道','四個數字打完就自動接線');this.low('<div class="keys">'+[1,2,3,4,5,6,7,8,9,0,'<'].map(k=>`<button data-a="key" data-v="${k}" aria-label="${k==='<'?'刪除':k}">${k==='<'?'<svg viewBox="0 0 40 40"><path d="M14 9H36V31H14L4 20Z M19 15L29 25M29 15L19 25" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/></svg>':k}</button>`).join('')+'<button data-a="hang" class="x">不打了</button></div>','dial');}
   else{this.say('----','兩支手機，一條山路','各開各的車，同一秒起跑');this.low('<button class="big" data-a="open">開頻道<small>我來選路線</small></button><button class="big b" data-a="dial">輸入頻道<small>朋友已經開好</small></button>','off');}}
  else if(D.him){st='on';const h=D.him,c=CARS[h.car],n=c.name.split(' ')[0],w=D.wins,sc=w[0]+w[1]?`<em>你 ${w[0]}：${w[1]} 朋友</em>`:'';const mood=!D.live?'斷線了，重新接線中':h.ready?'準備好了':(MOOD[h.at]||'在挑車');
   this.say(D.code||'----',D.live?'朋友在線上':'斷線了',D.live?`來回 ${Math.max(1,Math.round(D.rtt*1000))} 毫秒`:'正在重新接，先不要離開');
   this.low(`<div class="him${h.ready?' ok':''}"><i style="background-image:url(data/sel/car_${h.car}.webp)"></i><div><small>朋友開</small><b>${n}</b><span>${mood}</span></div>${sc}<button data-a="hang" class="x">離開頻道</button></div>`,'him'+h.car+mood+sc);}
  else if(D.why){st='bad';const[a,b]=WHY[D.why]||WHY.nobody;this.say(D.code||'----',a,b);this.low(`<ol class="log">${D.steps.slice(-3).map(t=>`<li></li>`).join('')}</ol><button class="big b" data-a="${D.host?'open':'dial'}">再試一次</button><div class="two"><button data-a="check" class="x">連線檢查</button><button data-a="hang" class="x">離開頻道</button></div>`,'bad'+D.why+D.steps.length)&&this.$('.low').querySelectorAll('li').forEach((l,i)=>l.textContent=D.steps.slice(-3)[i]);}
  else if(D.host){st='wait';if(!D.code){this.say('    ','開頻道中',D.steps[D.steps.length-1]||'找一個空的號碼');this.low('<button data-a="hang" class="x">算了</button>','open0');}else{this.say(D.code,D.link.pc?'朋友來了，接線中':'等朋友進來',D.link.pc?'':'朋友按「輸入頻道」，打這四個數字');this.low('<button class="big" data-a="share">傳給朋友<small>點連結直接進來</small></button><button data-a="hang" class="x">關掉頻道</button>','wait');}}
  else{st='call';this.say(D.code,'呼叫中',D.steps[D.steps.length-1]||'找配對站');this.low('<button data-a="hang" class="x">不打了</button>','call');}
  e.dataset.st=st;const q=D&&D.live?D.rtt<.07?4:D.rtt<.13?3:D.rtt<.25?2:1:0;this.$('.sig').dataset.n=q;}
}
