> **繁體中文** | [简体中文](DEVELOPMENT.zh-CN.md) | [English](DEVELOPMENT.en.md)

# 開發指南

說明程式怎麼運作、怎麼組裝、怎麼除錯與測試。前端與 API 的逆向發現見 [INTERNALS.md](INTERNALS.md) 與 [API.md](API.md)。

## 1. 整體流程

```
WuwaTappoAuto.bat ──► 寫入 WebView2 設定 ──► 啟動 app ──► inject.ps1
                                                              │
                      ┌───────────────────────────────────────┘
                      ▼
   讀 DevToolsActivePort 取得偵錯埠 ──► GET /json 取得各視窗 target
                      │
                      ├─ 面板（url 含 panel）：組裝 src\ → 分段 Runtime.evaluate → eval
                      └─ 其他視窗（桌寵主視窗等）：注入 observer.js
```

### 1.1 為什麼要 HKLM 登錄檔

WebView2 預設不開遠端偵錯。實測（✅）：

| 做法 | 結果 |
|---|---|
| 環境變數 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` | 無效：app 提權後 Tauri 自己傳 `additionalBrowserArgs`，整組蓋掉 |
| HKCU 原則機碼 | 被忽略 |
| **HKLM** 原則機碼 | 有效，而且是「附加」而非「取代」 |

```
HKLM\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments
  WuwaTappo.exe = --remote-debugging-port=0 --remote-allow-origins=*
```

- 埠號用 `0`，由 Chromium 自選空埠，避免與殘留行程衝突；實際埠號寫在 `…\com.kuro.wuwatappo.global\EBWebView\DevToolsActivePort` 的第一行（`inject.ps1` 在 `%LOCALAPPDATA%` 與 `%APPDATA%` 都找）。
- `--remote-allow-origins=*` 是 CDP WebSocket 連線所需。

### 1.2 注入的細節與已排除的坑

| 問題 | 解法 |
|---|---|
| `powershell -Command` 的雙引號被 cmd 展開，`$js`、`$t`、`$ws` 變空 | 改用 `-File inject.ps1` |
| `Invoke-RestMethod` 回傳的 JSON 陣列被多包一層，`[Uri]` 轉型失敗 | 逐筆壓平，以 `webSocketDebuggerUrl` 過濾 |
| 同時掛兩個 `ReceiveAsync` 導致連線鎖死 | 單一 pending task，逾時重建 |
| 單次 `Runtime.evaluate` 送 10 KB 以上無回應 | 切成 1200 字元片段累積到 `window.__wtjs`，最後 `eval(window.__wtjs)` |
| 固定埠被殘留行程佔著（SYN_SENT 且無 LISTENING） | 改用埠 0 + `DevToolsActivePort` |
| app 啟動即消失 | 先確認埠可用才寫機碼；行程死掉會清掉殘留的 WebView 行程後重啟一次 |
| 腳本落在即將被導航取代的文件上 | 等 `document.readyState === 'complete'` 且 `body` 有子節點才注入 |
| 注入後 `window.__wt` 是 undefined | 腳本語法錯誤；看 `log.txt` 的 `eval resp` 是否有 `exceptionDetails` |

## 2. 組裝

`inject.ps1` 的 `Build-Bundle` 每次執行都會：

1. 讀 `src\style.css`，跳脫 `\` `` ` `` `${` 後包成 `var CSS_TEXT = \`…\`;`
2. 把 `src\*.js` **依檔名排序**後依序接上
3. 外面包 `(function(){ … })();`
4. 寫到 `dist\inject.bundle.js`（除錯用，錯誤行號以它為準）

所以：

