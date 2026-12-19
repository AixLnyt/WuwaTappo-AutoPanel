> **繁體中文** | [简体中文](API.zh-CN.md) | [English](API.en.md)

# API 參考

本文件整理 Wuwa Tappo（Global 版）前端使用的 HTTP API，以及我們實測得到的行為。API 是**未公開介面**，官方更新後可能改變。前端結構與資料來源見 [INTERNALS.md](INTERNALS.md)。

**證據等級**：✅ 直接觀察　🔶 推論　❓ 未驗證

## 1. 主機

| 用途 | 位址 |
|---|---|
| API | `https://api-wutheringwaves-wuwatappo.kurogames-global.com` |
| API 備援 | `https://api-mc-wuwatappo.kurogames-global.com`（主機失敗時自動切換） |
| 圖片 / 資源 | `https://mc-wuwatappo.kurogames-global.com`（由 `activity-config` 的 `assets_host` 取得） |
| 資源備援 | `https://wutheringwaves-wuwatappo.kurogames-global.com` |

API 路徑前綴：`/api/frontend/`（需登入）與 `/api/common/`（公開）。

## 2. 請求標頭

```http
Authorization: Bearer <kuro_infoToken>
X-BLM-CID: <會話指紋，localStorage.KURO_YCK_REQ_CID>
X-BLM-FRID: <每個請求一個新的隨機值>
Content-Type: application/json            （僅 POST）
```

| 標頭 | 說明 |
|---|---|
| `Authorization` | 伺服器也會在**回應標頭**用 `Authorization` 發新權杖（CORS `Access-Control-Expose-Headers` 有公開此標頭）；1.2.21 起我們讀到就更新。`kuro_infoToken` 是 **HttpOnly** cookie，`document.cookie` 讀不到。取得方式：hook `XMLHttpRequest.prototype.setRequestHeader`（app 用 axios）與 `window.fetch`，攔截 `Authorization`；備援是 cookie / localStorage / sessionStorage 裡 64 位 hex 字串 |
| `X-BLM-CID` | app 把它存在 `localStorage.KURO_YCK_REQ_CID`（✅）。**不是必需的**：Auto-Claim 完全不送也能成功（✅ 原始碼）。🔶 另一個專案的筆記指出它取自回應標頭 `x-request-id`。本專案只在 app 已存有時才帶，且不寫入 |
| `X-BLM-FRID` | **每個請求一個新值**（✅ Auto-Claim 原始碼：`uuid4().hex`，32 位小寫 hex）。本專案 ≤ 1.2.16 整個生命週期送固定值，伺服器可能視為重複請求；1.2.17 起每個請求產生新值，格式跟隨最近一次攔到的原生值（UUID 或 32 位 hex） |

**伺服器宣告允許的標頭**（CORS `Access-Control-Allow-Headers`，✅ 取自舊交接文件）：`Authorization, Timestamp, Signature, Token, Ver, Version, AppKey, lang, istest, pre-release`。其中 `Timestamp` / `Signature` / `AppKey` 看起來像簽章用，但 Auto-Claim 只用 `Authorization` + `X-BLM-FRID` 就能成功，所以實際並不需要簽章。

**原生請求實際帶的標頭**（✅ 觀察器在桌寵視窗記錄）：`accept, authorization, content-type, x-blm-cid, x-blm-frid`，FRID 長度 32（hex）、每個請求不同。所以原生**有**送 CID，只是伺服器不強制。可以用面板開發者工具的 **請求統計** 在你的環境重新驗證。

權杖有效期 🔶 約 15 分鐘（滑動過期）。官方客戶端每次請求前都先呼叫 `user/renew-token`；本專案每 10 分鐘續期一次。

## 3. 端點

回應統一為 `{ "code": <數字>, "data": … }`，`code` 為 `0`（或 `200`）表示成功。

### 3.1 帳號與寶箱（`/api/frontend/`）

