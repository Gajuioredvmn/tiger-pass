# 一山二虎｜虎口山道下坡對決

手機瀏覽器就能玩的 3D 台灣山路 1 對 1 下坡賽車。

**▶ 線上玩：<https://gajuioredvmn.github.io/tiger-pass/>**

- **Android**（Chrome）：打開後點一下畫面就會全螢幕橫放。也可以從選單選「加到主畫面」。
- **iPhone**（Safari）：按「分享」→「加入主畫面」，從主畫面的「虎」圖示打開就是全螢幕。
- 第一次開啟要下載約 35 MB，建議用 Wi‑Fi。

## 怎麼開

| | 手機 | 鍵盤 |
|---|---|---|
| 方向 | 左邊按住滑動（設定裡可改成左右大箭頭或傾斜手機） | ← → 或 A D |
| 油門／煞車 | 右下兩個踏板 | ↑ ↓ 或 W S |
| 手煞 | 圓形按鈕 | 空白鍵 |
| 升檔／降檔（高手模式） | ＋鍵升檔；煞車按著往油門滾過去再滾回來＝跟趾降檔 | E 升檔；按住 Q 補油、放開降檔 |
| 換視角 | 右上角相機 | C |

- **甩尾**：方向往彎裡推一點點，同時點一下煞車，車尾馬上甩出去；接著換油門，整台車橫著滑過彎。煞車是慢慢減速，不會一按就停，急彎前早一點按。
- **滑的時候**：方向推多一點往內側靠，推少一點往外側滑；放開方向，車尾自己收回來，車身擺正。
- **左右連甩**：S 彎裡車還橫著的時候，方向直接打到另一邊，車尾會盪過去接著滑，油門不用放。
- **煞車點**：輕輕擦牆只掉一點速度，正面撞上去會掉很多，不能不煞車。
- **完美換檔**、**起跑轉速**、**跟趾合轉**抓得準，都會多一股推力。
- **跟風**再抽頭超車；跟在對手 10 公尺內不放，他會動搖、犯錯。
- 標示「溝」的急彎，內輪可以放進水溝。

手把也能玩：RT 油門、LT 煞車、A 手煞、RB 升檔、按住 LB 補油降檔、Y 視角。

## 內容

- 全長約 4.3 公里的下坡山路，可選白天、黃昏、夜晚
- 三台原創左駕車：藍鵲、雲豹、黑熊；車庫可改引擎、齒比、避震、煞車、輪胎、差速器、輕量化與空力
- 三級對手、三種難度（新手／標準自排、高手手排）
- 車後、遠一點、引擎蓋、第一人稱四種視角
- 跑完可以看漫畫分鏡重播

## 檔案

| 路徑 | 說明 |
|---|---|
| `index.html`、`css/`、`js/` | 遊戲本體。沒有打包，改 `js/` 裡的檔案就會生效 |
| `js/arc.js`、`js/sim.js` | 開車手感與車輛物理 |
| `js/ai.js`、`js/race.js` | 對手與對決規則 |
| `js/cars.js` | 車輛規格與改裝件 |
| `js/world.js`、`veg.js`、`props.js`、`sky.js`、`glsl.js` | 道路、樹林、建築、天空與光影 |
| `js/cam.js`、`panels.js`、`manga.js`、`replay.js` | 運鏡、漫畫小格、分鏡與重播 |
| `js/audio.js`、`synth-worklet.js` | 發動、引擎、輪胎、風聲、環境音 |
| `data/`、`tex/`、`music/`、`font/` | 模型與光照資料、貼圖、音樂、字型 |

本機試玩要用小型伺服器開（直接點開 `index.html` 讀不到資料）：

```bash
python3 -m http.server 8000   # 然後打開 http://localhost:8000/
```

## 素材與授權

- 樹木、岩石、地面、天空：[Poly Haven](https://polyhaven.com/)、[ambientCG](https://ambientcg.com/)（CC0）
- 音樂：〈虎口 156〉本作原創；〈Pure Raceway〉MintoDog、〈Speedier than Photons〉Joth（OpenGameArt，CC0）
- 聲音：發動、怠速、行車引擎聲與輪胎聲是本作用引擎與輪胎模型算出來的；蟲鳴（Wolfgang_）、鳥聲（isaiah658）、起動電磁開關（looneybits）、關門（GGBotNet）、方向燈繼電器（miastodzwiekow、morgantj，qubodup 整理）、撞擊與刮擦（qubodup 等）取自 OpenGameArt（CC0）
- 分鏡裡的運動鞋：改自 Shopify「Materials Variants Shoe」（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）
- 手部模型：WebXR Input Profiles（MIT）
- 3D 引擎：[three.js](https://threejs.org/)（MIT）
- 字型：Dela Gothic One、LXGW WenKai TC、Noto Sans TC、Saira Extra Condensed（SIL OFL 1.1，見 `licenses/`）

車輛、車名、地名與店家都是虛構的。
