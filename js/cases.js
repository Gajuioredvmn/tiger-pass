// 案子：一章一件。路、時間、要追的車、他說的話、無線電。劇情的畫面在 scenes.js
export const WHO={xiu:{n:'秀姐',img:'tex/cast/xiu_i.webp'},ming:{n:'路邊的人',img:'tex/cast/ming_i.webp'}};
export const CASES=[
 {id:'break',n:'第一桿',t:'開球',road:'beiyi',tod:'night',car:'mikado',look:{paint:4,livery:0,wheel:3,rim:1},
  hunt:{lead:170,t1:64,t2:78,run:.62,wild:.45,junk:[{at:.68,n:3,k:'drum'},{at:.34,n:4,k:'drum'}],spots:[{s:1180,k:'paper',side:1}]},
  tip:'彎前放油門、彎裡別撞牆，比一直踩到底快。衝刺留到直線、他就在你前面的時候再按。',
  radio:{go:['有人衝過臨檢，灰色雙門，往山上跑。','車上有貨。追到他就對了。'],seen:['就是他！放警示燈！','撞他車尾，撞到他停。'],ram:'有效！鈑金掉光他就跑不動。',paper:[['ming','我的報紙！']],toss:'他在丟桶子，閃開！',low:'他引擎冒黑煙了，再一下！',last:'就差一下！撞下去！'},
  say:{seen:['靠，是警察！','媽呀，警察！'],ram:['我的車！','你瘋了喔！','別撞了啦！'],toss:['吃我的桶子！','東西不要了啦！'],lean:['閃邊去！','擠死你！']}},
 // 顆星：車尾焊了鐵架，撞不壞。並排，把他擠去撞山壁
 {id:'kiss',n:'第二桿',t:'顆星',road:'moon',tod:'dusk',car:'truck',hue:.1,look:{paint:9,livery:0,wheel:0,rim:0},bar:'他的車',
  hunt:{kind:'cushion',from:104,lead:92,t1:62,t2:92,run:.64,wild:.5,junk:[]},
  tip:'撞車尾沒用。開到他旁邊，方向盤往他那邊壓，把他擠去撞山壁。離牆近的時候再壓，最省力。',
  radio:{go:['藍色小貨車，車斗上八個桶子。','別讓那些桶子下山。'],seen:['就是他！放警示燈！'],clang:['後面焊了鐵架，撞不動！','開到他旁邊，把他擠去撞山壁！'],slam:'對！就是這樣，再一次！',toss:'桶子掉下來了，閃開！',low:'他只剩兩個輪子在地上了！',last:'就差一下！壓過去！'},
  say:{seen:['又是警察！','怎麼找到這裡的！'],ram:['不要擠我！','我的漆！'],clang:['哈哈！鐵架！','撞啊，會痛的是你！'],slam:['要翻了要翻了！','桶子！我的桶子！'],own:['啊！撲空！','牆！牆！牆！'],lean:['換我擠你！','下去啦！'],toss:['掉了！坤哥會罵！','別撿！有毒！']}}];
