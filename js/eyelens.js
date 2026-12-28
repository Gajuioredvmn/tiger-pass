// 坐在車裡看出去：擋風玻璃那一片原封不動（跟跑山路時一樣大），只有儀表板以下慢慢收進來，方向盤和排檔桿就整個看得到
// What a driver sees. Everything above the dashboard is an ordinary picture: straight pillars, the road as large as the lens makes it. Below it the picture gathers in a little, the way the eye takes in what lies at its lower edge, so that the whole steering wheel and the gear lever fit under a road that has not shrunk for them. The scene is drawn flat with a somewhat wider lens; the last pass (post.js) does the rest.
const T_=f=>Math.tan(f*Math.PI/360)
/** from: where on the screen it begins (-1 bottom .. 1 top); foot: how far down the picture has to reach, as a tangent */
export const GATHER={from:-.08,foot:.62}
/** the numbers for a view of that many degrees. o.fov: what the flat picture needs */
export function bend(o,fov){const G=GATHER,t=T_(fov),s=Math.max(G.foot,t);o.a=t/s;o.y=G.from;o.g=Math.max(0,2*((s/t+G.from)/(1+G.from)-1));o.c=o.g>1e-6?1-(1/o.a-1)/o.g:0;/* the lower corners of the screen show the lower corners of the picture */o.fov=2*Math.atan(s)*180/Math.PI;return o}
/** a point of the screen -> where it lies in the flat picture (both -1..1, up is +) */
export function flat(o,x,y,q={}){const h=1+o.y,t=Math.max(0,o.y-y)/h;q.x=o.a*x*(1+o.g*t*(1-o.c*x*x));q.y=o.a*(t>0?o.y-h*t*(1+o.g*t*.5):y);return q}
/** and back: where something that lies there in the flat picture is seen */
export function seen(o,x,y,p={}){const h=1+o.y,v=y/o.a;let t=0;if(v<o.y){const k=(o.y-v)/h;t=o.g>1e-6?(Math.sqrt(1+2*o.g*k)-1)/o.g:k}p.y=t>0?o.y-h*t:v;const X=x/o.a,m=1+o.g*t,n=o.g*t*o.c;let u=X/m;for(let i=0;i<5;i++)u-=(u*(m-n*u*u)-X)/Math.max(.2,m-3*n*u*u);p.x=u;return p}
/** the same as flat(), for the last pass */
export const LENS=`uniform vec4 lens;/* scale, where it begins, how much, corners */uniform float bow;
   vec2 bent(vec2 v){vec2 p=v*2.-1.;float h=1.+lens.y,t=max(0.,lens.y-p.y)/h;return lens.x*vec2(p.x*(1.+lens.z*t*(1.-lens.w*p.x*p.x)),t>0.?lens.y-h*t*(1.+lens.z*t*.5):p.y)*.5+.5;}
   // the picture is enlarged a little: a curve through sixteen points instead of a line through four keeps edges crisp
   vec3 crisp(vec2 u){vec2 n=vec2(textureSize(tS,0)),p=u*n-.5,i=floor(p),f=p-i;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=w2/w;vec2 a=(i-.5)/n,b=(i+.5+o)/n,c=(i+2.5)/n;
    vec3 r=S(vec2(b.x,a.y))*w.x*w0.y+S(vec2(a.x,b.y))*w0.x*w.y+S(b)*w.x*w.y+S(vec2(c.x,b.y))*w3.x*w.y+S(vec2(b.x,c.y))*w.x*w3.y;float k=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;return max(r/k,0.);}`
