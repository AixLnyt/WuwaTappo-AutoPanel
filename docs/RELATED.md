> **繁體中文** | [简体中文](RELATED.zh-CN.md) | [English](RELATED.en.md)

# 相關專案整理

整理其他人針對 Wuwa Tappo 寫過的專案，目的有兩個：找出我們沒用過的端點與寫法，以及找 `80022` 的線索。每個發現都標示來源與證據等級（✅ 直接讀到原始碼或文件、🔶 由文件推論、❓ 沒讀到）。

> 這份是「已讀到的部分」。標 ❓ 的專案或檔案，是因為抓取受限或原始碼沒讀到，不代表它沒有內容。

## 專案一覽

| 專案 | 類型 | 讀到的程度 |
|---|---|---|
| [AAA-Battery/WuwaTappo-Auto-Claim](https://github.com/AAA-Battery/WuwaTappo-Auto-Claim) | Python，自動領寶箱，也是用 CDP + HKLM 原則機碼 | ✅ README 與 `core.py` |
| [gufei233/WuwaTappoUID](https://github.com/gufei233/WuwaTappoUID) | GsCore 機器人外掛：帳號、圖鑑、24 小時自動開箱與合成 | ✅ README、`docs/SYNTHESIS.md`；❓ 原始碼 |
| [DanielToyama/WuwaTappoNative](https://github.com/DanielToyama/WuwaTappoNative) | 原生重寫的桌寵（支援國服與國際服） | 🔶 README、PR #1、release 說明；❓ 原始碼 |
| [Fantasicrap/Wuwatappo_Helper](https://github.com/Fantasicrap/Wuwatappo_Helper) | **修改過的官方 exe**（v1.0.5）：連線管理、輸入映射、自動開箱 | 🔶 README |
| [kano0222/WuwaTappo-helper](https://github.com/kano0222/WuwaTappo-helper) | 後台掛機：CDP 連桌寵、補點數、自動領取 | 🔶 README |
| [Chuniex-0631/WuwaTappo-Companion-Tools](https://github.com/Chuniex-0631/WuwaTappo-Companion-Tools) | C#，UI Automation：F24 自動連點、雙槽寶箱監控 | 🔶 README（不走 API） |
| [Averionx/WuwaTappo-FullAtlas](https://github.com/Averionx/WuwaTappo-FullAtlas) | 修改版前端，本機全圖鑑 | 🔶 README；先前分析過 |
| [i02Zane/WuwaTappoPlus](https://github.com/i02Zane/WuwaTappoPlus) | CDP 注入腳本 | 🔶 README 摘要 |
| [Henoru/AutoWuwaToppa](https://github.com/Henoru/AutoWuwaToppa) | API 級自動點擊與開箱 | 🔶 README（逆向協議摘要） |
| [To0Ru/AutoTappo](https://github.com/To0Ru/AutoTappo) | 原生視窗點擊 | ❓ 尚未讀到內容 |

## 一、開箱流程（來自 Auto-Claim 的 `core.py`，✅）

**`user/me` 有我們沒用到的欄位 `total_click_consume`**

- `total_click_count`：**累計總點數（gross）**。
- `total_click_consume`：**已消耗點數**。
- 可用點數 = `total_click_count − total_click_consume`。開箱需要可用點數 ≥ 1000，成功後 `consume` 加 1000。

**`chests/open` 的 `click_num` 送的是「目前累計總點數」，不是 +1000**

Auto-Claim 送 `click_num = gross`，並且要求可用點數足夠才送。我們舊版（≤ 1.2.20）每次開箱都送 `總點數 + 1000`，等於每開一次就多報 1000 點。1.2.21 起：可用點數 ≥ 1000 時直接送目前總點數；不足或收到 `70005` 才補 1000。

**標頭只需要 `Authorization` 與每個請求一個新的 `X-BLM-FRID`**

- `X-BLM-FRID` = `uuid4().hex`（32 位小寫 hex、無連字號），**每個請求重新產生**。這證實了我們 1.2.17 的改法。
- **完全沒有送 `X-BLM-CID`，請求照樣成功。** 所以 CID 不是必需的；1.2.21 起我們只在 app 已經存了 CID 時才帶，並且**不再替 app 往 `localStorage.KURO_YCK_REQ_CID` 寫入自己產生的值**。
- 另外會帶 `Accept: application/json`、`Origin: http://tauri.localhost`，以及自訂的 `User-Agent`（這是外部程式為了識別自己，我們在瀏覽器內不需要）。

**時間與重試**

- 用回應的 `Date` 標頭校正伺服器時間，冷卻到期後再**多等 1 秒**才送（避免伺服器以整秒判斷而提早）。我們現在多等 1.5 秒；瀏覽器端通常讀不到跨域的 `Date` 標頭，所以保留本機時鐘加緩衝的做法。
- 輪詢間隔最長約 30 秒；兩側寶箱**逐一**處理。
- 錯誤分類：認證碼 `{10002, 10003, 90002}`（**`90002` 是我們原本不認得的**）；`70003–70006` 等待約 30 秒後重試；其他拒絕等 120 秒；HTTP 非 200 視為傳輸錯誤，稍後重試。
- **沒有針對 `80022` 的特殊處理**，只是歸入「其他」等 120 秒。所以它沒有提供 80022 的原因。

**注意：不能剛好送「目前總點數」**

我們在 1.2.21 照做之後，使用者在打字時連續收到 11 次 `70003`（點數低於伺服器值）。原因是伺服器總點數會隨真實輸入持續增加，Auto-Claim 能這樣做是因為它同步完立刻送，而且會維護 Pinia store 裡的本機待送點數。1.2.22 改成「總點數 + 自適應餘裕」（見 [API.md](API.md#31-帳號與寶箱apifrontend)）。

**與前端狀態同步**

Auto-Claim 會透過 CDP 更新**主視窗的 Pinia store**，讓桌寵本體顯示的點數與寶箱狀態跟伺服器一致，並在自動領取期間隱藏寶箱控制項，避免使用者手動點擊。這正是我們已知限制「API 開箱後桌寵的寶箱按鈕不會刷新」的解法。我們目前還不知道 store 的 id 與欄位名稱：1.2.21 的觀察器會在桌寵視窗記錄 Pinia store 的 id、欄位名稱，以及與寶箱／點數有關的數值（不含 token 類欄位），蒐集到再實作同步。

## 二、合成（來自 WuwaTappoUID 的 `docs/SYNTHESIS.md`，✅）

| 種類 | 端點 | 條件 |
|---|---|---|
| **升階合成** | `assets/synthesis` | **10 件**同品類、同稀有度 → 升一階 |
| **同階合成** | `assets/synthesis/same-level` | **5 件**同品類、同稀有度 → 同稀有度的另一件 |

- 跳過已收藏的物品；每種物品至少保留 1 件。
- 每次成功後重新整理背包。
- 請求 body 的欄位名稱文件裡沒有寫（❓）。同階我們已確認是 `{asset_ids:[…]}`；升階推測相同，仍可用面板的「側錄」在 app 手動做一次來確認。

## 二之二、其他專案的設計重點

- **kano0222（後台掛機，🔶 README）**：「連線失敗或等待重試時不補數、不領取」；**不重發結果不明的操作**（逾時或回應遺失時先對照伺服器狀態，不直接重送）；寶箱倒數以伺服器狀態為準。
- **Wuwatappo_Helper（🔶 README）**：自動寶箱預設關閉；**倒數結束後至少再等 5 秒**才領，檢查領取條件，失敗後退避重試（我們 1.2.22 也改成 5 秒）；顯示的名稱用官方字典（角色名、系列名），和我們找到的字典結構一致。它是修改過的 exe（v1.0.5），官方 v1.0.5 已有踢人、轉讓房主等功能。
- **Companion-Tools（🔶 README）**：不走 API，用 UI Automation 與 F24 連點；把桌寵上顯示的數值當成「可用點數餘額」，每個寶箱需要 1000、兩側共 2000，這與 `user/me` 的 `total_click_count − total_click_consume` 一致。

## 三、帳號與其他欄位

- `user/me`：`id` 是資料庫自增編號（5 位數），`player_id` 才是遊戲內 UID（9–10 位數）。（WuwaTappoNative PR #1，🔶）
- 國際服的 WebSocket 與 API 同網域；素材下載主機為 `https://wutheringwaves-wuwatappo.kurogames-global.com`。（同上）
- WuwaTappoUID 提供 24 小時伺服器端自動開箱與合成，等於長時間大量呼叫相同端點也能運作，代表**呼叫頻率本身不是 80022 的必然原因**（🔶，沒有讀到它的重試與告警邏輯）。

## 四、對 80022 的結論

目前**沒有任何一個專案說明 80022 的成因**。能確定的是：

1. 其他專案的請求頻率與我們修正後相近（每側約 30 分鐘一次、`user/me` 約每 30–60 秒一次），也沒有特別處理。
2. 我們有三個與官方不同的地方，都已修正：固定的 FRID（1.2.17）、不必要的 `X-BLM-CID`（1.2.21）、每次多報 1000 點的 `click_num`（1.2.21）。
3. 原生視窗自己也會收到 80022，所以不能只從我們的請求找原因。

接下來的診斷見 [API.md](API.md#80022網路繁忙)。