- 各模組**共用同一個函式範圍**，可以直接互相呼叫，不需要 import／export。
- 要新增模組，取一個排序合適的檔名放進 `src\`（例如 `47-xxx.js`）。
- 模組檔**不是各自獨立可執行的**：`00-config.js` 與 `99-boot.js` 含頂層的 `return`，單獨 `node --check` 會報錯。要檢查語法請對組裝後的檔案：
  ```
  python tests/build_bundle.py && node --check dist/inject.bundle.js
  ```
- 順序有意義：檔案頂層的 `var X = …` 會依載入順序執行，函式宣告則會提升。需要在載入階段就執行的程式（如 `installSniffer()`）放在後面的檔案不會有問題，但它引用的 `var` 必須在它被呼叫前已初始化。

## 3. 模組一覽

| 檔案 | 職責 | 主要函式 |
|---|---|---|
| `00-config.js` | 版本、重複載入保護、主機清單、稀有度與型別正規化 | `key` `normType` `inferType` |
| `05-i18n.js` | 三種語言的字典、`tr()`、語言判斷與切換、類型／稀有度／位置的顯示名稱、版本比較 | `tr` `detectLang` `refreshLang` `setLang` `applyI18n` `typeLabel` `rarLabel` `placeLabel` `newer` |
| `10-api.js` | 權杖攔截、請求標頭、`api()`、請求統計 | `installSniffer` `api` `plain` `pickHost` `frid` `cid` `readObs` `netStats` |
| `20-state.js` | 執行狀態 `S`、紀錄、小工具 | `log` `el` `stamp` `num` `saveHist` |
| `30-catalog.js` | 物品名稱格式、圖片目錄對映、縮圖載入 | `pretty` `fetchCat` `buildMap` `loadCatalog` `thumb` `imgUrl` |
| `40-atlas.js` | 圖鑑載入與快取 | `loadAtlas` |
| `45-names.js` | 名稱（字典為主、主程式檔角色常數為後備）、名稱探測 | `nameOf` `dictName` `loadDict` `nameCoverage` `loadRoles` `probeNames` `probeDict` |
| `47-styledump.js` | 複製原生樣式（診斷用） | `dumpNativeStyles` |
| `50-chest.js` | 同步、開箱、合成（**所有會打 API 的邏輯**） | `refresh` `keepAlive` `openOne` `synth` `parseReward` `pushHist` |
| `60-actions.js` | 按鈕動作表 `ACT`、事件派送 | `closeAfterNav` `copyText` |
| `70-style.js` | 注入 `CSS_TEXT` | `style` |
| `80-nav.js` | 側欄 AUTO 按鈕、複製原生關閉鈕 | `ensureNav` `mirrorNav` `swapActive` `syncClose` `syncNavIcon` `findIcon` |
| `85-position.js` | 面板位置、原生背景、開關 | `place` `repos` `ensureBg` |
| `90-render.js` | 畫面更新 | `render` `applyLog` |
| `92-build.js` | 建立面板 DOM | `build` |
| `99-boot.js` | 掛載、計時器、啟動 | `mount` `boot` |

其他檔案：`observer.js`（只觀察的小腳本，見 §6）、`src/style.css`、`tools/`（`LogSummary.bat` 統計 app 自己的日誌）、`tests/`。

## 4. 執行時資料

### 4.1 狀態 `S`（`20-state.js`）

| 欄位 | 說明 |
|---|---|
| `total` `left` `right` | 伺服器同步來的總點數、兩側寶箱冷卻結束時間（毫秒） |
| `next` | 本地排定的下次開箱時間 `{left, right}` |
| `want` | 目標點數 |
| `run` `autoSynth` | 自動開箱、自動合成開關（存在 `wt_cfg`）。`syn`（每 60 秒同步）固定為 true，不再是選項 |
| `synthDue` | 自動合成預定執行時間（開箱成功後 +15 秒、或剛打開開關 +2 秒） |
| `dev` `devTaps` | 開發者工具是否展開、標題連點計數 |
| `busy` | 有請求進行中 |
| `gap` | 全域暫停到此時間為止（退避、兩次開箱間隔）。**所有自動請求都要尊重它** |
| `fail` | 連續 `80022` 次數，決定退避長度 |
| `sync` `renew` | 上次同步／續期時間（節流用） |
| `atlasTry` `catTry` `roleTry` | 圖鑑／目錄／角色名稱上次嘗試時間（失敗重試的冷卻） |
| `open` | AUTO 面板是否開啟 |

### 4.2 localStorage 鍵（同源共用，各視窗看得到）

| 鍵 | 內容 |
|---|---|
| `KURO_YCK_REQ_CID` | app 自己存的會話指紋（我們只讀） |
| `wt_hist` | 開箱／合成紀錄，上限 400 筆 |
| `wt_atlas` | 圖鑑快取 |
| `wt_img` | 圖片網址對映快取（含版號 `IMGV`，升版時改它即可作廢） |
| `wt_dict` | 名稱字典快取（`{v:1, t, loc, d:{accessory,character,emote,series}}`，24 小時後重抓） |
| `wt_roles` | 角色名稱表快取（`{v:2, loc, n}`；改解析邏輯時升 `v`） |
| `wt_cfg` | 使用者設定 `{run, autoSynth, lang}`（`lang` 是 `auto`／`zh-TW`／`zh-CN`／`en`） |
| `wt_upd_hide` | 使用者按「稍後」隱藏的更新提示版本號 |
| `wt_evt` | 結構化事件（`pre`／`open`／`busy`），最近 400 筆，給 80022 對時間用；「複製時間軸」會匯出 |
| `wt_busy` | 我方收到 80022 的事件 `{t, w(動作), o(我方近 60 秒請求數), n(原生)}`，最近 50 筆 |
| `wt_net:<路由>` | `observer.js` 寫的原生請求統計，一個視窗一份 |
| `wt_frid` | 舊版固定 FRID，已不使用 |

## 5. UI 整合的原則

面板必須長得像原生，但我們**碰不到 Vue 的狀態**，只能操作 DOM。經驗：

1. **複製原生節點，不要重畫**：側欄按鈕複製「設定」；背景複製 `.module-content__bg`；關閉鈕複製 `.panel-close`；面板本身套 `module-content` class。原生 class 帶來的樣式、動畫與狀態會自動跟上。
2. **用結構判斷狀態，不要用顏色猜**：選取狀態直接切換 `tab-btn--active`；收起模式用原生按鈕有沒有 `.tab-btn__label` 判斷。
3. **Vue 會改回來**：Vue 重新渲染時會設定它認為的 class。所以每 0.25 秒對照一次，並且離開時把選取狀態還給「目前」該有的那一顆（`unswapActive`）。
4. **堆疊脈絡**：原生元素在 `.module-panel` 的堆疊脈絡裡，蓋在它上面的 `position: fixed` 元素會完全遮住它，調 `z-index` 沒用，必須複製一份。
5. **事件**：app 在 `document` 捕獲階段 `stopPropagation`，元素上的 `onclick` 不會觸發。所有可點元素掛 `data-wt-act="<動作名>"`，由 `document` 捕獲階段的 `pointerdown` 統一派送到 `ACT`；輸入框掛 `data-wt-in`，命中時只 `focus()`，不 `preventDefault()`。
6. **拖曳區**：面板與子元素一律 `-webkit-app-region: no-drag`。
7. **雙亮／全不亮**：同一時間只能有一顆是選取狀態；開啟時把原生那顆的 `tab-btn--active` 拿掉並記下，關閉時還回去。

## 6. 觀察器（`observer.js`）

原生請求大多從**桌寵主視窗**發出，而 AUTO 只在面板視窗，所以面板看不到原生請求。`inject.ps1` 在面板注入成功後，會把 `observer.js` 注入其他 `tauri.localhost` 視窗：

- hook `XMLHttpRequest`（`open` / `send` / `setRequestHeader`）與 `fetch`，**只記錄**：端點、次數、非 0 回應碼、`80022` 事件、標頭**名稱**、FRID/CID 樣本。**不記錄權杖與內容。**
- hook `WebSocket.prototype.send`（socket.io）：只記事件名稱與次數；含 `80022` 的訊息記一小段並把 8 位以上的數字遮蔽。用原型而不是替換建構函式，所以對「注入前就建立的連線」也有效（首次送出訊息後開始記）。
- 讀 Pinia（`#app.__vue_app__` 的 `$pinia._s`）：只記 store id 與欄位名稱，以及與寶箱／點數有關的數值欄位；欄位名含 token、auth、secret、password、cookie 的一律排除。
- 注入對象：`inject.ps1` 優先桌寵主視窗，其次登入視窗，略過提示／更新／關於／開源宣告，上限 6 個。
- 結果寫進 `localStorage['wt_net:<路由>']`，啟動即寫入並每分鐘心跳；面板的 `readObs()` 讀取所有 `wt_net:*` 彙整。
- 所有 hook 都包在 `try/catch`，不改變請求行為。
- 觀察器只在注入當下存在的視窗生效；之後才建立的視窗不會被注入。

