> [繁體中文](INTERNALS.md) | **简体中文** | [English](INTERNALS.en.md)

# 前端逆向笔记

这份文档记录 Wuwa Tappo（Global 版）前端的结构与数据来源，是 AUTO 面板能够运作的依据。API 细节在 [API.zh-CN.md](API.zh-CN.md)，程序本身的架构在 [DEVELOPMENT.zh-CN.md](DEVELOPMENT.zh-CN.md)。

> **版本**：观察对象是 app **v1.0.4**（设置页“当前版本”）。打包文件名（如 `index-CBYJTno0.js`）与下文提到的 `$N` 后缀都**每个版本都会变**，不要写死，程序一律用结构去找。

**证据等级**

| 标记 | 意义 |
|---|---|
| ✅ | 直接观察到（DOM 倾印、执行记录、探测输出） |
| 🔶 | 由观察推论，尚未独立验证 |
| ❓ | 未知或未验证 |

## 1. 技术栈

来源：app 自己的“开源元件宣告”页（`#/oss-notice`）与 CDP 版本信息。

| 层 | 内容 |
|---|---|
| 壳 | Tauri 2（交接文档记载 2.10.3）、WebView2（执行时为 `Edg/157.0.4341.46`） |
| 前端 | Vue 3.5.34、vue-router 4.6.4、pinia 3.0.4、vue-i18n 11.4.2、axios 1.16.0、socket.io-client 2.5.0 |
| Tauri 插件 | autostart、deep-link、dialog、log、opener、process、updater、notification、single-instance |
| Rust 端 | `rdev 0.5.0-2`（全域键鼠监听，用来计算点击数）、`reqwest`、`rustls`、`windows 0.61.3`、`webview2-com` |
| 字型 | 975MaruSC、GenSenRounded、NanumGothic、Prompt（皆 SIL OFL 1.1） |
| 识别 | bundle id `com.kuro.wuwatappo.global`；默认安装在 `C:\Program Files\WuwaTappoGlobal\WuwaTappo.exe`（工具不依赖这个位置，见 `WuwaTappoAuto.bat` 内嵌的检测）；文件夹 `%APPDATA%`／`%LOCALAPPDATA%` 下的 `com.kuro.wuwatappo.global` 与安装位置无关 |

HTTP 用 axios，也就是 **XMLHttpRequest**，所以拦截请求要 hook `XMLHttpRequest`，不能只 hook `fetch`。

## 2. 窗口与路由

app 由多个**独立的 WebView 窗口**组成，每个都是一个 hash 路由（✅）：

| 路由 | 用途 | 备注 |
|---|---|---|
| `#/`（`index.html#/`） | **桌宠主窗口**：透明、置顶；桌宠本体、宝箱按钮、点击数 | 原生请求大多从这里发出 |
| `#/panel` | **面板窗口**：背包 / 图鉴 / 合成 / 多人联机 / 设置 | AUTO 注入在这里 |
| `#/toast` | 提示窗口，显示“网络繁忙，请稍后再试 [80022]”这类消息 | 由原生请求的错误触发 |
| `#/login` `#/update` `#/about` `#/oss-notice` | 登录、更新、关于、开源宣告 | 弹窗式 |

重点：

- 窗口之间 **JS 执行环境彼此独立**，但**同源（`tauri.localhost`），共用 `localStorage`**。`observer.js` 就是利用这点，在桌宠窗口记录请求、写进 `wt_net:<路由>`，面板再读出来（见 [DEVELOPMENT.zh-CN.md](DEVELOPMENT.zh-CN.md)）。
- CDP 的 `/json` 列出每个窗口的 target，`url` 含路由，注入脚本据此挑面板（`*panel*`）。

## 3. 面板窗口的 DOM

