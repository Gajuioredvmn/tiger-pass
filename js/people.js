// 六個人：誰、做什麼的、開哪一台車。還有台灣一圈的路是怎麼接的
export const PEOPLE=[
 {id:'ming',n:'包天亮',job:'送報',car:'tsubame',c:'#9fd0ff'},
 {id:'fen',n:'尤果香',job:'夜市地瓜球',car:'shihu',c:'#f5b324'},
 {id:'xue',n:'白小夜',job:'急診護理師',car:'kitsune',c:'#ff5a3c'},
 {id:'lu',n:'尹良達',job:'電台主持人',car:'mikado',c:'#b48cff'},
 {id:'shu',n:'林木森',job:'巡山員',car:'rusa',c:'#5b9dff'},
 {id:'chen',n:'葉歸根',job:'種茶',car:'okami',c:'#86d992'}];
export const who=id=>PEOPLE.findIndex(p=>p.id===id);
/** 環島的順序。1：順著這一圈走的時候，從路的起點開到終點；-1：反過來（往山上） */
export const RING=[['tp',1],['beiyi',1],['nfa',1],['suhua',1],['hehuan',-1],['tiger',1],['alishan',1],['moon',1],['beiheng',-1]];
/** 從一條路的這一頭出去，接到哪裡。end 0：起點那頭，1：終點那頭。回傳 n 哪一條、up 是不是從終點往回開 */
export function next(id,end){const i=RING.findIndex(r=>r[0]===id);if(i<0)return null;const o=RING[i][1],f=(end?1:-1)*o,q=RING[(i+f+RING.length)%RING.length];return{n:q[0],up:q[1]*f<0?1:0};}
/** 哪一頭是山洞，其他的都是開進雲霧裡 */
export const HOLE={tp:[1,1],nfa:[1,0]};
