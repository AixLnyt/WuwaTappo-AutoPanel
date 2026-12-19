> [繁體中文](DEVELOPMENT.md) | **简体中文** | [English](DEVELOPMENT.en.md)

# 开发指南

说明程序怎么运作、怎么组装、怎么调试与测试。前端与 API 的逆向发现见 [INTERNALS.zh-CN.md](INTERNALS.zh-CN.md) 与 [API.zh-CN.md](API.zh-CN.md)。

## 1. 整体流程

```
WuwaTappoAuto.bat ──► 写入 WebView2 设置 ──► 启动 app ──► inject.ps1
                                                              │
                      ┌───────────────────────────────────────┘
                      ▼
   读 DevToolsActivePort 获取调试端口 ──► GET /json 获取各窗口 target
                      │
                      ├─ 面板（url 含 panel）：组装 src\ → 分段 Runtime.evaluate → eval
                      └─ 其他窗口（桌宠主窗口等）：注入 observer.js
```

### 1.1 为什么要 HKLM 注册表

WebView2 默认不开远程调试。实测（✅）：

| 做法 | 结果 |
|---|---|
| 环境变量 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` | 无效：app 提权后 Tauri 自己传 `additionalBrowserArgs`，整组盖掉 |
| HKCU 策略注册表项 | 被忽略 |
| **HKLM** 策略注册表项 | 有效，而且是“附加”而非“取代” |

```
HKLM\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments
  WuwaTappo.exe = --remote-debugging-port=0 --remote-allow-origins=*
```

- 端口号用 `0`，由 Chromium 自选空端口，避免与残留行程冲突；实际端口号写在 `…\com.kuro.wuwatappo.global\EBWebView\DevToolsActivePort` 的第一行（`inject.ps1` 在 `%LOCALAPPDATA%` 与 `%APPDATA%` 都找）。
- `--remote-allow-origins=*` 是 CDP WebSocket 连接所需。

### 1.2 注入的细节与已排除的坑

| 问题 | 解法 |
|---|---|
| `powershell -Command` 的双引号被 cmd 展开，`$js`、`$t`、`$ws` 变空 | 改用 `-File inject.ps1` |
| `Invoke-RestMethod` 返回的 JSON 数组被多包一层，`[Uri]` 转型失败 | 逐笔压平，以 `webSocketDebuggerUrl` 过滤 |
| 同时挂两个 `ReceiveAsync` 导致连接锁死 | 单一 pending task，超时重建 |
| 单次 `Runtime.evaluate` 送 10 KB 以上无响应 | 切成 1200 字元片段累积到 `window.__wtjs`，最后 `eval(window.__wtjs)` |
| 固定端口被残留行程占着（SYN_SENT 且无 LISTENING） | 改用端口 0 + `DevToolsActivePort` |
| app 启动即消失 | 先确认端口可用才写注册表项；行程死掉会清掉残留的 WebView 行程后重启一次 |
| 脚本落在即将被导航取代的文档上 | 等 `document.readyState === 'complete'` 且 `body` 有子节点才注入 |
| 注入后 `window.__wt` 是 undefined | 脚本语法错误；看 `log.txt` 的 `eval resp` 是否有 `exceptionDetails` |

## 2. 组装

`inject.ps1` 的 `Build-Bundle` 每次执行都会：

1. 读 `src\style.css`，跳脱 `\` `` ` `` `${` 后包成 `var CSS_TEXT = \`…\`;`
2. 把 `src\*.js` **依文件名排序**后依序接上
3. 外面包 `(function(){ … })();`
4. 写到 `dist\inject.bundle.js`（调试用，错误行号以它为准）

所以：