✅ 取自实际倾印。根节点 `main.panel-window-root.locale-tw`（`locale-<语系>` 标示目前语系；AUTO 面板也用它判断要用哪种语言，见 DEVELOPMENT §11）。侧栏按钮上的文字会随语言改变，所以程序不依赖文字，改用 `.tab-btn__icon--bag／--atlas／--exchange／--room／--setting／--toggle` 这些 class 找按钮。

```
main.panel-window-root.locale-tw
├─ button.panel-resize-handle--n|s|e|w     四边缩放把手
├─ svg.panel-resize-corner--nw|ne|se|sw    四角缩放把手
└─ div.module-panel
   ├─ div.tab-bar                           左侧导览
   │  ├─ div.tab-logo
   │  ├─ button.tab-btn  ×5                 背包 图鉴 合成 多人联机 设置
   │  │    ├─ span.tab-btn__icon.tab-btn__icon--{bag|atlas|exchange|room|setting|toggle}
   │  │    └─ span.tab-btn__label
   │  └─ button.tab-btn（收起）              icon--toggle
   ├─ div.module-content                    右侧内容区
   │  ├─ div.module-content__bg             背景花纹、外框、圆角
   │  └─ div.module-block.<标签页>-module > div.panel-content …
   └─ button.panel-close                    右上角菱形关闭钮
```

行为（✅ 除特别标示）：

- **选取状态**是 `tab-btn--active` 这个 class。Vue 管理它，我们只在 DOM 上切换（不碰 Vue 状态）。
- 图标是 CSS 画的（`mask-image` / `background-image`），**不是** `<svg>` 或 `<img>`，所以复制按钮后要自己换图标（见 `80-nav.js`）。
- **收起**：原生会移除 `.tab-btn__label` 并改变按钮状态；按“收起”时原生会**顺便把标签页切到“设置”**。因此复制出来的按钮必须每隔一小段时间对照原生按钮同步（`mirrorNav`）。
- **堆叠层**：`.panel-close` 在 `.module-panel` 的堆叠脉络里。盖在上面的元素（我们的面板，`position: fixed` 加很大的 `z-index`）会完全盖住它，单纯调 `z-index` 没用。解法是在面板上复制一颗同位置的关闭钮，点击时转发给原生那颗（`syncClose`）。
- app 在 `document` **捕获阶段**对事件调用 `stopPropagation`，挂在元素上的 `onclick` 不会触发；本项目改用 `data-wt-act` 标记、在 `document` 捕获阶段统一派送。
- Tauri 的拖动区（`-webkit-app-region: drag`）会吃掉点击，所以面板与所有子元素设为 `no-drag`。

## 4. 图鉴页与桌宠窗口的 DOM

**图鉴页**（✅）：

- 分组：`.atlas-group` → 标题 `.atlas-type`，格式 `Epic（0/10）`（已拥有/总数）→ `.atlas-list--virtual`（**虚拟滚动**，只渲染可见的项目）。
- 项目：`.atlas-item`，修饰 class 有 `--unowned` `--active` `--clickable` 以及类别 `--emote` `--character_skin` `--accessory`（未拥有的带 `_atlas` 后缀）；缩略图 `.atlas-thumb--{epic|rare|uncommon|common}`。
- `<img alt="名称" src=".../character_atlas/<uuid>.png?v=…&t=…">`：**`alt` 就是显示名称**，但虚拟滚动导致一次只看得到少数几笔，不适合拿来搜集全部名称。
- 各稀有度总数（✅，由标题相加得 899）：**Epic 10、Rare 118、Uncommon 282、Common 489**。

**桌宠主窗口**（✅）：

```
main.container
├─ div.room-cats-shell            其他玩家的桌宠（多人联机）
└─ div.pet-dock
   ├─ div.cat-wrap
   │  ├─ div.cat-mainbox.cat-stack      桌宠本体，三张图叠起来：
   │  │    img.cat-stack__face   表情
   │  │    img.cat-stack__base   角色
   │  │    img.cat-stack__layer  配件（用 transform 做偏移）
   │  ├─ div.reward-anchor--left   > button.reward-btn    上方宝箱
   │  └─ div.reward-anchor--right  > button.reward-btn    下方宝箱
   └─ div.pet-info-container        点击数（.text）、齿轮（.settings-btn）
```

