// Blocking. Each entry has a stance, a left and right hand track,
// then a short direction. > moves a hand to a second mark. A dash leaves
// that arm free. One line follows the four situations of driver-cues.js.
// Deliberately not the Cartesian product of a pose and an expression.
import {situations} from './driver-cues.js'
import {roles} from './driver-manner.js'
import {script} from './gesture.js'

const directions={
// Delivery runs. Keeps the bag on his right, protects the papers from
// water, checks his route and is usually halfway to his next errand.
tsubame:`
personal loose pocket strap>bag 指尖順著背帶往下滑|hold brush bag>hold 拉一下報袋邊|hipL pocket low 想著沒走完的巷子|lookL zip>loose bag 摸過拉鏈往路口看
lookout calm low bag 停下來看整條路|lean pocket bag 探頭找回程的彎道|tall brush strap 瞇眼看路的盡頭|loose pocket bag>low 讓肩膀歇一下
fireworks up low bag 抓著報袋抬頭|calm pocket strap 眼神跟上下一朵|tall loose bag>drift 視線慢慢落回來|lift chest>low bag 眨眼後仰望
arrive lookL low bag 找到集合的路口|farR pocket strap 側身尋人|loose hey>low bag 匆匆揮手|dipR chest bag>grip 低頭穩住背帶
quiet hipL brush bag 把重量移到左腳|tuck pocket loose 縮著肩等|lookR hold drift 瞇眼辨認街口|relax loose bag>loose 鬆手歇口氣
time dipL cuff strap 算還剩幾分鐘|farR beat bag 急著找下一站|tuck count>small hold 猛然想起時間|loose brush chest 輕拍胸口
loose hipR back low 左手往後甩|lean hood>loose bag 轉開左肩|dipL palm>fist bag 張握左手|lift stretch bag 單邊伸個懶腰
habit dipR strap bag>brush 理順報袋|hipL snap>low pocket 指尖跟著敲兩下|relax drift strap>loose 放鬆背帶|askR chin bag 想起漏送的一戶
focus hold chin drift 盤算路程|tall small>lead bag 指出捷徑|askL fringe bag 抓抓瀏海|lookL lead>front hold 比出轉彎方向
lens close seam bag 看看誰靠過來|askL cheek bag>strap 偷瞄鏡頭|tuck fringe>seam bag 不好意思地撥頭髮|farL low strap 回眸確認
turn turnL guard bag 護住袋口回頭|turnR brush hold>strap 聞聲拉緊背帶|lookR wave>hey bag 小幅招呼|lookL edge bag 側身讓路
walk loose brush>loose bag 放掉手臂擺幅|hipR seam low 鬆開肩膀|hunch hem strap 換口氣再走|farL reach>low bag 看清下一個街口
run hunch low bag>strap 護住報袋喘氣|lean chest bag 深吸兩口氣|dipR check bag 壓住袋口找車門|brace steady hold 急停找平衡
recover bow hold bag 彎腰緩一緩|loose collar>low bag 換一口長氣|dipL wipe strap 抹左邊的汗|tall strap bag>drift 拉正背帶
door dipR low check 看手把位置|lookR seam reach>low 探頭看座位|askR strap bag 確認門縫|farL edge hold 回頭看後車
ready brace fist strap 提起精神|lookL cuff bag 再對一眼時刻|tall low bag 雙眼盯前方|loose pump>ready strap 幹勁回來了
top down strap hem 拍平胸口|tuck zip>belt low 從領口理到下襬|dipL cuff drift 看左邊袖口|hipR edge low 展開左袖
pants dipR brush seam>pocket 摸摸新口袋|tuck belt bag 檢查腰頭|hipL low edge 換腳抖開褲管|dipL pocket>brush hold 理平左邊袋口
shoes dipL low>down bag 低頭看鞋帶|hipR edge bag 踩穩右鞋|down hem low 看兩邊鞋頭|hipL drift seam 左腳壓一下鞋跟
breeze lookL fringe strap 壓住瀏海|brace fend bag 把袋口護緊|up loose drift 讓風從臉旁吹過|relax brush strap>bag 放開衣角
rain up palm bag 伸手接第一滴雨|tuck shade bag>strap 護頭也護報紙|dipR brush hold>low 甩掉袖口水滴|lookL brow strap 看雲往哪飄
wet tall fringe>low bag 伸直背鬆口氣|dipL cheek>brush drift 擦過左臉|down edge bag 看腳下水坑|lookR down>lead strap 找一段乾的路
sun shade shade bag 遮住眼睛看巷口|lift open low 仰頭看雲|loose fan bag 邊等邊搧風|tuck brow>cheek strap 擦掉眉間的汗
cold close collar bag 聳肩躲風|dipL breath bag 對手心呵氣|tuck cover pocket 拉緊外套|farL hood strap 背過身擋風
late lookR zip low 確認路燈|back yawn bag 忍不住打呵欠|tall cheek>fist strap 提醒自己清醒|hipR cheek>loose bag 撐住睡意
pass farL stop bag 聽車聲回頭|turnR low strap 看車尾消失|shade fend>low bag 避開頭燈|relax loose bag>hold 放心回過頭
sound turnR hey bag 應了一聲|farL guard strap 縮手避喇叭聲|brace fend ready 兩手護身|lookL ear bag 靜聽腳步
friend lookL hail>wave strap 用力打招呼|lean mouth bag 忍笑低頭|lookR front>side hold 指出巷子方向|hipL wave strap 揮手趕下一站
sign farL brow bag 眺望路口|hold stop>low bag 輕點頭說好|askL ask bag>strap 比手勢確認|tall small>fist bag 握拳出發
near dipL brush bag 看腳邊的小東西|askR lead>palm strap 追著飄動的葉子|tuck shoo low 揮開小蟲|up breath>palm bag 聞到早餐香
wait hipL chin low 百無聊賴|loose beat bag 輕敲拍子|askR drift bag 放空望著巷口|brace cuff>ready strap 心急地等車
`,
// At the stall. Acknowledges people with an open palm, keeps the
// cloth and apron tidy, takes the weight on one hip when she laughs.
shihu:`
personal hipR hip hem>seam 換腳順手拉平圍裙|relax count belt 指尖默算找零|hold waist apron 想著下一鍋要煮什麼|askL hip palm>belt 聽見客人的動靜
lookout calm waist hip 慢慢看過整片山景|lean apron belt 低頭看山腳|tall hip seam 瞇眼找遠方的燈|back waist hip 挺胸長呼氣
fireworks up hip open 一手叉腰看呆了|calm waist palm>open 笑著攤手|tall hip hem 跟著落下的光點|lift belt chest>hem 眨眼後鬆口氣
arrive hipR open hip 招呼剛來的人|lookR waist show 笑著找同伴|tall wave hey 舉手打招呼|down apron>brush belt 確認身前口袋
quiet hipR hip hem 一手叉腰等|relax loose belt 放鬆靠左站|askR waist palm 瞇著眼看|back hip open 迎風吐一口氣
time dipR hip count 屈指算時間|lookL check waist 轉身看進度|askL palm>small hem 想起攤上還有事|loose waist show>low 放心甩甩手
loose hipL hip loose 換左腳承重|hipR wide waist 轉動肩膀|hold ask>fist palm 張開雙手|lift stretch lift 雙手往上伸
habit down apron hem>belt 整平圍裙|dipL count hip 在心裡點菜|hipR press seam 擦擦手歇一下|relax hold show 想起老客人的話
focus dipR waist chin 想明天的菜色|tall ask>hey waist 突然有了主意|askR palm open 兩手一攤|lookR waist lead>front 說著下一個路口
lens lookR hip show 轉過來迎人|askL collar open 對鏡頭揚揚眉|hipL hey cheek 笑著打招呼|lookL waist hem 探頭看看誰
turn farL edge belt 側過身聽|turnR hip ear 回頭應聲|tall wave hail 高高揮手|turnL open hip 讓開一點空間
walk hipL hip>seam brush 站定鬆開手|relax waist drift 換個重心|hunch apron low 把手靠近身前|lookR belt show 指著集合處
run bow low down 喘氣緩一緩|hunch apron hip 挺住腰換氣|dipR hem check 看著車門喘口氣|brace steady edge 雙手攤開站穩
recover lean hip fan 搧風喘兩口|back apron>loose chest 長長吐氣|dipR hip wipe 擦掉鬢邊的汗|tall hip waist 重新挺直背
door dipR hip reach>hold 看看門把|lookR seam show 往車內看|askR hip belt 歪頭看縫隙|turnL side apron 先看後面有沒有人
ready hipR waist ready 準備出發|dipL check belt 查看袋口|lookR hip loose 等人喊走|tall small pump 替大家打氣
top dipL hem apron 看衣服前面|close collar>hem belt 順一下領子|lookR hem check 看看新袖子|lift open ask 笑問好不好看
pants down pocket seam 左右摸摸口袋|dipR hip belt 摸摸腰邊|hipR brush low 讓褲腳落下|dipL seam>hem hip 檢查側袋
shoes dipR hip low 低頭試鞋|hipL edge waist 試左腳鞋底|down apron hem 確認兩隻鞋|hipR hip brush 壓實右腳跟
breeze shade fringe hip 壓住頭巾|lean brow waist 側身扛一下風|up open edge 享受一下涼風|down apron>hem seam 理好前襟
rain up palm show 試探雨滴|close shade fend 伸手擋雨|dipL brush>edge belt 甩甩左袖|lookR hip shade 看雨勢
wet lift open hem 舒一口氣|dipL cheek>brush apron 抹掉臉上雨水|dipR waist down 觀察水坑|lookR hip front>lead 指出小心走的地方
sun shade shade waist 搭涼棚看路|up show hip 迎著光笑|hipR fan hip 搧風消暑|lean wipe waist 擦汗換氣
cold close collar hood 拉起兩邊衣襟|dipL palm breath 湊近手心吹氣|tuck cover hip 抱緊左臂|askL hood belt 避開山風
late farR hip open 看夜色|back yawn waist 打了個大呵欠|brace small ready 鼓起精神|dipR hip cheek 疲倦地眨眼
pass turnL stop hip 出手提醒來車|lookR waist edge 側身看著車過去|tuck fend hold 躲開燈光|hipR loose open 路空了鬆口氣
sound farR hip hail 揚手回應|lookL guard hip 聽見一聲喇叭|brace fend stop 嚇了一跳伸手擋|dipL ear apron 聽是誰來了
friend lookL wave>open hip 笑著迎上去|back mouth waist 叉腰笑出聲|lookR show lead>side 熱心指路|hipL hip wave 跟熟人揮手
sign farL shade belt 瞇眼找訊號|tall stop>show waist 點頭說等等|askR ask palm 攤手再確認|hipR waist cheer 大聲招呼出發
near dipL down hip 低頭和小傢伙打招呼|lookR hip palm 伸手接葉子|hipR shoo hip 叉腰趕蟲|up count>palm belt 聞香猜味道
wait hipL waist chin 托著臉等|relax beat hip 敲著拍子笑|loose hip open 想著攤子的事|tall waist beat>hey 招手催大家出發
`,
// The night shift. Short responses, the eyes often move without the
// shoulders following. One hand stays low, close to a sleeve or pocket.
kitsune:`
personal close hem pocket 把右手藏進帽衫|loose cuff>seam pocket 拇指蹭一下袖緣|tuck pocket seam 沒睡醒似的出神|hold hem pocket>drift 醒過來慢慢鬆手
lookout relax pocket seam 偏過頭看遠山|close hem pocket 看向腳下的坡道|calm pocket brush 尋找最遠的一點燈光|up hem>loose pocket 吹風闔一下眼
fireworks up hem pocket 微微抬起下巴|calm pocket seam 先移眼再轉頭|loose hem pocket 看光點安靜落下|up pocket hem 縮著肩慢慢眨眼
arrive lookL seam loose 掃視集合處|askR pocket hem 只轉頭找人|tuck low hey>seam 靦腆地示意|down hem pocket 檢查口袋
quiet loose pocket drift 站到旁邊等|close hem seam 縮手聽著|lookR brush loose 瞇眼看遠處|hipL loose pocket 讓肩膀沉下來
time dipL cuff seam 看一眼手腕|lookR fist hem 握緊左手|tuck check drift 驚覺時間晚了|calm hold>low loose 放下袖口
loose hipR pocket back 伸一伸右肩|relax edge pocket 左肩畫個小圈|dipR hem palm>seam 伸開右手|up lift brush 慢慢伸左臂
habit close hem pocket 輕捏衣角|hipR beat pocket 食指敲兩下|hipL hood>hem brush 放鬆帽沿|askL cheek seam 想起昨晚的事
focus hold pocket chin 垂眼沉思|loose small hem 想通了輕點頭|askR fringe loose 歪頭理瀏海|lookL reach>lead seam 在心裡走一遍路線
lens hold brush drift 偷偷打量|askL ear loose 把左邊頭髮撥開|dipR seam cheek 低頭避開視線|lookL pocket hem 回看了一眼
turn turnL brush>edge low 側身確認|farR back seam 回頭找聲音|askR hem hey 舉手回應|lookL edge pocket 讓出半步
walk relax loose hem 收住步子|hipR seam loose 重心靠右|tuck pocket collar 小口換氣|lookL low brush 找路牌
run lean seam hold 收肩小口喘氣|tuck low collar 鬆一鬆領口|dipR hem pocket 輕喘著找門把|close brush steady 站穩再抬眼
recover bow low seam 吐出一口長氣|calm hood>loose pocket 緩緩放鬆肩膀|dipR pocket cheek>ear 撥開黏在臉旁的頭髮|hold hem drift 回到平常站姿
door dipR pocket low 瞄了一眼門把|lookR hem hold 探頭看駕駛座|askR brush pocket 等車門開鎖|farL drift seam 回望車道
ready brace small seam 收好手準備出發|dipL pocket>hem low 確認口袋收好|lookR fist loose 安靜聽訊號|hold seam ready 下定決心
top dipL hem seam 看新衣下襬|close hood>zip brush 順好領子|dipR loose cuff 看了右袖一眼|relax drift edge 傾身看側面
pants down seam pocket 瞄一下口袋|dipR brush belt 低頭理腰線|hipR drift loose 拉直褲管|dipL brush>pocket hem 拂平左側
shoes dipL seam drift 察看鞋尖|hipR pocket edge 往右試重心|down low brush 比較兩邊鞋帶|hipL back seam 確認左腳跟
breeze lookL ear pocket 把髮絲別到耳邊|tuck fringe hem 背風壓住瀏海|up drift loose 閉眼感受風|dipR seam fringe>ear 重新理好頭髮
rain up palm hem 伸出左手試雨|close hood neck 護住兩側頭髮|dipR pocket brush>edge 抖一抖袖口|askL brow seam 抬眼等雨停
wet calm hood>brush drift 慢慢抬起頭|dipL cheek>seam hem 擦掉左頰水珠|down seam low 很小心地看路|lookR brush reach 找乾一點的路
sun shade brow pocket 隔著瀏海看光|up seam hem 閉眼等光線變柔|hipR fan seam 悄悄搧風|tuck fringe>ear loose 把瀏海撥開
cold close hood hem 縮進領口|dipR seam breath 對右手呵氣|tuck cover pocket 把手收回胸前|lookL collar seam 躲一下風口
late farR hem loose 看著街燈亮起|tuck mouth pocket 掩嘴打個呵欠|tall cheek>low seam 輕拍臉頰醒神|hipL pocket chin 忍著瞌睡
pass turnL low pocket 注意後方來車|lookR seam back 盯著尾燈離去|close fend hem 偏頭躲光|relax edge>loose brush 確認車走遠了
sound lookR pocket hey>low 回頭答應|turnL small brush 聽聲縮手|brace guard hem 肩膀抖了一下|askL ear drift 撥開頭髮細聽
friend hipL hey>seam hem 小小揮手|dipR pocket mouth 掩著嘴笑|lookR low show>lead 用手比出方向|askL wave>loose pocket 輕聲道別
sign farL seam low 靜看遠方手勢|hold hey>brush seam 點點頭回應|askR palm hem 用眼神詢問|brace loose small 深吸一口氣
near dipL low pocket 注意腳邊|askR brush palm 偷偷伸手接葉子|close shoo>low seam 撥開飛蟲|up seam chin 細聞一會兒
wait hipR seam chin 撐著下巴等|relax snap pocket 輕輕打拍子|askL brush loose 看著遠處發呆|tuck cuff>fist seam 又低頭看了一眼
`,
// The radio host catches a cue like a beat. He uses the right hand to
// tell a story, touches the rim of his glasses and listens on the left.
mikado:`
personal hipL low pocket 微偏頭聽周圍聲音|calm beat>snap pocket 指尖打切分拍|hold phones seam 扶著耳機想下一句|lookL glasses>loose pocket 推過眼鏡又開始聽
lookout calm phones loose 扶著耳機看山路|lean brush pocket 尋找山下傳來的聲音|tall low pocket 望向天邊|lift phones>drift loose 放下耳機聽風
fireworks up phones beat 仰頭聽第一聲|calm beat snap 默數炸開的節拍|back phones edge 望著火光聽餘響|tall glasses>loose pocket 鏡片亮了一下
arrive lookL ear beat 聽聽現場的聲音|turnR seam ask 笑著找搭檔|loose hey wave 張手向大家問好|dipL phones check 確認耳機位置
quiet hipR snap pocket 默數拍子|hold seam chin 停下來聽|askR cuff drift 看向遠方|back open show 放鬆開嗓
time dipL watch brush 看錶對時間|lookR watch beat 打手勢倒數|lean watch ready 發現快要遲到|calm watch>loose open 確認還有空檔
loose hipL back edge 左右換個站姿|relax edge hip 轉左肩舒展|dipL palm>snap fist 轉動手腕|lift lift stretch 向上伸展雙臂
habit hold phones beat 扶著耳機找拍子|loose beat snap 敲兩下想節奏|hipR ear>neck pocket 放鬆頸部|askR glasses hold 回想節目內容
focus askL chin seam 組織下一句話|tall small snap>lead 想到開場白|askR fringe palm 努力想著歌名|lookR count front>side 用手描出路線
lens lookL open hold 注意到有人走近|tall glasses hey 整整眼鏡打招呼|askR seam snap>show 對著鏡頭笑|farL ear drift 轉過頭聽
turn turnL ear pocket 側耳聽聲音|farR phones guard 看後面是誰|lookR phones wave 朝遠處回應|turnL edge show 伸手讓人先過
walk loose beat>low brush 收住步子|hipL watch low 停步看錶|hunch neck seam 換一口氣|lookR phones front 確認集合位置
run lean phones neck 扶穩耳機喘氣|hunch collar phones 照顧滑動的耳機|dipR neck hold 到了車邊換氣|brace phones steady 急停護著耳機
recover bow phones drift 聽著呼吸喘氣|back neck>loose hem 放鬆脖子|dipL wipe phones 擦汗穩住耳機|hold glasses seam 扶正眼鏡站好
door dipR phones check 低頭找門把|lookR glasses reach>low 看一眼駕駛座|askR watch hold 在門邊對時|turnL ear edge 注意後車聲
ready tall neck ready 穩好耳機準備上路|dipL watch>cuff seam 再看一次時間|lookR ear low 聽出發提示|brace snap>fist phones 用手打出起拍
top down collar hem 看一眼衣領|tuck neck zip>hem 順一下拉鍊|dipL cuff>watch low 確認袖口齊不齊|hipR edge open 攤手展示新衣
pants dipR brush pocket 檢查右邊口袋|close belt seam 收好腰間|hipL edge low 換腳試穿|dipL pocket cuff 拂過褲袋
shoes dipL down pocket 低頭看鞋頭|hipL beat loose 跟著拍子踏實鞋底|down neck low 左右看新鞋|hipR hip snap 用鞋跟試節拍
breeze askL fringe neck 按著頭髮和耳機|lean glasses phones 迎風穩住眼鏡|up ear open 閉眼聽風|close neck>collar hem 整理吹亂的衣襟
rain up palm phones 試雨滴護耳機|tuck phones hood 縮肩護耳機|dipR collar brush>edge 撥掉右袖雨水|lookL glasses pocket 看看雨會不會停
wet calm neck>loose show 放下耳機鬆口氣|dipL glasses>cheek seam 拭掉鏡框水珠|down phones down 看低處的水坑|lookR ear lead 比出好走的方向
sun shade shade neck 在鏡片上方遮光|up glasses seam 迎光眨眼|loose phones fan 搧兩下衣領|dipR neck brow 除去眉上的汗
cold close hood collar 縮回領口|hold breath low 對手呵氣|tuck cover seam 把左臂收在胸前|farL phones brush 側身護住耳機
late farR ear loose 聽聽夜裡的聲音|tuck yawn neck 低頭掩嘴打呵欠|tall glasses>small ready 提起精神|hipR cheek pocket 靠著臉打瞌睡
pass turnL ear stop 看向引擎聲|turnR phones edge 追著車聲轉頭|close shade seam 遮掉鏡片反光|lookL neck>brush beat 聽尾音消失
sound farR ear hey 很快應了一聲|turnL phones hold 抓住耳機找聲音|brace ear guard 突然護住左耳|askL phones low 靜聽身邊腳步
friend hipL wave show 笑著叫住朋友|back phones mouth 忍不住笑出聲|lookR count show>side 比手勢講路線|relax ear wave>hey 揮手說下次見
sign lookL glasses fist 盯著提示看|tall stop snap 點頭對暗號|askR ask show 攤手釐清誤會|lookR snap>ready pump 打拍子喊出發
near dipL glasses down 看一眼腳邊|askR beat lead>palm 跟著葉子移動視線|tuck shoo neck 趕走耳邊飛蟲|up phones palm 聞香揚眉
wait hipR phones beat 想著下一次開場|calm beat snap>beat 兩手敲出節奏|askL ear pocket 神遊片刻|brace watch pump>ready 對錶等出發
`,
// The ranger checks the edge of the road and the slope first. Firm
// shoulders, an economical lead hand and clear signals to other drivers.
rusa:`
personal brace waist low 沉肩換腳站穩|hold watch>cuff waist 轉過錶面按袖邊|tall hip fist>loose 沿稜線巡視|lookR cuff waist 側耳確認身後的聲響
lookout calm waist hip 沿稜線看過去|brace seam waist 確認下坡的路|tall waist low 瞇眼看山頭|back hip belt 深吸一口山裡的空氣
fireworks tall cuff waist 抬眼確認方向|up loose hip 順著亮點轉頭|calm waist fist>loose 看清光點才鬆手|tall watch>low belt 從手錶移開視線
arrive farL waist low 掃一遍道路邊緣|farR hip hold 辨認遠處的人|tall stop>low hip 抬手示意到場|dipL watch seam 確認時間和裝備
quiet brace waist fist 放鬆握拳等候|hipR pocket hip 靠右腳靜候|farR seam waist 望向山腰|tall loose back 緩緩鬆肩
time dipL watch hip 垂眼對錶|turnR watch fist 握拳催促|brace watch>small ready 發現耽擱時間|hold cuff>loose hip 放下手腕繼續等
loose hipL hip back 活動右肩|tall wide edge 向後轉肩|hold fist>palm ready 屈伸手指|lift stretch wide 拉伸肩背
habit lookL watch waist 看時間也看路|hipR cuff fist 轉動手腕|relax hip loose 放下戒心|askL chin low 回想巡過的路
focus farL waist chin 估算前方坡度|tall small>front hip 確定走哪條路|askR brush neck 想一想路況|lookR waist lead>front 比出前方彎道
lens lookR edge waist 站穩看來人|brace cuff hip 看向鏡頭|hold ready>low seam 簡短示意|turnL waist back 警覺回望
turn turnL guard waist 注意坡邊聲響|turnR back ready 回頭察看|farR hip signal 回一個手勢|lookL side waist 示意從旁通過
walk tall waist brush 收穩腳步|hipL hip seam 換腳休息|lean watch loose 看一下錶|farL low hip 注意來時的方向
run brace watch waist 停下來看時間|bow low hip 撐著腰調息|lookR waist steady 在門旁站穩|brace stop edge 急停並抬手
recover lean hip low 穩住呼吸|tall waist>loose back 擴胸長吐氣|dipR waist wipe 擦去右額的汗|tall cuff>ready fist 回復站姿
door dipR waist hold 看門鎖位置|lookR hip reach>low 先看車內|askR low waist 察看車門外緣|turnL stop hip 回頭留意來車
ready tall ready fist 站定握拳|dipL watch>cuff waist 再確認時刻|farR seam signal 等候同伴示意|brace pump>ready hip 示意可以走
top dipR zip pocket 看外套下襬|hold collar>zip hip 理好衣領|dipL watch>cuff seam 試試活動手腕|tall edge wide 向外展開雙臂
pants down pocket seam 摸過大腿外側|dipL belt hip 看看腰帶|hipR edge hip 把重心踩實|dipR hip brush>pocket 檢查右側口袋
shoes dipL down waist 看左腳鞋頭|hipL hip edge 試鞋底抓地|down brush low 看腳邊的小石子|hipR back hip 右腳壓實鞋跟
breeze turnL edge waist 側身感覺風向|lean guard hip 壓低重心迎風|up loose edge 閉眼迎風|brace brush cuff 放下兩袖
rain up palm waist 估計雨量|lookL shade low 觀察雨勢|dipL brush>edge hip 甩去袖上水滴|farR hip brow 往山上看雨
wet tall open low 看天色好轉|dipR cuff cheek 抹去雨滴|down waist down 指出積水|lookR steady lead>side 示意繞開濕處
sun shade shade hip 遮光望遠|up waist loose 抬頭看雲|loose hip fan 散散領口熱氣|lean wipe waist 擦汗後放下手
cold brace collar fist 拉住左邊領子|hold breath low 呵暖手指|tuck cover waist 縮肩擋冷風|farL waist hood 判斷風勢
late farL low waist 留意路邊視線|back mouth hip 忍住哈欠|tall fist ready 用力握拳醒神|hold chin waist 閉眼歇一會兒
pass turnL stop waist 抬掌警示|farR hip side 凝視通過的車|close fend fist 偏頭閃光|lookR hip low 確認車已走遠
sound turnR hip signal 回頭確認呼喚|farL stop hip 先打手勢再看車|brace guard ready 雙臂本能戒備|lookL ear waist 分辨腳步方向
friend lookL signal>low hip 抬手向熟人致意|back waist mouth 笑了一下|lookR hip front>side 指出安全方向|hipL stop>edge waist 揮手道別
sign farL brow fist 遠望同伴手勢|brace steady>stop hip 確認暫停|askR waist ask 回手詢問|tall signal>front ready 打出通行手勢
near dipL stop low 示意小心腳下|lookR hip reach 跟著落葉看|lean shoo waist 揮手驅蟲|up loose hold 分辨風中氣味
wait hipR waist chin 盯著山頭等候|loose cuff beat 輕敲右手|relax hip pocket 望著遠處放空|brace watch>fist hip 對錶準備走
`,
// A tea grower. Patiently reads the sky, the road and the wind.
// A touch to the chin or a slow turn often substitutes for a wave.
okami:`
personal relax back belt 慢慢放鬆腰背|calm waist count>low 捻一捻指腹|hold back beard 摸著鬍子想事|lookL belt drift>seam 聽完轉頭看路
lookout calm back loose 背著手望向山谷|lean belt back 低頭認坡上的茶園|tall back beard 細看對面山頭|relax hip back 慢慢吐完一口氣
fireworks up back loose 稍稍抬頭|calm back beard 捻著鬍子看下一朵|tall belt drift 目送最後的亮點|back waist loose 瞇眼再慢慢張開
arrive farL back hold 認一認來時的路|askR belt loose 望望老朋友|calm hey>brush back 略抬手問好|down belt seam 摸一摸腰邊
quiet relax back seam 兩手放鬆等|loose belt back 靜靜站著|farR drift hip 看著山頭|up brush loose 仰頭深呼吸
time dipL count hip 掐指估時間|lookR hip low 看路再等一下|tuck palm>hold pocket 想起約定的時刻|calm loose beard 緩緩摸摸鬍子
loose hipL waist drift 讓左腿撐一會兒|relax hip edge 鬆開右肩|hold brush palm>count 張合右手手指|lift wide lift 慢慢舒展身體
habit hipR back beard 習慣地捻捻鬍子|dipR hip count 指頭輕輕搓過|loose collar>seam back 順順襯衫領子|askL chin pocket 想起茶園的事
focus hold seam beard 慢慢思量|tall low hold>show 輕點頭有了主意|askR cheek loose 摸著臉想|lookL show>lead back 比著山路走向
lens lookL back loose 打量來人|askR seam beard 瞇眼看鏡頭|calm hey>low brush 點頭致意|farL hip seam 緩緩回頭
turn turnL loose back 轉身聽一聽|farR seam ear 偏耳分辨動靜|lookR hip hey 回應遠處招呼|turnL open low 伸手讓人過
walk loose back brush 緩緩站定|hipR drift waist 靠右邊歇腳|bow low belt 換一口氣|farR pocket loose 看老路認方向
run bow low hip 扶腰長喘|hunch hip down 俯身喘幾下|dipR belt hold 平復呼吸找門把|lean steady low 張手保持平衡
recover bow low waist 調整呼吸|relax hem>back chest 挺起身吐氣|dipL wipe hip 慢慢擦汗|calm waist loose 鬆開腰站直
door dipR hip check 瞇眼找門把|lookR back hold 往座位裡看|askR hip low 看一看腳踏位置|farL drift hip 回頭看清車道
ready hold brush ready 站定準備走|dipL belt pocket 確認隨身物品|lookR loose back 等候出發|tall low>small hip 微笑點頭
top down hem belt 看看襯衫下襬|hold collar>hem loose 整平衣襟|dipR hip cuff 看袖口長度|hipL edge back 試著活動肩膀
pants dipR belt pocket 看右邊口袋|tuck hem waist 整好腰頭|hipR seam drift 換腳拉直褲管|dipL pocket>brush belt 撢去口袋灰塵
shoes dipR waist low 低頭看看右鞋|hipL back hip 試踩左邊的鞋底|down seam brush 看兩腳站的位置|hipR waist loose 壓實腳後跟
breeze farL palm back 試試山風|lean brow hip 按住額前|up open loose 閉上眼感受風|relax collar>brush belt 慢慢理襯衫
rain up palm hip 攤手測雨|shade brow waist 抬手擋住雨勢|dipR belt brush>low 撥去袖上水珠|farR hip shade 望著雨雲
wet lift drift show 俯仰看天色|dipR back cheek>beard 拭去臉上雨水|down hip low 看看哪裡有水|lookR belt down>show 找乾的地方走
sun shade shade back 遮住陽光望遠|up loose waist 看雲露出笑容|loose fan belt 小幅搧風|lean brow>cheek hip 抹去鬢角的汗
cold close collar seam 抓住領口|dipR loose breath 向掌心呵氣|tuck press hip 收起肩膀|farL hood low 轉去背風一側
late turnL back low 看著晚霞|hunch yawn hip 慢慢打個呵欠|tall cheek>brush waist 拍拍臉醒神|dipR seam beard 摸著鬍子打盹
pass turnL steady back 提醒旁人有車|farR low hip 看車開過彎|close brow loose 遮住晃眼燈光|relax back belt 安心收回視線
sound farR hip hey 遠遠應一聲|lookL hold back 朝聲音看過去|brace guard loose 驚了一下收手|askL ear seam 側身聽腳步
friend hipL hey>open back 伸手迎朋友|back hip beard 笑著捻鬍子|lookR hip show>lead 指向山的那一邊|relax low wave 慢慢揮手道別
sign farR loose brow 瞇著眼看訊號|calm stop>brush seam 點頭說知道了|askL ask hip 抬手問方向|tall steady>low back 示意可以走了
near dipL low hip 低頭看腳邊|askR back palm 伸手接一片葉子|hold shoo belt 揮掉面前的小蟲|up count>breath back 聞一聞掌心
wait hipR back chin 耐心看著路口|calm beat loose 指尖悠悠打拍子|relax brush back 出神一會兒|lookR belt>fist waist 收拾好準備走
`
}