- 各模组**共用同一个函数范围**，可以直接互相调用，不需要 import／export。
- 要新增模组，取一个排序合适的文件名放进 `src\`（例如 `47-xxx.js`）。
- 模组文件**不是各自独立可执行的**：`00-config.js` 与 `99-boot.js` 含顶层的 `return`，单独 `node --check` 会报错。要检查语法请对组装后的文件：
  ```
  python tests/build_bundle.py && node --check dist/inject.bundle.js
  ```
- 顺序有意义：文件顶层的 `var X = …` 会依加载顺序执行，函数宣告则会提升。需要在加载阶段就执行的程序（如 `installSniffer()`）放在后面的文件不会有问题，但它引用的 `var` 必须在它被调用前已初始化。

## 3. 模组一览

| 文件 | 职责 | 主要函数 |
|---|---|---|
| `00-config.js` | 版本、重复加载保护、主机列表、稀有度与型别正规化 | `key` `normType` `inferType` |
| `05-i18n.js` | 三种语言的字典、`tr()`、语言判断与切换、类型／稀有度／位置的显示名称、版本比较 | `tr` `detectLang` `refreshLang` `setLang` `applyI18n` `typeLabel` `rarLabel` `placeLabel` `newer` |
| `10-api.js` | 令牌拦截、请求标头、`api()`、请求统计 | `installSniffer` `api` `plain` `pickHost` `frid` `cid` `readObs` `netStats` |
| `20-state.js` | 执行状态 `S`、记录、小工具 | `log` `el` `stamp` `num` `saveHist` |
| `30-catalog.js` | 物品名称格式、图片目录对映、缩略图加载 | `pretty` `fetchCat` `buildMap` `loadCatalog` `thumb` `imgUrl` |
| `40-atlas.js` | 图鉴加载与缓存 | `loadAtlas` |
| `45-names.js` | 名称（字典为主、主程序文件角色常量为后备）、名称探测 | `nameOf` `dictName` `loadDict` `nameCoverage` `loadRoles` `probeNames` `probeDict` |
| `47-styledump.js` | 复制原生样式（诊断用） | `dumpNativeStyles` |
| `50-chest.js` | 同步、开箱、合成（**所有会打 API 的逻辑**） | `refresh` `keepAlive` `openOne` `synth` `parseReward` `pushHist` |
| `60-actions.js` | 按钮动作表 `ACT`、事件派送 | `closeAfterNav` `copyText` |
| `70-style.js` | 注入 `CSS_TEXT` | `style` |
| `80-nav.js` | 侧栏 AUTO 按钮、复制原生关闭钮 | `ensureNav` `mirrorNav` `swapActive` `syncClose` `syncNavIcon` `findIcon` |
| `85-position.js` | 面板位置、原生背景、开关 | `place` `repos` `ensureBg` |
| `90-render.js` | 画面更新 | `render` `applyLog` |
| `92-build.js` | 建立面板 DOM | `build` |
| `99-boot.js` | 挂载、计时器、启动 | `mount` `boot` |

其他文件：`observer.js`（只观察的小脚本，见 §6）、`src/style.css`、`tools/`（`LogSummary.bat` 统计 app 自己的日志）、`tests/`。

## 4. 执行时数据

### 4.1 状态 `S`（`20-state.js`）

| 字段 | 说明 |
|---|---|
| `total` `left` `right` | 服务器同步来的总点数、两侧宝箱冷却结束时间（毫秒） |
| `next` | 本地排定的下次开箱时间 `{left, right}` |
| `want` | 目标点数 |
| `run` `autoSynth` | 自动开箱、自动合成开关（存在 `wt_cfg`）。`syn`（每 60 秒同步）固定为 true，不再是选项 |
| `synthDue` | 自动合成预定执行时间（开箱成功后 +15 秒、或刚打开开关 +2 秒） |
| `dev` `devTaps` | 开发者工具是否展开、标题连点计数 |
| `busy` | 有请求进行中 |
| `gap` | 全域暂停到此时间为止（退避、两次开箱间隔）。**所有自动请求都要尊重它** |
| `fail` | 连续 `80022` 次数，决定退避长度 |
| `sync` `renew` | 上次同步／续期时间（节流用） |
| `atlasTry` `catTry` `roleTry` | 图鉴／目录／角色名称上次尝试时间（失败重试的冷却） |
| `open` | AUTO 面板是否开启 |

### 4.2 localStorage 键（同源共用，各窗口看得到）

| 键 | 内容 |
|---|---|
| `KURO_YCK_REQ_CID` | app 自己存的会话指纹（我们只读） |
| `wt_hist` | 开箱／合成记录，上限 400 笔 |
| `wt_atlas` | 图鉴缓存 |
| `wt_img` | 图片网址对映缓存（含版号 `IMGV`，升版时改它即可作废） |
| `wt_dict` | 名称字典缓存（`{v:1, t, loc, d:{accessory,character,emote,series}}`，24 小时后重抓） |
| `wt_roles` | 角色名称表缓存（`{v:2, loc, n}`；改解析逻辑时升 `v`） |
| `wt_cfg` | 用户设置 `{run, autoSynth, lang}`（`lang` 是 `auto`／`zh-TW`／`zh-CN`／`en`） |
| `wt_upd_hide` | 用户按“稍后”隐藏的更新提示版本号 |
| `wt_evt` | 结构化事件（`pre`／`open`／`busy`），最近 400 笔，给 80022 对时间用；“复制时间轴”会汇出 |
| `wt_busy` | 我方收到 80022 的事件 `{t, w(动作), o(我方近 60 秒请求数), n(原生)}`，最近 50 笔 |
| `wt_net:<路由>` | `observer.js` 写的原生请求统计，一个窗口一份 |
| `wt_frid` | 旧版固定 FRID，已不使用 |

## 5. UI 整合的原则

面板必须长得像原生，但我们**碰不到 Vue 的状态**，只能操作 DOM。经验：

1. **复制原生节点，不要重画**：侧栏按钮复制“设置”；背景复制 `.module-content__bg`；关闭钮复制 `.panel-close`；面板本身套 `module-content` class。原生 class 带来的样式、动画与状态会自动跟上。
2. **用结构判断状态，不要用颜色猜**：选取状态直接切换 `tab-btn--active`；收起模式用原生按钮有没有 `.tab-btn__label` 判断。
3. **Vue 会改回来**：Vue 重新渲染时会设置它认为的 class。所以每 0.25 秒对照一次，并且离开时把选取状态还给“目前”该有的那一颗（`unswapActive`）。
4. **堆叠脉络**：原生元素在 `.module-panel` 的堆叠脉络里，盖在它上面的 `position: fixed` 元素会完全遮住它，调 `z-index` 没用，必须复制一份。
5. **事件**：app 在 `document` 捕获阶段 `stopPropagation`，元素上的 `onclick` 不会触发。所有可点元素挂 `data-wt-act="<动作名>"`，由 `document` 捕获阶段的 `pointerdown` 统一派送到 `ACT`；输入框挂 `data-wt-in`，命中时只 `focus()`，不 `preventDefault()`。
6. **拖动区**：面板与子元素一律 `-webkit-app-region: no-drag`。
7. **双亮／全不亮**：同一时间只能有一颗是选取状态；开启时把原生那颗的 `tab-btn--active` 拿掉并记下，关闭时还回去。

## 6. 观察器（`observer.js`）

原生请求大多从**桌宠主窗口**发出，而 AUTO 只在面板窗口，所以面板看不到原生请求。`inject.ps1` 在面板注入成功后，会把 `observer.js` 注入其他 `tauri.localhost` 窗口：

- hook `XMLHttpRequest`（`open` / `send` / `setRequestHeader`）与 `fetch`，**只记录**：端点、次数、非 0 响应码、`80022` 事件、标头**名称**、FRID/CID 样本。**不记录令牌与内容。**
- hook `WebSocket.prototype.send`（socket.io）：只记事件名称与次数；含 `80022` 的消息记一小段并把 8 位以上的数字遮蔽。用原型而不是替换建构函数，所以对“注入前就建立的连接”也有效（首次送出消息后开始记）。
- 读 Pinia（`#app.__vue_app__` 的 `$pinia._s`）：只记 store id 与字段名称，以及与宝箱／点数有关的数值字段；字段名含 token、auth、secret、password、cookie 的一律排除。
- 注入对象：`inject.ps1` 优先桌宠主窗口，其次登录窗口，略过提示／更新／关于／开源宣告，上限 6 个。
- 结果写进 `localStorage['wt_net:<路由>']`，启动即写入并每分钟心跳；面板的 `readObs()` 读取所有 `wt_net:*` 汇整。
- 所有 hook 都包在 `try/catch`，不改变请求行为。
- 观察器只在注入当下存在的窗口生效；之后才建立的窗口不会被注入。

