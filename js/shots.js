// Every lens the comic owns. A shot knows what it is about and where the lens stands; which of them are used, and when, is decided in storyboard.js.
// Pure geometry: the cars are the recorded ones, k is the side of the car the lens stands on (1 right, -1 left), u runs from 0 to 1 while the panel is alive.
import {local} from './cam.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,D=180/Math.PI;
/** like local(), but along the way the car really moves: in a slide the nose may point anywhere */
export const along=(c,x,y,z)=>{const h=c.spd>3?(c.vh??c.psi):c.psi,a=Math.cos(h),s=Math.sin(h);return{x:c.x+a*x-s*z,y:c.y-c.zcg+y+(c.pit||0)*x,z:c.z+s*x+a*z};};
const mid=(a,b,t=.5)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)}),far=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z),hold=(size,p,q)=>cl(2*Math.atan(size/Math.max(far(p,q),1.5))*D,4,72);
/** who runs in front and who behind */
export const order=E=>E.c.s>=E.o.s?[E.c,E.o]:[E.o,E.c];
const outer=E=>-Math.sign(E.T.at(E.T.k,E.c.s)||E.k)||1;// the outside of the bend: right-hand bends have positive curvature
/** a lens that stands by the road at s, a little inside whatever closes it on that side; over: how far beyond */
const post=(E,s,k,h,over=-.35)=>E.T.pos(s,k*(E.T.lim(s,k>0)+over),h,{});
/** a point beside the road, however far away: s along it, d across, h over the middle of it */
const spot=(T,s,d,h)=>{const o=T.pos(s,0,0,{}),t=T.th_(s);return{x:o.x-Math.sin(t)*d,y:o.y+h,z:o.z+Math.cos(t)*d};};
const flat=(E,a)=>{const h=E.T.th_(E.c.s)+a;return{x:Math.cos(h),y:0,z:Math.sin(h)};};
// one: about one car · two: both have to be in it · seat: from the driver's eyes (yaw to the right, pitch up, degrees of view)
export const SHOTS={
 // ---- the car itself ----
 hero:  {one:1,cam:E=>({p:along(E.c,4.9-.5*E.u,.38,2.1*E.k),q:local(E.c,.25,.54,0),fov:43,roll:-.10*E.k})},
 low:   {one:1,cam:E=>({p:along(E.c,3.5-.3*E.u,.19,1.35*E.k),q:local(E.c,.55,.60,0),fov:64,roll:-.15*E.k})},
 rear:  {one:1,cam:E=>({p:along(E.c,-4.7-.3*E.u,.40,2.3*E.k),q:local(E.c,.8,.58,0),fov:46,roll:-.07*E.k})},
 away:  {one:1,cam:E=>({p:along(E.c,-10-3*E.u,1.0,1.4*E.k),q:along(E.c,7,.4,0),fov:35,roll:.04*E.k})},
 side:  {one:1,cam:E=>({p:along(E.c,-.3+.4*E.u,.74,5.3*E.k),q:along(E.c,.15,.60,0),fov:43})},
 roof:  {one:1,cam:E=>({p:along(E.c,-6.0,4.0,2.3*E.k),q:along(E.c,3.2,.2,0),fov:44,roll:.06*E.k})},
 top:   {one:1,flat:1,cam:E=>{const c=E.c;return{p:{x:c.x,y:c.y+15-1.5*E.u,z:c.z},q:{x:c.x,y:c.y,z:c.z},fov:40,up:flat(E,.55*E.k)};}},
 heli:  {one:1,wide:1,calm:.5,cam:E=>({p:along(E.c,-20+3*E.u,15,13*E.k),q:along(E.c,7,0,0),fov:38,roll:.07*E.k})},
 wheelF:{one:1,macro:1,cam:E=>({p:local(E.c,2.85,.25,1.68*E.k),q:local(E.c,1.22,.31,.76*E.k),fov:37,roll:-.13*E.k})},
 wheelR:{one:1,macro:1,cam:E=>({p:local(E.c,-3.0,.23,1.62*E.k),q:local(E.c,-1.28,.34,.74*E.k),fov:39,roll:.11*E.k})},
 lamp:  {one:1,macro:1,cam:E=>({p:local(E.c,3.6-.2*E.u,.60,1.05*E.k),q:local(E.c,1.9,.56,.36*E.k),fov:34,roll:-.12*E.k})},
 tail:  {one:1,macro:1,cam:E=>({p:local(E.c,-3.8,.78,1.0*E.k),q:local(E.c,-2.0,.66,.28*E.k),fov:35,roll:.09*E.k})},
 pipe:  {one:1,macro:1,cam:E=>({p:local(E.c,-3.9,.30,.9*E.k),q:local(E.c,-1.9,.42,.30*E.k),fov:40,roll:-.10*E.k})},
 man:   {one:1,macro:1,cam:E=>({p:local(E.c,1.95,1.06,-2.05),q:local(E.c,-.30,.97,-.32),fov:29})},
 // ---- a lens that stands still by the road while they come and go ----
 stand: {one:1,still:1,cam:E=>{const k=outer(E),p=post(E,E.s0+8,k,.62);return{p,q:local(E.c,.2,.5,0),fov:hold(2.05,p,E.c),roll:.05*k};}},
 fence: {one:1,still:1,rail:1,cam:E=>{const p=post(E,E.s0+5,E.k,1.28,1.25);return{p,q:local(E.c,.4,.5,0),fov:hold(2.5,p,E.c)};}},
 skim:  {one:1,still:1,cam:E=>{const p=E.T.pos(E.s0+3.4,E.c.d+1.25*E.k,.13,{});return{p,q:local(E.c,.4,.62,0),fov:68,roll:.10*E.k};}},
 ahead: {one:1,still:1,cam:E=>{const p=E.T.pos(E.s0+46,mix(E.c.d,0,.5),1.0,{});return{p,q:local(E.c,.5,.5,0),fov:hold(1.75,p,E.c)};}},
 leave: {one:1,still:1,cam:E=>{const k=outer(E),p=post(E,E.s0-7,k,.55,-.7);return{p,q:local(E.c,0,.5,0),fov:hold(2.3,p,E.c),roll:-.05*k};}},
 gone:  {one:1,still:1,cam:E=>{const p=E.T.pos(E.s0-34,mix(E.c.d,0,.5),.95,{});return{p,q:local(E.c,0,.5,0),fov:hold(1.9,p,E.c),roll:.03};}},
 ledge: {one:1,still:1,cam:E=>{const k=-outer(E),p=post(E,E.s0+11,k,2.9,-.25);return{p,q:local(E.c,.2,.4,0),fov:hold(2.3,p,E.c),roll:-.06*k};}},
 // ---- more ways round one car ----
 wing:  {one:1,macro:1,cam:E=>({p:local(E.c,-2.75,1.34,.62*E.k),q:local(E.c,1.2,.92,-.10*E.k),fov:56,roll:.05*E.k})},
 front: {one:1,cam:E=>({p:along(E.c,6.4-.4*E.u,.26,.05),q:local(E.c,.9,.56,0),fov:33})},
 badge: {one:1,macro:1,cam:E=>({p:local(E.c,1.1,.62,3.1*E.k),q:local(E.c,-.30,.58,.85*E.k),fov:37,roll:-.08*E.k})},
 sky:   {one:1,cam:E=>({p:along(E.c,3.5,.12,2.1*E.k),q:local(E.c,-.4,1.10,0),fov:62,roll:.17*E.k})},
 crane: {one:1,calm:.25,cam:E=>({p:along(E.c,9.6,5.4,4.0*E.k),q:along(E.c,-.4,.1,0),fov:32,roll:-.05*E.k})},
 dutch: {one:1,cam:E=>({p:along(E.c,4.7-.3*E.u,1.05,2.8*E.k),q:local(E.c,.35,.52,0),fov:39,roll:.35*E.k})},
 flank: {one:1,cam:E=>({p:along(E.c,-3.2,.17,2.7*E.k),q:local(E.c,.9,.50,0),fov:58,roll:.11*E.k})},
 hood:  {one:1,cam:E=>({p:along(E.c,4.6,3.4,.35*E.k),q:along(E.c,.1,.2,0),fov:45,roll:.20*E.k})},
 mirror:{one:1,macro:1,cam:E=>({p:local(E.c,2.1,1.18,-1.75),q:local(E.c,.42,.95,-.78),fov:23,roll:-.06})},
 plate: {one:1,macro:1,cam:E=>({p:local(E.c,4.5-.2*E.u,.40,-.25*E.k),q:local(E.c,1.9,.46,0),fov:31,roll:.07*E.k})},
 // ---- both of them ----
 duo:   {two:1,cam:E=>{const[l,f]=order(E),z=Math.sign(f.d-l.d)||1;return{p:along(l,7.2-.6*E.u,.44,-1.4*z),q:mid(local(l,.3,.55,0),local(f,.3,.55,0),.42),fov:42,roll:.06*z};}},
 tele:  {two:1,still:1,cam:E=>{const[l,f]=order(E),p=E.T.pos(E.s0+(l.s-E.c.s)+58,0,1.15,{}),q=mid(local(l,.5,.55,0),local(f,.5,.55,0),.35);return{p,q,fov:hold(2.1,p,q)};}},
 pair:  {two:1,cam:E=>{const[l,f]=order(E),g=Math.max(0,l.s-f.s),m=mid(l,f),h=E.T.th_(E.T.locate(m.x,m.z,l.s,{}).s),w=5.4+g*.62,a=Math.cos(h),s=Math.sin(h),y=m.y-l.zcg;return{p:{x:m.x-s*w*E.k+a*1.2,y:y+.85,z:m.z+a*w*E.k+s*1.2},q:{x:m.x,y:y+.55,z:m.z},fov:46};}},
 above: {two:1,flat:1,cam:E=>{const m=mid(E.c,E.o),g=far(E.c,E.o);return{p:{x:m.x,y:m.y+11+g*1.15,z:m.z},q:m,fov:42,up:flat(E,.35*E.k)};}},
 deck:  {two:1,cam:E=>{const[l,f]=order(E);return{p:local(l,-.55,1.50,.42*E.k),q:local(f,1.0,.55,0),fov:hold(1.9,l,f)+12,roll:.05*E.k};}},
 bonnet:{two:1,cam:E=>{const[l,f]=order(E);return{p:local(f,-.05,1.42,.30*E.k),q:local(l,-1.4,.60,0),fov:cl(hold(1.75,l,f)+10,26,58),roll:-.04*E.k};}},
 doors: {two:1,near:1,cam:E=>{const[l,f]=order(E),z=Math.sign(f.d-l.d)||1;return{p:local(l,3.4,.50,1.45*z),q:local(l,-1.6,.62,1.30*z),fov:54,roll:.08*z};}},
 chase: {two:1,cam:E=>{const[l,f]=order(E);return{p:along(f,-7.4,3.0,.8*E.k),q:along(l,2.5,.2,0),fov:41,roll:.04*E.k};}},
 nose:  {two:1,macro:1,cam:E=>{const[l,f]=order(E),z=E.k;return{p:local(l,-2.0,.46,1.75*z),q:mid(local(l,-2.1,.5,.4*z),local(f,2.1,.5,.4*z),.6),fov:52,roll:.06*z};}},
 drop:  {two:1,cam:E=>{const[l,f]=order(E),z=Math.sign(f.d-l.d)||1;return{p:along(l,9.4,4.5,-2.3*z),q:mid(local(l,0,.4,0),local(f,0,.4,0),.45),fov:39,roll:.05*z};}},
 hunt:  {two:1,cam:E=>{const[l,f]=order(E),z=Math.sign(l.d-f.d)||1;return{p:along(f,-5.6,.52,-1.5*z),q:mid(local(f,0,.6,0),local(l,-1.5,.6,0),.55),fov:40,roll:-.05*z};}},
 // ---- places ----
 /** the bend before anybody is there: what lies on the road, and the way round */
 bed:   {empty:1,many:1,calm:.45,cam:E=>{const g=E.g,T=E.T,s=Math.max(T.start+4,Math.min(...(g.surf||[]).map(q=>q[0]),g.b)-(g.surf&&g.surf.length?9:60)),z=-Math.sign(T.at(T.k,s+22))||1;return{p:T.pos(s+1.2*E.u,1.3*z,1.55,{}),q:T.pos(s+15,-.6*z,.1,{}),fov:52,roll:.03*z};}},
 view:  {sure:1,many:1,wide:1,calm:1,cam:E=>{const[s,d,h,s2,d2,h2,fov]=E.view,A=spot(E.T,s,d,h),B=spot(E.T,s2,d2,h2);return{p:A,q:B,fov:(fov||44)-2*E.u};}},
 cover: {sure:1,two:1,cam:E=>{const T=E.T,s=T.start-2.6;return{p:T.pos(s+7.0-.7*E.u,-.85,.36,{}),q:T.pos(s-1,.05,.42,{}),fov:43,roll:-.055};}},
 coverB:{sure:1,two:1,cam:E=>{const T=E.T,s=T.start-2.6;return{p:T.pos(s-7.4+.7*E.u,.55,.55,{}),q:T.pos(s+5,-.1,.95,{}),fov:48,roll:.05};}},
 coverC:{sure:1,two:1,cam:E=>{const T=E.T,s=T.start-2.6;return{p:T.pos(s+5.6-.5*E.u,-2.9,.62,{}),q:T.pos(s-.6,.9,.66,{}),fov:50,roll:.04};}},
 /* covers taken from the race itself: the lens looks low, because the title takes the lower third */
 coverS:{one:1,cam:E=>({p:along(E.c,4.5-.25*E.u,.32,2.15*E.k),q:local(E.c,.1,-.42,0),fov:55,roll:-.11*E.k})},
 coverR:{one:1,cam:E=>({p:along(E.c,-4.9-.2*E.u,.46,2.3*E.k),q:local(E.c,.5,-.42,0),fov:53,roll:-.08*E.k})},
 coverP:{two:1,cam:E=>{const[l,f]=order(E),z=Math.sign(f.d-l.d)||1,q=mid(local(l,.2,.55,0),local(f,.4,.55,0),.42);q.y-=.95;return{p:along(l,6.6-.4*E.u,.50,-1.9*z),q,fov:51,roll:.07*z};}},
 /* the last picture: the one who won, from ahead, from behind with the road he has just come down, or from under his nose */
 end:   {sure:1,one:1,cam:E=>({p:local(E.c,5.9-.5*E.u,.74,-2.9),q:local(E.c,-1.2,.86,.9),fov:42,roll:.03})},
 endB:  {sure:1,one:1,cam:E=>{const z=E.c.d>0?-1:1;return{p:local(E.c,-5.7+.4*E.u,.86,2.5*z),q:local(E.c,1.6,.96,-.5*z),fov:44,roll:-.03*z};}},
 endC:  {sure:1,one:1,cam:E=>{const z=E.c.d>0?-1:1;return{p:local(E.c,5.0-.4*E.u,.34,1.2*z),q:local(E.c,-.9,1.02,-.3*z),fov:50,roll:.07*z};}},
 goal:  {one:1,still:1,cam:E=>{const T=E.T,F=T.finish,k=Math.sin(F)>0?1:-1,p=T.pos(F+8,k*(T.lim(F+7,k>0)-.4),.55,{});return{p,q:local(E.c,.2,.6,0),fov:hold(2.2,p,E.c),roll:-.05*k};}},
 /** the wheel that dropped into the gutter: from ahead, from behind, or from under the nose or the tail, wherever there is room */
 ditch: {one:1,macro:1,cam:E=>{const c=E.c,w=c.w||[],s=c.hookSide||Math.sign(c.d)||1,f=s<0?0:1,ig=i=>w[i]&&w[i].sf&&w[i].sf.gut,k=w[f+2]&&!ig(f)&&ig(f+2)?f+2:f,x=k<2?1.15:-1.25,z=.76*s;let best=null,bo=9;for(const[dx,y,dz]of[[1.7,.13,.74],[-1.8,.15,.62],[1.9,.17,-.45],[-2.0,.17,-.45]]){const P=local(c,x+dx,y,z+dz*s),o=E.T.locate(P.x,P.z,c.s,{}),q=Math.abs(o.d)-E.T.lim(o.s,o.d>0);if(q<bo){bo=q;best=P;}if(q<-.12)break;}return{p:best,q:local(c,x,.19,z),fov:40,roll:.10*s};}},
 // ---- from the seat ----
 hands: {seat:1,aim:[.05,-.27,56]},
 rev:   {seat:1,aim:[.00,-.33,23]},
 glass: {seat:1,aim:[.335,.175,19]},
 door:  {seat:1,aim:[-.71,-.115,20]},
 beside:{seat:1,near:1,aim:[1.20,-.06,50]},
 lever: {seat:1,aim:[.56,-.70,42]},
 legs:  {seat:1,aim:[.02,-1.02,54]},
 window:{seat:1,aim:[-.62,-.10,54]},
};
const back=t=>{t=cl(t,0,1)-1;return 1+2.2*t*t*t+1.2*t*t;},sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
/** what hands and feet do while the car is braked down a gear, on a stage of their own (manga.js): D is the pose at u (0..1), o where the lever comes from and goes to */
export const CLOSE={
 brake: {set:'feet',D:u=>({brk:.25+.75*back(u*2.6),lf:sm(.05,.45,u),clu:0,rf:0,roll:0}),c:u=>({p:[.42-.03*u,.31-.01*u,.17],q:[.05,.14,-.13],fov:33,L:[.6,.8,.5]})},
 clutch:{set:'feet',D:u=>({brk:.9,lf:1,clu:back(u*2.2),rf:0,roll:0}),c:u=>({p:[-.52+.03*u,.27-.01*u,.11],q:[-.09,.14,-.13],fov:32,L:[-.5,.8,.4]})},
 toe:   {set:'feet',D:u=>({brk:.92,lf:1,clu:1,rf:0,roll:back(u*2.2),gas:back((u-.10)*2.2)*.95}),c:u=>({p:[.44-.03*u,.33-.01*u,.01],q:[.095,.145,-.155],fov:30,L:[.6,.8,.3]})},
 gas:   {set:'feet',D:u=>({brk:0,lf:1-sm(0,.5,u),clu:0,rf:sm(0,.22,u),gas:back((u-.14)*2.4)}),c:u=>({p:[.60-.03*u,.17,-.14],q:[.10,.125,-.14],fov:30,L:[.6,.8,-.1]})},
 out:   {set:'hand',D:(u,o)=>({a:mix(o.a0,0,back(u*2.2)),b:o.b0}),c:u=>({p:[-.36+.02*u,.47-.01*u,.12],q:[.01,.215,.012],fov:31,L:[-.45,.85,.25]})},
 slam:  {set:'hand',D:(u,o)=>({a:mix(0,o.a1,back((u-.16)*2.4)),b:mix(o.b0,o.b1,sm(0,.26,u))}),c:u=>({p:[-.40+.02*u,.37-.01*u,-.10],q:[0,.240,.010],fov:29,L:[-.5,.8,.05]})},
};
/** where the lever stands in each gear: a to and fro, b across */
export const gateOf=(a,b)=>{const A=q=>q%2?-1:1,B=q=>q<=2?-1:q<=4?0:1;return{a0:A(a),b0:B(a),a1:A(b),b1:B(b)};};
/** the lens for one moment. E: {c, o, T, k, u, s0} */
export const lens=(id,E)=>SHOTS[id].cam(E);
/** corners of the box a car fills, for judging how a picture is composed */
export function corners(c){const L=(c.sp.L||4.2)/2,W=(c.sp.W||1.7)/2,P=[];for(const x of[-L,L])for(const z of[-W,W])for(const y of[.12,1.22])P.push(local(c,x,y,z));return P;}
/** is there room for a lens at p? how far it stands inside what closes the road there (below zero: free), and how high over the ground */
export function room(T,p,hint){const o=T.locate(p.x,p.z,hint,{}),right=o.d>0,ty=T.typeAt(o.s,right),g=T.pos(o.s,o.d,0,{}).y,h=p.y-g,open=ty==='rail'||ty==='pipe'||ty==='curb'||ty==='bank'||ty==='bridge';return{in:Math.abs(o.d)-T.lim(o.s,right),h,ty,open,s:o.s,d:o.d,ok:h>.08&&(Math.abs(o.d)<T.lim(o.s,right)-.12||open&&h>(ty==='bank'?1.4:.95)&&Math.abs(o.d)<T.lim(o.s,right)+2.6||h>13)};}
