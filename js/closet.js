// 換衣服：車邊按一下，鏡頭轉到他面前，三根衣桿：上衣、褲子、鞋子。點吊牌就換上，他自己會低頭看看新的
// Beside his own car he can put something else on. Three rails with paper tags; whatever is tapped he wears at once.
import {OWN,TOPS,LEGS,SHOES,TINT,WHO,lookOf,original,same,warm} from './wardrobe.js'
import {wear} from './driver-model.js'
import {PEOPLE} from './people.js'
const H=s=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild}
const cl=(v,a,b)=>v<a?a:v>b?b:v
/** the garments drawn with one pen on a piece of cloth of their own colour. c: the cloth, k: darker, l: lighter */
const TOP={
 coat:'<path class="c" d="M17 9 6 15 2 38l8 2 2-10v27h24V30l2 10 8-2-4-23-11-6-7 5z"/><path class="k" d="M17 9l7 5 7-5 1 6-8 6-8-6z"/><path class="n" d="M24 20v37M14 44h6M28 44h6"/>',
 bag:'<path class="c" d="M17 9 6 15 2 38l8 2 2-10v27h24V30l2 10 8-2-4-23-11-6-7 5z"/><path class="k" d="M17 9l7 4 7-4 2 7-9 5-9-5z"/><path class="n" d="M24 20v37"/><path class="s" d="M13 13 34 42"/><path class="p" d="M29 40h15v14H29z"/><path class="n" d="M29 45h15"/>',
 apron:'<path class="c" d="M16 9 5 16 3 28l9 2v26h24V30l9-2-2-12-11-7-8 4z"/><path class="p" d="M17 22h14l3 8v28H14V30z"/><path class="n" d="M17 22 19 11M31 22l-2-11M18 41h12"/>',
 hood:'<path class="c" d="M15 11 5 17 2 39l8 2 2-10v26h24V31l2 10 8-2-3-22-10-6-9 3z"/><path class="k" d="M14 12c0-8 20-8 20 0l-3 7c-4 3-10 3-14 0z"/><path class="n" d="M21 21v8M27 21v8M16 45l4-5h8l4 5v7H16z"/>',
 shirt:'<path class="c" d="M16 8 5 14 3 28l9 2v27h24V30l9-2-2-14-11-6-8 4z"/><path class="p" d="M20 12h8v45h-8z"/><path class="k" d="M16 8l8 5-5 6zM32 8l-8 5 5 6z"/><path class="n" d="M20 14v43M28 14v43"/>',
 check:'<path class="c" d="M16 8 5 14 2 38l8 2 2-10v27h24V30l2 10 8-2-3-24-11-6-8 4z"/><path class="n" d="M17 14v43M31 14v43M12 27h24M12 38h24M12 49h24M5 24l7 2M43 24l-7 2"/><path class="k" d="M16 8l8 5-5 6zM32 8l-8 5 5 6z"/>',
 track:'<path class="c" d="M17 8 6 14 2 39l8 2 2-11v27h24V30l2 11 8-2-4-25-11-6z"/><path class="p" d="M12 26h24v5H12zM4 27l7 2-1 4-7-2zM44 27l-7 2 1 4 7-2z"/><path class="k" d="M17 5h14v6l-7 3-7-3z"/><path class="n" d="M24 13v44"/>',
 denim:'<path class="c" d="M16 8 5 14 2 39l8 2 2-11v24h24V30l2 11 8-2-3-25-11-6-8 5z"/><path class="k" d="M16 8l8 6-6 6zM32 8l-8 6 6 6z"/><path class="s" d="M12 24h24M14 50h20"/><path class="n" d="M24 15v39M15 27h6v6h-6zM27 27h6v6h-6z"/>',
 wind:'<path class="c" d="M16 10 5 16 2 40l8 2 2-11v26h24V31l2 11 8-2-3-24-11-6-8 3z"/><path class="k" d="M15 12c0-9 18-9 18 0l-4 6h-10z"/><path class="p" d="M12 33 36 24v6L12 39z"/><path class="n" d="M24 18v39"/>'}
