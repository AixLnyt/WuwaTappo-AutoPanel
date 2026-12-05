> [繁體中文](RELATED.md) | **简体中文** | [English](RELATED.en.md)

# 相关项目整理

整理其他人针对 Wuwa Tappo 写过的项目，目的有两个：找出我们没用过的端点与写法，以及找 `80022` 的线索。每个发现都标示来源与证据等级（✅ 直接读到源代码或文档、🔶 由文档推论、❓ 没读到）。

> 这份是“已读到的部分”。标 ❓ 的项目或文件，是因为抓取受限或源代码没读到，不代表它没有内容。

## 项目一览

| 项目 | 类型 | 读到的程度 |
|---|---|---|
| [AAA-Battery/WuwaTappo-Auto-Claim](https://github.com/AAA-Battery/WuwaTappo-Auto-Claim) | Python，自动领宝箱，也是用 CDP + HKLM 策略注册表项 | ✅ README 与 `core.py` |
| [gufei233/WuwaTappoUID](https://github.com/gufei233/WuwaTappoUID) | GsCore 机器人插件：账号、图鉴、24 小时自动开箱与合成 | ✅ README、`docs/SYNTHESIS.md`；❓ 源代码 |
| [DanielToyama/WuwaTappoNative](https://github.com/DanielToyama/WuwaTappoNative) | 原生重写的桌宠（支持国服与国际服） | 🔶 README、PR #1、release 说明；❓ 源代码 |
| [Fantasicrap/Wuwatappo_Helper](https://github.com/Fantasicrap/Wuwatappo_Helper) | **修改过的官方 exe**（v1.0.5）：连接管理、输入映射、自动开箱 | 🔶 README |
| [kano0222/WuwaTappo-helper](https://github.com/kano0222/WuwaTappo-helper) | 后台挂机：CDP 连桌宠、补点数、自动领取 | 🔶 README |
| [Chuniex-0631/WuwaTappo-Companion-Tools](https://github.com/Chuniex-0631/WuwaTappo-Companion-Tools) | C#，UI Automation：F24 自动连点、双槽宝箱监控 | 🔶 README（不走 API） |
| [Averionx/WuwaTappo-FullAtlas](https://github.com/Averionx/WuwaTappo-FullAtlas) | 修改版前端，本机全图鉴 | 🔶 README；先前分析过 |
| [i02Zane/WuwaTappoPlus](https://github.com/i02Zane/WuwaTappoPlus) | CDP 注入脚本 | 🔶 README 摘要 |
| [Henoru/AutoWuwaToppa](https://github.com/Henoru/AutoWuwaToppa) | API 级自动点击与开箱 | 🔶 README（逆向协议摘要） |
| [To0Ru/AutoTappo](https://github.com/To0Ru/AutoTappo) | 原生窗口点击 | ❓ 尚未读到内容 |

## 一、开箱流程（来自 Auto-Claim 的 `core.py`，✅）

**`user/me` 有我们没用到的字段 `total_click_consume`**

- `total_click_count`：**累计总点数（gross）**。
- `total_click_consume`：**已消耗点数**。
- 可用点数 = `total_click_count − total_click_consume`。开箱需要可用点数 ≥ 1000，成功后 `consume` 加 1000。

**`chests/open` 的 `click_num` 送的是“目前累计总点数”，不是 +1000**

Auto-Claim 送 `click_num = gross`，并且要求可用点数足够才送。我们旧版（≤ 1.2.20）每次开箱都送 `总点数 + 1000`，等于每开一次就多报 1000 点。1.2.21 起：可用点数 ≥ 1000 时直接送目前总点数；不足或收到 `70005` 才补 1000。

**标头只需要 `Authorization` 与每个请求一个新的 `X-BLM-FRID`**

- `X-BLM-FRID` = `uuid4().hex`（32 位小写 hex、无连字号），**每个请求重新产生**。这证实了我们 1.2.17 的改法。
- **完全没有送 `X-BLM-CID`，请求照样成功。** 所以 CID 不是必需的；1.2.21 起我们只在 app 已经存了 CID 时才带，并且**不再替 app 往 `localStorage.KURO_YCK_REQ_CID` 写入自己产生的值**。
- 另外会带 `Accept: application/json`、`Origin: http://tauri.localhost`，以及自订的 `User-Agent`（这是外部程序为了识别自己，我们在浏览器内不需要）。

**时间与重试**

- 用响应的 `Date` 标头校正服务器时间，冷却到期后再**多等 1 秒**才送（避免服务器以整秒判断而提早）。我们现在多等 1.5 秒；浏览器端通常读不到跨域的 `Date` 标头，所以保留本机时钟加缓冲的做法。
- 轮询间隔最长约 30 秒；两侧宝箱**逐一**处理。
- 错误分类：认证码 `{10002, 10003, 90002}`（**`90002` 是我们原本不认得的**）；`70003–70006` 等待约 30 秒后重试；其他拒绝等 120 秒；HTTP 非 200 视为传输错误，稍后重试。
- **没有针对 `80022` 的特殊处理**，只是归入“其他”等 120 秒。所以它没有提供 80022 的原因。

**注意：不能刚好送“目前总点数”**

我们在 1.2.21 照做之后，用户在打字时连续收到 11 次 `70003`（点数低于服务器值）。原因是服务器总点数会随真实输入持续增加，Auto-Claim 能这样做是因为它同步完立刻送，而且会维护 Pinia store 里的本机待送点数。1.2.22 改成“总点数 + 自适应余裕”（见 [API.zh-CN.md](API.zh-CN.md#31-账号与宝箱apifrontend)）。

**与前端状态同步**

Auto-Claim 会透过 CDP 更新**主窗口的 Pinia store**，让桌宠本体显示的点数与宝箱状态跟服务器一致，并在自动领取期间隐藏宝箱控制项，避免用户手动点击。这正是我们已知限制“API 开箱后桌宠的宝箱按钮不会刷新”的解法。我们目前还不知道 store 的 id 与字段名称：1.2.21 的观察器会在桌宠窗口记录 Pinia store 的 id、字段名称，以及与宝箱／点数有关的数值（不含 token 类字段），搜集到再实作同步。

## 二、合成（来自 WuwaTappoUID 的 `docs/SYNTHESIS.md`，✅）

| 种类 | 端点 | 条件 |
|---|---|---|
| **升阶合成** | `assets/synthesis` | **10 件**同品类、同稀有度 → 升一阶 |
| **同阶合成** | `assets/synthesis/same-level` | **5 件**同品类、同稀有度 → 同稀有度的另一件 |

- 跳过已收藏的物品；每种物品至少保留 1 件。
- 每次成功后重新整理背包。
- 请求 body 的字段名称文档里没有写（❓）。同阶我们已确认是 `{asset_ids:[…]}`；升阶推测相同，仍可用面板的“侧录”在 app 手动做一次来确认。

## 二之二、其他项目的设计重点

- **kano0222（后台挂机，🔶 README）**：“连接失败或等待重试时不补数、不领取”；**不重发结果不明的操作**（超时或响应遗失时先对照服务器状态，不直接重送）；宝箱倒计时以服务器状态为准。
- **Wuwatappo_Helper（🔶 README）**：自动宝箱默认关闭；**倒计时结束后至少再等 5 秒**才领，检查领取条件，失败后退避重试（我们 1.2.22 也改成 5 秒）；显示的名称用官方字典（角色名、系列名），和我们找到的字典结构一致。它是修改过的 exe（v1.0.5），官方 v1.0.5 已有踢人、转让房主等功能。
- **Companion-Tools（🔶 README）**：不走 API，用 UI Automation 与 F24 连点；把桌宠上显示的数值当成“可用点数余额”，每个宝箱需要 1000、两侧共 2000，这与 `user/me` 的 `total_click_count − total_click_consume` 一致。

## 三、账号与其他字段

- `user/me`：`id` 是数据库自增编号（5 位数），`player_id` 才是游戏内 UID（9–10 位数）。（WuwaTappoNative PR #1，🔶）
- 国际服的 WebSocket 与 API 同域名；素材下载主机为 `https://wutheringwaves-wuwatappo.kurogames-global.com`。（同上）
- WuwaTappoUID 提供 24 小时服务器端自动开箱与合成，等于长时间大量调用相同端点也能运作，代表**调用频率本身不是 80022 的必然原因**（🔶，没有读到它的重试与告警逻辑）。

## 四、对 80022 的结论

目前**没有任何一个项目说明 80022 的成因**。能确定的是：

1. 其他项目的请求频率与我们修正后相近（每侧约 30 分钟一次、`user/me` 约每 30–60 秒一次），也没有特别处理。
2. 我们有三个与官方不同的地方，都已修正：固定的 FRID（1.2.17）、不必要的 `X-BLM-CID`（1.2.21）、每次多报 1000 点的 `click_num`（1.2.21）。
3. 原生窗口自己也会收到 80022，所以不能只从我们的请求找原因。

接下来的诊断见 [API.zh-CN.md](API.zh-CN.md#80022网络繁忙)。
