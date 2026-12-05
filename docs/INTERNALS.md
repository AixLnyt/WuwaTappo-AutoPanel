> **繁體中文** | [简体中文](INTERNALS.zh-CN.md) | [English](INTERNALS.en.md)

# 前端逆向筆記

這份文件記錄 Wuwa Tappo（Global 版）前端的結構與資料來源，是 AUTO 面板能夠運作的依據。API 細節在 [API.md](API.md)，程式本身的架構在 [DEVELOPMENT.md](DEVELOPMENT.md)。

> **版本**：觀察對象是 app **v1.0.4**（設定頁「當前版本」）。打包檔名（如 `index-CBYJTno0.js`）與下文提到的 `$N` 後綴都**每個版本都會變**，不要寫死，程式一律用結構去找。

**證據等級**

| 標記 | 意義 |
|---|---|
| ✅ | 直接觀察到（DOM 傾印、執行紀錄、探測輸出） |
| 🔶 | 由觀察推論，尚未獨立驗證 |
| ❓ | 未知或未驗證 |

## 1. 技術棧

來源：app 自己的「開源元件宣告」頁（`#/oss-notice`）與 CDP 版本資訊。

| 層 | 內容 |
|---|---|
| 殼 | Tauri 2（交接文件記載 2.10.3）、WebView2（執行時為 `Edg/157.0.4341.46`） |
| 前端 | Vue 3.5.34、vue-router 4.6.4、pinia 3.0.4、vue-i18n 11.4.2、axios 1.16.0、socket.io-client 2.5.0 |
| Tauri 外掛 | autostart、deep-link、dialog、log、opener、process、updater、notification、single-instance |
| Rust 端 | `rdev 0.5.0-2`（全域鍵鼠監聽，用來計算點擊數）、`reqwest`、`rustls`、`windows 0.61.3`、`webview2-com` |
| 字型 | 975MaruSC、GenSenRounded、NanumGothic、Prompt（皆 SIL OFL 1.1） |
| 識別 | bundle id `com.kuro.wuwatappo.global`；預設安裝在 `C:\Program Files\WuwaTappoGlobal\WuwaTappo.exe`（工具不依賴這個位置，見 `WuwaTappoAuto.bat` 內嵌的偵測）；資料夾 `%APPDATA%`／`%LOCALAPPDATA%` 下的 `com.kuro.wuwatappo.global` 與安裝位置無關 |

HTTP 用 axios，也就是 **XMLHttpRequest**，所以攔截請求要 hook `XMLHttpRequest`，不能只 hook `fetch`。

## 2. 視窗與路由

app 由多個**獨立的 WebView 視窗**組成，每個都是一個 hash 路由（✅）：

| 路由 | 用途 | 備註 |
|---|---|---|
| `#/`（`index.html#/`） | **桌寵主視窗**：透明、置頂；桌寵本體、寶箱按鈕、點擊數 | 原生請求大多從這裡發出 |
| `#/panel` | **面板視窗**：背包 / 圖鑑 / 合成 / 多人連線 / 設定 | AUTO 注入在這裡 |
| `#/toast` | 提示視窗，顯示「網路繁忙，請稍後再試 [80022]」這類訊息 | 由原生請求的錯誤觸發 |
| `#/login` `#/update` `#/about` `#/oss-notice` | 登入、更新、關於、開源宣告 | 彈窗式 |

重點：

- 視窗之間 **JS 執行環境彼此獨立**，但**同源（`tauri.localhost`），共用 `localStorage`**。`observer.js` 就是利用這點，在桌寵視窗記錄請求、寫進 `wt_net:<路由>`，面板再讀出來（見 [DEVELOPMENT.md](DEVELOPMENT.md)）。
- CDP 的 `/json` 列出每個視窗的 target，`url` 含路由，注入腳本據此挑面板（`*panel*`）。

## 3. 面板視窗的 DOM

