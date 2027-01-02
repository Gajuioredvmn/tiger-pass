// 六個人：誰、做什麼的、開哪一台車、住在哪一個縣市（home：哪一條路、從起點算幾公尺、離路中間幾公尺，車就停在那裡，人站在車邊）。還有台灣一圈的路是怎麼接的
export const PEOPLE=[
 {id:'ming',n:'江明彥',job:'送報',car:'tsubame',c:'#9fd0ff',home:{k:'tp',c:'台北市',s:3652,d:5.4,u:5.4}},
 {id:'fen',n:'許雅芬',job:'夜市地瓜球',car:'shihu',c:'#f5b324',home:{k:'kh',c:'高雄市',s:3984,d:8.75,u:8.75}},
 {id:'xue',n:'沈映雪',job:'急診護理師',car:'kitsune',c:'#ff5a3c',home:{k:'nfa',c:'宜蘭縣',s:2911,d:7,u:7}},
 {id:'lu',n:'陸承遠',job:'電台主持人',car:'mikado',c:'#b48cff',home:{k:'hehuan',c:'南投縣',s:1150,d:-7}},
 {id:'shu',n:'高振宇',job:'巡山員',car:'rusa',c:'#5b9dff',home:{k:'alishan',c:'嘉義縣',s:84,d:-7}},
 {id:'chen',n:'陳茂源',job:'種茶',car:'okami',c:'#86d992',home:{k:'suhua',c:'花蓮縣',s:96,d:7}}];
export const who=id=>PEOPLE.findIndex(p=>p.id===id);
/** 環島的順序。1：順著這一圈走的時候，從路的起點開到終點；-1：反過來（往山上） */
export const RING=[['tp',1],['tpe',1],['beiyi',1],['nfa',1],['suhua',1],['hehuan',-1],['tiger',1],['alishan',1],['moon',1],['kh',1],['tnn',1],['cyi',1],['tch',1],['beiheng',-1]];
/** 從一條路的這一頭出去，接到哪裡。end 0：起點那頭，1：終點那頭。回傳 n 哪一條、up 是不是從終點往回開 */
export function next(id,end){const i=RING.findIndex(r=>r[0]===id);if(i<0)return null;const o=RING[i][1],f=(end?1:-1)*o,q=RING[(i+f+RING.length)%RING.length];return{n:q[0],up:q[1]*f<0?1:0};}
/** 哪一頭是山洞，其他的都是開進雲霧裡 */
export const HOLE={tp:[1,1],nfa:[1,0],kh:[1,1],tnn:[1,1],cyi:[1,1],tpe:[1,1],tch:[1,1]};