## 7. 常见陷阱（都是真的踩过）

| 陷阱 | 说明 |
|---|---|
| 任何会打网络的回圈都必须有冷却 | 曾因为“每 2 秒检查、失败就重抓图鉴”造成每 2 秒一次请求。失败重试要有最短间隔，且“成功一次后不再抓” |
| 固定的请求识别码 | `X-BLM-FRID` 不能固定 |
| 只看名称判断语系 | 日文与繁中的汉字角色名相同，必须用 `id$N` 常量对应 |
| 缓存要有版号 | 改了解析逻辑就升 `wt_roles.v`，否则旧的错误数据会一直在 |
| 同一个函数名称定义两次 | 后面的覆盖前面的，容易误以为前面的在作用 |
| `JSON.stringify(undefined)` | 是 `undefined`，不是字符串；测试脚本与日志输出都要留意 |
| **文件编码** | Windows PowerShell 5.1 读“没有 BOM 的 UTF-8”会当成 ANSI（繁中是 Big5），中文字的字节会吃掉引号与括号而造成剖析错误；`.ps1` 一律存成 **UTF-8 with BOM**。`.bat` 用 cmd 的 OEM 字码页读，**只能有 ASCII**，中文注解会变乱码并被当成指令执行（`tools\LogSummary.bat` 就踩过） |
| 刚好等于总点数的 `click_num` | 用户打字时服务器总点数持续增加，会连续 `70003`；要留余裕 |
| 超过 `MAX_SAFE_INTEGER` | 点数计算一律 `Math.floor`，并用字符串显示 |