✅ 取自實際傾印。根節點 `main.panel-window-root.locale-tw`（`locale-<語系>` 標示目前語系；AUTO 面板也用它判斷要用哪種語言，見 DEVELOPMENT §11）。側欄按鈕上的文字會隨語言改變，所以程式不依賴文字，改用 `.tab-btn__icon--bag／--atlas／--exchange／--room／--setting／--toggle` 這些 class 找按鈕。

```
main.panel-window-root.locale-tw
├─ button.panel-resize-handle--n|s|e|w     四邊縮放把手
├─ svg.panel-resize-corner--nw|ne|se|sw    四角縮放把手
└─ div.module-panel
   ├─ div.tab-bar                           左側導覽
   │  ├─ div.tab-logo
   │  ├─ button.tab-btn  ×5                 背包 圖鑑 合成 多人連線 設定
   │  │    ├─ span.tab-btn__icon.tab-btn__icon--{bag|atlas|exchange|room|setting|toggle}
   │  │    └─ span.tab-btn__label
   │  └─ button.tab-btn（收起）              icon--toggle
   ├─ div.module-content                    右側內容區
   │  ├─ div.module-content__bg             背景花紋、外框、圓角
   │  └─ div.module-block.<分頁>-module > div.panel-content …
   └─ button.panel-close                    右上角菱形關閉鈕
```

行為（✅ 除特別標示）：

- **選取狀態**是 `tab-btn--active` 這個 class。Vue 管理它，我們只在 DOM 上切換（不碰 Vue 狀態）。
- 圖示是 CSS 畫的（`mask-image` / `background-image`），**不是** `<svg>` 或 `<img>`，所以複製按鈕後要自己換圖示（見 `80-nav.js`）。
- **收起**：原生會移除 `.tab-btn__label` 並改變按鈕狀態；按「收起」時原生會**順便把分頁切到「設定」**。因此複製出來的按鈕必須每隔一小段時間對照原生按鈕同步（`mirrorNav`）。
- **堆疊層**：`.panel-close` 在 `.module-panel` 的堆疊脈絡裡。蓋在上面的元素（我們的面板，`position: fixed` 加很大的 `z-index`）會完全蓋住它，單純調 `z-index` 沒用。解法是在面板上複製一顆同位置的關閉鈕，點擊時轉發給原生那顆（`syncClose`）。
- app 在 `document` **捕獲階段**對事件呼叫 `stopPropagation`，掛在元素上的 `onclick` 不會觸發；本專案改用 `data-wt-act` 標記、在 `document` 捕獲階段統一派送。
- Tauri 的拖曳區（`-webkit-app-region: drag`）會吃掉點擊，所以面板與所有子元素設為 `no-drag`。

## 4. 圖鑑頁與桌寵視窗的 DOM

**圖鑑頁**（✅）：

- 分組：`.atlas-group` → 標題 `.atlas-type`，格式 `Epic（0/10）`（已擁有/總數）→ `.atlas-list--virtual`（**虛擬捲動**，只渲染可見的項目）。
- 項目：`.atlas-item`，修飾 class 有 `--unowned` `--active` `--clickable` 以及類別 `--emote` `--character_skin` `--accessory`（未擁有的帶 `_atlas` 後綴）；縮圖 `.atlas-thumb--{epic|rare|uncommon|common}`。
- `<img alt="名稱" src=".../character_atlas/<uuid>.png?v=…&t=…">`：**`alt` 就是顯示名稱**，但虛擬捲動導致一次只看得到少數幾筆，不適合拿來蒐集全部名稱。
- 各稀有度總數（✅，由標題相加得 899）：**Epic 10、Rare 118、Uncommon 282、Common 489**。

**桌寵主視窗**（✅）：

```
main.container
├─ div.room-cats-shell            其他玩家的桌寵（多人連線）
└─ div.pet-dock
   ├─ div.cat-wrap
   │  ├─ div.cat-mainbox.cat-stack      桌寵本體，三張圖疊起來：
   │  │    img.cat-stack__face   表情
   │  │    img.cat-stack__base   角色
   │  │    img.cat-stack__layer  配件（用 transform 做偏移）
   │  ├─ div.reward-anchor--left   > button.reward-btn    上方寶箱
   │  └─ div.reward-anchor--right  > button.reward-btn    下方寶箱
   └─ div.pet-info-container        點擊數（.text）、齒輪（.settings-btn）
```

