> [繁體中文](API.md) | **简体中文** | [English](API.en.md)

# API 参考

本文档整理 Wuwa Tappo（Global 版）前端使用的 HTTP API，以及我们实测得到的行为。API 是**未公开界面**，官方更新后可能改变。前端结构与数据来源见 [INTERNALS.zh-CN.md](INTERNALS.zh-CN.md)。

**证据等级**：✅ 直接观察　🔶 推论　❓ 未验证

## 1. 主机

| 用途 | 地址 |
|---|---|
| API | `https://api-wutheringwaves-wuwatappo.kurogames-global.com` |
| API 备援 | `https://api-mc-wuwatappo.kurogames-global.com`（主机失败时自动切换） |
| 图片 / 资源 | `https://mc-wuwatappo.kurogames-global.com`（由 `activity-config` 的 `assets_host` 获取） |
| 资源备援 | `https://wutheringwaves-wuwatappo.kurogames-global.com` |

API 路径前缀：`/api/frontend/`（需登录）与 `/api/common/`（公开）。

## 2. 请求标头

```http
Authorization: Bearer <kuro_infoToken>
X-BLM-CID: <会话指纹，localStorage.KURO_YCK_REQ_CID>
X-BLM-FRID: <每个请求一个新的随机值>
Content-Type: application/json            （仅 POST）
```

| 标头 | 说明 |
|---|---|
| `Authorization` | 服务器也会在**响应标头**用 `Authorization` 发新令牌（CORS `Access-Control-Expose-Headers` 有公开此标头）；1.2.21 起我们读到就更新。`kuro_infoToken` 是 **HttpOnly** cookie，`document.cookie` 读不到。获取方式：hook `XMLHttpRequest.prototype.setRequestHeader`（app 用 axios）与 `window.fetch`，拦截 `Authorization`；备援是 cookie / localStorage / sessionStorage 里 64 位 hex 字符串 |
| `X-BLM-CID` | app 把它存在 `localStorage.KURO_YCK_REQ_CID`（✅）。**不是必需的**：Auto-Claim 完全不送也能成功（✅ 源代码）。🔶 另一个项目的笔记指出它取自响应标头 `x-request-id`。本项目只在 app 已存有时才带，且不写入 |
| `X-BLM-FRID` | **每个请求一个新值**（✅ Auto-Claim 源代码：`uuid4().hex`，32 位小写 hex）。本项目 ≤ 1.2.16 整个生命周期送固定值，服务器可能视为重复请求；1.2.17 起每个请求产生新值，格式跟随最近一次拦到的原生值（UUID 或 32 位 hex） |

**服务器宣告允许的标头**（CORS `Access-Control-Allow-Headers`，✅ 取自旧交接文档）：`Authorization, Timestamp, Signature, Token, Ver, Version, AppKey, lang, istest, pre-release`。其中 `Timestamp` / `Signature` / `AppKey` 看起来像签章用，但 Auto-Claim 只用 `Authorization` + `X-BLM-FRID` 就能成功，所以实际并不需要签章。

**原生请求实际带的标头**（✅ 观察器在桌宠窗口记录）：`accept, authorization, content-type, x-blm-cid, x-blm-frid`，FRID 长度 32（hex）、每个请求不同。所以原生**有**送 CID，只是服务器不强制。可以用面板开发者工具的 **请求统计** 在你的环境重新验证。

令牌有效期 🔶 约 15 分钟（滑动过期）。官方客户端每次请求前都先调用 `user/renew-token`；本项目每 10 分钟续期一次。

## 3. 端点

响应统一为 `{ "code": <数字>, "data": … }`，`code` 为 `0`（或 `200`）表示成功。

### 3.1 账号与宝箱（`/api/frontend/`）