## 8. 调试

- 看 `log.txt`（`inject.ps1` 的记录）与面板底部的“执行记录”。
- `dist\inject.bundle.js` 是实际注入的脚本，错误行号以它为准。
- 开 DevTools：`chrome://inspect/#devices` → **Configure…** → 新增 `localhost:<端口号>`（端口号见 `log.txt` 的 `port file says`；每次启动都不同）→ 找 `http://tauri.localhost/index.html#/panel` → inspect。
- 在 Console 可用 `window.__wt`：`state`（状态）、`atlas()`、`catalog()`、`probe()`、`names()`（名称探测）、`synth()`（立刻合成一次）、`setLang('en')`（切换面板语言）、`lang()`（目前语言）、`tr('key')`。

开发者工具（面板标题连点 5 次展开）：

| 按钮 | 做什么 |
|---|---|
| 请求统计 | 本工具与原生各打了哪些端点、非 0 响应码、最近的 80022、提示窗口出现时间、WebSocket 连接与中断、Pinia |
| 复制时间轴 | 汇出 JSON（事件、`wt_busy`、原生 WebSocket 每分钟计数、提示窗口时间、ack 样本；不含令牌；含时区） |
| 复制原生样式 | 把原生外框与滚动条的 CSS 与关键元素的 computed style 复制到剪贴板 |
| 重新加载／探测图片／探测名称 | 图鉴、图片对映、名称来源的诊断 |
| 手动开箱 | 立刻送一次开箱，不管冷却 |