`html` 上有 CSS 變數 `--window-opacity`、`--pet-scale`。

## 5. 資料

### 5.1 圖鑑 API（`GET /api/common/atlas`）

✅ 899 筆，公開。欄位：`asset_id`、`asset_name`、`asset_code`、`asset_type`、`star_level`、`region_code`、`series_name`、`rarity`。**沒有名稱，也沒有圖片網址。** `star_level` 目前皆為 0，`region_code` 與 `series_name` 目前皆為空字串。

```json
{"asset_id":2873,"asset_name":"role_1606_1006.png","asset_code":"1006","asset_type":"character_skin_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Uncommon"}
{"asset_id":2832,"asset_name":"emote_1212_triumph.png","asset_code":"1212","asset_type":"emote_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Rare"}
{"asset_id":1587,"asset_name":"accessory_1112.png","asset_code":"1112","asset_type":"accessory_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Rare"}
```

### 5.2 `asset_name` 命名規則

| 類別 | `asset_type` | `asset_name` | `asset_code` 的意義 |
|---|---|---|---|
| 角色（皮膚） | `character_skin_atlas` | `role_<角色編號>_<皮膚編號>.png`，例 `role_1606_1006.png` | **皮膚編號** |
| 表情 | `emote_atlas` | `emote_<角色編號>_<情緒>.png`，例 `emote_1212_triumph.png` | **角色編號** |
| 配件 | `accessory_atlas` | `accessory_<編號>.png`，例 `accessory_1112.png` | 配件編號 |

- `asset_type` **帶 `_atlas` 後綴**，比對前要剝除。
- `rarity` 大小寫不一致：`common`（小寫）、`Uncommon`、`Rare`、`Epic`。
- 圖鑑類別數量：表情 504、配件 135、角色皮膚 260（加總 899）。

**情緒後綴與中文**

| 後綴 | 中文 | 稀有度 | 證據 |
|---|---|---|---|
| `happy` | 開心 | Common | ✅ |
| `effort` | 用力 | Common | ✅ |
| `stunned` | 呆住 | Common | ✅ |
| `idle` | 待機 | Common | ✅ |
| `surprised` | 驚喜 | Uncommon | ✅ |
| `triumph` | 得逞 | Rare | ✅ |
| `pain` | 痛苦 | Common | ✅ |
| `angry` | 生氣 | Uncommon | ✅ |
| `threaten` | 威脅 | Uncommon | ✅（不是 `threat`） |

圖鑑裡實際出現的九個後綴為 `triumph, threaten, surprised, angry, stunned, happy, effort, pain, idle`，都已對照。載入圖鑑時紀錄會有一行「表情後綴：…；未對照：…」，之後若有新後綴會列在「未對照」。稀有度分組（Rare＝得逞；Uncommon＝驚喜／威脅／生氣；Common＝其餘）是由原生圖鑑的名稱分組推論。

**皮膚編號** 🔶：`1006` 對應「Miratsu」系列（Uncommon，圖鑑中該系列名稱為「角色名・Miratsu」）。其他編號（1001、1003、1004、1005）都出現在 Common，對應名稱未確認。

### 5.3 圖片目錄（appearance asset catalog）

✅ 取得流程：

```
GET {assets_host}/app/json-host/appearance_asset_host.json   -> { "url": "…/app/asset-json/appearance_asset.json?t=…" }
GET 該 url                                                    -> 目錄 JSON
```

目錄頂層有六個 dict，key 都是 `asset_id` 字串：`character_skin`（260）、`accessory`（135）、`emote`（504），以及各自的 `*_atlas`。