| 方法 | 路径 | Body | 说明 |
|---|---|---|---|
| GET | `user/me` | — | 账号数据，见下表 |
| GET | `user/renew-token` | — | 续期令牌 |
| POST | `user/logout` | `{click_num}` | 登出；点数不可低于服务器值 |
| POST | `chests/open` | `{place, click_num}` | 开箱 |
| POST | `bags/list` | `{}` | 背包，`data[]` 每项含 `asset_id`、`asset_type`、`rarity`、`quantity` |
| POST | `assets/synthesis/same-level` | `{asset_ids:[5 个 id]}` | **平阶合成**：5 件同类、同稀有度，产出同稀有度的物品 ✅ |
| POST | `assets/synthesis` | ❓ | **升阶合成**：🔶 10 件换更高稀有度；body 字段名未验证（可能是 `ids` 或 `asset_ids`）。在 app 的合成页手动做一次，执行记录会“侧录”出实际 body |
| GET | `assets/favorites` | — | 收藏列表 |
| POST | `assets/favorites/cancel` | `{asset_id}` | 取消收藏 |
| POST | `assets/role/emote` | `{asset_id}` | 换表情 |
| POST | `assets/role/character/role` | `{asset_id}` | 换角色 |
| POST | `assets/role/accessory/accessory` | `{asset_id}` | 换配件 |
| POST | `redeems/use` | `{code}` | 兑换码 |
| GET | `presets` | — | 默认组合 |
| — | `rooms*`、`/socket.io` | — | 多人联机（房间与 socket.io 事件，未整理） |

**`user/me` 的 `data`**

| 字段 | 型别 | 说明 |
|---|---|---|
| `total_click_count` | number | 服务器端累计总点击数（gross） |
| `total_click_consume` | number | **已消耗点数**。可用点数 = `total_click_count − total_click_consume`（✅ Auto-Claim） |
| `left_treasure_chest` | number | 上方宝箱冷却结束时间，**Unix 毫秒** |
| `right_treasure_chest` | number | 下方宝箱冷却结束时间，**Unix 毫秒** |

**`chests/open`**

```json
{ "place": "left", "click_num": 9000000000931634 }
```

- `place` 只接受 `left`（上方宝箱）或 `right`（下方宝箱）；其他值与额外参数会被忽略。
- `click_num` 是**累计总值**，必须 ≥ 服务器的 `total_click_count`，**单调不减**（✅）。官方与 Auto-Claim 送的是“目前总点数”，服务器以“可用点数 ≥ 1000”判断能不能开（✅）。**但实务上不能刚好等于总点数**：服务器的总点数会随用户真实的键鼠输入（socket `rc` 事件，约每秒 2 次）持续增加，刚同步完到送出之间只要多一点就会回 `70003`。1.2.21 曾因此连续 `70003` 十一次（✅ 实测）。1.2.22 起：`click_num = 总点数 + 余裕`，余裕从 200 起，被拒就加倍（上限 4000），成功后逐步缩回，并且开箱前一定先同步。
- 成功返回 `data`：`asset_id`、`asset_name`、`asset_type`、`rarity_type`、`click_consume`；成功后该侧宝箱进入冷却。
- 每次消耗 1000 点。

### 3.2 公开数据（`/api/common/`）与资源

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/common/atlas` | 图鉴，899 笔，**不需令牌**。字段与样本见 [INTERNALS.zh-CN.md §5.1](INTERNALS.zh-CN.md#51-图鉴-apiget-apicommonatlas) |
| GET | `/api/common/activity-config` | healthcheck，返回 `data.assets_host`、`data.assets_json_ts` |
| GET | `{资源主机}/app/json-host/appearance_asset_host.json` | 图片目录索引，`{ "url": "…appearance_asset.json?t=…" }` |
| GET | 上面索引的 `url` | 图片目录，结构见 [INTERNALS.zh-CN.md §5.3](INTERNALS.zh-CN.md#53-图片目录appearance-asset-catalog) |
| GET | `{资源主机}/app/json-host/<DICT_HOST_FILE_NAME>` | 🔶 “字典”索引，可能含名称；文件名在主程序文件内，见 [INTERNALS.zh-CN.md §6.3](INTERNALS.zh-CN.md#63-字典文件名称的真正来源) |

图片网址 = `{资源主机}/` + 目录项目的 `url`，例：
`https://mc-wuwatappo.kurogames-global.com/character/41dd9bb6-2191-405b-be64-e09cb969add6.png?v=1791270689726`（✅ 返回 `200 image/png`，560×560）。