`html` 上有 CSS 变量 `--window-opacity`、`--pet-scale`。

## 5. 数据

### 5.1 图鉴 API（`GET /api/common/atlas`）

✅ 899 笔，公开。字段：`asset_id`、`asset_name`、`asset_code`、`asset_type`、`star_level`、`region_code`、`series_name`、`rarity`。**没有名称，也没有图片网址。** `star_level` 目前皆为 0，`region_code` 与 `series_name` 目前皆为空字符串。

```json
{"asset_id":2873,"asset_name":"role_1606_1006.png","asset_code":"1006","asset_type":"character_skin_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Uncommon"}
{"asset_id":2832,"asset_name":"emote_1212_triumph.png","asset_code":"1212","asset_type":"emote_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Rare"}
{"asset_id":1587,"asset_name":"accessory_1112.png","asset_code":"1112","asset_type":"accessory_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Rare"}
```

### 5.2 `asset_name` 命名规则

| 类别 | `asset_type` | `asset_name` | `asset_code` 的意义 |
|---|---|---|---|
| 角色（皮肤） | `character_skin_atlas` | `role_<角色编号>_<皮肤编号>.png`，例 `role_1606_1006.png` | **皮肤编号** |
| 表情 | `emote_atlas` | `emote_<角色编号>_<情绪>.png`，例 `emote_1212_triumph.png` | **角色编号** |
| 配件 | `accessory_atlas` | `accessory_<编号>.png`，例 `accessory_1112.png` | 配件编号 |

- `asset_type` **带 `_atlas` 后缀**，比对前要剥除。
- `rarity` 大小写不一致：`common`（小写）、`Uncommon`、`Rare`、`Epic`。
- 图鉴类别数量：表情 504、配件 135、角色皮肤 260（加总 899）。

**情绪后缀与中文**

| 后缀 | 中文 | 稀有度 | 证据 |
|---|---|---|---|
| `happy` | 开心 | Common | ✅ |
| `effort` | 用力 | Common | ✅ |
| `stunned` | 呆住 | Common | ✅ |
| `idle` | 待机 | Common | ✅ |
| `surprised` | 惊喜 | Uncommon | ✅ |
| `triumph` | 得逞 | Rare | ✅ |
| `pain` | 痛苦 | Common | ✅ |
| `angry` | 生气 | Uncommon | ✅ |
| `threaten` | 威胁 | Uncommon | ✅（不是 `threat`） |

图鉴里实际出现的九个后缀为 `triumph, threaten, surprised, angry, stunned, happy, effort, pain, idle`，都已对照。加载图鉴时记录会有一行“表情后缀：…；未对照：…”，之后若有新后缀会列在“未对照”。稀有度分组（Rare＝得逞；Uncommon＝惊喜／威胁／生气；Common＝其余）是由原生图鉴的名称分组推论。

**皮肤编号** 🔶：`1006` 对应“Miratsu”系列（Uncommon，图鉴中该系列名称为“角色名・Miratsu”）。其他编号（1001、1003、1004、1005）都出现在 Common，对应名称未确认。

### 5.3 图片目录（appearance asset catalog）

✅ 获取流程：

```
GET {assets_host}/app/json-host/appearance_asset_host.json   -> { "url": "…/app/asset-json/appearance_asset.json?t=…" }
GET 该 url                                                    -> 目录 JSON
```

目录顶层有六个 dict，key 都是 `asset_id` 字符串：`character_skin`（260）、`accessory`（135）、`emote`（504），以及各自的 `*_atlas`。