| 方法 | 路徑 | Body | 說明 |
|---|---|---|---|
| GET | `user/me` | — | 帳號資料，見下表 |
| GET | `user/renew-token` | — | 續期權杖 |
| POST | `user/logout` | `{click_num}` | 登出；點數不可低於伺服器值 |
| POST | `chests/open` | `{place, click_num}` | 開箱 |
| POST | `bags/list` | `{}` | 背包，`data[]` 每項含 `asset_id`、`asset_type`、`rarity`、`quantity` |
| POST | `assets/synthesis/same-level` | `{asset_ids:[5 個 id]}` | **平階合成**：5 件同類、同稀有度，產出同稀有度的物品 ✅ |
| POST | `assets/synthesis` | ❓ | **升階合成**：🔶 10 件換更高稀有度；body 欄位名未驗證（可能是 `ids` 或 `asset_ids`）。在 app 的合成頁手動做一次，執行紀錄會「側錄」出實際 body |
| GET | `assets/favorites` | — | 收藏清單 |
| POST | `assets/favorites/cancel` | `{asset_id}` | 取消收藏 |
| POST | `assets/role/emote` | `{asset_id}` | 換表情 |
| POST | `assets/role/character/role` | `{asset_id}` | 換角色 |
| POST | `assets/role/accessory/accessory` | `{asset_id}` | 換配件 |
| POST | `redeems/use` | `{code}` | 兌換碼 |
| GET | `presets` | — | 預設組合 |
| — | `rooms*`、`/socket.io` | — | 多人連線（房間與 socket.io 事件，未整理） |

**`user/me` 的 `data`**

| 欄位 | 型別 | 說明 |
|---|---|---|
| `total_click_count` | number | 伺服器端累計總點擊數（gross） |
| `total_click_consume` | number | **已消耗點數**。可用點數 = `total_click_count − total_click_consume`（✅ Auto-Claim） |
| `left_treasure_chest` | number | 上方寶箱冷卻結束時間，**Unix 毫秒** |
| `right_treasure_chest` | number | 下方寶箱冷卻結束時間，**Unix 毫秒** |

**`chests/open`**

```json
{ "place": "left", "click_num": 9000000000931634 }
```

- `place` 只接受 `left`（上方寶箱）或 `right`（下方寶箱）；其他值與額外參數會被忽略。
- `click_num` 是**累計總值**，必須 ≥ 伺服器的 `total_click_count`，**單調不減**（✅）。官方與 Auto-Claim 送的是「目前總點數」，伺服器以「可用點數 ≥ 1000」判斷能不能開（✅）。**但實務上不能剛好等於總點數**：伺服器的總點數會隨使用者真實的鍵鼠輸入（socket `rc` 事件，約每秒 2 次）持續增加，剛同步完到送出之間只要多一點就會回 `70003`。1.2.21 曾因此連續 `70003` 十一次（✅ 實測）。1.2.22 起：`click_num = 總點數 + 餘裕`，餘裕從 200 起，被拒就加倍（上限 4000），成功後逐步縮回，並且開箱前一定先同步。
- 成功回傳 `data`：`asset_id`、`asset_name`、`asset_type`、`rarity_type`、`click_consume`；成功後該側寶箱進入冷卻。
- 每次消耗 1000 點。

### 3.2 公開資料（`/api/common/`）與資源

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/common/atlas` | 圖鑑，899 筆，**不需權杖**。欄位與樣本見 [INTERNALS.md §5.1](INTERNALS.md#51-圖鑑-apiget-apicommonatlas) |
| GET | `/api/common/activity-config` | healthcheck，回傳 `data.assets_host`、`data.assets_json_ts` |
| GET | `{資源主機}/app/json-host/appearance_asset_host.json` | 圖片目錄索引，`{ "url": "…appearance_asset.json?t=…" }` |
| GET | 上面索引的 `url` | 圖片目錄，結構見 [INTERNALS.md §5.3](INTERNALS.md#53-圖片目錄appearance-asset-catalog) |
| GET | `{資源主機}/app/json-host/<DICT_HOST_FILE_NAME>` | 🔶 「字典」索引，可能含名稱；檔名在主程式檔內，見 [INTERNALS.md §6.3](INTERNALS.md#63-字典檔名稱的真正來源) |

圖片網址 = `{資源主機}/` + 目錄項目的 `url`，例：
`https://mc-wuwatappo.kurogames-global.com/character/41dd9bb6-2191-405b-be64-e09cb969add6.png?v=1791270689726`（✅ 回傳 `200 image/png`，560×560）。