## 7. 常見陷阱（都是真的踩過）

| 陷阱 | 說明 |
|---|---|
| 任何會打網路的迴圈都必須有冷卻 | 曾因為「每 2 秒檢查、失敗就重抓圖鑑」造成每 2 秒一次請求。失敗重試要有最短間隔，且「成功一次後不再抓」 |
| 固定的請求識別碼 | `X-BLM-FRID` 不能固定 |
| 只看名稱判斷語系 | 日文與繁中的漢字角色名相同，必須用 `id$N` 常數對應 |
| 快取要有版號 | 改了解析邏輯就升 `wt_roles.v`，否則舊的錯誤資料會一直在 |
| 同一個函式名稱定義兩次 | 後面的覆蓋前面的，容易誤以為前面的在作用 |
| `JSON.stringify(undefined)` | 是 `undefined`，不是字串；測試腳本與日誌輸出都要留意 |
| **檔案編碼** | Windows PowerShell 5.1 讀「沒有 BOM 的 UTF-8」會當成 ANSI（繁中是 Big5），中文字的位元組會吃掉引號與括號而造成剖析錯誤；`.ps1` 一律存成 **UTF-8 with BOM**。`.bat` 用 cmd 的 OEM 字碼頁讀，**只能有 ASCII**，中文註解會變亂碼並被當成指令執行（`tools\LogSummary.bat` 就踩過） |
| 剛好等於總點數的 `click_num` | 使用者打字時伺服器總點數持續增加，會連續 `70003`；要留餘裕 |
| 超過 `MAX_SAFE_INTEGER` | 點數計算一律 `Math.floor`，並用字串顯示 |