| 字段 | 说明 |
|---|---|
| `url` | 图片路径，**相对于资源主机根目录**（不是 `/app/asset-json/`），带 `?v=` 缓存版号 |
| `game_role_id` | 对应的角色编号；没有则 0。表情与皮肤有值 |
| `height_light_id` | 只在 `*_atlas` 项目：指向实际（非图鉴）项目的 `asset_id` |
| `offset_x` `offset_y` `my_offset_x` `my_offset_y` | 桌宠叠图时的偏移 |
| `body1` … | 角色皮肤的额外图层（巢状对象，同样有 `url` 与偏移） |

**目录里没有任何名称字段**（✅ 用 `洛瑟菈、得逞、待机、开心、Miratsu、桃夭灼灼、巨布偶` 搜寻整份目录，全无命中）。

图鉴 id 到图片：`catalog[type][atlas_id].height_light_id` → `catalog[type][height_light_id].url`，网址 = `{资源主机}/` + `url`。

## 6. 名称从哪里来

图鉴 API 与目录都没有名称，名称在**前端程序里**。

### 6.1 i18n 常量（✅ 已用于角色名称）

主程序文件（`assets/index-<hash>.js`）把所有语系的文字**直接打包成常量**，形如：

```js
const select_role_1109$9 = "洛瑟菈", select_role_1501$9 = "漂泊者（男）", …
```

`$N` 是 rollup 为避免同名冲突加的后缀，**每个语系一组、数字随建置变动**。同文件里每组都有 `id$N="<语系 id>"` 与 `lang$N="…"`，所以用它们对应语系。v1.0.4 观察到：

| 后缀 | `id` | `lang` | 语言 | 常量数 |
|---|---|---|---|---|
| `$1` | `pt` | `pt-BR` | 葡萄牙文 | 244 |
| `$5` | `kr` | `kr` | 韩文 | 233 |
| `$6` | `jp` | `jp` | 日文 | 233 |
| `$7` | `tw` | `zh-TW` | **繁体中文** | 240 |
| `$8` | `en` | `en` | 英文 | 217 |
| `$9` | `zh` | `zh` | 简体中文 | 239 |

（只列出最大的六组；`$2` `$3` `$4` 等其他语系未在输出中。）

> ⚠️ **不能只看名称判断语系。** 日文与繁中的许多角色名都是同样的汉字（如“绯雪”“白芷”），只比对这类名称会挑到日文那组；曾因此在记录里出现“モルトフィー・待机”。正确做法是用 `id$N` 对应，程序见 `45-names.js` 的 `pickRoleGroup`。

每组的常量前缀（✅ 摘自统计）：

| 前缀 | 数量 | 内容 |
|---|---|---|
| `select_role_<角色编号>` | 55 笔 + 1 个标签 `select_role` | 角色名称 |
| `select_series_<编号>` | 7 笔 + 1 个标签 `select_series` | 系列名称，如 `1005` 像素系列、`1006` 创作者合作系列 · Miratsu、`1007` 服饰系列（简中字样） |
| `nav_bags` `nav_atlas` `nav_synthesis` `nav_rooms` | 各 1 | 导览列文字 |
| `synthesis_text_1…3` | 3 | “合成所需材料”等（仅中文组） |
| `id` `lang` | 各 1 | 语系识别 |

已确认的角色编号（✅）：`1108` 绯雪、`1109` 洛瑟菈、`1103` 白芷、`1601` 桃祈、`1209` 莫宁、`1402` 秧秧、`1412` 西格莉卡、`1501` 漂泊者（男）、`1502` 漂泊者（女）。完整 55 笔由程序在执行时从主程序文件解析，缓存在 `localStorage.wt_roles`。

### 6.2 名称的组合规则

