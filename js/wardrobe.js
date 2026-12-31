// 六個人的衣櫃：上衣、褲子、鞋子各自換，誰穿什麼各記各的
// What the six of them wear. The garments were cut and skinned by GPT on the very same figures: a piece replaces a section of the body mesh (coat with sleeves and hands, trousers, shoes),
// nothing is worn over anything else. Face, joints and rest poses never change, so every movement stays what it was.
import * as T from '../lib/three.module.min.js'
import {fetchBuf,parsePack} from './pack.js'
export const WHO=['tsubame','shihu','kitsune','mikado','rusa','okami']
/** the names on the hangers. The first top is each one's own, trousers and shoes hang in the order of the six */
export const OWN=['風衣書袋','紅衫圍裙','落肩帽T','電台襯衫','巡山外套','茶園格衫']
export const TOPS=['海線運動','水洗單寧','夜行防風'],LEGS=['束腳長褲','寬鬆燈籠','霧灰工裝','打褶卡其','巡山多袋','棕色作業'],SHOES=['慢跑鞋','防滑廚鞋','帆布鞋','板鞋','登山鞋','長雨靴']
export const TINT={own:['496aa5','c76151','796782','628983','3e4861','946b54'],tops:['27555b','465e79','8a4a3c'],legs:['484553','998365','b1a3a0','af8d69','786346','69544b'],shoes:['c2b8ae','453b39','efded3','895c39','9d633e','524849']}
/** the sleeves one sees from behind the wheel (a multiplier, as in hand-style.js) */
const SLEEVE=['27555b','465e79','483b3b'].map(h=>{const c=new T.Color('#'+h);return[c.r*.81,c.g*.81,c.b*.81]})
const each=['lining','chest','carry','legs','shoes','arms'],part=k=>k==='legs'||k==='shoes'?k:'tops'
export const original=id=>{const i=WHO.indexOf(id);return[0,i,i]}
/** a look is [top 0..3, trousers 0..5, shoes 0..5]; anything else is what he came in */
export function fitted(id,l){return Array.isArray(l)&&l.length===3&&!l.some((v,k)=>!Number.isInteger(v)||v<0||v>=(k?6:4))?l.slice():original(id)}
export const same=(a,b)=>a.every((v,k)=>v===b[k])
const looks=new Map()
export const lookOf=id=>(looks.get(id)||original(id)).slice()
export function setLook(id,l){if(!WHO.includes(id))return;l=fitted(id,l);if(same(l,original(id)))looks.delete(id);else looks.set(id,l)}
/** null as long as he wears his own */
export const changed=id=>looks.get(id)||null
/** 0: his own coat, with whatever hangs on it (the paper bag, the apron) */
export const topOf=id=>looks.get(id)?.[0]||0
export const sleeveOf=id=>SLEEVE[topOf(id)-1]||null
/** which pieces have to be fetched for a look. A trouser leg is folded at the height of the boot it stands on */
export function articles(id,[top,leg,shoe]){const i=WHO.indexOf(id),boot=Math.max(0,shoe-3),n=3*leg+boot;return{tops:top?['top'+top,top]:null,legs:n===3*i+Math.max(0,i-3)?null:['legs',n],shoes:shoe===i?null:['shoes',shoe]}}
const racks=new Map()
/** a bundle of garments: an ordinary pack whose header lists the pieces */
const rack=u=>{if(!racks.has(u))racks.set(u,fetchBuf(u).then(parsePack).catch(e=>{racks.delete(u);throw e}));return racks.get(u)}
async function piece(id,[g,k]){const{h,get}=await rack(`data/wardrobe/${id}-${g}.png`),q=h.pieces[k];if(!q)throw new Error(`no garment ${id} ${g} ${k}`);return{h:q,get}}
export async function gifts(id,look){const A=Object.entries(articles(id,look)).filter(([,q])=>q),B=await Promise.all(A.map(([,q])=>piece(id,q)));return Object.fromEntries(A.map(([k],i)=>[k,B[i]]))}
/** have a rack ready before a hanger is touched */
export const warm=(id,g)=>rack(`data/wardrobe/${id}-${g}.png`).catch(()=>{})
/** one body out of the sections of several. actor: as decoded, G: the pieces ({h, get} as parsePack gives them) */
export function outfit(actor,G){
 const {body:b,h:{body:info}}=actor,S={}
 const keys=Object.keys(b.attributes).filter(k=>k!=='ease'&&k!=='panel')
 for(const[kind,{h,get}]of Object.entries(G)){if(h.driver!==actor.id||!h.body?.spans||h.face)throw new Error('garment of somebody else')
  const n=h.body.position[2]/3,v={};for(const k of keys){const a=b.attributes[k];v[k]=h.body[k]?get(h.body[k]):new a.array.constructor(a.itemSize*n);if(v[k].length!==a.itemSize*n)throw new Error('garment data '+k)}
  S[kind]={parts:h.body,v,index:get(h.body.index)}}
 const src={parts:info,v:Object.fromEntries(keys.map(k=>[k,b.attributes[k].array])),index:b.index.array}
 const from=k=>S[part(k)]||src,row=k=>from(k).parts.spans[k];let size=0,len=0;for(const k of each){const r=row(k);if(r){size+=r[1];len+=r[3]}}
 const g=new T.BufferGeometry(),index=size>65535?new Uint32Array(len):new Uint16Array(len);for(const k of keys){const a=b.attributes[k];g.setAttribute(k,new T.BufferAttribute(new a.array.constructor(a.itemSize*size),a.itemSize,a.normalized))}
 const layout={contours:[],spans:{}};let v=0,o=0
 for(const k of each){const s=from(k),r=row(k);if(r){const[start,count,first,n]=r
   for(const[name,a]of Object.entries(g.attributes)){const z=a.itemSize;a.array.set(s.v[name].subarray(z*start,z*(start+count)),z*v)}
   for(let j=0;j<n;j++){const q=s.index[first+j]-start;if(q<0||q>=count)throw new Error('garment seam '+k);index[o+j]=q+v}
   for(const[j,m]of s.parts.contours)if(j>=first&&j<first+n)layout.contours.push([j-first+o,m])
   layout.spans[k]=[v,count,o,n];v+=count;o+=n}
  layout[k+'End']=o}
 layout.legsEnd=layout.shoesEnd;g.setIndex(new T.BufferAttribute(index,1));g.setDrawRange(layout.liningEnd,layout.armsEnd-layout.liningEnd)
 return{...actor,h:{...actor.h,body:layout},body:g}}