| 欄位 | 說明 |
|---|---|
| `url` | 圖片路徑，**相對於資源主機根目錄**（不是 `/app/asset-json/`），帶 `?v=` 快取版號 |
| `game_role_id` | 對應的角色編號；沒有則 0。表情與皮膚有值 |
| `height_light_id` | 只在 `*_atlas` 項目：指向實際（非圖鑑）項目的 `asset_id` |
| `offset_x` `offset_y` `my_offset_x` `my_offset_y` | 桌寵疊圖時的偏移 |
| `body1` … | 角色皮膚的額外圖層（巢狀物件，同樣有 `url` 與偏移） |

**目錄裡沒有任何名稱欄位**（✅ 用 `洛瑟菈、得逞、待機、開心、Miratsu、桃夭灼灼、巨布偶` 搜尋整份目錄，全無命中）。

圖鑑 id 到圖片：`catalog[type][atlas_id].height_light_id` → `catalog[type][height_light_id].url`，網址 = `{資源主機}/` + `url`。

## 6. 名稱從哪裡來

圖鑑 API 與目錄都沒有名稱，名稱在**前端程式裡**。

### 6.1 i18n 常數（✅ 已用於角色名稱）

主程式檔（`assets/index-<hash>.js`）把所有語系的文字**直接打包成常數**，形如：

```js
const select_role_1109$9 = "洛瑟菈", select_role_1501$9 = "漂泊者（男）", …
```

`$N` 是 rollup 為避免同名衝突加的後綴，**每個語系一組、數字隨建置變動**。同檔案裡每組都有 `id$N="<語系 id>"` 與 `lang$N="…"`，所以用它們對應語系。v1.0.4 觀察到：

| 後綴 | `id` | `lang` | 語言 | 常數數 |
|---|---|---|---|---|
| `$1` | `pt` | `pt-BR` | 葡萄牙文 | 244 |
| `$5` | `kr` | `kr` | 韓文 | 233 |
| `$6` | `jp` | `jp` | 日文 | 233 |
| `$7` | `tw` | `zh-TW` | **繁體中文** | 240 |
| `$8` | `en` | `en` | 英文 | 217 |
| `$9` | `zh` | `zh` | 簡體中文 | 239 |

（只列出最大的六組；`$2` `$3` `$4` 等其他語系未在輸出中。）

> ⚠️ **不能只看名稱判斷語系。** 日文與繁中的許多角色名都是同樣的漢字（如「緋雪」「白芷」），只比對這類名稱會挑到日文那組；曾因此在紀錄裡出現「モルトフィー・待機」。正確做法是用 `id$N` 對應，程式見 `45-names.js` 的 `pickRoleGroup`。

每組的常數前綴（✅ 摘自統計）：

| 前綴 | 數量 | 內容 |
|---|---|---|
| `select_role_<角色編號>` | 55 筆 + 1 個標籤 `select_role` | 角色名稱 |
| `select_series_<編號>` | 7 筆 + 1 個標籤 `select_series` | 系列名稱，如 `1005` 像素系列、`1006` 創作者合作系列 · Miratsu、`1007` 服飾系列（簡中字樣） |
| `nav_bags` `nav_atlas` `nav_synthesis` `nav_rooms` | 各 1 | 導覽列文字 |
| `synthesis_text_1…3` | 3 | 「合成所需材料」等（僅中文組） |
| `id` `lang` | 各 1 | 語系識別 |

已確認的角色編號（✅）：`1108` 緋雪、`1109` 洛瑟菈、`1103` 白芷、`1601` 桃祈、`1209` 莫寧、`1402` 秧秧、`1412` 西格莉卡、`1501` 漂泊者（男）、`1502` 漂泊者（女）。完整 55 筆由程式在執行時從主程式檔解析，快取在 `localStorage.wt_roles`。

### 6.2 名稱的組合規則