## 4. 响应码

| 码 | 意义 | 处理方式 |
|---|---|---|
| `0` / `200` | 成功 | — |
| `10002` | 未授权（没带 `Authorization`） | 认证类（✅ 旧交接文档的 curl 实测：`401 {"code":10002,"message":"Unauthorized"}`） |
| `10003` | 令牌无效 | 重新登录，或重抓 token（`401 {"code":10003,"message":"Invalid token"}`） |
| `90002` | 认证类（Auto-Claim 视为需要重新登录） | 与 `10002` / `10003` 同样处理 |
| `10007` | 请求过密／禁止 | 降频，等待解除 |
| `10038` | 登出点数低于服务器值 | 改用目前总值（强制同步） |
| `60003` | 兑换码已使用／宝箱未解锁 | — |
| `70003` | 客户端点数低于服务器值 | 强制同步后再送，停 8 秒 |
| `70004` | 目前无宝箱 | 等待周期产生 |
| `70005` | 没有可用点数 | 补 1000 点再送（1.2.21 起自动） |
| `70006` | 宝箱冷却中 | 读 `data.next_time`，没有就等 60 秒 |
| `70008` | ❓ 两种说法互相矛盾：“活动未开始”或“请求格式错误” | 未验证 |
| `80020` | 提示窗口文字同样是“网络繁忙，请稍后再试”（✅ 截图 `[80020]`；用户先前转述为“网络异常”，被截图推翻）；出现在 socket `cr` 的 ack | 见下 |
| `80013` | ❓ 只在 socket `cr` 的 ack 见过，多半是重连后的第一个 ack | 见下 |
| `80022` | 网络繁忙，请稍后再试（✅ 提示窗口截图；与 80020 同文字）；HTTP 与 socket `cr` 的 ack 都可能出现 | 见下 |

### 80022（网络繁忙）

app 会弹出“网络繁忙，请稍后再试 [80022]”的提示窗口（`#/toast`）。

**app 日志的新证据（✅ 用户的 `Wuwa Tappo.log`，12,392 行，2026-11-23 ～ 12-01；2026-12-02 分析）**

- **日志时间是 UTC。** 日志里的开机时间 `12-01 16:05:36`，对到用户本机 log.txt 的注入时间 `12-02 00:05:48`（UTC+8）。对时间时要加上本机时区。
- 80022 在这份日志里**不是 HTTP 响应码**：`[API]` 失败只有 `chests/open` 70006 ×2、70003 ×1 与 `bags/list` 10002 ×1，**没有任何 80022**。80022 出现在 `[SOCKET] ack cr c=<码>` 这种行，共 3,536 笔：`80022` ×3,321、`80020` ×199、`80013` ×16。
- `cr` 是 socket.io 事件，**约每 30 秒送一次**（相邻 ack 的间隔：30 秒 ×3,010、31 秒 ×245，其余是 90／120 秒与几次睡眠或关机造成的长空文件）。成功的 ack 不会印，所以日志里的 ack 都是错误码；异常期间没有 60 秒的空文件，表示**那段时间每一个 `cr` 都失败**。
- **异常期间的规律非常整齐**：每 60 个 ack（30 分钟）为一轮，先 3 笔 `80020`，再 57 笔 `80022`，一直重复（最长一次连接 1,273 笔，序列是 `AAA` + `B`×57 重复）。每次重连后的第一个 ack 多半是 `80013`。
- **进入异常的时间不固定**：连接后 6、31、92、241、393 分钟才开始出现（5 次连接）；之前没有错误记录（成功不印）。
- 重连风暴：`11-26 10:45–10:52` 与 `11-30 01:42–01:48`（本机时间）各有一连串 `transport close`，每次中断 5–10 秒就重连。这两段期间日志**没有 app 开机（`boot`）行**，所以不是重启造成的；原因未知（网络、睡眠唤醒或服务器端，皆未验证）。
- 另一个与 80022 无关的事件：`12-01 16:09:57`（本机时间）app 的 WebView2 浏览器行程以 `0xC0000005` 结束，在 app 开机后 3 秒、`inject.ps1` 启动前 7 秒，随后 log.txt 出现 `CDP not answering`。所以这次崩溃**早于**我们的注入；原因未知，下一次启动（`12-02 00:05`）正常。
- 更新问题不再重现：已安装 1.0.6，服务器宣告 1.0.6，日志 `up_to_date`。