const TOPART=['bag','apron','hood','shirt','coat','check'],LEG=(x)=>`<path class="c" d="${x[0]}"/>${x[1]}`
const LEGART=[
 LEG(['M13 6h22l2 26-2 24h-9l-2-26-2 26h-9l-2-24z','<path class="k" d="M13 6h22v5H13zM13 51h9l0 6h-9zM26 51h9v6h-9z"/><path class="n" d="M24 12v8"/>']),
 LEG(['M14 6h20l5 24-3 24h-9l-3-22-3 22h-9L9 30z','<path class="k" d="M14 6h20v4H14zM12 51h10v4H12zM26 51h10v4H26z"/><path class="n" d="M15 26c3 3 5 3 8 1M33 26c-3 3-5 3-8 1M14 42c3 2 5 2 7 0"/>']),
 LEG(['M13 6h22l2 51H26l-2-29-2 29H11z','<path class="s" d="M14 7h20M15 11v44M33 11v44"/><path class="n" d="M24 9v12M16 32h6v7h-6zM26 32h6v7h-6z"/>']),
 LEG(['M13 6h22l1 51h-9l-3-31-3 31h-9z','<path class="n" d="M18 10l-1 44M30 10l1 44M24 9v11M15 10l3 8M33 10l-3 8"/><path class="k" d="M13 6h22v4H13z"/>']),
 LEG(['M13 6h22l3 51H27l-3-28-3 28H10z','<path class="p" d="M10 27h9v11H10zM29 27h9v11h-9z"/><path class="n" d="M10 31h9M29 31h9M24 9v11"/><path class="k" d="M13 6h22v4H13z"/>']),
 LEG(['M13 6h22l3 48H27l-3-25-3 25H10z','<path class="n" d="M13 40h9v8h-9zM15 13h5M28 13h5M24 9v11"/><path class="k" d="M10 50h11v5H10zM27 50h11v5H27z"/>'])]
const SHOEART=[
 '<path class="c" d="M5 38c6-1 10-8 12-14l11 3c2 6 8 10 15 12v7H5z"/><path class="p" d="M4 45h40v5c-14 3-28 3-40 1z"/><path class="n" d="M20 29l8 3M18 33l9 3M9 40c6 0 10-2 13-5"/>',
 '<path class="c" d="M5 30c4-2 8-2 12-1 6 6 16 6 26 11v6H5z"/><path class="k" d="M4 45h40v5H4z"/><path class="n" d="M17 29c-1 5-6 7-12 7"/>',
 '<path class="c" d="M7 24h12c3 7 12 11 24 14v7H7z"/><path class="p" d="M34 35c5 1 9 3 9 6v4H32zM6 45h38v4H6z"/><path class="n" d="M20 28l5-2M23 32l5-2M27 35l5-2M8 30h10"/>',
 '<path class="c" d="M5 28h13c5 5 14 8 25 10v7H5z"/><path class="p" d="M4 45h40v5H4z"/><path class="s" d="M8 41c8 0 14-4 20-7"/><path class="n" d="M19 29l5-2M23 32l5-2"/>',
 '<path class="c" d="M7 15h13l2 13c5 5 14 7 21 9v8H7z"/><path class="k" d="M6 45h38v3l-3 3H9l-3-3zM7 15h13v4H7z"/><path class="n" d="M21 23l5-1M22 28l5-2M26 32l5-2M8 30h12"/>',
 '<path class="c" d="M9 5h14v28c6 2 14 3 19 8v5H9z"/><path class="k" d="M8 45h36v5H8zM9 5h14v4H9z"/><path class="n" d="M12 14v26M23 33c-4 1-8 1-13 0"/>']