| 類別 | 規則 | 狀態 |
|---|---|---|
| 表情 | `角色名稱・情緒`，例：`emote_1109_triumph` → 洛瑟菈・得逞 | ✅ |
| 一般皮膚 | `角色名稱・系列名稱`（如「洛可可・Miratsu」「愛彌斯・畫素」）；系列名稱查 `series[皮膚編號]` | ✅ |
| 稀有皮膚 | 獨立名稱，不含角色名（如「桃夭灼灼」「呢絨夢」「星火永明（女）」）；查 `character["role_<角色>_<皮膚>.png"]` | ✅ |
| 配件 | 獨立名稱（如「巨布偶」「持刃貴族」）；查 `accessory[配件編號]` | ✅ |

### 6.3 字典檔（名稱的真正來源）

主程式檔內有：

```js
function buildDictHostIndexUrl(e){ return `${normalizeAssetsHost(e)}/app/json-host/${DICT_HOST_FILE_NAME}` }   // DICT_HOST_FILE_NAME = "dict_host.json"
const DISPLAY_NAME_JOIN = "・";
```

app 下載對應語系的字典 JSON，把名稱用「・」連起來。結構與用法見下一節。app 的 `$i18n`（vue-i18n）在面板的 `#app` 上**找不到**，所以不能直接用 `$t()`；前端資源檔裡搜尋「得逞」「待機」只命中「關於」頁的硬編碼清單，也就是名稱不在 i18n 常數裡，而在遠端字典。

## 7. 字典（✅ 探測輸出，已用於顯示名稱）

**索引** `{資源主機}/app/json-host/dict_host.json` 回傳的 `url` 是「語系 → 網址」的物件，目前有十個語系：`de, en, es, fr, jp, kr, pt_br, th, tw, zh`（繁中是 `tw`，簡中是 `zh`）。每個語系一個 JSON：`/app/dict/<語系>.json?t=<時間戳>`。

**`tw.json` 頂層**

| 鍵 | 筆數 | 內容 |
|---|---|---|
| `character` | 66 | **角色編號 → 名稱**（`"1108":"緋雪"`、`"1109":"洛瑟菈"`…，約 55 筆），以及**稀有皮膚專屬名稱**，鍵是 `role_<角色>_<皮膚>.png`（`"role_1304_1007.png":"桃夭灼灼"`、`"role_1209_1007.png":"呢絨夢"`、`"role_1501_1007.png":"星火永明（男）"`、`"role_1502_1007.png":"星火永明（女）"`…） |
| `emote` | 18 | 九種**情緒 → 名稱**（`"happy":"開心"`、`"idle":"待機"`、`"pain":"痛苦"`、`"stunned":"呆住"`、`"surprised":"驚喜"`、`"triumph":"得逞"`…）＋九筆初始贈送表情（`"emote_happy.png":"阿布 · 開心"` 等） |
| `series` | 6 | **皮膚編號 → 系列名**：`1001` 經典、`1002` 團團團團轉、`1003` ARE、`1004` CHUBBY、`1005` 畫素、`1006` Miratsu |
| `accessory` | 135 | **配件編號 → 名稱**（`"1085":"持刃貴族"`、`"1089":"巨布偶"`…） |
| `default` | 7 | 提示訊息（如「用戶已在其他房間」） |
| `web` | 290 | 「關於」頁等網頁文字（HTML），與名稱無關 |

**組合規則**（程式見 `45-names.js` 的 `dictName`）

| 類別 | `asset_name` | 顯示名稱 |
|---|---|---|
| 表情 | `emote_<角色>_<情緒>.png` | `character[角色]` ・ `emote[情緒]`（洛瑟菈・得逞） |
| 稀有皮膚 | `role_<角色>_<皮膚>.png` 且 `character` 有這個鍵 | `character[該鍵]`（桃夭灼灼） |
| 一般皮膚 | `role_<角色>_<皮膚>.png` | `character[角色]` ・ `series[皮膚]`（洛可可・Miratsu） |
| 配件 | `accessory_<編號>.png` | `accessory[編號]`（巨布偶） |

字典每 24 小時重新下載（快取在 `localStorage.wt_dict`）。載入圖鑑後紀錄會有一行「名稱涵蓋：字典命中 N / 899；未命中例：…」。

