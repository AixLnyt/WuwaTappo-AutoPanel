<p align="center">
  <img src="docs/assets/logo.png" width="220" alt="WuwaTappo AUTO">
</p>

<h1 align="center">WuwaTappo AUTO</h1>

<p align="center">
  An AUTO tab for the official <b>Wuwa Tappo</b> desktop pet (Wuthering Waves, Global): auto chest opening, auto synthesis, an open log and a click-count target. It looks like the native panel and only uses the official front-end API plus the WebView2 debugging channel &mdash; no binary patching, no memory access.
</p>

<p align="center">
  《鳴潮》官方桌寵 Wuwa Tappo 的 AUTO 面板（Global 版）。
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
  <a href="README.md">繁體中文</a> | <a href="README.zh-CN.md">简体中文</a> | <b>English</b>
</p>

<p align="center">
  <sub>Unofficial &middot; undocumented API &middot; auto-opening and click-count editing may violate the official terms &middot; use at your own risk</sub>
</p>

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Language and update notice](#language-and-update-notice)
- [Project layout](#project-layout)
- [How it works](#how-it-works)
- [Documentation](#documentation)
- [The AUTO panel](#the-auto-panel)
- [Restore and uninstall](#restore-and-uninstall)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)
- [Comparison with other projects](#comparison-with-other-projects)
- [Development and tests](#development-and-tests)
- [License](#license)
- [Disclaimer](#disclaimer)

## Features

| Feature | Description |
|---|---|
| AUTO tab | Clones the native sidebar button, so style, selected state and the collapsed mode match the native ones. The panel sits on the native content area and reuses the native background, scrollbar, font and close button. |
| Auto open | The upper and lower chests count down separately; a request is sent only after the cooldown ends, with 15&ndash;22 s (plus jitter) between two requests. |
| Auto synthesis | A switch. After opening, duplicates are merged 5 into 1 (same-tier synthesis; favourites and the last copy of each item are never touched). |
| Open log | Time, side, name, id, rarity and thumbnail, copyable. Names come from the official dictionary and cover **characters, emotes, skins and accessories**. |
| Click-count target | Sets a target `click_num`; it can only go up. |
| Back-off | On `80022` everything pauses, starting at 60 s with exponential back-off and jitter. |
| Languages | The documents, the menu and the AUTO panel support **Traditional Chinese, Simplified Chinese and English**; the panel follows the language of Tappo by default and can also be set by hand at the top of the panel. |
| Update notice | When a new version is published on GitHub, the menu and the AUTO panel say "new version available" (it only reads the public version number and can be turned off). |
| Developer tools | Hidden by default; click the panel title 5 times: request statistics, native-style dump, atlas reload, image/name probes, manual open. |
| Helpers | `tools\`: `LogSummary.bat` (statistics of the app's own log), `CheckUpdate.bat` (why no update prompt), `RestoreDefaults.bat` (undo the WebView2 setting). |

### Support status

✅ done / supported　🚧 in progress / to be verified　❌ not supported / not done

| Item | Status | Notes |
|---|---|---|
| Auto open | ✅ | Upper and lower chests; a request is sent only after the cooldown ends |
| Same-tier synthesis (5 into 1) | ✅ | Favourites and the last copy of each item are never touched |
| Higher-tier synthesis (10 into 1) | 🚧 | The request format is not verified yet, see [Known limitations](#known-limitations) |
| Click-count target `click_num` | ✅ | Can only go up |
| Wuwa Tappo Global (Windows 10 / 11 x64) | ✅ | Based on 1.0.6 |
| CN server version | ❌ | Only the Global version is supported for now |
| macOS / Linux | ❌ | Needs WebView2 on Windows |
| Adding items to the tray menu | ❌ | The tray is built by the app's Rust side; an injected script cannot add items |

In the technical docs, ✅ / 🔶 / ❓ are **evidence levels** (observed, inferred, unverified); they are a separate set of marks from the feature status in this table.

## Quick start

Requirements: Windows 10 / 11 x64, Wuwa Tappo installed and signed in, administrator rights (only for the one-time install).

Get the project: on [GitHub](https://github.com/AixLnyt/WuwaTappo-AutoPanel) choose **Code → Download ZIP** and extract it, or `git clone https://github.com/AixLnyt/WuwaTappo-AutoPanel.git`.

Put the whole folder anywhere and double-click **`WuwaTappoAuto.bat`** (answer *Yes* to UAC). **The first run asks which language you want** (繁體中文 / 简体中文 / English); it is remembered in `wuwatappo.lang` and can be changed later with menu option 7. Then the menu appears:

| Option | What it does |
|---|---|
| **1 Install (recommended)** | **Do it once.** Writes the WebView2 debug-port setting, puts a shortcut in the Startup folder and starts a hidden resident helper. From then on **you just open Tappo and its panel as usual and the AUTO tab appears by itself** &mdash; restarting Tappo or reopening the panel is handled automatically. |
| 2 Run once | Manual mode: restart Tappo now and inject once (for when the helper is not installed) |
| 3 Uninstall | Stops the helper, removes the startup shortcut, and asks whether to remove the WebView2 setting too |
| 4 Status | Installed? Helper running? Setting present? Language, update check, last lines of `watch.log` (for troubleshooting) |
| 5 Find Tappo | Shows where `WuwaTappo.exe` was found; does not touch the app |
| 6 Check for updates | Checks right now whether a new version exists; if so you can open the download page |
| 7 Language | Changes the language of the menu (繁體中文 / 简体中文 / English) |

**First install:** press 1 and answer Y to "Restart Wuwa Tappo now" &mdash; the debug port is only opened when Tappo **starts**, so it has to be restarted once. After that, forget about it.

**Pause** (e.g. for a control experiment): create an empty file `watch.pause` in the project folder and nothing is injected; delete it to resume. To stop for good use option 3. To inject the panel without the observer, create an empty `watch.noobserver`.

You can also pass an argument: `WuwaTappoAuto.bat install | uninstall | status | find | run` (in PowerShell write `.\WuwaTappoAuto.bat status`; PowerShell does not run files from the current folder without `.\`).

**You do not need to edit any path.** `WuwaTappoAuto.bat` finds `WuwaTappo.exe` by itself &mdash; installed to another folder, another drive (D:, E:, ...) or copied as a portable folder. Search order: running process, uninstall info, registry values, shortcuts, then common folders on every fixed drive. The result is remembered in `wuwatappo.path` in the project folder. Only if it really cannot be found does the window ask you to drag `WuwaTappo.exe` into it.

Note: the executable must be named `WuwaTappo.exe`; run it from an account **that has administrator rights itself** (if UAC asks for another admin account's password, `%LOCALAPPDATA%` and the Startup folder become that account's).

**To update** (when the menu or the panel says a new version exists), overwrite the **whole folder** (`inject.ps1`, `observer.js`, `WuwaTappoAuto.bat` and `src\` all belong together). The helper re-reads `src\` every time it injects, so restarting Tappo is enough; if `inject.ps1` itself changed, press 1 again to reinstall.

## Language and update notice

### Language

All three user-facing places support **Traditional Chinese, Simplified Chinese and English**:

| Where | How to choose |
|---|---|
| Documents (every `.md`) | The language links at the top of each file. Every document has three versions: the default file name is Traditional Chinese, `.zh-CN.md` is Simplified Chinese and `.en.md` is English (for example `README.md`, `README.zh-CN.md`, `README.en.md`) |
| Menu (`WuwaTappoAuto.bat`) | Chosen on the first run and stored in `wuwatappo.lang`; menu option 7 changes it |
| AUTO panel (inside Tappo) | The "Language" row at the top of the panel: **Auto** / 繁體中文 / 简体中文 / English. "Auto" (the default) follows the language of Tappo itself (Traditional Chinese → Traditional, Simplified Chinese → Simplified, English → English); if Tappo uses another language (Japanese, Korean, ...), the language you chose at install time is used |

Notes:

- The **output** of the developer tools (request statistics, name probes, ...) is always in Traditional Chinese so that reports are easy to compare; the button labels are translated.
- The **item names** in the open log come from Tappo's official dictionary and follow the **language of Tappo**, not the language of the panel.
- The AUTO tab is found no matter which language Tappo uses: the code locates the sidebar's Settings button by its class (`.tab-btn__icon--setting`), not by the text on the button.
- Messages already written to the "Run log" are not translated afterwards (they are text produced at that moment); new messages use the new language.

### Update notice

When a new version is published on GitHub, users see a notice:

- The **menu** shows a yellow line "new version x.y.z available" at the top; option **6 Check for updates** can open the download page directly.
- The **AUTO panel** shows a banner "New version x.y.z is available (you have a.b.c)" at the top: press "Copy download link" and paste it into the browser; press "Later" to hide it (it shows again when an even newer version appears).
- How it checks: the resident helper (menu option 1) at most every 6 hours, and menu option 6 at any time, read the latest version number from GitHub &mdash; first the latest Release; if there is no Release, the version number in `src/00-config.js` on the `main` branch. The result is cached for 12 hours (`update.json`).
- **Privacy:** it only contacts `api.github.com` and `raw.githubusercontent.com` to read the public version number and sends no data. To turn it off, create an empty file `watch.noupdate` in the project folder (delete it to turn it back on).
- The notice is only a reminder; nothing is downloaded or updated automatically. To update, overwrite the whole folder as described above.
- For maintainers: how to publish a release and when the notice appears is described in [docs/DEVELOPMENT.en.md §12](docs/DEVELOPMENT.en.md#12-releases-and-update-notices).

## Project layout

```
wuwatappoauto/
├── WuwaTappoAuto.bat     only elevates and calls inject.ps1 (must stay ASCII-only, so no Chinese in it)
├── inject.ps1            the menu and install / uninstall / status / find (`-Action`); assembles src\ and injects it into the panel over CDP, observer.js elsewhere; `-Watch` = resident mode: injects as soon as Tappo starts
├── observer.js           observe-only script: counts native requests of the pet's main window etc., writes to localStorage
├── src/
│   ├── 00-config.js      version, constants, rarity and type normalisation
│   ├── 05-i18n.js        languages: the three dictionaries, tr(), language detection
│   ├── 10-api.js         token interception, request headers, api(), request statistics
│   ├── 20-state.js       run state, logs, small shared helpers
│   ├── 30-catalog.js     item name formatting, image catalog mapping, thumbnail loading
│   ├── 40-atlas.js       atlas loading and cache
│   ├── 45-names.js       character names, emote mapping, name probe
│   ├── 47-styledump.js   native style dump (diagnostics)
│   ├── 50-chest.js       sync, open, synthesis (all the logic that calls the API)
│   ├── 60-actions.js     button action table and event dispatch
│   ├── 70-style.js       style injection
│   ├── 80-nav.js         sidebar AUTO button, cloned native close button
│   ├── 85-position.js    panel position, native background, switches
│   ├── 90-render.js      screen updates
│   ├── 92-build.js       builds the panel DOM
│   ├── 99-boot.js        mounting, timers, start-up
│   └── style.css         panel styles
├── docs/
│   ├── assets/logo.png   the icon used by the README
│   ├── (every .md has a .zh-CN.md Simplified Chinese version and a .en.md English version)
│   ├── INTERNALS.md      front-end reverse-engineering notes (windows, DOM, data, name sources)
│   ├── API.md            API, headers, response codes, game mechanics, Tauri IPC permissions
│   ├── RELATED.md        notes on other projects (endpoints, techniques, 80022 clues)
│   └── DEVELOPMENT.md    assembly, module duties, pitfalls, debugging, tests
├── tools/
│   ├── LogSummary.bat    statistics of the app's own log (which request got 80022, socket ack codes and gaps, disconnects, update lines)
│   ├── CheckUpdate.bat   why no update prompt appeared (installed version, announced version, leftover WebView2 setting)
│   └── RestoreDefaults.bat  removes the WebView2 setting written by WuwaTappoAuto.bat (administrator)
├── tests/                mock DOM and smoke tests
├── CHANGELOG.md          version history
├── README.zh-CN.md / README.en.md   Simplified Chinese and English READMEs
├── LICENSE               MIT license
├── .gitattributes        line-ending rules (.bat and .ps1 always CRLF)
├── .github/workflows/    GitHub Actions: ci.yml (tests), release.yml (pushing a tag publishes a release)
├── dist/                 assembled inject.bundle.js (generated, not versioned)
└── log.txt               run log (generated, not versioned); also generated: wuwatappo.path (remembers where Tappo is), wuwatappo.lang (menu language), update.json (update-check cache), watch.log (resident helper log)
```

The modules in `src\*.js` are concatenated **in file-name order** into one function scope, so they call each other directly without imports.

## How it works

1. **Open a debugging port.** An HKLM WebView2 policy makes the app's WebView2 start with `--remote-debugging-port=0`; the real port is read from `DevToolsActivePort`.
2. **Get the token.** `kuro_infoToken` is HttpOnly, so the `Authorization` header of the app's own requests is intercepted instead.
3. **Inject.** `src\` is assembled into one script, cut into 1200-character chunks and sent to the panel window with CDP `Runtime.evaluate`, then `eval`'d.
4. **Clone native parts instead of redrawing them.** Sidebar button, background and close button are copies of native nodes, so style, animation and collapsed mode stay in sync.
5. **Observe other windows.** Most native requests come from the pet's main window; `observer.js` is injected there for statistics only, feeding the "Request stats" tool.

See [docs/DEVELOPMENT.en.md](docs/DEVELOPMENT.en.md) for the full story.

## Documentation

| Document | Content |
|---|---|
| [docs/INTERNALS.en.md](docs/INTERNALS.en.md) | Tech stack, windows and routes, DOM of the panel and the pet, data structures of the atlas and the image catalog, `asset_name` naming rules, locale constants `id$N`, where names come from, open leads |
| [docs/API.en.md](docs/API.en.md) | Hosts, request headers (incl. `X-BLM-FRID`), endpoints and bodies, response codes, what is known and unknown about `80022`, game mechanics, rarity, request pacing, measured Tauri IPC permissions |
| [docs/DEVELOPMENT.en.md](docs/DEVELOPMENT.en.md) | Injection flow and dead ends, assembly, module duties, `localStorage` keys, UI integration rules, the observer, common pitfalls, debugging, tests, resident mode, languages, releases |
| [docs/RELATED.en.md](docs/RELATED.en.md) | Notes on other projects: `total_click_consume`, the exact meaning of `click_num`, headers, the 5 / 10 item synthesis rule, front-end state sync |
| [CHANGELOG.en.md](CHANGELOG.en.md) | Full version history (from 1.0.0) |

Every conclusion in the documents carries an evidence level: ✅ observed directly, 🔶 inferred, ❓ unverified.

## The AUTO panel

From top to bottom the panel shows: (the banner when a new version exists), language, status, automation, points, logs. Every item is a title plus one line of explanation; switches are on the right and are remembered across restarts.

| Block | Item | What it does |
|---|---|---|
| Language | Auto / 繁體中文 / 简体中文 / English | The display language of the panel; the highlighted one is the current choice. "Auto" is the default |
| Update notice | New version x.y.z | Only appears when GitHub has a newer version; "Copy download link", "Later" |
| Status | Total clicks | Cumulative points recorded by the server |
| | Available points | Total clicks &minus; consumed points; every chest costs 1000 |
| | Upper / lower chest | Seconds until the chest can be opened, or "Ready" |
| Automation | **Auto open** (switch) | When on, each chest is opened as soon as its cooldown ends. When off, no open request is ever sent automatically. |
| | **Auto synthesis** (switch) | When on, about 15 s after each opening (and right after switching it on), duplicates in the bag are merged 5 into 1. Favourites and the last copy of each item are kept. Off by default. |
| Points | **Target points** (input + Apply / Max) | Raise the total to a value. It can only go up (the server rejects lower values). Applied with the **next opening**; shown as a small line under the title. |
| Logs | Open log (copy / clear) | Time, side, name, id, rarity and thumbnail of every opening and synthesis |
| | Run log (collapsed) | What the program did and every error. Paste it when reporting a problem. |

Removed item: **Auto sync**. It used to ask the server for the latest points and cooldowns every 60 s; it now always runs (turning it off would only make the countdowns drift), so it is no longer an option.

### Developer tools

Click the panel title "WT AUTO ..." **5 times within 3 seconds** to expand (5 more to hide). Not needed for normal use.

| Button | What it does |
|---|---|
| Request stats | Endpoints hit by this tool and by the native windows, non-zero codes, recent 80022, toast times, WebSocket connections / disconnects, `ack` samples, Pinia |
| Copy timeline | Exports our opening events (how far the points we sent were above the server's, response codes), the 80022s we received, per-minute counts of the native WebSocket and the toast times as JSON and copies it (no token); paste it when reporting 80022 |
| Copy native style | Copies the native frame and scrollbar CSS to the clipboard; paste it to the developer if the look differs from native |
| Reload / probe images / probe names | Atlas, image and name diagnostics |
| Manual open (upper / lower) | Sends one open request right now, ignoring the cooldown |

## Restore and uninstall

To stop everything choose **3 Uninstall** in the menu (stops the helper, removes the startup shortcut, and can remove the setting described below).

`WuwaTappoAuto.bat` writes a WebView2 setting to the registry (`...\Edge\WebView2\AdditionalBrowserArguments` under HKLM and HKCU, value name `WuwaTappo.exe`) and **leaves it there**: from then on the app starts with the debugging port open, whether or not this project is running. To remove it use menu option 3 (it asks whether to remove this setting), or run `tools\RestoreDefaults.bat` (administrator), quit the app completely from the tray, and start it normally. Choose option 1 again whenever you want the AUTO panel back.

**What installing costs you:** the resident helper is a hidden PowerShell (a few tens of MB of memory; it checks every 3 seconds whether Tappo is running, CPU is close to zero). The debug port stays open for as long as Tappo runs (it only accepts local connections, but other programs on the same PC could in principle connect to it).

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| The port never opens | The setting was not written or was overwritten | `reg query` and check that the `WuwaTappo.exe` value exists |
| Installed but AUTO does not appear | The debug port only opens when Tappo starts, or the helper is not running | Menu option **4 Status**: "Resident helper" must say running and "Debug setting" must have a value; if not, redo option 1; then quit Tappo completely (tray) and start it again; check the last lines of `watch.log` |
| `NO DEVTOOLS PORT FILE` | The app was already running before the setting was written | Quit the app and run again |
| "WuwaTappo.exe not found" | The app is installed somewhere undetectable | Menu option **5 Find Tappo** (or `WuwaTappoAuto.bat find`; `.\` prefix in PowerShell); drag the exe into the window when asked, or create `wuwatappo.path` (first line = full path) |
| `MISSING src\...` | Only some files were updated | Overwrite the whole folder |
| `window.__wt` is undefined | Script syntax error | Look for `exceptionDetails` in `eval resp` of `log.txt`, then compare with `dist\inject.bundle.js` |
| The panel does not react to clicks | The element sits in a drag area | Check that `no-drag` and `data-wt-act` are both present |
| Token shows as missing | HttpOnly and no request seen yet | Switch to the atlas page so the app sends one request itself |
| Frequent `80022` | Unknown. The app log shows it as the result code of the periodic socket `cr` ack (about every 30 s), so it is not only an HTTP error; request bursts or bad headers are other candidates | Run `tools\LogSummary.bat` (**the app log is in UTC**), then open the developer tools and press *Request stats* and paste the "ack" lines, then press *Copy timeline* and paste the JSON (since 1.3.1). See [API.en.md](docs/API.en.md#80022-network-busy) |
| "Observer not running" in the statistics | The bat was not re-run, or the window was not ready | Re-run the bat and check `log.txt` for "observer ok" |
| Names show up in Japanese / Simplified Chinese | Item names follow the **language of Tappo**, not the panel language; or an old version picked the wrong locale | Change the language in Tappo's settings; the version must be >= 1.2.18 (an old `wt_roles` cache is discarded automatically) |
| The panel language is wrong | "Auto" follows the language of Tappo | Pick one by hand in the "Language" row at the top of the panel |
| I want to change the menu language, or chose wrongly the first time | The language is stored in `wuwatappo.lang` | Menu option **7 Language**, or delete `wuwatappo.lang` and start again |
| I want to turn the update notice off | — | Create an empty file `watch.noupdate` in the project folder |
| No "new version" notice appears | Not checked yet (every 6 hours), GitHub unreachable, or the version number did not change | Menu option **6 Check for updates** checks immediately; menu option 4 shows the current result |
| The open log has no names | The source of accessory and skin names has not been found | See "Known limitations" below |
| No update prompt for a new official version | Happened once (1.0.4 to 1.0.5), cause unknown; the app is now on 1.0.6, the server announces 1.0.6 and the log says `up_to_date` | Run `tools\CheckUpdate.bat`; if needed `tools\RestoreDefaults.bat` and start the app normally |
| Sent 90000 but it became 9e17 | `click_num` can only go up | Expected |

## Known limitations

- **Item names.** The atlas API has no names; they come from the official dictionary (one JSON per locale, see [INTERNALS.en.md §6.3](docs/INTERNALS.en.md#63-dictionary-files-the-real-source-of-names)). If it fails to load only character names are shown.
- **Tier-up synthesis.** Only same-tier synthesis (5 items, same rarity) is implemented. The body of the tier-up call (10 items for a higher rarity) is unverified: do it once by hand on the app's synthesis page and the run log will contain "Captured POST .../assets/synthesis".
- **Chest button on the pet.** After an API opening, the chest button on the pet itself is not refreshed (the app is not notified). Cosmetic only.
- **Tray menu.** The tray menu is built on the Rust side and cannot be extended from a script; a separate tray icon was tried and removed (measured permissions in [API.en.md §7](docs/API.en.md#7-tauri-ipc-permissions-panel-window-historical-measurements)).
- **80022.** Cause unknown. The app log shows it (with `80020` and `80013`) as the result code of the socket event `cr`, sent about every 30 s; once in the bad state, 3 acks of `80020` appear every 30 minutes and all the rest are `80022`. No controlled experiment against this tool has been done yet; see [API.en.md](docs/API.en.md#80022-network-busy).

## Comparison with other projects

| Project | How it opens | Points | Synthesis |
|---|---|---|---|
| AutoTappo | Clicks in the native window | Simulated keys | None |
| WuwaTappoPlus | CDP injection, clicks the button | Simulated keys | None |
| WuwaTappo-Auto-Claim | Direct API | Simulated keys | None |
| **This project** | Direct API | Sets `click_num` directly | Yes |

## Development and tests

```
pip install playwright
playwright install chromium
python tests/smoke.py
```

The tests run against a mock DOM and a fake API (navigation, switches and persistence, the scroll walls, request volume, names, headers, observer and 80022 events, the three languages &mdash; complete dictionaries, switching, following Tappo, an English sidebar &mdash; and the update notice), plus static checks of file hygiene and the dictionaries. They are **not** tests of the real app. On every push to `main`, GitHub Actions runs the tests (smoke tests on Ubuntu; every `.ps1` is parsed with Windows PowerShell 5.1 on Windows). See [docs/DEVELOPMENT.en.md](docs/DEVELOPMENT.en.md#9-tests).

## License

Released under the **MIT License** (see [LICENSE](LICENSE)); the copyright holder is AixLnyt. MIT only covers this project's own code and documents; the game, its atlas, characters and assets belong to Kuro Games and are not covered by this license.

## Disclaimer

Unofficial, for personal use only. The game, its atlas and assets belong to Kuro Games. The API is undocumented and may stop working after any official update. Auto-opening and click-count editing may violate the official terms; evaluate the risk yourself.