## 8. 除錯

- 看 `log.txt`（`inject.ps1` 的紀錄）與面板底部的「執行紀錄」。
- `dist\inject.bundle.js` 是實際注入的腳本，錯誤行號以它為準。
- 開 DevTools：`chrome://inspect/#devices` → **Configure…** → 新增 `localhost:<埠號>`（埠號見 `log.txt` 的 `port file says`；每次啟動都不同）→ 找 `http://tauri.localhost/index.html#/panel` → inspect。
- 在 Console 可用 `window.__wt`：`state`（狀態）、`atlas()`、`catalog()`、`probe()`、`names()`（名稱探測）、`synth()`（立刻合成一次）、`setLang('en')`（切換面板語言）、`lang()`（目前語言）、`tr('key')`。

開發者工具（面板標題連點 5 次展開）：

| 按鈕 | 做什麼 |
|---|---|
| 請求統計 | 本工具與原生各打了哪些端點、非 0 回應碼、最近的 80022、提示視窗出現時間、WebSocket 連線與中斷、Pinia |
| 複製時間軸 | 匯出 JSON（事件、`wt_busy`、原生 WebSocket 每分鐘計數、提示視窗時間、ack 樣本；不含權杖；含時區） |
| 複製原生樣式 | 把原生外框與捲軸的 CSS 與關鍵元素的 computed style 複製到剪貼簿 |
| 重新載入／探測圖片／探測名稱 | 圖鑑、圖片對映、名稱來源的診斷 |
| 手動開箱 | 立刻送一次開箱，不管冷卻 |