## 4. 回應碼

| 碼 | 意義 | 處理方式 |
|---|---|---|
| `0` / `200` | 成功 | — |
| `10002` | 未授權（沒帶 `Authorization`） | 認證類（✅ 舊交接文件的 curl 實測：`401 {"code":10002,"message":"Unauthorized"}`） |
| `10003` | 權杖無效 | 重新登入，或重抓 token（`401 {"code":10003,"message":"Invalid token"}`） |
| `90002` | 認證類（Auto-Claim 視為需要重新登入） | 與 `10002` / `10003` 同樣處理 |
| `10007` | 請求過密／禁止 | 降頻，等待解除 |
| `10038` | 登出點數低於伺服器值 | 改用目前總值（強制同步） |
| `60003` | 兌換碼已使用／寶箱未解鎖 | — |
| `70003` | 客戶端點數低於伺服器值 | 強制同步後再送，停 8 秒 |
| `70004` | 目前無寶箱 | 等待週期產生 |
| `70005` | 沒有可用點數 | 補 1000 點再送（1.2.21 起自動） |
| `70006` | 寶箱冷卻中 | 讀 `data.next_time`，沒有就等 60 秒 |
| `70008` | ❓ 兩種說法互相矛盾：「活動未開始」或「請求格式錯誤」 | 未驗證 |
| `80020` | 提示視窗文字同樣是「網路繁忙，請稍後再試」（✅ 截圖 `[80020]`；使用者先前轉述為「網路異常」，被截圖推翻）；出現在 socket `cr` 的 ack | 見下 |
| `80013` | ❓ 只在 socket `cr` 的 ack 見過，多半是重連後的第一個 ack | 見下 |
| `80022` | 網路繁忙，請稍後再試（✅ 提示視窗截圖；與 80020 同文字）；HTTP 與 socket `cr` 的 ack 都可能出現 | 見下 |

### 80022（網路繁忙）

app 會彈出「網路繁忙，請稍後再試 [80022]」的提示視窗（`#/toast`）。

**app 日誌的新證據（✅ 使用者的 `Wuwa Tappo.log`，12,392 行，2026-11-23 ～ 12-01；2026-12-02 分析）**

- **日誌時間是 UTC。** 日誌裡的開機時間 `12-01 16:05:36`，對到使用者本機 log.txt 的注入時間 `12-02 00:05:48`（UTC+8）。對時間時要加上本機時區。
- 80022 在這份日誌裡**不是 HTTP 回應碼**：`[API]` 失敗只有 `chests/open` 70006 ×2、70003 ×1 與 `bags/list` 10002 ×1，**沒有任何 80022**。80022 出現在 `[SOCKET] ack cr c=<碼>` 這種行，共 3,536 筆：`80022` ×3,321、`80020` ×199、`80013` ×16。
- `cr` 是 socket.io 事件，**約每 30 秒送一次**（相鄰 ack 的間隔：30 秒 ×3,010、31 秒 ×245，其餘是 90／120 秒與幾次睡眠或關機造成的長空檔）。成功的 ack 不會印，所以日誌裡的 ack 都是錯誤碼；異常期間沒有 60 秒的空檔，表示**那段時間每一個 `cr` 都失敗**。
- **異常期間的規律非常整齊**：每 60 個 ack（30 分鐘）為一輪，先 3 筆 `80020`，再 57 筆 `80022`，一直重複（最長一次連線 1,273 筆，序列是 `AAA` + `B`×57 重複）。每次重連後的第一個 ack 多半是 `80013`。
- **進入異常的時間不固定**：連線後 6、31、92、241、393 分鐘才開始出現（5 次連線）；之前沒有錯誤紀錄（成功不印）。
- 重連風暴：`11-26 10:45–10:52` 與 `11-30 01:42–01:48`（本機時間）各有一連串 `transport close`，每次中斷 5–10 秒就重連。這兩段期間日誌**沒有 app 開機（`boot`）行**，所以不是重啟造成的；原因未知（網路、睡眠喚醒或伺服器端，皆未驗證）。
- 另一個與 80022 無關的事件：`12-01 16:09:57`（本機時間）app 的 WebView2 瀏覽器行程以 `0xC0000005` 結束，在 app 開機後 3 秒、`inject.ps1` 啟動前 7 秒，隨後 log.txt 出現 `CDP not answering`。所以這次崩潰**早於**我們的注入；原因未知，下一次啟動（`12-02 00:05`）正常。
- 更新問題不再重現：已安裝 1.0.6，伺服器宣告 1.0.6，日誌 `up_to_date`。