| 类别 | 规则 | 状态 |
|---|---|---|
| 表情 | `角色名称・情绪`，例：`emote_1109_triumph` → 洛瑟菈・得逞 | ✅ |
| 一般皮肤 | `角色名称・系列名称`（如“洛可可・Miratsu”“爱弥斯・画素”）；系列名称查 `series[皮肤编号]` | ✅ |
| 稀有皮肤 | 独立名称，不含角色名（如“桃夭灼灼”“呢绒梦”“星火永明（女）”）；查 `character["role_<角色>_<皮肤>.png"]` | ✅ |
| 配件 | 独立名称（如“巨布偶”“持刃贵族”）；查 `accessory[配件编号]` | ✅ |

### 6.3 字典文件（名称的真正来源）

主程序文件内有：

```js
function buildDictHostIndexUrl(e){ return `${normalizeAssetsHost(e)}/app/json-host/${DICT_HOST_FILE_NAME}` }   // DICT_HOST_FILE_NAME = "dict_host.json"
const DISPLAY_NAME_JOIN = "・";
```

app 下载对应语系的字典 JSON，把名称用“・”连起来。结构与用法见下一节。app 的 `$i18n`（vue-i18n）在面板的 `#app` 上**找不到**，所以不能直接用 `$t()`；前端资源文件里搜寻“得逞”“待机”只命中“关于”页的硬编码列表，也就是名称不在 i18n 常量里，而在远程字典。

## 7. 字典（✅ 探测输出，已用于显示名称）

**索引** `{资源主机}/app/json-host/dict_host.json` 返回的 `url` 是“语系 → 网址”的对象，目前有十个语系：`de, en, es, fr, jp, kr, pt_br, th, tw, zh`（繁中是 `tw`，简中是 `zh`）。每个语系一个 JSON：`/app/dict/<语系>.json?t=<时间戳>`。

**`tw.json` 顶层**

| 键 | 笔数 | 内容 |
|---|---|---|
| `character` | 66 | **角色编号 → 名称**（`"1108":"绯雪"`、`"1109":"洛瑟菈"`…，约 55 笔），以及**稀有皮肤专属名称**，键是 `role_<角色>_<皮肤>.png`（`"role_1304_1007.png":"桃夭灼灼"`、`"role_1209_1007.png":"呢绒梦"`、`"role_1501_1007.png":"星火永明（男）"`、`"role_1502_1007.png":"星火永明（女）"`…） |
| `emote` | 18 | 九种**情绪 → 名称**（`"happy":"开心"`、`"idle":"待机"`、`"pain":"痛苦"`、`"stunned":"呆住"`、`"surprised":"惊喜"`、`"triumph":"得逞"`…）＋九笔初始赠送表情（`"emote_happy.png":"阿布 · 开心"` 等） |
| `series` | 6 | **皮肤编号 → 系列名**：`1001` 经典、`1002` 团团团团转、`1003` ARE、`1004` CHUBBY、`1005` 画素、`1006` Miratsu |
| `accessory` | 135 | **配件编号 → 名称**（`"1085":"持刃贵族"`、`"1089":"巨布偶"`…） |
| `default` | 7 | 提示消息（如“用户已在其他房间”） |
| `web` | 290 | “关于”页等网页文字（HTML），与名称无关 |

**组合规则**（程序见 `45-names.js` 的 `dictName`）

| 类别 | `asset_name` | 显示名称 |
|---|---|---|
| 表情 | `emote_<角色>_<情绪>.png` | `character[角色]` ・ `emote[情绪]`（洛瑟菈・得逞） |
| 稀有皮肤 | `role_<角色>_<皮肤>.png` 且 `character` 有这个键 | `character[该键]`（桃夭灼灼） |
| 一般皮肤 | `role_<角色>_<皮肤>.png` | `character[角色]` ・ `series[皮肤]`（洛可可・Miratsu） |
| 配件 | `accessory_<编号>.png` | `accessory[编号]`（巨布偶） |

字典每 24 小时重新下载（缓存在 `localStorage.wt_dict`）。加载图鉴后记录会有一行“名称涵盖：字典命中 N / 899；未命中例：…”。