`tools\` 底下的輔助程式（都在專案資料夾內執行，不經過 app）：

| 程式 | 做什麼 |
|---|---|
| `LogSummary.bat` | 統計 app 自己的日誌：失敗的請求（端點＋回應碼）、含 80022 的行、socket 事件與錯誤／中斷、更新相關行 |
| `CheckUpdate.bat` | 已安裝版本、遺留的 WebView2 設定、更新伺服器宣告的版本、日誌裡的更新行 |
| `RestoreDefaults.bat` | 移除 `WuwaTappoAuto.bat` 寫入的 WebView2 設定 |

## 9. 測試

`tests/smoke.py` 在 `tests/mock.html`（照真實 DOM 結構做的模擬頁面）裡載入組裝後的腳本，用假的 `fetch`、假的 Tauri IPC 與假的時鐘驗證：

- 導覽按鈕：建立、選取狀態、收起模式、離開還原、關閉鈕複製
- 請求量：120 秒內各端點的次數上限（防止請求迴圈回歸）
- 名稱：語系挑選（日文排前面也要選對繁中）、快取作廢
- 多語言：三種語言字典完整且佔位符一致、切換語言、跟著 Tappo 的語言、英文側欄找得到 AUTO、更新提示
- 標頭：FRID 每次不同、格式跟隨原生
- 觀察器：統計合併、80022 事件、標頭名稱
- 介面：開關預設值與持久化、連點標題展開開發者工具、捲動區的牆與滑桿位置
- 80022 事件：我方收到時記進 `wt_busy`；觀察器記到提示視窗與 WebSocket 中斷
- 字典探測

```
pip install playwright
playwright install chromium
python tests/smoke.py
```

注意：這不是真實 app 的測試，只能抓回歸；真實行為（尤其是 Tauri IPC 的細節與 80022）要靠執行紀錄驗證。

## 10. 常駐注入（`inject.ps1 -Watch`，1.2.27 起）

`WuwaTappoAuto.bat` 只是提權＋啟動器（純 ASCII）；選單與所有中文介面在 `inject.ps1 -Action …`。選 1（安裝）會：寫入 WebView2 機碼、建立 `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\WuwaTappoAuto.lnk`（目標是 `powershell.exe -WindowStyle Hidden -File inject.ps1 -Watch`）、立刻啟動常駐程式。

常駐迴圈（每 3 秒）：

1. 有 `watch.pause` 就略過。
2. `Get-Process WuwaTappo` 沒有 → 重設狀態（行程 id、埠、已注入表）。
3. 行程 id 變了 → 當成新啟動，清掉已注入表與埠。
4. 沒有埠 → 讀 `DevToolsActivePort`（第一次才遞迴搜尋，之後記住檔案路徑只讀那一個）；GET `/json` 失敗（埠檔是上一次的殘留）就當沒有埠，下一輪再試。
5. `/json` 裡網址含 `panel` 的視窗：沒記錄過 → `Build-Bundle` 後 `Inject`；記錄過但超過 30 秒 → 用 `typeof window.__wt` 確認，不是 `object` 就重新注入。
6. 觀察器：`tauri.localhost` 的其他頁面（排除 update／about／oss-notice），同樣用 target id 記錄，每 120 秒以 `typeof window.__wtObs` 確認。
7. 任何失敗都 10 秒後重試；錯誤訊息相同不重複寫入 `watch.log`。

設計取捨與陷阱：

- 注入本身（分段、`eval`、`already` 守衛）沿用一次性模式的 `Inject`，所以重複注入同一視窗是安全的；但**兩個注入者同時對同一視窗送分段會互相穿插**，所以手動模式（選項 2）偵測到常駐程式在跑就不自己注入。
- 不用 `Get-Process … .StartTime`（對較高權限的行程會拒絕存取），只用 `Id`。
- `$pid` 是唯讀的自動變數，不可當變數名（用 `$pid2`、`$curPid`）。
- 單一實例用 `Local\WuwaTappoAutoWatch` 具名 Mutex；`Stop-Process` 殺掉常駐程式時 Mutex 由系統釋放。
- 沒辦法在沙盒執行 PowerShell；只有靜態檢查（`tests/smoke.py` 第 8 節）。

## 11. 多語言（i18n，1.3.0 起）

支援**繁體中文（`zh-TW`）、简体中文（`zh-CN`）、English（`en`）**。三個地方各有一份字典：

| 位置 | 字典 | 說明 |
|---|---|---|
| AUTO 面板（JavaScript） | `src/05-i18n.js` 的 `STR['zh-TW' / 'zh-CN' / 'en']` | `tr('key', 參數…)` 取字串，`{0}` `{1}` 是參數；`data-i18n` 屬性讓切換語言時整批更新 |
| 選單與安裝（PowerShell） | `inject.ps1` 的 `$I18N`（選單區塊裡） | `T 'key' 參數…`；用 `[string]::Format`，所以文字裡不能有 `{` `}`（參數以外） |
| `check-update.ps1`、`log-summary.ps1` | 檔案裡的 `Z '繁' '简' 'en'` | 每個字串三種寫法；語言讀 `wuwatappo.lang` |
| 說明文件（`.md`） | 每份文件三個檔：`X.md`（繁）、`X.zh-CN.md`、`X.en.md` | 繁體是原稿；改了繁體要同步改另外兩份 |

### 面板語言的決定順序

1. 面板「語言」列手動選的（`CFG.lang`，存在 `localStorage.wt_cfg`）。
2. 選「自動」時：Tappo 根節點的 `locale-xx` class（`tw`→繁體、`zh`→簡體、`en`→English）。
3. 安裝時選的語言：`Build-Bundle` 在組裝時於最前面加 `window.__wtLang0 = '…'`（讀 `wuwatappo.lang`）。
4. 瀏覽器語言（`zh-TW/HK/MO/Hant`→繁體、其他 `zh`→簡體）；其他一律 English。

`mount()` 每 2 秒呼叫 `refreshLang()`，所以 Tappo 切換語言時面板會跟著換；切換後 `applyI18n()` 更新靜態文字、`render(true)` 重畫動態文字。

### 規則與陷阱

- **不要把中文直接寫在 UI 程式裡**，一律走 `tr()`／`T`／`Z`。新增字串要三種語言一起加（測試會檢查 key 與 `{0}` 佔位符一致、英文字典沒有中文、簡體字典沒有繁體字、程式裡用到的 key 都存在）。
- 歷史紀錄只存**結構化資料**（位置 `left/right/synth`、類型、稀有度、`nm`），顯示時才用目前語言算文字（`placeLabel()`、`typeLabel()`、`rarLabel()`、`itemOf()`），所以切換語言後舊紀錄也會跟著換。**執行紀錄**是字串，產生當下是什麼語言就是什麼語言。
- 開發者工具的**輸出內容**維持繁體中文（回報問題時好對照），不翻譯。
- **側欄偵測不能依賴原生按鈕上的文字**（Tappo 可能是任何語言）：`navBox()` 用 `.tab-bar` 與 `.tab-btn` 數量找側欄，`setItemIn()` 用 `.tab-btn__icon--setting` 找「設定」按鈕，`swapText()` 直接改 `.tab-btn__label`。只有找不到時才退回比對繁體／簡體標籤。
- 簡體字典用詞採大陸習慣（設置、數據、默認、卸載…），不是單純的字型轉換。
- 要新增第四種語言：在 `STR`、`$I18N`、`Z`、`mapLoc()`、`LANGS`、`LANG_NAME` 加入，並新增一組文件，測試會告訴你漏了哪個 key。

## 12. 發版與更新提示

使用者端的提示邏輯在 `inject.ps1`（`Get-UpdateInfo`、`Set-PanelUpdate`）與面板的 `render()`（讀 `window.__wtUpd`）。流程：

1. 常駐程式（`-Watch`）每 6 小時最多一次、選單 6 隨時，呼叫 `Get-UpdateInfo`：先讀 `https://api.github.com/repos/AixLnyt/WuwaTappo-AutoPanel/releases/latest` 的 `tag_name`；沒有 Release（404）就讀 `main`（再試 `master`）分支 `src/00-config.js` 裡的 `var V = '…'`。結果寫進 `update.json`，12 小時內不重查；連不上網時也寫入「已檢查」，避免每次都等逾時。
2. 版本比較用 `[version]`：只認 `數字.數字.數字`；`1.3.0-beta` 這種會被忽略（不提示）。
3. 有新版本時：選單最上面顯示黃色一行；常駐程式在注入面板、以及每 30 秒確認 AUTO 還在時，順便執行 `window.__wtUpd = { v, url }`。面板在 `render()` 比較 `V`，較新才顯示橫幅；「稍後」把該版本記在 `localStorage.wt_upd_hide`，更新的版本出現時再顯示。
4. 關閉：專案資料夾放空檔 `watch.noupdate`。

