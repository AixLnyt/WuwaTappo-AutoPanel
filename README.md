<p align="center">
  <img src="docs/assets/logo.png" width="220" alt="WuwaTappo AUTO">
</p>

<h1 align="center">WuwaTappo AUTO</h1>

<p align="center">
  《鳴潮》官方桌寵 Wuwa Tappo 的 AUTO 面板：自動開箱、自動合成、開箱紀錄、點數設定。外觀與原生一致，只使用官方前端 API 與 WebView2 偵錯通道，不修改執行檔、不讀寫記憶體。
</p>

<p align="center">
  AUTO panel for the official Wuwa Tappo desktop pet (Global): auto chest opening, auto synthesis, open log and click-count target.
</p>

<p align="center">
  <img alt="platform" src="https://img.shields.io/badge/platform-Windows-0078D6">
  <img alt="app" src="https://img.shields.io/badge/Wuwa%20Tappo-Global%201.0.6-995E3F">
  <img alt="runtime" src="https://img.shields.io/badge/Tauri%202-WebView2-24C8DB">
  <img alt="version" src="https://img.shields.io/badge/version-1.3.3-C8865A">
  <img alt="tests" src="https://img.shields.io/badge/smoke%20tests-132%20(mock)-4C9A2A">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-4C9A2A">
  <img alt="status" src="https://img.shields.io/badge/status-WIP-D96D2B">
</p>

<p align="center">
  <b>繁體中文</b> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.en.md">English</a>
</p>

<p align="center">
  <sub>非官方工具・API 為未公開介面・自動開箱與點數設定可能違反官方條款・風險自負</sub>
</p>

## 目錄