## 8. 多人联机（socket.io 字段）

✅ 取自旧交接文档（解析主程序缓存文件）：socket 同步 payload 含 `room_no`（9 字元房号，多人上限 20 人）、`player_id`、`role_id`、`server_id`、`my_x`、`my_y`、`left_treasure`、`right_treasure`、`total_click`、`game_user`、`request_id`、`server_time`、`dk_http`、`assets_host`、`assets_json`。

- 也就是桌宠会**持续把自己的宝箱与总点数状态同步给服务器**，这是“API 开箱后桌宠状态没更新”可能牵动 `80022` 的原因（见 [API.zh-CN.md](API.zh-CN.md#80022网络繁忙)，🔶 假设）。
- 旧交接文档确认前端**完全没有 kick（踢人）实作**；房间相关的 HTTP 端点没有找到。
- **实测的 WebSocket**（✅ 观察器，97 分钟）：主机是 API 域名本身（`api-wutheringwaves-wuwatappo.kurogames-global.com`）。送出事件：`rc` ×11029、`cr` ×193、`rd` ×5、ping ×232；收到：`rc` ×34530、`ro` ×3、型别 `4` 的消息 ×198（这些是 socket.io 的 ack，与 `cr` 的 193 笔对得上；1.2.24 起观察器记成 `(ack)`）、pong ×232。**事件名称的意义未确认**；`rc` 量很大（约每秒 2 次），推测是持续回报点击与同步房间内其他人，🔶。
- **Pinia**（✅ 观察器）：桌宠窗口有 store `GlobalState`，字段：`userInfo, loginInfo, requestCode, insideUrl, gamepkgId, nowTime, lang, userInfoShow, needReload, countdownEndTime, sdkPlayerQuery, localClickCount, serverClickSpend`（数值字段 `localClickCount`、`serverClickSpend` 当时皆为 0）。要让桌宠显示与服务器同步，最可能需要更新的是这些字段，尚未验证。
- **原生请求标头**（✅）：`accept, authorization, content-type, x-blm-cid, x-blm-frid`；FRID 长度 32（hex、每个请求不同）。原生窗口自己在一分钟内只打了 `common/atlas`×1、`frontend/bags/list`×2。
- 官方已出 **v1.0.5**（🔶 Wuwatappo_Helper 的说明）；新版有踢人、转让房主等功能，所以房间相关端点在新版可能存在。我们观察的是 v1.0.4。
- 账号：`user/me` 的 `id` 是数据库自增编号（5 位数），`player_id` 才是游戏内 UID。
- app 自己的日志：`%LOCALAPPDATA%\com.kuro.wuwatappo.global\logs\Wuwa Tappo.log`（`[API]` 只在失败时印；另有 `[SOCKET]`、`[AUTH]`）。
- WebView2 缓存：`%LOCALAPPDATA%\com.kuro.wuwatappo.global\EBWebView\Default\Cache\Cache_Data\data_*` 可读出主程序的源代码。

## 9. 未解的问题

- 字典里 `emote` 的九笔初始赠送表情（`emote_happy.png`…）目前没有用到（它们属于配件“阿布”，不在图鉴里）。
- 托盘菜单：不能修改原菜单；另建独立图标的做法已移除，权限实测见 [API.zh-CN.md §7](API.zh-CN.md#7-tauri-ipc-权限面板窗口历史实测)。
- 更新窗口：官方出了新版却没有跳出更新窗口的原因未确认（见 `tools\CheckUpdate.bat`）。主程序文件内的更新地址是 `https://wutheringwaves-wuwatappo.kurogames-global.com/app/json-host/latest-global_host.json`（✅）。
- `80022` 的触发条件：原生桌宠窗口自己也会收到，见 [API.zh-CN.md](API.zh-CN.md#80022网络繁忙)。
- 桌宠本体的宝箱按钮在 API 开箱后不会即时刷新（app 自身状态没被通知）。