const art=(s,c)=>`<svg viewBox="0 0 48 62" style="--c:#${c}" aria-hidden="true">${s}</svg>`
export class Closet{
 /** o: g ui S save snd */
 constructor(o){Object.assign(this,o);this.on=false;this.job=0
  const e=this.e=H(`<section class="scr" id="closet" aria-label="換衣服"><div class="who"><b></b><span></span></div><div class="rails">${['top','leg','shoe'].map((k,i)=>`<div class="rail" data-k="${i}"><i></i><div class="tags"></div></div>`).join('')}</div><div class="end"><button data-a="own">穿回自己的</button><button data-a="done" class="ok"><b>就這樣</b></button></div></section>`)
  this.ui.r.append(e);this.ui.s.closet=e
  e.addEventListener('click',v=>{const b=v.target.closest('button');if(!b)return;v.stopPropagation();if(b.dataset.a==='done')this.close();else if(b.dataset.a==='own')this.put(original(this.id),-1);else if(b.dataset.j){const l=lookOf(this.id),k=+b.dataset.k;l[k]=+b.dataset.j;this.put(l,k)}})
  // a finger beside the rails walks round him
  let f=null;const X=v=>this.rot()?v.clientY:v.clientX
  e.addEventListener('pointerdown',v=>{if(!v.target.closest('button,.rails'))f={id:v.pointerId,x:X(v)}});e.addEventListener('pointermove',v=>{if(!f||v.pointerId!==f.id)return;const x=X(v),w=this.g.foot;if(w?.fit_)w.fit_.turn((x-f.x)/(this.ui.u||1)*.0085);f.x=x});const up=()=>{f=null};e.addEventListener('pointerup',up);e.addEventListener('pointercancel',up)}
 fill(){const id=this.id,i=WHO.indexOf(id),P=PEOPLE.find(p=>p.car===id),q=s=>this.e.querySelector(s);this.e.style.setProperty('--pc',P?.c||'#ffc448');q('.who b').textContent=P?.n||'';q('.who span').textContent=P?.job||''
  const rows=[[[OWN[i],TOP[TOPART[i]],TINT.own[i]],...TOPS.map((n,j)=>[n,TOP[['track','denim','wind'][j]],TINT.tops[j]])],LEGS.map((n,j)=>[n,LEGART[j],TINT.legs[j]]),SHOES.map((n,j)=>[n,SHOEART[j],TINT.shoes[j]])],own=original(id)
  this.e.querySelectorAll('.tags').forEach((t,k)=>{t.innerHTML=rows[k].map(([n,s,c],j)=>`<button data-k="${k}" data-j="${j}" class="${own[k]===j?'own':''}" style="--r:${((j*37+k*23)%7-3)*.55}deg" aria-label="${n}">${art(s,c)}<span>${n}</span></button>`).join('')});this.mark()}
 mark(){const l=lookOf(this.id);this.e.querySelectorAll('.tags button').forEach(b=>{const on=l[+b.dataset.k]===+b.dataset.j;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});this.e.classList.toggle('mine',same(l,original(this.id)))}
 open(){const w=this.g.foot;if(this.on||!w||!w.canFit||!w.fit(true))return false;this.on=true;this.id=w.car.id;this.fill();this.ui.r.classList.add('dressing');this.e.classList.add('on');this.snd.play('detent',{v:.2,r:1.1});warm(this.id,'legs');warm(this.id,'shoes');return true}
 async put(l,k){const id=this.id,n=++this.job,w=this.g.foot,was=lookOf(id);if(same(l,was))return;this.snd.play('tok',{v:.22,r:1.1});const b=k>=0&&this.e.querySelector(`.tags [data-k="${k}"][data-j="${l[k]}"]`);if(b)b.classList.add('wait')
  try{const a=await wear(id,l);if(n===this.job&&a&&this.g.foot===w&&w)w.dress(a,k)
   this.S.look={...(this.S.look||{}),[id]:lookOf(id)};if(same(lookOf(id),original(id)))delete this.S.look[id];this.save()}
  catch(e){const n=this.e.querySelector('.who span');n.textContent='這件還沒送到，再點一次'}
  if(b)b.classList.remove('wait');if(this.on&&id===this.id)this.mark()}
 close(){if(!this.on)return;this.on=false;this.job++;this.e.classList.remove('on');this.ui.r.classList.remove('dressing');this.g.foot?.fit(false);this.snd.play('detent',{v:.2,r:.9})}
 /** every frame: whoever walks off, gets in or falls out of the scene has finished dressing */
 frame(){const w=this.g.foot;if(this.on&&(!w||!w.fit_||this.g.state!=='race'))this.close()}
}