**解读（🔶）**

- 80020 与 80022 弹出的提示文字**一样**，所以光看提示窗口分不出是哪个码，要看右下角的 `[码]`。日志里 80022 每 30 秒一次，80020 每 30 分钟 3 次；用户看到的提示频率远低于每 30 秒一次，表示提示窗口不是每个错误 ack 都会弹（有节流或只对部分情况弹），哪种码、什么条件会弹未确认。用“请求统计”列出的提示时间与 `[码]` 对日志的 ack 时间（记得 UTC）来判断。

- 80022 很可能是 `cr` 这个心跳的 ack 结果，而且是**规律的状态**，不是偶发的限流：每 30 分钟一轮的节奏与宝箱冷却（30 分钟）一致，但**没有证据**证明两者有因果关系，也不能判断是否与本工具有关。
- 观察器过去扫过每一个字符串消息，**没有找到 `80022`**（那个观察时段是否与日志的异常期重叠未记录）。如果重叠，代表码不是以字面出现在 socket 消息里（可能是前端把 ack 超时／错误转成 80022），也可能 ack 是二进位消息（旧版观察器直接略过）。1.2.24 的观察器会记 ack 样本与样式，并计算二进位消息，用来分辨这几种可能。
- 日志没有记录本工具的请求时间（成功不印），所以无法直接比对“异常开始”与“我们开箱”。需要对照实验（下面）。
- 1.0.6 新增“输入时随机送表情”“随机更换角色与配件”“PS5 控制器输入”，可能改变 socket 流量。日志没有记录 app 是何时从 1.0.4 升到 1.0.6，所以无法比较升级前后。

**下一步（依序）**

1. 用 1.2.24 跑到出现提示（或日志出现 `80022` 的 ack），立刻展开开发者工具按“请求统计”，贴出“WebSocket ack／连接错误的样式”与“最近的 ack”。有了 ack 的实际内容就能判断码是谁给的。1.3.1 起也请按“复制时间轴”并贴出 JSON：它含我们每次开箱送出的 click_num 与服务器总点数的差、每分钟的 `rc`／`cr`／ack 计数与提示窗口时间，可以直接和 app 日志（UTC）对时间。
2. 对照实验（各跑同样长度，例如 3 小时，数 `ack cr` 的错误码次数与提示出现次数）：A＝`RestoreDefaults.bat` 后单开 app、不注入；B＝注入但关闭“自动开箱”；C＝注入并开启自动开箱。A 对 B 看观察器与面板有没有影响，B 对 C 看自动开箱有没有影响。
3. 每组结束都跑 `tools\LogSummary.bat`（1.2.24 起会列出每日各码次数、间隔与序列），记得日志时间是 UTC。

**已知（✅）**

- 本工具在实测 213 分钟内只发了 `user/me` 222 次、`chests/open` 16 次、`renew-token` 21 次，**16 次开箱全部成功**，记录里没有任何我方请求收到 80022。
- 但提示窗口仍会出现，所以它至少有一部分来自**原生桌宠窗口自己的请求**，那些请求面板窗口看不到。

**曾经造成我方请求过密的问题（已修正）**

- 主回圈每秒同步一次 `user/me`，加上每 2 秒的挂载回圈又同步一次（约每秒 1.4 次）。
- 1.2.13 的一个错误让图鉴每 2 秒重抓一次。
- 固定的 `X-BLM-FRID`。