`tools\` 底下的辅助程序（都在项目文件夹内执行，不经过 app）：

| 程序 | 做什么 |
|---|---|
| `LogSummary.bat` | 统计 app 自己的日志：失败的请求（端点＋响应码）、含 80022 的行、socket 事件与错误／中断、更新相关行 |
| `CheckUpdate.bat` | 已安装版本、遗留的 WebView2 设置、更新服务器宣告的版本、日志里的更新行 |
| `RestoreDefaults.bat` | 移除 `WuwaTappoAuto.bat` 写入的 WebView2 设置 |

## 9. 测试

`tests/smoke.py` 在 `tests/mock.html`（照真实 DOM 结构做的模拟页面）里加载组装后的脚本，用假的 `fetch`、假的 Tauri IPC 与假的时钟验证：

- 导览按钮：建立、选取状态、收起模式、离开还原、关闭钮复制
- 请求量：120 秒内各端点的次数上限（防止请求回圈回归）
- 名称：语系挑选（日文排前面也要选对繁中）、缓存作废
- 多语言：三种语言字典完整且占位符一致、切换语言、跟随 Tappo 的语言、英文侧栏找得到 AUTO、更新提示
- 标头：FRID 每次不同、格式跟随原生
- 观察器：统计合并、80022 事件、标头名称
- 界面：开关默认值与持久化、连点标题展开开发者工具、滚动区的墙与滑块位置
- 80022 事件：我方收到时记进 `wt_busy`；观察器记到提示窗口与 WebSocket 中断
- 字典探测

```
pip install playwright
playwright install chromium
python tests/smoke.py
```

注意：这不是真实 app 的测试，只能抓回归；真实行为（尤其是 Tauri IPC 的细节与 80022）要靠执行记录验证。

## 10. 常驻注入（`inject.ps1 -Watch`，1.2.27 起）

`WuwaTappoAuto.bat` 只是提权＋启动器（纯 ASCII）；菜单与所有中文界面在 `inject.ps1 -Action …`。选 1（安装）会：写入 WebView2 注册表项、建立 `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\WuwaTappoAuto.lnk`（目标是 `powershell.exe -WindowStyle Hidden -File inject.ps1 -Watch`）、立刻启动常驻程序。

常驻回圈（每 3 秒）：

1. 有 `watch.pause` 就略过。
2. `Get-Process WuwaTappo` 没有 → 重设状态（行程 id、端口、已注入表）。
3. 行程 id 变了 → 当成新启动，清掉已注入表与端口。
4. 没有端口 → 读 `DevToolsActivePort`（第一次才递回搜寻，之后记住文件路径只读那一个）；GET `/json` 失败（端口文件是上一次的残留）就当没有端口，下一轮再试。
5. `/json` 里网址含 `panel` 的窗口：没记录过 → `Build-Bundle` 后 `Inject`；记录过但超过 30 秒 → 用 `typeof window.__wt` 确认，不是 `object` 就重新注入。
6. 观察器：`tauri.localhost` 的其他页面（排除 update／about／oss-notice），同样用 target id 记录，每 120 秒以 `typeof window.__wtObs` 确认。
7. 任何失败都 10 秒后重试；错误消息相同不重复写入 `watch.log`。

设计取舍与陷阱：

- 注入本身（分段、`eval`、`already` 守卫）沿用一次性模式的 `Inject`，所以重复注入同一窗口是安全的；但**两个注入者同时对同一窗口送分段会互相穿插**，所以手动模式（选项 2）检测到常驻程序在跑就不自己注入。
- 不用 `Get-Process … .StartTime`（对较高权限的行程会拒绝存取），只用 `Id`。
- `$pid` 是唯读的自动变量，不可当变量名（用 `$pid2`、`$curPid`）。
- 单一实例用 `Local\WuwaTappoAutoWatch` 具名 Mutex；`Stop-Process` 杀掉常驻程序时 Mutex 由系统释放。
- 没办法在沙箱执行 PowerShell；只有静态检查（`tests/smoke.py` 第 8 节）。

## 11. 多语言（i18n，1.3.0 起）

支持**繁体中文（`zh-TW`）、简体中文（`zh-CN`）、English（`en`）**。三个地方各有一份字典：

| 位置 | 字典 | 说明 |
|---|---|---|
| AUTO 面板（JavaScript） | `src/05-i18n.js` 的 `STR['zh-TW' / 'zh-CN' / 'en']` | `tr('key', 参数…)` 取字符串，`{0}` `{1}` 是参数；`data-i18n` 属性让切换语言时整批更新 |
| 菜单与安装（PowerShell） | `inject.ps1` 的 `$I18N`（菜单区块里） | `T 'key' 参数…`；用 `[string]::Format`，所以文字里不能有 `{` `}`（参数以外） |
| `check-update.ps1`、`log-summary.ps1` | 文件里的 `Z '繁' '简' 'en'` | 每个字符串三种写法；语言读 `wuwatappo.lang` |
| 说明文档（`.md`） | 每份文档三个文件：`X.md`（繁）、`X.zh-CN.md`、`X.en.md` | 繁体是原稿；改了繁体要同步改另外两份 |

### 面板语言的决定顺序

1. 面板“语言”列手动选的（`CFG.lang`，存在 `localStorage.wt_cfg`）。
2. 选“自动”时：Tappo 根节点的 `locale-xx` class（`tw`→繁体、`zh`→简体、`en`→English）。
3. 安装时选的语言：`Build-Bundle` 在组装时于最前面加 `window.__wtLang0 = '…'`（读 `wuwatappo.lang`）。
4. 浏览器语言（`zh-TW/HK/MO/Hant`→繁体、其他 `zh`→简体）；其他一律 English。

`mount()` 每 2 秒调用 `refreshLang()`，所以 Tappo 切换语言时面板会跟随换；切换后 `applyI18n()` 更新静态文字、`render(true)` 重画动态文字。

### 规则与陷阱

- **不要把中文直接写在 UI 程序里**，一律走 `tr()`／`T`／`Z`。新增字符串要三种语言一起加（测试会检查 key 与 `{0}` 占位符一致、英文字典没有中文、简体字典没有繁体字、程序里用到的 key 都存在）。
- 历史记录只存**结构化数据**（位置 `left/right/synth`、类型、稀有度、`nm`），显示时才用目前语言算文字（`placeLabel()`、`typeLabel()`、`rarLabel()`、`itemOf()`），所以切换语言后旧记录也会跟随换。**执行记录**是字符串，产生当下是什么语言就是什么语言。
- 开发者工具的**输出内容**维持繁体中文（回报问题时好对照），不翻译。
- **侧栏检测不能依赖原生按钮上的文字**（Tappo 可能是任何语言）：`navBox()` 用 `.tab-bar` 与 `.tab-btn` 数量找侧栏，`setItemIn()` 用 `.tab-btn__icon--setting` 找“设置”按钮，`swapText()` 直接改 `.tab-btn__label`。只有找不到时才退回比对繁体／简体标签。
- 简体字典用词采大陆习惯（设置、数据、默认、卸载…），不是单纯的字型转换。
- 要新增第四种语言：在 `STR`、`$I18N`、`Z`、`mapLoc()`、`LANGS`、`LANG_NAME` 加入，并新增一组文档，测试会告诉你漏了哪个 key。

## 12. 发版与更新提示

用户端的提示逻辑在 `inject.ps1`（`Get-UpdateInfo`、`Set-PanelUpdate`）与面板的 `render()`（读 `window.__wtUpd`）。流程：

1. 常驻程序（`-Watch`）每 6 小时最多一次、菜单 6 随时，调用 `Get-UpdateInfo`：先读 `https://api.github.com/repos/AixLnyt/WuwaTappo-AutoPanel/releases/latest` 的 `tag_name`；没有 Release（404）就读 `main`（再试 `master`）分支 `src/00-config.js` 里的 `var V = '…'`。结果写进 `update.json`，12 小时内不重查；连不上网时也写入“已检查”，避免每次都等超时。
2. 版本比较用 `[version]`：只认 `数字.数字.数字`；`1.3.0-beta` 这种会被忽略（不提示）。
3. 有新版本时：菜单最上面显示黄色一行；常驻程序在注入面板、以及每 30 秒确认 AUTO 还在时，顺便执行 `window.__wtUpd = { v, url }`。面板在 `render()` 比较 `V`，较新才显示横幅；“稍后”把该版本记在 `localStorage.wt_upd_hide`，更新的版本出现时再显示。
4. 关闭：项目文件夹放空文件 `watch.noupdate`。