// Compile the animation once per driver.
// Matching hand tracks for the three alternate tops. Preserve the cue,
// weight shift, face and length when an accessory disappears mid-action.
const changed={
 '低頭穩住背帶':'低頭攏緊衣角','理順報袋':'拉平衣襟','放鬆背帶':'鬆開領口',
 '護住袋口回頭':'收手回頭','聞聲拉緊背帶':'聽到有人叫拉正領子',
 '護住報袋喘氣':'手抵胸前喘氣','壓住袋口找車門':'手靠在腰側找車門',
 '拉正背帶':'挺身拉正上衣','把袋口護緊':'急著側身擋雨','護頭也護報紙':'遮住頭縮回肩膀',
 '整平圍裙':'撫平衣角','確認身前口袋':'看看衣服有沒有沾油','放鬆帽沿':'輕輕拉平衣領',
 '順順襯衫領子':'順順上衣領子','看看襯衫下襬':'看看下襬','慢慢理襯衫':'慢慢整理衣襟',
 '比較兩邊鞋帶':'比較兩邊鞋面','低頭看鞋帶':'低頭看鞋面'
}
function restyle(id,part,top){
 const [stance,left,right,label]=part.split(' ')
 // The folded hood stays on both the courier and the night owl.
 function fit(track,side){
  if(!top)return track
  return track.split('>').map((key,i)=>{
   if(id==='tsubame'){
    if(key==='bag'){
     if(track==='bag>grip')return 'hem'
     if(track==='bag>strap')return 'edge'
     if(stance==='bow'||stance==='tuck')return 'seam'
     return side?'pocket':'edge'
    }
    if(key==='strap')return i?'chest':side?'collar':'edge'
    if(track==='bag>grip'&&key==='grip')return 'hold'
   }
   if(id==='shihu'&&key==='apron')return track==='apron>hem'?'edge':'seam'
   return key
  }).join('>')
 }
 const copy=top||label.includes('鞋帶')?changed[label]||label:label
 return [stance,fit(left,0),fit(right,1),copy].join(' ')
}
const books=new Map()
export function repertoire(id,top=0){
 const tag=id+'/'+top
 if(books.has(tag))return books.get(tag)
 const list={}
 for(const line of directions[id].trim().split('\n')){
  const k=line.indexOf(' '),name=line.slice(0,k),group=situations[name]
  const parts=line.slice(k+1).split('|')
  if(!group||parts.length!==group.length||list[name])throw new Error(id+' / '+name)
  list[name]=parts.map((part,j)=>script(group[j],restyle(id,part,top),roles[id]))
 }
 for(const key in situations)if(!list[key])throw new Error(id+' / '+key)
 books.set(tag,list)
 return list
}