**已经试过、但没有根治的做法**（记录在 [CHANGELOG](../CHANGELOG.zh-CN.md)）

- 1.1.0：两次开箱间隔 9–13 秒随机，80022 指数退避 30→300 秒。
- 1.2.0：间隔拉长到 15–22 秒，退避起点提高到 60 秒。
- 这些都只调整“开箱”的节奏，而 80022 仍会出现；后来才发现同步与图鉴的请求回圈才是我方请求过密的主因。

**实测（✅）**：1.2.21 运行约 100 分钟，`80022` 没有出现；这只是单次样本，不能证明已解决。

**用户观察（✅）**：打开整个面板时，80022 的提示窗口会**跟随面板一起移动**。提示窗口是依“目前开着的窗口”定位的，所以这只能说明它出现的位置，不能说明请求从哪个窗口发出。

**待验证的假设（🔶）**：用户是自己房间的房主，桌宠会用 socket.io 持续同步位置、宝箱与总点数（字段见 [INTERNALS.zh-CN.md](INTERNALS.zh-CN.md#8-多人联机socketio-字段)）。我们用 API 开箱会改变服务器端的宝箱与点数状态，而桌宠本体（没被通知）仍带着旧状态同步，服务器可能因此回 80022。观察器现在会记录 WebSocket 的事件名称与含 80022 的消息，用来验证。

**最直接的线索：app 自己的日志（✅）**

app 把失败的请求写在 `%LOCALAPPDATA%\com.kuro.wuwatappo.global\logs\Wuwa Tappo.log`，格式如 `[ERROR][app] [API] POST api/frontend/chests/open code=70006 request_id=…`（成功的不会印）。执行 `tools\LogSummary.bat` 会统计哪个端点、什么响应码、含 80022 的行与 socket 事件，并存到 `tools\log-summary.txt`。

**到目前为止的证据（✅ 用户的 1.2.21 长时间观察）**

- 原生 HTTP 在约 28 小时内只打了 `common/activity-config`×21、`common/atlas`×3、`frontend/bags/list`×4、`frontend/user/me`×5，且**没有任何非 0 响应码**（观察器的 XHR/fetch 没有记到 `80022`）。
- WebSocket 的文字消息里也**没有出现 `80022` 字样**（但 app 日志的 `ack cr c=80022` 大量存在，两者如何对上见上面“app 日志的新证据”）。
- 但用户仍看到提示：**刚开启时很少，跑久了就会出现**。
- 推论 🔶：`80022` 可能不是（只是）HTTP 响应码，而是前端在连接异常时自己产生的代码，例如 socket 断线／重连或请求超时。现在用 toast 窗口的时间与 WebSocket 中断时间对照来验证。

**目前的诊断手段**

- `observer.js` 注入桌宠窗口等其他窗口，记录原生请求的端点、响应码、`80022` 事件与标头名称。
- 面板开发者工具的 **请求统计** 汇整这些数据；遇到 80022 时记录会附上“过去 60 秒本工具／原生各几次”，并把事件（时间与动作）存进 `localStorage.wt_busy`，重开 app 后还在。
- 观察器也注入**提示（toast）窗口**，记录每次显示的消息与时间；以及 WebSocket 的连接数与中断／错误（`close` 的 code、`error`）。用来把“提示出现的时间”对到其他事件。
- 对照实验：不跑 `WuwaTappoAuto.bat`、直接开 app 放一段时间，看提示是否仍出现。

**尚未确认（❓）**：原生窗口哪个请求触发它、是否与我们把服务器端 `click_num` 灌到很大有关。

## 5. 游戏机制

- `click_num` 是**累计总值**，只能往上。超过 `Number.MAX_SAFE_INTEGER`（约 9.007×10¹⁵）后 JavaScript 数字无法精确表示，客户端显示冻结为 `999999999999999+`，不可逆但无副作用。计算一律用 `Math.floor`。
- 两个宝箱在游戏里**上下排列**：`left` = 上方、`right` = 下方。
- 冷却约 1800 秒；每 30 分钟活跃周期产生 1 个宝箱，最多囤 2 个，两格皆满时计时暂停。
- **点数只升不降**：服务器拒绝比目前总点数低的 `click_num`（`70003` / `10038`），所以显示的总点数只会增加，无法调低；每次开箱我们多报的余裕也会累积进去。这是服务器规则，不是 bug。
- 冷却没有已知的绕道：`place` 只有两个值、额外参数被忽略、`PUT user/me` 回 405、重新登录不重置、`activity-config` 只是 healthcheck。
- 新手保障：第一次开箱必得角色，第二次必得配件；获取某角色后，该角色的专属表情才进入掉落池。
- 初始赠送：角色“漂泊者（男／女）· 经典”、配件“阿布”、表情“阿布 · 开心／用力／痛苦／呆住／生气／惊喜／威胁／得逞”。

### 稀有度

| 颜色 | 中文 | 英文 | 开箱机率 | 图鉴总数 |
|---|---|---|---|---|
| 绿 | 普通物品 | Common | 90% | 489 |
| 蓝 | 非凡物品 | Uncommon | 9.5% | 282 |
| 紫 | 稀有物品 | Rare | 0.49% | 118 |
| 金 | 史诗物品 | Epic | 0.01% | 10 |

API 的 `rarity` 字段大小写不一致（`common`、`Uncommon`、`Rare`、`Epic`），比对前先转小写。

## 6. 本项目的请求节奏

| 动作 | 频率 |
|---|---|
| `user/me` 同步 | 自动同步最多每 60 秒一次；开箱成功、`70003`、`10038` 后才强制同步 |
| `user/renew-token` | 每 10 分钟一次（随同步一起检查） |
| 开箱 | 每侧冷却结束才送；两次之间 15–22 秒（含随机抖动）；送出前先确认冷却时间 |
| 合成 | 每步间隔 2.5 秒，遇到 `80022` 立即停止 |
| 图鉴 / 图片目录 | 启动时各一次；失败才每 120 秒重试一次 |
| `80022` 退避 | 约 60 → 120 → 240 → 300 秒（±20%），期间所有自动请求暂停 |
| 开箱失败退避 | 登录失效（`10002`／`10003`／`90002`）60 秒起、`10007` 120 秒起、网络错误 15 秒起，每次加倍，上限分别 600／600／120 秒（±20%），全域暂停；`60003`（300 秒起、上限 1800 秒）与未知错误码只延后该侧宝箱；成功后归零（1.3.2 起） |

## 7. Tauri IPC 权限（面板窗口，历史实测）

曾经尝试用 Tauri IPC 另建一个托盘图标（让用户能从右下角开 AUTO）。结果多余、也有缺陷（从托盘开启后无法切到其他标签页），**已移除**，但权限实测的结果留作记录（✅）：

| 指令 | 结果 |
|---|---|
| `plugin:tray\|get_by_id` | 允许（id=`main` 返回 `null`，没有这个 id 的托盘图标） |
| `plugin:tray\|set_tooltip` / `set_menu`、`plugin:menu\|items` | 允许（以无效 rid 调用只回“resource id invalid”，代表通过了权限检查） |
| `plugin:menu\|new`、`plugin:tray\|new` | 允许；`Menu` 建立时**也要带 `handler`**（Channel），否则回 `missing required key handler` |
| `plugin:image\|new` | 允许（以原始 RGBA 建图）；`plugin:image\|from_bytes` 不可用（缺 `image-ico`／`image-png` Cargo feature） |
| `plugin:app\|default_window_icon` | **不允许**（`not allowed by ACL`） |
| `plugin:window\|unminimize`（及推测的 `show`、`set_focus`） | **不允许** |
| `window.__TAURI__` | 不存在（`withGlobalTauri` 未启用）；只有 `window.__TAURI_INTERNALS__` |

结论：**不能修改 app 原有的托盘菜单**（由 Rust 端建立，JS 取不到它的菜单，也不知道它的 id）；可以另建独立图标，但没有叫出窗口的权限，所以实用性很低。