**怎么发版**（维护者）：

1. 改 `src/00-config.js` 的 `var V = '…'`、`CHANGELOG`（三种语言）、README 徽章的版本，跑 `python tests/smoke.py` 全过。
2. 推到 GitHub。**注意**：没有建立 Release 时，`main` 分支的版本号一更新，用户就会被提示——所以请在准备好让大家更新时才 push 这个变更。
3. 建议另外在 GitHub 建立 Release（tag 用 `v1.3.1` 这种格式，附上 zip）：用户的提示会优先看 Release，下载链接也会直接指到 Release 页面。
4. GitHub 匿名 API 每小时每个 IP 有 60 次的上限；本工具每 12 小时最多查一次，不会碰到。

### 自动化（GitHub Actions，1.3.1 起）

| Workflow | 触发 | 做什么 |
|---|---|---|
| `ci.yml` → `smoke` | 推到 `main`、Pull Request | Ubuntu：安装 Playwright 与 Chromium，组装 bundle 并 `node --check`，跑 `tests/smoke.py` |
| `ci.yml` → `parse` | 同上 | **Windows PowerShell 5.1**（`shell: powershell`）用 `Parser::ParseFile` 解析所有 `.ps1`。不用 Ubuntu 的 PowerShell 7：7 能解析的写法 5.1 不一定能 |
| `ci.yml` → `encoding` | 同上 | `.ps1` 必须有 UTF-8 BOM；`.bat` 必须纯 ASCII |
| `ci.yml` → `hygiene` | 同上 | 行尾空白 |
| `release.yml` | 推 `v*` 的 tag | 检查 tag 与 `src/00-config.js` 的版本一致（含 `-` 的 tag 视为预发行版而略过）、`git archive` 打包、产生 `SHA256SUMS.txt`、确认 zip 里的 `.bat`／`.ps1` 是 CRLF、建立 Release（自动产生说明） |

要点：

- **GitHub 用“被 tag 的那个 commit”里的 workflow**，所以 `release.yml` 必须已经在 tag 指向的 commit 上，不能先 tag 后补 workflow。第一次发布请先把 workflow 与这一版 commit 并确认 CI 全绿，再 tag。
- `.gitattributes` 让 `.bat`、`.ps1` 一律 CRLF，且 `git archive`（Release 的 zip）也会套用。新增这个文件之后，已经存在的文件要重新正规化一次：`git add --renormalize .`，再 commit。
- Release 不要手动建：手动建的不会有 `SHA256SUMS.txt`、也不会检查版本一致。要重发就删掉 tag 与 Release 再推一次（`git tag -d vX.Y.Z`、`git push origin :refs/tags/vX.Y.Z`）。
- 这些 workflow 只在沙箱验证过 YAML 与 shell 步驟，Windows 的 job 没有在真实 runner 跑过；第一次推送后看 Actions 标签页，失败的消息会用 `::error` 标在文件与行号上。