## 8. 多人連線（socket.io 欄位）

✅ 取自舊交接文件（解析主程式快取檔）：socket 同步 payload 含 `room_no`（9 字元房號，多人上限 20 人）、`player_id`、`role_id`、`server_id`、`my_x`、`my_y`、`left_treasure`、`right_treasure`、`total_click`、`game_user`、`request_id`、`server_time`、`dk_http`、`assets_host`、`assets_json`。

- 也就是桌寵會**持續把自己的寶箱與總點數狀態同步給伺服器**，這是「API 開箱後桌寵狀態沒更新」可能牽動 `80022` 的原因（見 [API.md](API.md#80022網路繁忙)，🔶 假設）。
- 舊交接文件確認前端**完全沒有 kick（踢人）實作**；房間相關的 HTTP 端點沒有找到。
- **實測的 WebSocket**（✅ 觀察器，97 分鐘）：主機是 API 網域本身（`api-wutheringwaves-wuwatappo.kurogames-global.com`）。送出事件：`rc` ×11029、`cr` ×193、`rd` ×5、ping ×232；收到：`rc` ×34530、`ro` ×3、型別 `4` 的訊息 ×198（這些是 socket.io 的 ack，與 `cr` 的 193 筆對得上；1.2.24 起觀察器記成 `(ack)`）、pong ×232。**事件名稱的意義未確認**；`rc` 量很大（約每秒 2 次），推測是持續回報點擊與同步房間內其他人，🔶。
- **Pinia**（✅ 觀察器）：桌寵視窗有 store `GlobalState`，欄位：`userInfo, loginInfo, requestCode, insideUrl, gamepkgId, nowTime, lang, userInfoShow, needReload, countdownEndTime, sdkPlayerQuery, localClickCount, serverClickSpend`（數值欄位 `localClickCount`、`serverClickSpend` 當時皆為 0）。要讓桌寵顯示與伺服器同步，最可能需要更新的是這些欄位，尚未驗證。
- **原生請求標頭**（✅）：`accept, authorization, content-type, x-blm-cid, x-blm-frid`；FRID 長度 32（hex、每個請求不同）。原生視窗自己在一分鐘內只打了 `common/atlas`×1、`frontend/bags/list`×2。
- 官方已出 **v1.0.5**（🔶 Wuwatappo_Helper 的說明）；新版有踢人、轉讓房主等功能，所以房間相關端點在新版可能存在。我們觀察的是 v1.0.4。
- 帳號：`user/me` 的 `id` 是資料庫自增編號（5 位數），`player_id` 才是遊戲內 UID。
- app 自己的日誌：`%LOCALAPPDATA%\com.kuro.wuwatappo.global\logs\Wuwa Tappo.log`（`[API]` 只在失敗時印；另有 `[SOCKET]`、`[AUTH]`）。
- WebView2 快取：`%LOCALAPPDATA%\com.kuro.wuwatappo.global\EBWebView\Default\Cache\Cache_Data\data_*` 可讀出主程式的原始碼。

## 9. 未解的問題

- 字典裡 `emote` 的九筆初始贈送表情（`emote_happy.png`…）目前沒有用到（它們屬於配件「阿布」，不在圖鑑裡）。
- 托盤選單：不能修改原選單；另建獨立圖示的做法已移除，權限實測見 [API.md §7](API.md#7-tauri-ipc-權限面板視窗歷史實測)。
- 更新視窗：官方出了新版卻沒有跳出更新視窗的原因未確認（見 `tools\CheckUpdate.bat`）。主程式檔內的更新位址是 `https://wutheringwaves-wuwatappo.kurogames-global.com/app/json-host/latest-global_host.json`（✅）。
- `80022` 的觸發條件：原生桌寵視窗自己也會收到，見 [API.md](API.md#80022網路繁忙)。
- 桌寵本體的寶箱按鈕在 API 開箱後不會即時刷新（app 自身狀態沒被通知）。
