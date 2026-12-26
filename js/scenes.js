// 劇本。一格一格往下點：
//  cap 說明框（at：T 上 B 下、L 左 R 右）　in 誰站上來 [誰, 表情, 左右]　out 誰走開　say [誰, 說什麼]　m 換表情　think 心裡想　radio 從無線電裡傳出來
//  cut 大特寫 [誰, 表情]　pic 插圖　sfx 狀聲詞 [字, x, y, 大小, 歪多少, w 白 k 黑 r 紅]　cam 鏡頭　snd 聲音　do 做一件事　wait 幾秒內不能點過去　auto 幾秒後自己往下　shake 晃幾秒　wide 只有畫面
export const SCENES={
 // ---------- 第一桿　開球 ----------
 break:{
  /** 警察宿舍樓下 */
  open:[
   {cam:'low',cap:'凌晨三點五十',wait:.6},
   {cap:'山上的警察宿舍，樓下以前是撞球間',at:'TR'},
   {cam:'low',wide:1,do:'roll',snd:'setball',wait:3.5},
   {in:[['you','set','L']],say:['you','這張桌子是歪的吧。']},
   {in:[['xiu','smile','R']],say:['xiu','三年前就歪了。'],cam:'all'},
   {say:['xiu','球放哪裡，最後都會滾到中間。'],m:'talk'},
   {say:['you','沒有人要修？'],m:'talk'},
   {say:['xiu','修過三次。'],m:'set'},
   {say:['xiu','不是桌子歪，是地在往下陷。'],m:'set',cam:'hole'},
   {clear:1,cam:'all',sfx:['沙——',.5,.34,18,-.06,'k'],snd:'squelch',wait:.4},
   {radio:1,say:['?','北宜有人衝過臨檢！灰色雙門，往山上跑！'],snd:'squelch'},
   {cut:['xiu','shout'],say:['xiu','新來的，鑰匙！'],snd:'keys'},
   {cut:['you','grit'],dark:1,say:['you','收到。']}],
  /** 他的車橫在路中間 */
  bust:[
   {cam:'two',wide:1,wait:.9},
   {cut:['you','shout'],say:['you','警察！手放方向盤上！']},
   {in:[['zai','shock','L']],say:['zai','不要激動！我只是開車的！']},
   {pic:'cuff',sfx:['喀嚓！',.70,.80,24,-.10,'k'],snd:'cuff',wait:.5},
   {clear:1,in:[['zai','tired','L'],['you','set','R']],say:['you','車上載什麼。']},
   {say:['zai','我真的不知道，他們只叫我不要停。'],m:'talk'},
   {say:['zai','……欸，你有沒有聞到什麼？'],m:'shock'},
   {clear:1,wide:1,cam:'leak',sfx:['嘶——',.34,.52,20,-.12,'w'],snd:'fuse',wait:.9},
   {cut:['you','shock'],dark:1,say:['you','跑！'],wait:.35},
   {clear:1,wide:1,cam:'blast',do:'blast',keep:1,sfx:[['轟',.17,.36,40,-.14,'r'],['！！',.85,.34,34,.08,'r']],shake:.9,wait:2.4},
   {in:[['zai','shock','L']],say:['zai','我的車……'],cam:'after'},
   {in:[['you','tired','R']],say:['you','命還在就好。']},
   {clear:1,radio:1,say:['?','虎口一號？虎口一號！你還在不在！'],snd:'squelch'},
   {in:[['you','set','R']],say:['you','在。車沒了。'],m:'tired'},
   {radio:1,say:['?','哪一台？'],snd:'squelch'},
   {say:['you','他的。'],m:'smile'}],
  /** 往回走兩百公尺，一地的報紙 */
  paper:[
   {cam:'papers',do:'papers',keep:1,cap:'往回走兩百公尺',wide:1,wait:.8},
   {in:[['ming','sad','R']],say:['ming','三十八、三十九……']},
   {in:[['you','talk','L']],say:['you','抱歉，是我們追車弄的。']},
   {say:['ming','沒關係啦，乾的還剩三十六份。'],m:'smile'},
   {say:['you','這張濕了。'],m:'set'},
   {say:['ming','那張送你。'],m:'smile'},
   {pic:'paper',snd:'page',wait:.6},
   {clear:1,in:[['you','set','L'],['ming','smile','R']],say:['you','……月底？']},
   {say:['ming','對啊。所以今天更要送到。'],m:'talk'},
   {say:['ming','六點以前，還有三十六戶。'],m:'smile'},
   {out:['ming'],cap:'他沒有問我的名字，我也沒有問他的。',at:'BR',wait:.5}],
  /** 回到桌子旁邊 */
  back:[
   {cam:'all',cap:'天亮以後',wait:.6},
   {in:[['xiu','set','R']],say:['xiu','車上是什麼？'],m:'talk'},
   {in:[['you','set','L']],say:['you','茶葉罐。裡面不是茶葉。']},
   {pic:'bag',snd:'pic',wait:.5},
   {clear:1,in:[['you','set','L'],['xiu','talk','R']],say:['you','他輪胎縫裡，卡了一堆這個。'],m:'talk'},
   {say:['xiu','白色的石頭……'],m:'set'},
   {say:['xiu','整座山，只有虎口山道旁邊挖得到。'],m:'set'},
   {clear:1,wide:1,cam:'low',do:'fall',keep:1,sfx:['轟隆隆——',.52,.26,25,-.05,'w'],shake:1.1,snd:'rumble',wait:4.2},
   {in:[['xiu','shock','R']],radio:1,say:['?','北宜三十六公里坍了！整條封掉！'],snd:'squelch'},
   {clear:1,cam:'one',cap:'那天早上，送報的人改走別條路。',at:'BL',wait:.8}]}};
/** 還沒做到的章節，桌邊寫的字 */
export const LIST=[
 {id:'break',n:'第一桿',t:'開球',road:'beiyi',when:'凌晨三點五十',line:'有人衝過臨檢，往山上跑。車上有貨。',who:[1]},
 {id:'kiss',n:'第二桿',t:'顆星',road:'moon',line:'球還在排。',soon:1},{id:'rail',n:'第三桿',t:'貼庫',road:'suhua',line:'球還在排。',soon:1},{id:'thin',n:'第四桿',t:'薄切',road:'hehuan',line:'球還在排。',soon:1},
 {id:'combo',n:'第五桿',t:'組合球',road:'alishan',line:'球還在排。',soon:1},{id:'scratch',n:'第六桿',t:'洗袋',road:'beiheng',line:'球還在排。',soon:1},{id:'eight',n:'最後一桿',t:'黑八',road:'tiger',line:'只剩這條路還通。',soon:1}];
