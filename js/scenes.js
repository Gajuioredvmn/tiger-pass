// 劇本。一格一格往下點：
//  cap 說明框（at：T 上 B 下、L 左 R 右）　in 誰站上來 [誰, 表情, 左右]　out 誰走開　say [誰, 說什麼]　m 換表情　think 心裡想　radio 從無線電裡傳出來
//  flow 這一章怎麼走：[哪一段, 在哪裡演]　set 路上搭的場面（saga.js 的 place）　? 沒露臉的人
//  cut 大特寫 [誰, 表情]　pic 插圖　sfx 狀聲詞 [字, x, y, 大小, 歪多少, w 白 k 黑 r 紅]　cam 鏡頭　snd 聲音　do 做一件事　wait 幾秒內不能點過去　auto 幾秒後自己往下　shake 晃幾秒　wide 只有畫面
export const SCENES={
 // ---------- 第一桿　開球 ----------
 break:{
  /** 警察宿舍樓下 */
  open:[
   {cam:'low',cap:'凌晨三點五十',wait:.6},
   {cap:'山上的警察宿舍，樓下以前是撞球間',at:'TR'},
   {cam:'low',wide:1,do:'roll',snd:'setball',wait:3.5},
   {in:[['you','set','L']],say:['you','這張桌子\n是歪的吧。']},
   {in:[['xiu','smile','R']],say:['xiu','三年前就歪了。'],cam:'all'},
   {say:['xiu','球放哪裡，最後都會滾到中間。'],m:'talk'},
   {say:['you','沒有人要修？'],m:'talk'},
   {say:['xiu','修過三次。'],m:'set'},
   {say:['xiu','不是桌子歪，是地在往下陷。'],m:'set',cam:'hole'},
   {clear:1,cam:'all',sfx:['沙——',.5,.34,18,-.06,'k'],snd:'squelch',wait:.4},
   {radio:1,say:['?','北宜有人衝過臨檢！\n灰色雙門，往山上跑！'],snd:'squelch'},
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
   {say:['ming','對啊。\n所以今天\n更要送到。'],m:'talk'},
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
   {say:['xiu','整座山，\n只有虎口山道\n旁邊挖得到。'],m:'set'},
   {clear:1,wide:1,cam:'low',do:'fall',keep:1,sfx:['轟隆隆——',.52,.26,25,-.05,'w'],shake:1.1,snd:'rumble',wait:4.2},
   {in:[['xiu','shock','R']],radio:1,say:['?','北宜三十六公里\n坍了！整條封掉！'],snd:'squelch'},
   {clear:1,cam:'one',cap:'那天早上，\n送報的人改走別條路。',at:'BL',wait:.8}]},
 // ---------- 第二桿　顆星 ----------
 kiss:{
  flow:[['open','dusk'],['chase'],['bust'],['stall','night'],['back','table']],
  /** 路上的場面：月世界入口的停車場。攤子、她的車、你的車、一堆白石頭、地上的粉筆畫 */
  set:{
   dusk:{road:'moon',tod:'dusk',car:'shihu',look:{paint:3,livery:0,wheel:4,rim:0},me:[102.5,2.5,0],him:[87.5,7.0,1.5708],things:[['stall',91.8,7.9],['sign',95.0,6.2,.5],['chalk',97.6,6.5,3.1416],['stones',108.6,8.1,.2]],
    cam:{moon:{p:[60,2.0,2.1],q:[97,7.4,1.3],fov:42,go:[.55,.02,0]},heap:{p:[113.4,4.7,1.0],q:[107.6,8.0,.45],fov:42,go:[-.06,0,0]},stall:{p:[97.4,2.6,1.42],q:[91.3,7.5,1.24],fov:44,go:[-.05,.02,0]},chalk:{p:[97.9,4.5,1.45],q:[97.6,6.55,0],fov:42,go:[-.05,.02,0]},pass:{p:[113.5,4.9,.62],q:'him',fov:44},gone:{p:[97.6,-1.9,1.25],q:[150,4.6,1.2],fov:36,go:[.2,0,0]}}},
   night:{road:'moon',tod:'night',car:'shihu',look:{paint:3,livery:0,wheel:4,rim:0},me:[102.5,2.5,0],him:[87.5,7.0,1.5708],things:[['stall',91.8,7.9],['sign',95.1,6.2,.8],['chalk',97.6,6.5,3.1416]],
    cam:{lamp:{p:[100.2,1.2,1.6],q:[91.6,7.8,1.25],fov:42,go:[-.10,.02,0]},near:{p:[97.4,2.7,1.42],q:[91.3,7.5,1.24],fov:43,go:[-.04,.02,0]},far:{p:[113,-2.2,2.2],q:[92.5,7.0,1.3],fov:34,go:[.25,0,.03]}}}},
  /** 貨車衝過去：從哪裡、哪條線、多快、開到哪裡把招牌掀掉 */
  pass:[66,1.1,25,95],
  open:[
   {cam:'moon',cap:'三天後，月世界',wait:.8},
   {cam:'heap',cap:'這裡的土是灰的。這堆石頭是白的',at:'TR',wait:.6},
   {in:[['you','set','L']],think:1,say:['you','跟他輪胎縫裡的\n一樣。']},
   {clear:1,cam:'stall',in:[['fen','laugh','R']],say:['fen','帥哥！\n站那邊不用錢，\n站這邊要買！'],m:'shout'},
   {in:[['you','smile','L']],say:['you','……一份。'],m:'smile'},
   {say:['fen','夜市月底要拆了，我先出來找新位子。'],m:'talk'},
   {say:['you','這裡一天\n有幾個客人？'],m:'talk'},
   {say:['fen','算你的話，一個。'],m:'laugh'},
   {clear:1,cam:'chalk',say:['?','媽媽！你看我畫的！'],pos:[.22,.45]},
   {pic:'chalk',snd:'pic',wait:.7},
   {clear:1,cam:'stall',in:[['fen','set','R'],['you','set','L']],say:['fen','撿白石頭當粉筆，每天都畫大卡車。'],m:'set'},
   {say:['you','他真的看過\n這台車？'],m:'talk'},
   {say:['fen','每天半夜都來啊。倒完石頭就走，燈也不開。'],m:'talk'},
   {clear:1,cam:'pass',do:'pass',wide:1,sfx:['叭——！',.36,.28,19,-.10,'r'],snd:'horn',wait:1.5},
   {cam:'gone',sfx:['啪！',.70,.36,24,.10,'k'],in:[['fen','shout','R']],say:['fen','就是那台！欸！我的招牌！'],m:'shout',shake:.5},
   {cut:['you','grit'],dark:1,say:['you','這份先幫我留著。'],snd:'keys'}],
  /** 貨車側翻，躺在路中間 */
  bust:[
   {cam:'two',wide:1,sfx:['嘎——',.30,.27,18,-.05,'w'],wait:1.1},
   {wide:1,do:'quench',keep:1,sfx:['噗咻——',.62,.30,20,.06,'k'],snd:'quench',wait:1.1},
   {in:[['zai','tired','L']],say:['zai','咳……\n安全帶卡住了……\n救我……']},
   {cut:['you','shock'],say:['you','……怎麼\n又是你？']},
   {in:[['zai','talk','L'],['you','set','R']],say:['zai','警察先生，你說的是我大哥吧？'],m:'talk'},
   {say:['you','長得一模一樣。'],m:'tired'},
   {say:['zai','我們家三個\n都長這樣，\n媽媽也會叫錯。'],m:'smile'},
   {pic:'mask',snd:'pic',wait:.6},
   {clear:1,in:[['zai','set','L'],['you','set','R']],say:['you','載砂石的車，\n為什麼要掛\n防毒面具？'],m:'talk'},
   {say:['zai','坤哥說……那個是防灰塵的。'],m:'shock'},
   {cut:['you','grit'],say:['you','坤哥是誰？']},
   {in:[['zai','shout','L']],say:['zai','我什麼都沒說！'],m:'shout'},
   {pic:'card',cap:'遮陽板上，掉下來一張名片',at:'BL',snd:'page',wait:.7},
   {clear:1,in:[['you','set','R']],think:1,say:['you','石在坤……']}],
  /** 天黑了，燈泡亮著 */
  stall:[
   {cam:'lamp',cap:'天黑以後，他回去拿那一份',wait:.8},
   {cam:'near',in:[['fen','set','R']],say:['fen','涼了啦，我重炸一份給你。'],m:'talk'},
   {in:[['you','tired','L']],say:['you','多少錢？'],m:'talk'},
   {say:['fen','五十。招牌三百。'],m:'laugh'},
   {say:['you','招牌又不是\n我撞的。'],m:'talk'},
   {say:['fen','你追的嘛。'],m:'laugh'},
   {pic:'cone',snd:'page',wait:.8},
   {clear:1,cam:'near',in:[['you','set','L'],['fen','set','R']],say:['you','這張報紙……'],m:'talk'},
   {say:['fen','送報的小子給的。說弄濕過，不好意思賣。'],m:'talk'},
   {think:1,say:['you','那天弄濕的，他一張一張晾乾了。'],m:'set'},
   {say:['fen','你認識喔？'],m:'set'},
   {say:['you','不認識。'],m:'smile'},
   {clear:1,wide:1,cam:'far',cap:'兩個人都在等月底，誰也沒有說。',at:'BR',wait:.8}],
  /** 回到桌子旁邊 */
  back:[
   {cam:'all',cap:'當天晚上',wait:.6},
   {in:[['xiu','set','R']],say:['xiu','石在坤，坤在砂石行的老闆。'],m:'talk'},
   {say:['xiu','修橋、修廟、捐救護車，大家叫他坤哥。'],m:'talk'},
   {in:[['you','set','L']],say:['you','他說過\n他在賣什麼嗎？'],m:'talk'},
   {say:['xiu','說過，每次都同一句。'],m:'set'},
   {say:['xiu','「我只賣\n砂石。」'],m:'smile'},
   {clear:1,wide:1,cam:'low',do:'fall',keep:1,sfx:['轟隆隆——',.52,.26,25,-.05,'w'],shake:1.1,snd:'rumble',wait:4.2},
   {in:[['xiu','shock','R']],radio:1,say:['?','月世界整段\n滑下去了！\n路不見了！'],snd:'squelch'},
   {in:[['you','grit','L']],say:['you','攤子呢？'],m:'shout'},
   {radio:1,say:['?','收攤了，剛好早走十分鐘。'],snd:'squelch'},
   {clear:1,cam:'ball2',cap:'賣地瓜球的人，又要找新位子了。',at:'BL',wait:.8}]}};
/** 還沒做到的章節，桌邊寫的字 */
export const LIST=[
 {id:'break',n:'第一桿',t:'開球',road:'beiyi',when:'凌晨三點五十',line:'有人衝過臨檢，往山上跑。車上有貨。',who:[1]},
 {id:'kiss',n:'第二桿',t:'顆星',road:'moon',when:'傍晚五點四十',line:'一堆不該在這裡的白石頭，一台不開燈的小貨車。',who:[2]},{id:'rail',n:'第三桿',t:'貼庫',road:'suhua',line:'球還在排。',soon:1},{id:'thin',n:'第四桿',t:'薄切',road:'hehuan',line:'球還在排。',soon:1},
 {id:'combo',n:'第五桿',t:'組合球',road:'alishan',line:'球還在排。',soon:1},{id:'scratch',n:'第六桿',t:'洗袋',road:'beiheng',line:'球還在排。',soon:1},{id:'eight',n:'最後一桿',t:'黑八',road:'tiger',line:'只剩這條路還通。',soon:1}];
