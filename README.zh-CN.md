<p align="center">
  <img src="docs/assets/logo.png" width="220" alt="WuwaTappo AUTO">
</p>

<h1 align="center">WuwaTappo AUTO</h1>

<p align="center">
  《鸣潮》官方桌宠 Wuwa Tappo 的 AUTO 面板：自动开箱、自动合成、开箱记录、点数设置。外观与原生一致，只使用官方前端 API 与 WebView2 调试通道，不修改可执行文件、不读写内存。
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
  <a href="README.md">繁體中文</a> | <b>简体中文</b> | <a href="README.en.md">English</a>
</p>

<p align="center">
  <sub>非官方工具・API 为未公开界面・自动开箱与点数设置可能违反官方条款・风险自负</sub>
</p>

## 目录

- [功能](#功能)
- [快速开始](#快速开始)
- [语言与更新提示](#语言与更新提示)
- [项目结构](#项目结构)
- [运作原理](#运作原理)
- [文档](#文档)
- [疑难排解](#疑难排解)
- [已知限制](#已知限制)
- [与其他项目的差异](#与其他项目的差异)
- [开发与测试](#开发与测试)
- [授权](#授权)
- [免责](#免责)

## 功能

| 功能 | 说明 |
|---|---|
| AUTO 标签页 | 复制原生侧栏按钮，样式、选取状态、收起模式都与原生一致；面板贴合原生内容区，沿用原生背景、滚动条、字型与关闭钮 |
| 自动开箱 | 上、下两侧宝箱各自倒计时，冷却结束才送出请求，两次之间 15–22 秒（含随机抖动） |
| 自动合成 | 开关；开箱后自动把重复物品每 5 个合成 1 个（同阶合成；已收藏的与每种最后 1 件不会动） |
| 开箱记录 | 时间、位置、名称、编号、稀有度与缩略图，可复制。名称取自官方字典，涵盖**角色、表情、皮肤、配件**（如“洛瑟菈・得逞”“桃夭灼灼”“巨布偶”） |
| 点数设置 | 设置目标 `click_num`，只会往上 |
| 退避保护 | 遇到 `80022` 全面暂停，60 秒起指数退避并加随机抖动 |
| 多语言 | 说明文档、菜单、AUTO 面板都支持**繁体中文、简体中文、English**；面板默认跟随 Tappo 的语言，也可在面板最上方手动选 |
| 更新提示 | 在 GitHub 发布新版时，菜单与 AUTO 面板会提示“有新版本”（只读公开的版本号，可关闭） |
| 开发者工具 | 默认隐藏，连点面板标题 5 次展开：请求统计、复制原生样式、图鉴重新加载、探测图片／名称、手动开箱 |
| 辅助程序 | `tools\`：`LogSummary.bat`（统计 app 自己的日志）、`CheckUpdate.bat`（检查更新为什么没跳出）、`RestoreDefaults.bat`（还原 WebView2 设置） |

### 支持状态

✅ 已完成／支持　🚧 开发中／待验证　❌ 不支持／未完成

| 项目 | 状态 | 备注 |
|---|---|---|
| 自动开箱 | ✅ | 上、下两侧，冷却结束才送出请求 |
| 平阶合成（5 合 1） | ✅ | 已收藏的与每种最后 1 件不动 |
| 升阶合成（10 换 1） | 🚧 | 请求格式尚未验证，见[已知限制](#已知限制) |
| 目标点数 `click_num` | ✅ | 只会往上 |
| Wuwa Tappo Global 版（Windows 10／11 x64） | ✅ | 以 1.0.6 为基准 |
| 国服版 | ❌ | 目前只支持 Global 版 |
| macOS／Linux | ❌ | 需要 Windows 的 WebView2 |
| 在托盘菜单新增项目 | ❌ | 托盘由 app 的 Rust 端建立，注入脚本无法新增 |

技术文档里的 ✅／🔶／❓ 是**证据等级**（直接观察、推论、未验证），和这张表的功能状态是两套标记。

## 快速开始

需求：Windows 10 / 11 x64、Wuwa Tappo 已安装并登录、管理员权限（只有安装那一次需要）。

获取项目：到 [GitHub](https://github.com/AixLnyt/WuwaTappo-AutoPanel) 按 **Code → Download ZIP** 解压缩，或 `git clone https://github.com/AixLnyt/WuwaTappo-AutoPanel.git`。

把整个文件夹放在任意位置，双击 **`WuwaTappoAuto.bat`**（UAC 按“是”）。**第一次会先问你要用哪种语言**（繁体中文／简体中文／English），选一次就记住（存在 `wuwatappo.lang`），之后可在菜单 7 更改。接着出现菜单：

| 选项 | 做什么 |
|---|---|
| **1 安装（建议）** | **只要做一次**。写入 WebView2 调试设置、在“启动”文件夹放一个快捷方式、启动一个隐藏的常驻小程序。之后**你照常开 Tappo、打开面板，AUTO 标签页就会自己出现，不用再点任何东西**，Tappo 重开、面板重开都会自动重新注入。 |
| 2 手动执行一次 | 手动模式：现在就重启 Tappo 并注入一次（没有安装常驻程序时用） |
| 3 卸载 | 停止常驻程序、移除启动快捷方式；并问你要不要一并移除 WebView2 调试设置 |
| 4 状态 | 看有没有安装、常驻程序是否在跑、设置是否存在、语言、更新检查、最近的 `watch.log`（排错用） |
| 5 找 Tappo | 列出检测到的 `WuwaTappo.exe` 位置，不动 app |
| 6 检查更新 | 立刻查有没有新版本；有的话可直接开启下载页面 |
| 7 语言 | 更改菜单的语言（繁体中文／简体中文／English） |

**第一次安装**：按 1，最后问“要现在重启 Tappo 吗”按 Y——调试端口只在 Tappo **启动时**才会开，所以装完要重开一次 Tappo。之后就完全不用管了。

**暂停**（例如做对照实验）：在项目文件夹放一个空文件 `watch.pause`，常驻程序就不会注入；删掉就恢复。要完全停用请用选项 3。想只注入面板、不要观察器：放一个空文件 `watch.noobserver`。

也可以直接用参数执行：`WuwaTappoAuto.bat install | uninstall | status | find | run`（PowerShell 要写成 `.\WuwaTappoAuto.bat status`，PowerShell 不会直接执行目前文件夹的文件）。

**不需要改任何路径**：`WuwaTappoAuto.bat` 会自己找 `WuwaTappo.exe`——装在别的文件夹、别的驱动器（D:、E:…）、免安装复制的都可以（依序查：正在执行的程序、卸载信息、注册表值、快捷方式、每个固定驱动器上常见的文件夹）。找到后会记在项目根目录的 `wuwatappo.path`，之后直接用。只有真的找不到时，窗口才会请你把 `WuwaTappo.exe` 拖进去。

注意：可执行文件文件名必须是 `WuwaTappo.exe`；请用有系统管理员权限的同一个账号执行（UAC 若要你输入另一个管理员账号，`%LOCALAPPDATA%` 与“启动”文件夹会变成那个账号的）。

**更新**时（菜单或面板提示有新版本时）请把**整个文件夹一起覆盖**（`inject.ps1`、`observer.js`、`WuwaTappoAuto.bat`、`src\` 都要）。常驻程序每次注入时才会重新读取 `src\`，覆盖后重开 Tappo 就会用新版；若常驻程序本身（`inject.ps1`）有更新，请在菜单按 1 重新安装一次。

## 语言与更新提示

### 语言

三处界面都支持 **繁体中文、简体中文、English**：

| 位置 | 怎么选 |
|---|---|
| 说明文档（所有 `.md`） | 文件最上面的语言链接。每份文档都有三个版本：默认文件名是繁体中文，`.zh-CN.md` 是简体中文，`.en.md` 是英文（例如 `README.zh-CN.md`、`README.zh-CN.md`、`README.en.md`） |
| 菜单（`WuwaTappoAuto.bat`） | 第一次执行时选，存在 `wuwatappo.lang`；菜单 7 可再改 |
| AUTO 面板（在 Tappo 里） | 面板最上方的“语言”列：**自动**／繁体中文／简体中文／English。默认“自动”＝跟随 Tappo 自己的语言（繁中→繁体、简中→简体、英文→English）；Tappo 用其他语言（日文、韩文…）时，改用你安装时选的语言 |

注意：

- 开发者工具的**输出内容**（请求统计、名称探测…）固定是繁体中文，方便回报问题时对照；按钮文字有翻译。
- 开箱记录里的**物品名称**来自 Tappo 官方字典，跟随 **Tappo 的语言**，不是面板的语言。
- 不论 Tappo 用什么语言，AUTO 标签页都找得到位置：程序靠 class（`.tab-btn__icon--setting`）找侧栏的“设置”按钮，不看按钮上的文字。
- 已经写进“执行记录”的消息不会跟随翻译（它们是当时产生的文字）；新的消息会用新的语言。

### 更新提示

在 GitHub 发布新版时，用户会看到提示：

- **菜单**最上面出现黄色一行“有新版本 x.y.z 可下载”；选 **6 检查更新** 可直接开启下载页面。
- **AUTO 面板**最上方出现“有新版本 x.y.z（目前 a.b.c）”横幅：按“复制下载链接”贴到浏览器；按“稍后”隐藏（出现更新的版本时会再提示）。
- 检查的方式：常驻程序（菜单 1 安装）每 6 小时最多一次、菜单 6 随时，向 GitHub 读取最新版本号——先看 Releases 的最新版，没有 Release 就读 `main` 分支上 `src/00-config.js` 的版本号；结果 12 小时内用缓存（`update.json`）。
- **隐私**：只连到 `api.github.com`、`raw.githubusercontent.com` 读取公开的版本号，不传送任何数据。不想要就在项目文件夹放一个空文件 `watch.noupdate`（删掉就恢复）。
- 提示只是提醒，不会自动下载或更新；更新请依上面的说明整个文件夹覆盖。
- 维护者怎么发版、提示怎么触发，见 [docs/DEVELOPMENT.zh-CN.md §12](docs/DEVELOPMENT.zh-CN.md#12-发版与更新提示)。

## 项目结构

```
wuwatappoauto/
├── WuwaTappoAuto.bat     只负责提权与调用 inject.ps1（必须是纯 ASCII，所以不放中文）
├── inject.ps1            中文菜单与安装／卸载／状态／找 app（`-Action`）；把 src\ 组装成单一脚本，经 CDP 注入面板，再把 observer.js 注入其他窗口；`-Watch` 是常驻模式：Tappo 一启动就自动注入
├── observer.js           只观察的小脚本：统计桌宠主窗口等的原生请求，结果写进 localStorage
├── src/
│   ├── 00-config.js      版本、常量、稀有度与型别正规化
│   ├── 05-i18n.js        多语言：三种语言的字典、tr()、语言判断
│   ├── 10-api.js         令牌拦截、请求标头、api()、请求统计
│   ├── 20-state.js       执行状态、记录、共用小工具
│   ├── 30-catalog.js     物品名称格式、图片目录对映、缩略图加载
│   ├── 40-atlas.js       图鉴加载与缓存
│   ├── 45-names.js       角色名称、表情对照、名称探测
│   ├── 47-styledump.js   复制原生样式（诊断用）
│   ├── 50-chest.js       同步、开箱、合成（所有会打 API 的逻辑）
│   ├── 60-actions.js     按钮动作表与事件派送
│   ├── 70-style.js       样式注入
│   ├── 80-nav.js         侧栏 AUTO 按钮、复制原生关闭钮
│   ├── 85-position.js    面板位置、原生背景、开关
│   ├── 90-render.js      画面更新
│   ├── 92-build.js       建立面板 DOM
│   ├── 99-boot.js        挂载、计时器、启动
│   └── style.css         面板样式
├── docs/
│   ├── assets/logo.png   README 用的图标
│   ├── （每份 .md 都有 .zh-CN.md 简体中文版与 .en.md 英文版）
│   ├── INTERNALS.zh-CN.md      前端逆向笔记（窗口、DOM、数据结构、名称来源）
│   ├── API.zh-CN.md            API、标头、响应码、游戏机制、Tauri IPC 权限
│   ├── RELATED.zh-CN.md        其他项目整理（端点、写法、80022 线索）
│   └── DEVELOPMENT.zh-CN.md    组装流程、模组职责、陷阱、调试、测试
├── tools/
│   ├── LogSummary.bat    统计 app 自己的日志（哪个请求收到 80022、socket ack 响应码与间隔、中断、更新相关行）
│   ├── CheckUpdate.bat   检查更新为什么没跳出（已安装版本、服务器宣告版本、遗留的 WebView2 设置）
│   └── RestoreDefaults.bat  移除 WuwaTappoAuto.bat 写入的 WebView2 设置（需系统管理员）
├── tests/                模拟 DOM 与烟雾测试
├── CHANGELOG.zh-CN.md          版本记录
├── README.zh-CN.md / README.en.md   简体中文、English 版 README
├── LICENSE               MIT 授权
├── .gitattributes        换行字元规则（.bat、.ps1 一律 CRLF）
├── .github/workflows/    GitHub Actions：ci.yml（测试）、release.yml（推 tag 自动发布）
├── dist/                 组装结果 inject.bundle.js（自动产生，不纳入版控）
└── log.txt               执行记录（自动产生，不纳入版控）；另外还会自动产生 wuwatappo.path（记住 Tappo 位置）、wuwatappo.lang（菜单语言）、update.json（更新检查缓存）、watch.log（常驻程序记录）
```

`src\*.js` 会依**文件名排序**后接在同一个函数范围内，所以模组之间可以直接互相调用，不需要 import。

## 运作原理

1. **开启调试端口**：在 HKLM 写入 WebView2 策略注册表项，让 app 的 WebView2 开启 `--remote-debugging-port=0`；实际端口号从 `DevToolsActivePort` 读取。
2. **获取令牌**：`kuro_infoToken` 是 HttpOnly，改拦截 app 自己送出请求的 `Authorization` 标头。
3. **注入**：把 `src\` 组装成单一脚本，切成 1200 字元片段经 CDP `Runtime.evaluate` 送进面板窗口并 `eval`。
4. **复制原生元件，而不是重画**：侧栏按钮、背景、关闭钮都是复制原生节点，所以样式、动画与收起模式自动一致。
5. **观察其他窗口**：app 有多个窗口，原生请求大多从桌宠主窗口发出；`observer.js` 注入那里只做统计，供“请求统计”使用。

完整说明见 [docs/DEVELOPMENT.zh-CN.md](docs/DEVELOPMENT.zh-CN.md)。

## 文档

| 文档 | 内容 |
|---|---|
| [docs/INTERNALS.zh-CN.md](docs/INTERNALS.zh-CN.md) | 技术栈、窗口与路由、面板与桌宠的 DOM 结构、图鉴与图片目录的数据结构、`asset_name` 命名规则、语系常量 `id$N` 对照、名称来源与尚未解决的线索 |
| [docs/API.zh-CN.md](docs/API.zh-CN.md) | 主机、请求标头（含 `X-BLM-FRID`）、各端点与 body、响应码、`80022` 的已知与未知、游戏机制、稀有度、请求节奏、Tauri IPC 权限实测 |
| [docs/DEVELOPMENT.zh-CN.md](docs/DEVELOPMENT.zh-CN.md) | 注入流程与已排除的坑、组装方式、模组职责、`localStorage` 键、UI 整合原则、观察器、常见陷阱、调试、测试 |
| [docs/RELATED.zh-CN.md](docs/RELATED.zh-CN.md) | 其他项目整理：`total_click_consume`、`click_num` 的正确语意、标头、合成的 5／10 件规则、前端状态同步 |
| [CHANGELOG.zh-CN.md](CHANGELOG.zh-CN.md) | 完整版本记录（1.0.0 起） |

文档里的结论都标示证据等级：✅ 直接观察、🔶 推论、❓ 未验证。

## 面板功能说明

AUTO 面板由上到下是：（有新版本时的横幅）、语言、状态、自动功能、点数、记录。每个功能都是“标题＋一行说明”，开关在右边；开关设置会记住，重开 app 后保留。

| 区块 | 项目 | 做什么 |
|---|---|---|
| 语言 | 自动／繁体中文／简体中文／English | 面板的显示语言；亮起来的是目前选的。默认“自动” |
| 更新提示 | 有新版本 x.y.z | 只在 GitHub 有新版本时出现；“复制下载链接”“稍后” |
| 状态 | 总点击数 | 服务器记录的累计点数 |
| | 可用点数 | 总点击数 − 已消耗点数；每开一次宝箱消耗 1000 |
| | 上方宝箱／下方宝箱 | 距离可以开箱的秒数；到了显示“可开” |
| 自动功能 | **自动开箱**（开关） | 开启时，宝箱冷却结束就自动开上方、下方宝箱。关闭时完全不会自动送出开箱请求 |
| | **自动合成**（开关） | 开启时，每次开箱后约 15 秒（以及刚打开开关时）把背包里的重复物品每 5 个合成 1 个。已收藏的、每种最后 1 件不会动。默认关闭 |
| 点数 | **目标点数**（输入框＋套用／最大） | 设置要把总点数提高到多少。数值只能往上（服务器不接受更低的）。套用后会“已排定”，在**下次开箱时**一并送出；显示在标题下方的小字 |
| 记录 | 开箱记录（复制／清空） | 每次开箱与合成的时间、位置、名称、编号、稀有度与缩略图 |
| | 执行记录（默认收合） | 程序的动作与错误。回报问题时请把这里的内容贴出来 |

已移除的项目：**自动同步**。它原本是“每 60 秒向服务器要一次最新点数与冷却时间”，现在固定执行（关掉只会让倒计时越来越不准），所以不再是选项。

### 开发者工具

连点面板标题“WT AUTO …”**5 次（3 秒内）** 展开，再连点 5 次收起。给开发与回报问题用，一般使用不需要：

| 按钮 | 做什么 |
|---|---|
| 请求统计 | 本工具与原生各打了哪些端点、非 0 响应码、最近的 80022、提示窗口出现的时间、WebSocket 连接与中断、Pinia |
| 复制时间轴 | 把我们的开箱事件（送出的点数比服务器多多少、响应码）、收到的 80022、原生 WebSocket 每分钟的计数、提示窗口时间汇出成 JSON 并复制（不含令牌）；回报 80022 时请贴出 |
| 复制原生样式 | 把原生外框与滚动条的 CSS 复制到剪贴板，界面和原生有落差时贴给开发者 |
| 重新加载／探测图片／探测名称 | 图鉴与图片、名称的诊断 |
| 手动开箱（上方／下方） | 立刻送一次开箱，不管冷却 |

## 还原与卸载

要停用就在菜单按 **3 卸载**（停止常驻程序、移除启动快捷方式，并可一并移除下面这个设置）。

`WuwaTappoAuto.bat` 会在系统注册表写入 WebView2 的调试设置（HKLM／HKCU 的 `…\Edge\WebView2\AdditionalBrowserArguments`，值名称 `WuwaTappo.exe`），而且**一直留着**：之后不管有没有执行这个项目，app 每次启动都会开着调试端口。不想要时在菜单按 3（会问要不要移除这个设置），或执行 `tools\RestoreDefaults.bat`（需要系统管理员）移除，再从系统托盘完全退出 app 后正常开启。要再用 AUTO 面板时在菜单按 1 即可。

**安装后的代价**：常驻程序是一个隐藏的 PowerShell（约几十 MB 内存，每 3 秒检查一次 Tappo 有没有在跑，CPU 几乎为零）；调试端口在 Tappo 执行期间一直开着（只接受本机连接，但本机的其他程序理论上也能连上）。

## 疑难排解

| 症状 | 原因 | 解法 |
|---|---|---|
| 端口一直不开 | 注册表项没写成功或被覆写 | `reg query` 确认能看到 `WuwaTappo.exe` 值 |
| 装好了但 AUTO 没出现 | 调试端口只在 Tappo 启动时开；或常驻程序没在跑 | 先在菜单按 **4 状态**：“常驻程序”要是“执行中”、“调试设置”要有值；没有就重做 1；然后完全结束 Tappo（系统托盘）再开一次；看 `watch.log` 最后几行 |
| `NO DEVTOOLS PORT FILE` | app 在写注册表项前就已启动 | 关闭 app 后重跑 |
| “找不到 WuwaTappo.exe” | app 装在检测不到的位置 | 在菜单按 **5 找 Tappo**（或执行 `WuwaTappoAuto.bat find`；PowerShell 要加 `.\`）看检测结果；依提示把 exe 拖进窗口，或手动建立 `wuwatappo.path`（第一行写完整路径） |
| `MISSING src\...` | 只更新了部分文件 | 整个文件夹一起覆盖 |
| `window.__wt` 是 undefined | 脚本语法错误 | 看 `log.txt` 的 `eval resp` 有无 `exceptionDetails`，再对照 `dist\inject.bundle.js` |
| 面板点不动 | 元素落在拖动区 | 确认 `no-drag` 与 `data-wt-act` 都在 |
| token 显示未获取 | HttpOnly 且尚无请求 | 切换图鉴页让 app 自己发一次请求 |
| 频繁出现 `80022` | 不确定。app 日志显示它是 socket 心跳 `cr` 的 ack 响应码（约每 30 秒一次），不只是 HTTP 错误；也可能是请求过密或标头异常 | 先执行 `tools\LogSummary.bat`（看响应码、间隔与时间规律；**日志时间是 UTC**）；再展开开发者工具（连点标题 5 次）按“请求统计”贴出“ack 样式”那几行，再按“复制时间轴”贴出 JSON（1.3.1 起）。细节见 [API.zh-CN.md](docs/API.zh-CN.md#80022网络繁忙) |
| 请求统计显示“观察器未运行” | 没有用新版 bat 重跑，或窗口尚未就绪 | 重跑 bat，并确认 `log.txt` 有“observer -> … observer ok” |
| 名称显示成日文／简体 | 物品名称跟随 **Tappo 的语言**，不是面板的语言；或旧版语系挑错 | 在 Tappo 的设置里换语言；版本要 ≥ 1.2.18（旧的 `wt_roles` 缓存会自动作废） |
| 面板语言不对 | “自动”会跟随 Tappo 的语言 | 在面板最上方“语言”列手动选一个 |
| 菜单语言想改、或第一次选错了 | 语言存在 `wuwatappo.lang` | 菜单按 **7 语言**，或删掉 `wuwatappo.lang` 后重开 |
| 想关掉更新提示 | — | 在项目文件夹放一个空文件 `watch.noupdate` |
| 没有出现“有新版本” | 还没检查（每 6 小时一次）、连不上 GitHub、或版本号没变 | 菜单按 **6 检查更新** 立即检查；菜单 4 状态可看目前的检查结果 |
| 开箱记录没有名称 | 配件与皮肤专属名称的来源尚未找到 | 见下方“已知限制” |
| 官方出了新版却没跳出更新窗口 | 曾发生一次（1.0.4 → 1.0.5），原因未确认；之后 app 已更新到 1.0.6，服务器宣告版本与已安装版本一致，日志显示 `up_to_date` | 再发生时执行 `tools\CheckUpdate.bat`；必要时 `tools\RestoreDefaults.bat` 还原设置后正常开 app |
| 送出 90000 却变 9e17 | `click_num` 只能往上 | 正常行为 |

## 已知限制

- **物品名称**：图鉴 API 没有名称，名称来自官方的“字典文件”（每个语系一个 JSON，见 [INTERNALS.zh-CN.md §6.3](docs/INTERNALS.zh-CN.md#63-字典文件名称的真正来源)）。加载失败时只会显示角色名称。
- **升阶合成**：目前只做平阶（5 个一组，稀有度不变）。升阶（10 个换更高稀有度）的 body 格式未验证：在 app 的“合成”页手动做一次，执行记录会出现“侧录 POST …/assets/synthesis …”。
- **桌宠上的宝箱按钮**：用 API 开箱后，桌宠本体的宝箱按钮状态不会即时刷新（app 自己的状态没被通知），仅是视觉问题。
- **托盘菜单**：app 原有的右下角托盘菜单由 Rust 端建立，注入脚本无法新增项目；曾实作另建独立图标，但多余且有缺陷，已移除（权限实测结果见 [API.zh-CN.md §7](docs/API.zh-CN.md#7-tauri-ipc-权限面板窗口历史实测)）。
- **80022**：成因未确认。app 日志显示它（与 `80020`、`80013`）是 socket 事件 `cr` 的 ack 响应码，`cr` 约每 30 秒送一次；进入异常状态后每 30 分钟固定出现 3 次 `80020`，其余都是 `80022`。是否与本工具有关还没有对照实验，见 [API.zh-CN.md](docs/API.zh-CN.md#80022网络繁忙)。

## 与其他项目的差异

| 项目 | 开箱方式 | 点数 | 合成 |
|---|---|---|---|
| AutoTappo | 原生窗口点击 | 模拟按键 | 无 |
| WuwaTappoPlus | CDP 注入后点按钮 | 模拟按键 | 无 |
| WuwaTappo-Auto-Claim | 直接发 API | 模拟按键 | 无 |
| **本项目** | 直接发 API | 直接设置 `click_num` | 有 |

## 开发与测试

```
pip install playwright
playwright install chromium
python tests/smoke.py
```

测试在模拟 DOM 与假 API 下验证导览、开关与设置持久化、滚动区的墙、请求量、名称、标头、观察器、80022 事件记录、三种语言（字典完整、切换、跟随 Tappo、英文侧栏）与更新提示，另有文件卫生与字典的静态检查，不是真实 app 的测试。每次推送到 `main`，GitHub Actions 会跑测试（Ubuntu 跑烟雾测试，Windows 用 Windows PowerShell 5.1 解析所有 `.ps1`）。细节见 [docs/DEVELOPMENT.zh-CN.md](docs/DEVELOPMENT.zh-CN.md#9-测试)。

## 授权

本项目以 **MIT 授权**释出（见 [LICENSE](LICENSE)），版权所有人为 AixLnyt。MIT 只涵盖本项目自己的程序与文档；游戏、图鉴、角色与素材的版权属库洛游戏，与这份授权无关。

## 免责

非官方工具，仅供个人使用。游戏程序、图鉴与素材版权属库洛游戏（Kuro Games）所有。API 为未公开界面，官方更新后可能失效。