**解讀（🔶）**

- 80020 與 80022 彈出的提示文字**一樣**，所以光看提示視窗分不出是哪個碼，要看右下角的 `[碼]`。日誌裡 80022 每 30 秒一次，80020 每 30 分鐘 3 次；使用者看到的提示頻率遠低於每 30 秒一次，表示提示視窗不是每個錯誤 ack 都會彈（有節流或只對部分情況彈），哪種碼、什麼條件會彈未確認。用「請求統計」列出的提示時間與 `[碼]` 對日誌的 ack 時間（記得 UTC）來判斷。

- 80022 很可能是 `cr` 這個心跳的 ack 結果，而且是**規律的狀態**，不是偶發的限流：每 30 分鐘一輪的節奏與寶箱冷卻（30 分鐘）一致，但**沒有證據**證明兩者有因果關係，也不能判斷是否與本工具有關。
- 觀察器過去掃過每一個字串訊息，**沒有找到 `80022`**（那個觀察時段是否與日誌的異常期重疊未記錄）。如果重疊，代表碼不是以字面出現在 socket 訊息裡（可能是前端把 ack 逾時／錯誤轉成 80022），也可能 ack 是二進位訊息（舊版觀察器直接略過）。1.2.24 的觀察器會記 ack 樣本與樣式，並計算二進位訊息，用來分辨這幾種可能。
- 日誌沒有記錄本工具的請求時間（成功不印），所以無法直接比對「異常開始」與「我們開箱」。需要對照實驗（下面）。
- 1.0.6 新增「輸入時隨機送表情」「隨機更換角色與配件」「PS5 控制器輸入」，可能改變 socket 流量。日誌沒有記錄 app 是何時從 1.0.4 升到 1.0.6，所以無法比較升級前後。

**下一步（依序）**

1. 用 1.2.24 跑到出現提示（或日誌出現 `80022` 的 ack），立刻展開開發者工具按「請求統計」，貼出「WebSocket ack／連線錯誤的樣式」與「最近的 ack」。有了 ack 的實際內容就能判斷碼是誰給的。1.3.1 起也請按「複製時間軸」並貼出 JSON：它含我們每次開箱送出的 click_num 與伺服器總點數的差、每分鐘的 `rc`／`cr`／ack 計數與提示視窗時間，可以直接和 app 日誌（UTC）對時間。
2. 對照實驗（各跑同樣長度，例如 3 小時，數 `ack cr` 的錯誤碼次數與提示出現次數）：A＝`RestoreDefaults.bat` 後單開 app、不注入；B＝注入但關閉「自動開箱」；C＝注入並開啟自動開箱。A 對 B 看觀察器與面板有沒有影響，B 對 C 看自動開箱有沒有影響。
3. 每組結束都跑 `tools\LogSummary.bat`（1.2.24 起會列出每日各碼次數、間隔與序列），記得日誌時間是 UTC。

**已知（✅）**

- 本工具在實測 213 分鐘內只發了 `user/me` 222 次、`chests/open` 16 次、`renew-token` 21 次，**16 次開箱全部成功**，紀錄裡沒有任何我方請求收到 80022。
- 但提示視窗仍會出現，所以它至少有一部分來自**原生桌寵視窗自己的請求**，那些請求面板視窗看不到。

**曾經造成我方請求過密的問題（已修正）**

- 主迴圈每秒同步一次 `user/me`，加上每 2 秒的掛載迴圈又同步一次（約每秒 1.4 次）。
- 1.2.13 的一個錯誤讓圖鑑每 2 秒重抓一次。
- 固定的 `X-BLM-FRID`。