**怎麼發版**（維護者）：

1. 改 `src/00-config.js` 的 `var V = '…'`、`CHANGELOG`（三種語言）、README 徽章的版本，跑 `python tests/smoke.py` 全過。
2. 推到 GitHub。**注意**：沒有建立 Release 時，`main` 分支的版本號一更新，使用者就會被提示——所以請在準備好讓大家更新時才 push 這個變更。
3. 建議另外在 GitHub 建立 Release（tag 用 `v1.3.1` 這種格式，附上 zip）：使用者的提示會優先看 Release，下載連結也會直接指到 Release 頁面。
4. GitHub 匿名 API 每小時每個 IP 有 60 次的上限；本工具每 12 小時最多查一次，不會碰到。

### 自動化（GitHub Actions，1.3.1 起）

| Workflow | 觸發 | 做什麼 |
|---|---|---|
| `ci.yml` → `smoke` | 推到 `main`、Pull Request | Ubuntu：安裝 Playwright 與 Chromium，組裝 bundle 並 `node --check`，跑 `tests/smoke.py` |
| `ci.yml` → `parse` | 同上 | **Windows PowerShell 5.1**（`shell: powershell`）用 `Parser::ParseFile` 解析所有 `.ps1`。不用 Ubuntu 的 PowerShell 7：7 能解析的寫法 5.1 不一定能 |
| `ci.yml` → `encoding` | 同上 | `.ps1` 必須有 UTF-8 BOM；`.bat` 必須純 ASCII |
| `ci.yml` → `hygiene` | 同上 | 行尾空白 |
| `release.yml` | 推 `v*` 的 tag | 檢查 tag 與 `src/00-config.js` 的版本一致（含 `-` 的 tag 視為預發行版而略過）、`git archive` 打包、產生 `SHA256SUMS.txt`、確認 zip 裡的 `.bat`／`.ps1` 是 CRLF、建立 Release（自動產生說明） |

要點：

- **GitHub 用「被 tag 的那個 commit」裡的 workflow**，所以 `release.yml` 必須已經在 tag 指向的 commit 上，不能先 tag 後補 workflow。第一次發佈請先把 workflow 與這一版 commit 並確認 CI 全綠，再 tag。
- `.gitattributes` 讓 `.bat`、`.ps1` 一律 CRLF，且 `git archive`（Release 的 zip）也會套用。新增這個檔案之後，已經存在的檔案要重新正規化一次：`git add --renormalize .`，再 commit。
- Release 不要手動建：手動建的不會有 `SHA256SUMS.txt`、也不會檢查版本一致。要重發就刪掉 tag 與 Release 再推一次（`git tag -d vX.Y.Z`、`git push origin :refs/tags/vX.Y.Z`）。
- 這些 workflow 只在沙盒驗證過 YAML 與 shell 步驟，Windows 的 job 沒有在真實 runner 跑過；第一次推送後看 Actions 分頁，失敗的訊息會用 `::error` 標在檔案與行號上。