- [功能](#功能)
- [快速開始](#快速開始)
- [語言與更新提示](#語言與更新提示)
- [專案結構](#專案結構)
- [運作原理](#運作原理)
- [文件](#文件)
- [疑難排解](#疑難排解)
- [已知限制](#已知限制)
- [與其他專案的差異](#與其他專案的差異)
- [開發與測試](#開發與測試)
- [授權](#授權)
- [免責](#免責)

## 功能

| 功能 | 說明 |
|---|---|
| AUTO 分頁 | 複製原生側欄按鈕，樣式、選取狀態、收起模式都與原生一致；面板貼合原生內容區，沿用原生背景、捲軸、字型與關閉鈕 |
| 自動開箱 | 上、下兩側寶箱各自倒數，冷卻結束才送出請求，兩次之間 15–22 秒（含隨機抖動） |
| 自動合成 | 開關；開箱後自動把重複物品每 5 個合成 1 個（同階合成；已收藏的與每種最後 1 件不會動） |
| 開箱紀錄 | 時間、位置、名稱、編號、稀有度與縮圖，可複製。名稱取自官方字典，涵蓋**角色、表情、皮膚、配件**（如「洛瑟菈・得逞」「桃夭灼灼」「巨布偶」） |
| 點數設定 | 設定目標 `click_num`，只會往上 |
| 退避保護 | 遇到 `80022` 全面暫停，60 秒起指數退避並加隨機抖動 |
| 多語言 | 說明文件、選單、AUTO 面板都支援**繁體中文、简体中文、English**；面板預設跟著 Tappo 的語言，也可在面板最上方手動選 |
| 更新提示 | 在 GitHub 發佈新版時，選單與 AUTO 面板會提示「有新版本」（只讀公開的版本號，可關閉） |
| 開發者工具 | 預設隱藏，連點面板標題 5 次展開：請求統計、複製原生樣式、圖鑑重新載入、探測圖片／名稱、手動開箱 |
| 輔助程式 | `tools\`：`LogSummary.bat`（統計 app 自己的日誌）、`CheckUpdate.bat`（檢查更新為什麼沒跳出）、`RestoreDefaults.bat`（還原 WebView2 設定） |

### 支援狀態

✅ 已完成／支援　🚧 開發中／待驗證　❌ 不支援／未完成

| 項目 | 狀態 | 備註 |
|---|---|---|
| 自動開箱 | ✅ | 上、下兩側，冷卻結束才送出請求 |
| 平階合成（5 合 1） | ✅ | 已收藏的與每種最後 1 件不動 |
| 升階合成（10 換 1） | 🚧 | 請求格式尚未驗證，見[已知限制](#已知限制) |
| 目標點數 `click_num` | ✅ | 只會往上 |
| Wuwa Tappo Global 版（Windows 10／11 x64） | ✅ | 以 1.0.6 為基準 |
| 國服版 | ❌ | 目前只支援 Global 版 |
| macOS／Linux | ❌ | 需要 Windows 的 WebView2 |
| 在托盤選單新增項目 | ❌ | 托盤由 app 的 Rust 端建立，注入腳本無法新增 |

技術文件裡的 ✅／🔶／❓ 是**證據等級**（直接觀察、推論、未驗證），和這張表的功能狀態是兩套標記。

## 快速開始

需求：Windows 10 / 11 x64、Wuwa Tappo 已安裝並登入、管理員權限（只有安裝那一次需要）。

取得專案：到 [GitHub](https://github.com/AixLnyt/WuwaTappo-AutoPanel) 按 **Code → Download ZIP** 解壓縮，或 `git clone https://github.com/AixLnyt/WuwaTappo-AutoPanel.git`。

把整個資料夾放在任意位置，雙擊 **`WuwaTappoAuto.bat`**（UAC 按「是」）。**第一次會先問你要用哪種語言**（繁體中文／简体中文／English），選一次就記住（存在 `wuwatappo.lang`），之後可在選單 7 更改。接著出現選單：

| 選項 | 做什麼 |
|---|---|
| **1 安裝（建議）** | **只要做一次**。寫入 WebView2 偵錯設定、在「啟動」資料夾放一個捷徑、啟動一個隱藏的常駐小程式。之後**你照常開 Tappo、打開面板，AUTO 分頁就會自己出現，不用再點任何東西**，Tappo 重開、面板重開都會自動重新注入。 |
| 2 手動執行一次 | 手動模式：現在就重啟 Tappo 並注入一次（沒有安裝常駐程式時用） |
| 3 解除安裝 | 停止常駐程式、移除啟動捷徑；並問你要不要一併移除 WebView2 偵錯設定 |
| 4 狀態 | 看有沒有安裝、常駐程式是否在跑、設定是否存在、語言、更新檢查、最近的 `watch.log`（排錯用） |
| 5 找 Tappo | 列出偵測到的 `WuwaTappo.exe` 位置，不動 app |
| 6 檢查更新 | 立刻查有沒有新版本；有的話可直接開啟下載頁面 |
| 7 語言 | 更改選單的語言（繁體中文／简体中文／English） |

**第一次安裝**：按 1，最後問「要現在重啟 Tappo 嗎」按 Y——偵錯埠只在 Tappo **啟動時**才會開，所以裝完要重開一次 Tappo。之後就完全不用管了。

**暫停**（例如做對照實驗）：在專案資料夾放一個空檔案 `watch.pause`，常駐程式就不會注入；刪掉就恢復。要完全停用請用選項 3。想只注入面板、不要觀察器：放一個空檔案 `watch.noobserver`。

也可以直接用參數執行：`WuwaTappoAuto.bat install | uninstall | status | find | run`（PowerShell 要寫成 `.\WuwaTappoAuto.bat status`，PowerShell 不會直接執行目前資料夾的檔案）。

**不需要改任何路徑**：`WuwaTappoAuto.bat` 會自己找 `WuwaTappo.exe`——裝在別的資料夾、別的磁碟機（D:、E:…）、免安裝複製的都可以（依序查：正在執行的程式、解除安裝資訊、登錄值、捷徑、每個固定磁碟機上常見的資料夾）。找到後會記在專案根目錄的 `wuwatappo.path`，之後直接用。只有真的找不到時，視窗才會請你把 `WuwaTappo.exe` 拖進去。

注意：執行檔檔名必須是 `WuwaTappo.exe`；請用有系統管理員權限的同一個帳號執行（UAC 若要你輸入另一個管理員帳號，`%LOCALAPPDATA%` 與「啟動」資料夾會變成那個帳號的）。

**更新**時（選單或面板提示有新版本時）請把**整個資料夾一起覆蓋**（`inject.ps1`、`observer.js`、`WuwaTappoAuto.bat`、`src\` 都要）。常駐程式每次注入時才會重新讀取 `src\`，覆蓋後重開 Tappo 就會用新版；若常駐程式本身（`inject.ps1`）有更新，請在選單按 1 重新安裝一次。

## 語言與更新提示

### 語言

三處介面都支援 **繁體中文、简体中文、English**：

| 位置 | 怎麼選 |
|---|---|
| 說明文件（所有 `.md`） | 檔案最上面的語言連結。每份文件都有三個版本：預設檔名是繁體中文，`.zh-CN.md` 是簡體中文，`.en.md` 是英文（例如 `README.md`、`README.zh-CN.md`、`README.en.md`） |
| 選單（`WuwaTappoAuto.bat`） | 第一次執行時選，存在 `wuwatappo.lang`；選單 7 可再改 |
| AUTO 面板（在 Tappo 裡） | 面板最上方的「語言」列：**自動**／繁體中文／简体中文／English。預設「自動」＝跟著 Tappo 自己的語言（繁中→繁體、簡中→簡體、英文→English）；Tappo 用其他語言（日文、韓文…）時，改用你安裝時選的語言 |

注意：

- 開發者工具的**輸出內容**（請求統計、名稱探測…）固定是繁體中文，方便回報問題時對照；按鈕文字有翻譯。
- 開箱紀錄裡的**物品名稱**來自 Tappo 官方字典，跟著 **Tappo 的語言**，不是面板的語言。
- 不論 Tappo 用什麼語言，AUTO 分頁都找得到位置：程式靠 class（`.tab-btn__icon--setting`）找側欄的「設定」按鈕，不看按鈕上的文字。
- 已經寫進「執行紀錄」的訊息不會跟著翻譯（它們是當時產生的文字）；新的訊息會用新的語言。

### 更新提示

在 GitHub 發佈新版時，使用者會看到提示：

- **選單**最上面出現黃色一行「有新版本 x.y.z 可下載」；選 **6 檢查更新** 可直接開啟下載頁面。
- **AUTO 面板**最上方出現「有新版本 x.y.z（目前 a.b.c）」橫幅：按「複製下載連結」貼到瀏覽器；按「稍後」隱藏（出現更新的版本時會再提示）。
- 檢查的方式：常駐程式（選單 1 安裝）每 6 小時最多一次、選單 6 隨時，向 GitHub 讀取最新版本號——先看 Releases 的最新版，沒有 Release 就讀 `main` 分支上 `src/00-config.js` 的版本號；結果 12 小時內用快取（`update.json`）。
- **隱私**：只連到 `api.github.com`、`raw.githubusercontent.com` 讀取公開的版本號，不傳送任何資料。不想要就在專案資料夾放一個空檔案 `watch.noupdate`（刪掉就恢復）。
- 提示只是提醒，不會自動下載或更新；更新請依上面的說明整個資料夾覆蓋。
- 維護者怎麼發版、提示怎麼觸發，見 [docs/DEVELOPMENT.md §12](docs/DEVELOPMENT.md#12-發版與更新提示)。

## 專案結構

```
wuwatappoauto/
├── WuwaTappoAuto.bat     只負責提權與呼叫 inject.ps1（必須是純 ASCII，所以不放中文）
├── inject.ps1            中文選單與安裝／解除安裝／狀態／找 app（`-Action`）；把 src\ 組裝成單一腳本，經 CDP 注入面板，再把 observer.js 注入其他視窗；`-Watch` 是常駐模式：Tappo 一啟動就自動注入
├── observer.js           只觀察的小腳本：統計桌寵主視窗等的原生請求，結果寫進 localStorage
├── src/
│   ├── 00-config.js      版本、常數、稀有度與型別正規化
│   ├── 05-i18n.js        多語言：三種語言的字典、tr()、語言判斷
│   ├── 10-api.js         權杖攔截、請求標頭、api()、請求統計
│   ├── 20-state.js       執行狀態、紀錄、共用小工具
│   ├── 30-catalog.js     物品名稱格式、圖片目錄對映、縮圖載入
│   ├── 40-atlas.js       圖鑑載入與快取
│   ├── 45-names.js       角色名稱、表情對照、名稱探測
│   ├── 47-styledump.js   複製原生樣式（診斷用）
│   ├── 50-chest.js       同步、開箱、合成（所有會打 API 的邏輯）
│   ├── 60-actions.js     按鈕動作表與事件派送
│   ├── 70-style.js       樣式注入
│   ├── 80-nav.js         側欄 AUTO 按鈕、複製原生關閉鈕
│   ├── 85-position.js    面板位置、原生背景、開關
│   ├── 90-render.js      畫面更新
│   ├── 92-build.js       建立面板 DOM
│   ├── 99-boot.js        掛載、計時器、啟動
│   └── style.css         面板樣式
├── docs/
│   ├── assets/logo.png   README 用的圖示
│   ├── （每份 .md 都有 .zh-CN.md 簡體中文版與 .en.md 英文版）
│   ├── INTERNALS.md      前端逆向筆記（視窗、DOM、資料結構、名稱來源）
│   ├── API.md            API、標頭、回應碼、遊戲機制、Tauri IPC 權限
│   ├── RELATED.md        其他專案整理（端點、寫法、80022 線索）
│   └── DEVELOPMENT.md    組裝流程、模組職責、陷阱、除錯、測試
├── tools/
│   ├── LogSummary.bat    統計 app 自己的日誌（哪個請求收到 80022、socket ack 回應碼與間隔、中斷、更新相關行）
│   ├── CheckUpdate.bat   檢查更新為什麼沒跳出（已安裝版本、伺服器宣告版本、遺留的 WebView2 設定）
│   └── RestoreDefaults.bat  移除 WuwaTappoAuto.bat 寫入的 WebView2 設定（需系統管理員）
├── tests/                模擬 DOM 與煙霧測試
├── CHANGELOG.md          版本紀錄
├── README.zh-CN.md / README.en.md   簡體中文、English 版 README
├── LICENSE               MIT 授權
├── .gitattributes        換行字元規則（.bat、.ps1 一律 CRLF）
├── .github/workflows/    GitHub Actions：ci.yml（測試）、release.yml（推 tag 自動發佈）
├── dist/                 組裝結果 inject.bundle.js（自動產生，不納入版控）
└── log.txt               執行紀錄（自動產生，不納入版控）；另外還會自動產生 wuwatappo.path（記住 Tappo 位置）、wuwatappo.lang（選單語言）、update.json（更新檢查快取）、watch.log（常駐程式紀錄）
```

`src\*.js` 會依**檔名排序**後接在同一個函式範圍內，所以模組之間可以直接互相呼叫，不需要 import。

## 運作原理

1. **開啟偵錯埠**：在 HKLM 寫入 WebView2 原則機碼，讓 app 的 WebView2 開啟 `--remote-debugging-port=0`；實際埠號從 `DevToolsActivePort` 讀取。
2. **取得權杖**：`kuro_infoToken` 是 HttpOnly，改攔截 app 自己送出請求的 `Authorization` 標頭。
3. **注入**：把 `src\` 組裝成單一腳本，切成 1200 字元片段經 CDP `Runtime.evaluate` 送進面板視窗並 `eval`。
4. **複製原生元件，而不是重畫**：側欄按鈕、背景、關閉鈕都是複製原生節點，所以樣式、動畫與收起模式自動一致。
5. **觀察其他視窗**：app 有多個視窗，原生請求大多從桌寵主視窗發出；`observer.js` 注入那裡只做統計，供「請求統計」使用。

完整說明見 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

## 文件

| 文件 | 內容 |
|---|---|
| [docs/INTERNALS.md](docs/INTERNALS.md) | 技術棧、視窗與路由、面板與桌寵的 DOM 結構、圖鑑與圖片目錄的資料結構、`asset_name` 命名規則、語系常數 `id$N` 對照、名稱來源與尚未解決的線索 |
| [docs/API.md](docs/API.md) | 主機、請求標頭（含 `X-BLM-FRID`）、各端點與 body、回應碼、`80022` 的已知與未知、遊戲機制、稀有度、請求節奏、Tauri IPC 權限實測 |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | 注入流程與已排除的坑、組裝方式、模組職責、`localStorage` 鍵、UI 整合原則、觀察器、常見陷阱、除錯、測試 |
| [docs/RELATED.md](docs/RELATED.md) | 其他專案整理：`total_click_consume`、`click_num` 的正確語意、標頭、合成的 5／10 件規則、前端狀態同步 |
| [CHANGELOG.md](CHANGELOG.md) | 完整版本紀錄（1.0.0 起） |

文件裡的結論都標示證據等級：✅ 直接觀察、🔶 推論、❓ 未驗證。

## 面板功能說明

AUTO 面板由上到下是：（有新版本時的橫幅）、語言、狀態、自動功能、點數、紀錄。每個功能都是「標題＋一行說明」，開關在右邊；開關設定會記住，重開 app 後保留。

| 區塊 | 項目 | 做什麼 |
|---|---|---|
| 語言 | 自動／繁體中文／简体中文／English | 面板的顯示語言；亮起來的是目前選的。預設「自動」 |
| 更新提示 | 有新版本 x.y.z | 只在 GitHub 有新版本時出現；「複製下載連結」「稍後」 |
| 狀態 | 總點擊數 | 伺服器記錄的累計點數 |
| | 可用點數 | 總點擊數 − 已消耗點數；每開一次寶箱消耗 1000 |
| | 上方寶箱／下方寶箱 | 距離可以開箱的秒數；到了顯示「可開」 |
| 自動功能 | **自動開箱**（開關） | 開啟時，寶箱冷卻結束就自動開上方、下方寶箱。關閉時完全不會自動送出開箱請求 |
| | **自動合成**（開關） | 開啟時，每次開箱後約 15 秒（以及剛打開開關時）把背包裡的重複物品每 5 個合成 1 個。已收藏的、每種最後 1 件不會動。預設關閉 |
| 點數 | **目標點數**（輸入框＋套用／最大） | 設定要把總點數提高到多少。數值只能往上（伺服器不接受更低的）。套用後會「已排定」，在**下次開箱時**一併送出；顯示在標題下方的小字 |
| 紀錄 | 開箱紀錄（複製／清空） | 每次開箱與合成的時間、位置、名稱、編號、稀有度與縮圖 |
| | 執行紀錄（預設收合） | 程式的動作與錯誤。回報問題時請把這裡的內容貼出來 |

已移除的項目：**自動同步**。它原本是「每 60 秒向伺服器要一次最新點數與冷卻時間」，現在固定執行（關掉只會讓倒數越來越不準），所以不再是選項。

### 開發者工具

連點面板標題「WT AUTO …」**5 次（3 秒內）** 展開，再連點 5 次收起。給開發與回報問題用，一般使用不需要：

| 按鈕 | 做什麼 |
|---|---|
| 請求統計 | 本工具與原生各打了哪些端點、非 0 回應碼、最近的 80022、提示視窗出現的時間、WebSocket 連線與中斷、Pinia |
| 複製時間軸 | 把我們的開箱事件（送出的點數比伺服器多多少、回應碼）、收到的 80022、原生 WebSocket 每分鐘的計數、提示視窗時間匯出成 JSON 並複製（不含權杖）；回報 80022 時請貼出 |
| 複製原生樣式 | 把原生外框與捲軸的 CSS 複製到剪貼簿，介面和原生有落差時貼給開發者 |
| 重新載入／探測圖片／探測名稱 | 圖鑑與圖片、名稱的診斷 |
| 手動開箱（上方／下方） | 立刻送一次開箱，不管冷卻 |

## 還原與解除安裝

要停用就在選單按 **3 解除安裝**（停止常駐程式、移除啟動捷徑，並可一併移除下面這個設定）。

`WuwaTappoAuto.bat` 會在系統登錄檔寫入 WebView2 的偵錯設定（HKLM／HKCU 的 `…\Edge\WebView2\AdditionalBrowserArguments`，值名稱 `WuwaTappo.exe`），而且**一直留著**：之後不管有沒有執行這個專案，app 每次啟動都會開著偵錯埠。不想要時在選單按 3（會問要不要移除這個設定），或執行 `tools\RestoreDefaults.bat`（需要系統管理員）移除，再從系統匣完全退出 app 後正常開啟。要再用 AUTO 面板時在選單按 1 即可。

**安裝後的代價**：常駐程式是一個隱藏的 PowerShell（約幾十 MB 記憶體，每 3 秒檢查一次 Tappo 有沒有在跑，CPU 幾乎為零）；偵錯埠在 Tappo 執行期間一直開著（只接受本機連線，但本機的其他程式理論上也能連上）。

## 疑難排解

| 症狀 | 原因 | 解法 |
|---|---|---|
| 埠一直不開 | 機碼沒寫成功或被覆寫 | `reg query` 確認能看到 `WuwaTappo.exe` 值 |
| 裝好了但 AUTO 沒出現 | 偵錯埠只在 Tappo 啟動時開；或常駐程式沒在跑 | 先在選單按 **4 狀態**：「常駐程式」要是「執行中」、「偵錯設定」要有值；沒有就重做 1；然後完全結束 Tappo（系統匣）再開一次；看 `watch.log` 最後幾行 |
| `NO DEVTOOLS PORT FILE` | app 在寫機碼前就已啟動 | 關閉 app 後重跑 |
| 「找不到 WuwaTappo.exe」 | app 裝在偵測不到的位置 | 在選單按 **5 找 Tappo**（或執行 `WuwaTappoAuto.bat find`；PowerShell 要加 `.\`）看偵測結果；依提示把 exe 拖進視窗，或手動建立 `wuwatappo.path`（第一行寫完整路徑） |
| `MISSING src\...` | 只更新了部分檔案 | 整個資料夾一起覆蓋 |
| `window.__wt` 是 undefined | 腳本語法錯誤 | 看 `log.txt` 的 `eval resp` 有無 `exceptionDetails`，再對照 `dist\inject.bundle.js` |
| 面板點不動 | 元素落在拖曳區 | 確認 `no-drag` 與 `data-wt-act` 都在 |
| token 顯示未取得 | HttpOnly 且尚無請求 | 切換圖鑑頁讓 app 自己發一次請求 |
| 頻繁出現 `80022` | 不確定。app 日誌顯示它是 socket 心跳 `cr` 的 ack 回應碼（約每 30 秒一次），不只是 HTTP 錯誤；也可能是請求過密或標頭異常 | 先執行 `tools\LogSummary.bat`（看回應碼、間隔與時間規律；**日誌時間是 UTC**）；再展開開發者工具（連點標題 5 次）按「請求統計」貼出「ack 樣式」那幾行，再按「複製時間軸」貼出 JSON（1.3.1 起）。細節見 [API.md](docs/API.md#80022網路繁忙) |
| 請求統計顯示「觀察器未運行」 | 沒有用新版 bat 重跑，或視窗尚未就緒 | 重跑 bat，並確認 `log.txt` 有「observer -> … observer ok」 |
| 名稱顯示成日文／簡體 | 物品名稱跟著 **Tappo 的語言**，不是面板的語言；或舊版語系挑錯 | 在 Tappo 的設定裡換語言；版本要 ≥ 1.2.18（舊的 `wt_roles` 快取會自動作廢） |
| 面板語言不對 | 「自動」會跟著 Tappo 的語言 | 在面板最上方「語言」列手動選一個 |
| 選單語言想改、或第一次選錯了 | 語言存在 `wuwatappo.lang` | 選單按 **7 語言**，或刪掉 `wuwatappo.lang` 後重開 |
| 想關掉更新提示 | — | 在專案資料夾放一個空檔案 `watch.noupdate` |
| 沒有出現「有新版本」 | 還沒檢查（每 6 小時一次）、連不上 GitHub、或版本號沒變 | 選單按 **6 檢查更新** 立即檢查；選單 4 狀態可看目前的檢查結果 |
| 開箱紀錄沒有名稱 | 配件與皮膚專屬名稱的來源尚未找到 | 見下方「已知限制」 |
| 官方出了新版卻沒跳出更新視窗 | 曾發生一次（1.0.4 → 1.0.5），原因未確認；之後 app 已更新到 1.0.6，伺服器宣告版本與已安裝版本一致，日誌顯示 `up_to_date` | 再發生時執行 `tools\CheckUpdate.bat`；必要時 `tools\RestoreDefaults.bat` 還原設定後正常開 app |
| 送出 90000 卻變 9e17 | `click_num` 只能往上 | 正常行為 |

## 已知限制

- **物品名稱**：圖鑑 API 沒有名稱，名稱來自官方的「字典檔」（每個語系一個 JSON，見 [INTERNALS.md §6.3](docs/INTERNALS.md#63-字典檔名稱的真正來源)）。載入失敗時只會顯示角色名稱。
- **升階合成**：目前只做平階（5 個一組，稀有度不變）。升階（10 個換更高稀有度）的 body 格式未驗證：在 app 的「合成」頁手動做一次，執行紀錄會出現「側錄 POST …/assets/synthesis …」。
- **桌寵上的寶箱按鈕**：用 API 開箱後，桌寵本體的寶箱按鈕狀態不會即時刷新（app 自己的狀態沒被通知），僅是視覺問題。
- **托盤選單**：app 原有的右下角托盤選單由 Rust 端建立，注入腳本無法新增項目；曾實作另建獨立圖示，但多餘且有缺陷，已移除（權限實測結果見 [API.md §7](docs/API.md#7-tauri-ipc-權限面板視窗歷史實測)）。
- **80022**：成因未確認。app 日誌顯示它（與 `80020`、`80013`）是 socket 事件 `cr` 的 ack 回應碼，`cr` 約每 30 秒送一次；進入異常狀態後每 30 分鐘固定出現 3 次 `80020`，其餘都是 `80022`。是否與本工具有關還沒有對照實驗，見 [API.md](docs/API.md#80022網路繁忙)。

## 與其他專案的差異

| 專案 | 開箱方式 | 點數 | 合成 |
|---|---|---|---|
| AutoTappo | 原生視窗點擊 | 模擬按鍵 | 無 |
| WuwaTappoPlus | CDP 注入後點按鈕 | 模擬按鍵 | 無 |
| WuwaTappo-Auto-Claim | 直接發 API | 模擬按鍵 | 無 |
| **本專案** | 直接發 API | 直接設定 `click_num` | 有 |

## 開發與測試

```
pip install playwright
playwright install chromium
python tests/smoke.py
```

測試在模擬 DOM 與假 API 下驗證導覽、開關與設定持久化、捲動區的牆、請求量、名稱、標頭、觀察器、80022 事件記錄、三種語言（字典完整、切換、跟著 Tappo、英文側欄）與更新提示，另有檔案衛生與字典的靜態檢查，不是真實 app 的測試。每次推送到 `main`，GitHub Actions 會跑測試（Ubuntu 跑煙霧測試，Windows 用 Windows PowerShell 5.1 解析所有 `.ps1`）。細節見 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#9-測試)。

## 授權

本專案以 **MIT 授權**釋出（見 [LICENSE](LICENSE)），版權所有人為 AixLnyt。MIT 只涵蓋本專案自己的程式與文件；遊戲、圖鑑、角色與素材的版權屬庫洛遊戲，與這份授權無關。

## 免責

非官方工具，僅供個人使用。遊戲程式、圖鑑與素材版權屬庫洛遊戲（Kuro Games）所有。API 為未公開介面，官方更新後可能失效。