**已經試過、但沒有根治的做法**（記錄在 [CHANGELOG](../CHANGELOG.md)）

- 1.1.0：兩次開箱間隔 9–13 秒隨機，80022 指數退避 30→300 秒。
- 1.2.0：間隔拉長到 15–22 秒，退避起點提高到 60 秒。
- 這些都只調整「開箱」的節奏，而 80022 仍會出現；後來才發現同步與圖鑑的請求迴圈才是我方請求過密的主因。

**實測（✅）**：1.2.21 運行約 100 分鐘，`80022` 沒有出現；這只是單次樣本，不能證明已解決。

**使用者觀察（✅）**：打開整個面板時，80022 的提示視窗會**跟著面板一起移動**。提示視窗是依「目前開著的視窗」定位的，所以這只能說明它出現的位置，不能說明請求從哪個視窗發出。

**待驗證的假設（🔶）**：使用者是自己房間的房主，桌寵會用 socket.io 持續同步位置、寶箱與總點數（欄位見 [INTERNALS.md](INTERNALS.md#8-多人連線socketio-欄位)）。我們用 API 開箱會改變伺服器端的寶箱與點數狀態，而桌寵本體（沒被通知）仍帶著舊狀態同步，伺服器可能因此回 80022。觀察器現在會記錄 WebSocket 的事件名稱與含 80022 的訊息，用來驗證。

**最直接的線索：app 自己的日誌（✅）**

app 把失敗的請求寫在 `%LOCALAPPDATA%\com.kuro.wuwatappo.global\logs\Wuwa Tappo.log`，格式如 `[ERROR][app] [API] POST api/frontend/chests/open code=70006 request_id=…`（成功的不會印）。執行 `tools\LogSummary.bat` 會統計哪個端點、什麼回應碼、含 80022 的行與 socket 事件，並存到 `tools\log-summary.txt`。

**到目前為止的證據（✅ 使用者的 1.2.21 長時間觀察）**

- 原生 HTTP 在約 28 小時內只打了 `common/activity-config`×21、`common/atlas`×3、`frontend/bags/list`×4、`frontend/user/me`×5，且**沒有任何非 0 回應碼**（觀察器的 XHR/fetch 沒有記到 `80022`）。
- WebSocket 的文字訊息裡也**沒有出現 `80022` 字樣**（但 app 日誌的 `ack cr c=80022` 大量存在，兩者如何對上見上面「app 日誌的新證據」）。
- 但使用者仍看到提示：**剛開啟時很少，跑久了就會出現**。
- 推論 🔶：`80022` 可能不是（只是）HTTP 回應碼，而是前端在連線異常時自己產生的代碼，例如 socket 斷線／重連或請求逾時。現在用 toast 視窗的時間與 WebSocket 中斷時間對照來驗證。

**目前的診斷手段**

- `observer.js` 注入桌寵視窗等其他視窗，記錄原生請求的端點、回應碼、`80022` 事件與標頭名稱。
- 面板開發者工具的 **請求統計** 彙整這些資料；遇到 80022 時紀錄會附上「過去 60 秒本工具／原生各幾次」，並把事件（時間與動作）存進 `localStorage.wt_busy`，重開 app 後還在。
- 觀察器也注入**提示（toast）視窗**，記錄每次顯示的訊息與時間；以及 WebSocket 的連線數與中斷／錯誤（`close` 的 code、`error`）。用來把「提示出現的時間」對到其他事件。
- 對照實驗：不跑 `WuwaTappoAuto.bat`、直接開 app 放一段時間，看提示是否仍出現。

**尚未確認（❓）**：原生視窗哪個請求觸發它、是否與我們把伺服器端 `click_num` 灌到很大有關。

## 5. 遊戲機制

- `click_num` 是**累計總值**，只能往上。超過 `Number.MAX_SAFE_INTEGER`（約 9.007×10¹⁵）後 JavaScript 數字無法精確表示，客戶端顯示凍結為 `999999999999999+`，不可逆但無副作用。計算一律用 `Math.floor`。
- 兩個寶箱在遊戲裡**上下排列**：`left` = 上方、`right` = 下方。
- 冷卻約 1800 秒；每 30 分鐘活躍週期產生 1 個寶箱，最多囤 2 個，兩格皆滿時計時暫停。
- **點數只升不降**：伺服器拒絕比目前總點數低的 `click_num`（`70003` / `10038`），所以顯示的總點數只會增加，無法調低；每次開箱我們多報的餘裕也會累積進去。這是伺服器規則，不是 bug。
- 冷卻沒有已知的繞道：`place` 只有兩個值、額外參數被忽略、`PUT user/me` 回 405、重新登入不重置、`activity-config` 只是 healthcheck。
- 新手保障：第一次開箱必得角色，第二次必得配件；取得某角色後，該角色的專屬表情才進入掉落池。
- 初始贈送：角色「漂泊者（男／女）· 經典」、配件「阿布」、表情「阿布 · 開心／用力／痛苦／呆住／生氣／驚喜／威脅／得逞」。

### 稀有度

| 顏色 | 中文 | 英文 | 開箱機率 | 圖鑑總數 |
|---|---|---|---|---|
| 綠 | 普通物品 | Common | 90% | 489 |
| 藍 | 非凡物品 | Uncommon | 9.5% | 282 |
| 紫 | 稀有物品 | Rare | 0.49% | 118 |
| 金 | 史詩物品 | Epic | 0.01% | 10 |

API 的 `rarity` 欄位大小寫不一致（`common`、`Uncommon`、`Rare`、`Epic`），比對前先轉小寫。

## 6. 本專案的請求節奏

| 動作 | 頻率 |
|---|---|
| `user/me` 同步 | 自動同步最多每 60 秒一次；開箱成功、`70003`、`10038` 後才強制同步 |
| `user/renew-token` | 每 10 分鐘一次（隨同步一起檢查） |
| 開箱 | 每側冷卻結束才送；兩次之間 15–22 秒（含隨機抖動）；送出前先確認冷卻時間 |
| 合成 | 每步間隔 2.5 秒，遇到 `80022` 立即停止 |
| 圖鑑 / 圖片目錄 | 啟動時各一次；失敗才每 120 秒重試一次 |
| `80022` 退避 | 約 60 → 120 → 240 → 300 秒（±20%），期間所有自動請求暫停 |
| 開箱失敗退避 | 登入失效（`10002`／`10003`／`90002`）60 秒起、`10007` 120 秒起、網路錯誤 15 秒起，每次加倍，上限分別 600／600／120 秒（±20%），全域暫停；`60003`（300 秒起、上限 1800 秒）與未知錯誤碼只延後該側寶箱；成功後歸零（1.3.2 起） |

## 7. Tauri IPC 權限（面板視窗，歷史實測）

曾經嘗試用 Tauri IPC 另建一個托盤圖示（讓使用者能從右下角開 AUTO）。結果多餘、也有缺陷（從托盤開啟後無法切到其他分頁），**已移除**，但權限實測的結果留作紀錄（✅）：

| 指令 | 結果 |
|---|---|
| `plugin:tray\|get_by_id` | 允許（id=`main` 回傳 `null`，沒有這個 id 的托盤圖示） |
| `plugin:tray\|set_tooltip` / `set_menu`、`plugin:menu\|items` | 允許（以無效 rid 呼叫只回「resource id invalid」，代表通過了權限檢查） |
| `plugin:menu\|new`、`plugin:tray\|new` | 允許；`Menu` 建立時**也要帶 `handler`**（Channel），否則回 `missing required key handler` |
| `plugin:image\|new` | 允許（以原始 RGBA 建圖）；`plugin:image\|from_bytes` 不可用（缺 `image-ico`／`image-png` Cargo feature） |
| `plugin:app\|default_window_icon` | **不允許**（`not allowed by ACL`） |
| `plugin:window\|unminimize`（及推測的 `show`、`set_focus`） | **不允許** |
| `window.__TAURI__` | 不存在（`withGlobalTauri` 未啟用）；只有 `window.__TAURI_INTERNALS__` |

結論：**不能修改 app 原有的托盤選單**（由 Rust 端建立，JS 取不到它的選單，也不知道它的 id）；可以另建獨立圖示，但沒有叫出視窗的權限，所以實用性很低。
