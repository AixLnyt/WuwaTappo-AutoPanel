> [繁體中文](DEVELOPMENT.md) | [简体中文](DEVELOPMENT.zh-CN.md) | **English**

# Development guide

How the program works, how it is assembled, debugged and tested. For the reverse-engineering findings about the front end and the API see [INTERNALS.en.md](INTERNALS.en.md) and [API.en.md](API.en.md).

## 1. Overall flow

```
WuwaTappoAuto.bat ──► write the WebView2 setting ──► start the app ──► inject.ps1
                                                                          │
                      ┌───────────────────────────────────────────────────┘
                      ▼
   read DevToolsActivePort for the debug port ──► GET /json to get the target of every window
                      │
                      ├─ panel (url contains panel): assemble src\ → chunked Runtime.evaluate → eval
                      └─ other windows (pet main window etc.): inject observer.js
```

### 1.1 Why an HKLM registry key

WebView2 does not open remote debugging by default. Measured (✅):

| Approach | Result |
|---|---|
| Environment variable `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` | Ineffective: after the app elevates, Tauri passes its own `additionalBrowserArgs` and overwrites the whole set |
| HKCU policy key | Ignored |
| **HKLM** policy key | Works, and it **adds to** instead of replacing |

```
HKLM\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments
  WuwaTappo.exe = --remote-debugging-port=0 --remote-allow-origins=*
```

- The port is `0`, so Chromium picks a free port itself and avoids clashes with leftover processes; the real port is written on the first line of `…\com.kuro.wuwatappo.global\EBWebView\DevToolsActivePort` (`inject.ps1` looks under both `%LOCALAPPDATA%` and `%APPDATA%`).
- `--remote-allow-origins=*` is needed for the CDP WebSocket connection.

### 1.2 Injection details and dead ends

| Problem | Solution |
|---|---|
| The double quotes of `powershell -Command` were expanded by cmd, so `$js`, `$t`, `$ws` became empty | Use `-File inject.ps1` instead |
| The JSON array returned by `Invoke-RestMethod` was wrapped one level too deep, so the `[Uri]` cast failed | Flatten entry by entry and filter on `webSocketDebuggerUrl` |
| Two simultaneous `ReceiveAsync` calls locked the connection | A single pending task, rebuilt on timeout |
| One `Runtime.evaluate` of 10 KB or more got no answer | Cut into 1200-character chunks accumulated in `window.__wtjs`, finally `eval(window.__wtjs)` |
| A fixed port was held by a leftover process (SYN_SENT without LISTENING) | Use port 0 + `DevToolsActivePort` |
| The app vanished right after starting | Only write the key after confirming the port works; if the process dies, leftover WebView processes are cleared and it is restarted once |
| The script landed on a document about to be replaced by navigation | Inject only after `document.readyState === 'complete'` and `body` has children |
| `window.__wt` is undefined after injection | Script syntax error; look for `exceptionDetails` in `eval resp` of `log.txt` |

## 2. Assembly

`Build-Bundle` in `inject.ps1` does the following on every run:

1. Reads `src\style.css`, escapes `\` `` ` `` `${` and wraps it as `var CSS_TEXT = \`…\`;`
2. Appends `src\*.js` **sorted by file name**
3. Wraps everything in `(function(){ … })();`
4. Writes it to `dist\inject.bundle.js` (for debugging; error line numbers refer to it)

So:

- All modules **share one function scope** and can call each other directly; no import / export is needed.
- To add a module, choose a file name with a suitable sort position and put it in `src\` (for example `47-xxx.js`).
- Module files are **not runnable on their own:** `00-config.js` and `99-boot.js` contain a top-level `return`, so `node --check` on a single file reports an error. To check syntax use the assembled file:
  ```
  python tests/build_bundle.py && node --check dist/inject.bundle.js
  ```
- The order matters: top-level `var X = …` in a file runs in load order, function declarations are hoisted. Code that has to run at load time (such as `installSniffer()`) is fine in a later file, but the `var`s it refers to must be initialised before it is called.

## 3. Module overview

| File | Duty | Main functions |
|---|---|---|
| `00-config.js` | Version, double-load guard, host list, rarity and type normalisation | `key` `normType` `inferType` |
| `05-i18n.js` | The three dictionaries, `tr()`, language detection and switching, display names of type / rarity / place, version comparison | `tr` `detectLang` `refreshLang` `setLang` `applyI18n` `typeLabel` `rarLabel` `placeLabel` `newer` |
| `10-api.js` | Token interception, request headers, `api()`, request statistics | `installSniffer` `api` `plain` `pickHost` `frid` `cid` `readObs` `netStats` |
| `20-state.js` | Run state `S`, logs, small helpers | `log` `el` `stamp` `num` `saveHist` |
| `30-catalog.js` | Item name formatting, image catalog mapping, thumbnail loading | `pretty` `fetchCat` `buildMap` `loadCatalog` `thumb` `imgUrl` |
| `40-atlas.js` | Atlas loading and cache | `loadAtlas` |
| `45-names.js` | Names (dictionary first, character constants of the main program file as fallback), name probes | `nameOf` `dictName` `loadDict` `nameCoverage` `loadRoles` `probeNames` `probeDict` |
| `47-styledump.js` | Native style dump (diagnostics) | `dumpNativeStyles` |
| `50-chest.js` | Sync, open, synthesis (**all the logic that calls the API**) | `refresh` `keepAlive` `openOne` `synth` `parseReward` `pushHist` |
| `60-actions.js` | Button action table `ACT`, event dispatch | `closeAfterNav` `copyText` |
| `70-style.js` | Injects `CSS_TEXT` | `style` |
| `80-nav.js` | Sidebar AUTO button, cloned native close button | `ensureNav` `mirrorNav` `swapActive` `syncClose` `syncNavIcon` `findIcon` |
| `85-position.js` | Panel position, native background, switches | `place` `repos` `ensureBg` |
| `90-render.js` | Screen updates | `render` `applyLog` |
| `92-build.js` | Builds the panel DOM | `build` |
| `99-boot.js` | Mounting, timers, start-up | `mount` `boot` |

Other files: `observer.js` (the observe-only script, see §6), `src/style.css`, `tools/` (`LogSummary.bat` summarises the app's own log), `tests/`.

## 4. Run-time data

### 4.1 State `S` (`20-state.js`)

| Field | Description |
|---|---|
| `total` `left` `right` | Total points synced from the server and the cooldown end time (ms) of the two chests |
| `next` | Locally scheduled next opening time `{left, right}` |
| `want` | Target points |
| `run` `autoSynth` | Auto-open and auto-synthesis switches (stored in `wt_cfg`). `syn` (sync every 60 s) is always true and no longer an option |
| `synthDue` | Scheduled time of auto-synthesis (+15 s after a successful opening, or +2 s right after the switch is turned on) |
| `dev` `devTaps` | Whether the developer tools are expanded, title tap counter |
| `busy` | A request is in flight |
| `gap` | Global pause until this time (back-off, gap between openings). **Every automatic request must respect it** |
| `fail` | Number of consecutive `80022`, decides the back-off length |
| `sync` `renew` | Time of the last sync / renewal (for throttling) |
| `atlasTry` `catTry` `roleTry` | Time of the last attempt to load atlas / catalog / character names (cooldown for retries after failure) |
| `open` | Whether the AUTO panel is open |

### 4.2 localStorage keys (shared by origin, visible to every window)

| Key | Content |
|---|---|
| `KURO_YCK_REQ_CID` | The session fingerprint the app stores itself (we only read it) |
| `wt_hist` | Open / synthesis records, at most 400 |
| `wt_atlas` | Atlas cache |
| `wt_img` | Image URL mapping cache (with version `IMGV`; change it to invalidate on upgrade) |
| `wt_dict` | Name dictionary cache (`{v:1, t, loc, d:{accessory,character,emote,series}}`, fetched again after 24 hours) |
| `wt_roles` | Character name table cache (`{v:2, loc, n}`; raise `v` when the parsing logic changes) |
| `wt_cfg` | User settings `{run, autoSynth, lang}` (`lang` is `auto` / `zh-TW` / `zh-CN` / `en`) |
| `wt_upd_hide` | The version of the update notice the user hid with "Later" |
| `wt_evt` | Structured events (`pre` / `open` / `busy`), the latest 400, for lining up times for 80022; "Copy timeline" exports them |
| `wt_busy` | Events where we received 80022 `{t, w(action), o(our requests in the last 60 s), n(native)}`, the latest 50 |
| `wt_net:<route>` | Native request statistics written by `observer.js`, one per window |
| `wt_frid` | The fixed FRID of old versions, no longer used |

## 5. UI integration principles

The panel has to look native, but we **cannot touch Vue's state**, only the DOM. Lessons learned:

1. **Clone native nodes, do not redraw:** the sidebar button clones "Settings"; the background clones `.module-content__bg`; the close button clones `.panel-close`; the panel itself gets the `module-content` class. The styles, animations and states that come with the native classes follow automatically.
2. **Judge state by structure, not by guessing colours:** the selected state toggles `tab-btn--active` directly; the collapsed mode is detected by whether the native button has `.tab-btn__label`.
3. **Vue changes it back:** when Vue re-renders it sets the classes it believes in. So we compare every 0.25 s, and when leaving we hand the selected state back to the button that should have it "now" (`unswapActive`).
4. **Stacking context:** native elements live in the stacking context of `.module-panel`; a `position: fixed` element on top of it hides it completely, adjusting `z-index` is useless, a copy is required.
5. **Events:** the app calls `stopPropagation` in the capture phase of `document`, so `onclick` on elements never fires. Every clickable element carries `data-wt-act="<action name>"`, dispatched to `ACT` by a single `pointerdown` in the `document` capture phase; inputs carry `data-wt-in` and on a hit only `focus()` is called, never `preventDefault()`.
6. **Drag regions:** the panel and its children are always `-webkit-app-region: no-drag`.
7. **Double lit / none lit:** only one button may be in the selected state at a time; when opening, the native one's `tab-btn--active` is removed and remembered, and given back when closing.

## 6. The observer (`observer.js`)

Most native requests come from the **pet main window**, while AUTO lives only in the panel window, so the panel cannot see native requests. After the panel is injected, `inject.ps1` injects `observer.js` into the other `tauri.localhost` windows:

- It hooks `XMLHttpRequest` (`open` / `send` / `setRequestHeader`) and `fetch`, and **only records:** the endpoint, counts, non-zero response codes, `80022` events, the header **names**, FRID / CID samples. **Tokens and contents are not recorded.**
- It hooks `WebSocket.prototype.send` (socket.io): only event names and counts are recorded; for messages containing `80022` a short piece is recorded with numbers of 8 or more digits masked. Using the prototype instead of replacing the constructor also works for "connections created before the injection" (recording starts after the first message is sent).
- It reads Pinia (`$pinia._s` of `#app.__vue_app__`): only store ids and field names, plus numeric fields related to chests / points; fields whose names contain token, auth, secret, password or cookie are always excluded.
- Targets: `inject.ps1` prefers the pet main window, then the login window, skips toast / update / about / open-source notices, at most 6.
- Results are written to `localStorage['wt_net:<route>']`, written right at start-up and with a heartbeat every minute; the panel's `readObs()` reads and merges all `wt_net:*`.
- Every hook is wrapped in `try/catch` and does not change request behaviour.
- The observer only works on windows that exist at injection time; windows created later are not injected.

## 7. Common pitfalls (all of them really happened)

| Pitfall | Description |
|---|---|
| Every loop that hits the network needs a cooldown | A "check every 2 seconds, reload the atlas on failure" loop once caused a request every 2 seconds. Retries after failure need a minimum interval, and "never fetch again after one success" |
| A fixed request identifier | `X-BLM-FRID` must not be fixed |
| Judging the locale from names alone | Japanese and Traditional Chinese share the Han-character names; the `id$N` constants must be used |
| Caches need a version | After changing the parsing logic raise `wt_roles.v`, otherwise old wrong data stays |
| The same function name defined twice | The later one overrides the earlier, and it is easy to think the earlier one is in effect |
| `JSON.stringify(undefined)` | Is `undefined`, not a string; watch for it in test scripts and log output |
| **File encoding** | Windows PowerShell 5.1 reads "UTF-8 without BOM" as ANSI (Big5 on Traditional Chinese systems), and the bytes of Chinese characters swallow quotes and parentheses and cause parse errors; save `.ps1` as **UTF-8 with BOM** always. `.bat` is read by cmd with the OEM code page and **may contain ASCII only**; Chinese comments turn into garbage and get run as commands (`tools\LogSummary.bat` hit this) |
| A `click_num` exactly equal to the total | While the user types the server total keeps growing, giving consecutive `70003`; leave a margin |
| Beyond `MAX_SAFE_INTEGER` | Always compute points with `Math.floor` and display them as strings |

## 8. Debugging

- Look at `log.txt` (the log of `inject.ps1`) and the "Run log" at the bottom of the panel.
- `dist\inject.bundle.js` is the script actually injected; error line numbers refer to it.
- Open DevTools: `chrome://inspect/#devices` → **Configure…** → add `localhost:<port>` (the port is in `port file says` of `log.txt`; it differs on every start) → find `http://tauri.localhost/index.html#/panel` → inspect.
- In the Console `window.__wt` offers: `state` (state), `atlas()`, `catalog()`, `probe()`, `names()` (name probe), `synth()` (synthesise once right now), `setLang('en')` (switch the panel language), `lang()` (current language), `tr('key')`.

Developer tools (expand by clicking the panel title 5 times):

| Button | What it does |
|---|---|
| Request stats | Endpoints hit by this tool and by native windows, non-zero codes, recent 80022, toast times, WebSocket connections / disconnects, Pinia |
| Copy timeline | Exports JSON (events, `wt_busy`, per-minute counts of the native WebSocket, toast times, ack samples; no token; includes the time zone) |
| Copy native style | Copies the CSS of the native frame and scrollbar and the computed style of key elements to the clipboard |
| Reload / probe images / probe names | Diagnostics for the atlas, the image mapping and the name sources |
| Manual open | Sends one open request right now, ignoring the cooldown |

Helpers under `tools\` (all run inside the project folder, without going through the app):

| Program | What it does |
|---|---|
| `LogSummary.bat` | Summarises the app's own log: failed requests (endpoint + code), lines containing 80022, socket events and errors / disconnects, update-related lines |
| `CheckUpdate.bat` | Installed version, leftover WebView2 setting, the version announced by the update server, update lines in the log |
| `RestoreDefaults.bat` | Removes the WebView2 setting written by `WuwaTappoAuto.bat` |

## 9. Tests

`tests/smoke.py` loads the assembled script into `tests/mock.html` (a mock page built after the real DOM structure) and verifies, with a fake `fetch`, a fake Tauri IPC and a fake clock:

- Navigation button: creation, selected state, collapsed mode, restoring on leaving, close-button clone
- Request volume: upper limit per endpoint within 120 seconds (guards against request-loop regressions)
- Names: locale choice (even with Japanese first the Traditional Chinese set is chosen), cache invalidation
- Languages: complete dictionaries with consistent placeholders in the three languages, switching, following Tappo's language, an English sidebar still finds AUTO, update notice
- Headers: FRID differs every time, the format follows native
- Observer: merging statistics, 80022 events, header names
- UI: switch defaults and persistence, tapping the title to expand the developer tools, the scroll walls and slider position
- 80022 events: when we receive one it is recorded in `wt_busy`; the observer records the toast window and WebSocket disconnects
- Dictionary probe

```
pip install playwright
playwright install chromium
python tests/smoke.py
```

Note: this is not a test of the real app, it only catches regressions; real behaviour (especially Tauri IPC details and 80022) has to be verified with run logs.

## 10. Resident injection (`inject.ps1 -Watch`, since 1.2.27)

`WuwaTappoAuto.bat` is only an elevator + launcher (pure ASCII); the menu and all Chinese UI live in `inject.ps1 -Action …`. Choosing 1 (Install) will: write the WebView2 key, create `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\WuwaTappoAuto.lnk` (target `powershell.exe -WindowStyle Hidden -File inject.ps1 -Watch`), and start the resident helper right away.

The resident loop (every 3 seconds):

1. If `watch.pause` exists, skip.
2. `Get-Process WuwaTappo` finds nothing → reset the state (process id, port, injected table).
3. The process id changed → treat it as a new start, clear the injected table and the port.
4. No port → read `DevToolsActivePort` (a recursive search only the first time, afterwards the file path is remembered and only that file is read); if GET `/json` fails (the port file is left over from last time) treat it as no port and try again next round.
5. The window in `/json` whose URL contains `panel`: never recorded → `Build-Bundle`, then `Inject`; recorded but older than 30 s → check with `typeof window.__wt`, and re-inject if it is not `object`.
6. Observer: the other `tauri.localhost` pages (excluding update / about / oss-notice), also recorded by target id, checked every 120 s with `typeof window.__wtObs`.
7. Any failure is retried after 10 s; an identical error message is not written to `watch.log` again.

Design trade-offs and pitfalls:

- The injection itself (chunking, `eval`, the `already` guard) reuses `Inject` of the one-shot mode, so injecting the same window twice is safe; but **two injectors sending chunks to the same window at the same time interleave them**, so manual mode (option 2) does not inject itself when it sees the resident helper running.
- `Get-Process … .StartTime` is not used (access is denied for higher-privilege processes); only `Id` is used.
- `$pid` is a read-only automatic variable and must not be used as a variable name (use `$pid2`, `$curPid`).
- A single instance is ensured with the named mutex `Local\WuwaTappoAutoWatch`; when `Stop-Process` kills the helper the system releases the mutex.
- PowerShell cannot be run in the sandbox; there are only static checks (section 8 of `tests/smoke.py`).

## 11. Languages (i18n, since 1.3.0)

**Traditional Chinese (`zh-TW`), Simplified Chinese (`zh-CN`) and English (`en`)** are supported. There is one dictionary in each of three places:

| Where | Dictionary | Description |
|---|---|---|
| AUTO panel (JavaScript) | `STR['zh-TW' / 'zh-CN' / 'en']` in `src/05-i18n.js` | `tr('key', args…)` fetches a string, `{0}` `{1}` are arguments; the `data-i18n` attribute lets a language switch update everything at once |
| Menu and install (PowerShell) | `$I18N` in `inject.ps1` (inside the menu block) | `T 'key' args…`; uses `[string]::Format`, so the text must not contain `{` `}` (other than arguments) |
| `check-update.ps1`, `log-summary.ps1` | `Z 'tw' 'cn' 'en'` inside the file | Three versions of every string; the language is read from `wuwatappo.lang` |
| Documents (`.md`) | Three files per document: `X.md` (Traditional), `X.zh-CN.md`, `X.en.md` | Traditional is the source; changing it means updating the other two |

### How the panel language is decided

1. The choice made in the panel's "Language" row (`CFG.lang`, stored in `localStorage.wt_cfg`).
2. On "Auto": the `locale-xx` class on Tappo's root node (`tw` → Traditional, `zh` → Simplified, `en` → English).
3. The language chosen at install time: `Build-Bundle` puts `window.__wtLang0 = '…'` in front at assembly time (read from `wuwatappo.lang`).
4. The browser language (`zh-TW/HK/MO/Hant` → Traditional, other `zh` → Simplified); everything else English.

`mount()` calls `refreshLang()` every 2 seconds, so the panel follows when Tappo switches language; after a switch `applyI18n()` updates the static text and `render(true)` redraws the dynamic text.

### Rules and pitfalls

- **Never write Chinese directly in the UI code;** always go through `tr()` / `T` / `Z`. New strings have to be added in all three languages together (the tests check that keys and `{0}` placeholders match, that the English dictionary has no Chinese, that the Simplified dictionary has no Traditional characters, and that every key used in the code exists).
- The history only stores **structured data** (place `left/right/synth`, type, rarity, `nm`) and computes the text in the current language at display time (`placeLabel()`, `typeLabel()`, `rarLabel()`, `itemOf()`), so old records change too after a language switch. The **run log** consists of strings and stays in whatever language was current when each line was produced.
- The **output** of the developer tools stays in Traditional Chinese (easier to compare in bug reports) and is not translated.
- **Sidebar detection must not depend on the text of the native buttons** (Tappo can be in any language): `navBox()` finds the sidebar by `.tab-bar` and the number of `.tab-btn`, `setItemIn()` finds the Settings button by `.tab-btn__icon--setting`, and `swapText()` edits `.tab-btn__label` directly. Only when nothing is found does it fall back to matching Traditional / Simplified labels.
- The Simplified dictionary uses mainland wording (设置, 数据, 默认, 卸载…) and is not a plain character conversion.
- To add a fourth language: add it to `STR`, `$I18N`, `Z`, `mapLoc()`, `LANGS`, `LANG_NAME`, and add a set of documents; the tests tell you which key you missed.

## 12. Releases and update notices

The user-side notice logic is in `inject.ps1` (`Get-UpdateInfo`, `Set-PanelUpdate`) and in the panel's `render()` (which reads `window.__wtUpd`). The flow:

1. The resident helper (`-Watch`) at most every 6 hours, and menu option 6 at any time, calls `Get-UpdateInfo`: it first reads `tag_name` from `https://api.github.com/repos/AixLnyt/WuwaTappo-AutoPanel/releases/latest`; if there is no Release (404) it reads `var V = '…'` in `src/00-config.js` on the `main` branch (then tries `master`). The result is written to `update.json` and not queried again within 12 hours; when the network is unreachable "checked" is also written so that every start does not wait for a timeout.
2. Versions are compared with `[version]`: only `number.number.number` is understood; something like `1.3.0-beta` is ignored (no notice).
3. When a new version exists: the menu shows a yellow line at the top; when the helper injects the panel, and every 30 seconds when it confirms AUTO is still there, it also runs `window.__wtUpd = { v, url }`. The panel compares with `V` in `render()` and only shows the banner for a newer version; "Later" stores that version in `localStorage.wt_upd_hide`, and a still newer version shows it again.
4. Turning it off: put an empty file `watch.noupdate` in the project folder.

**How to publish a release** (maintainer):

1. Change `var V = '…'` in `src/00-config.js`, the `CHANGELOG` (three languages) and the version of the README badge, and run `python tests/smoke.py` until everything passes.
2. Push to GitHub. **Note:** without a Release, users get the notice as soon as the version number on the `main` branch changes, so push this change only when you are ready for everybody to update.
3. It is recommended to also create a Release on GitHub (tag like `v1.3.1`, with the zip attached): the user's notice looks at the Release first, and the download link then points directly at the Release page.
4. GitHub's anonymous API allows 60 requests per hour per IP; this tool queries at most once every 12 hours and never reaches that.

### Automation (GitHub Actions, since 1.3.1)

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` → `smoke` | push to `main`, Pull Request | Ubuntu: installs Playwright and Chromium, assembles the bundle and runs `node --check`, runs `tests/smoke.py` |
| `ci.yml` → `parse` | same | **Windows PowerShell 5.1** (`shell: powershell`) parses every `.ps1` with `Parser::ParseFile`. Not PowerShell 7 on Ubuntu: what 7 parses, 5.1 may not |
| `ci.yml` → `encoding` | same | `.ps1` must have a UTF-8 BOM; `.bat` must be pure ASCII |
| `ci.yml` → `hygiene` | same | trailing whitespace |
| `release.yml` | push of a `v*` tag | Checks that the tag matches the version in `src/00-config.js` (a tag containing `-` is a pre-release and skips that), packs with `git archive`, writes `SHA256SUMS.txt`, confirms the `.bat` / `.ps1` in the zip use CRLF, creates the Release (with generated notes) |

Points to remember:

- **GitHub uses the workflow from the commit that is tagged,** so `release.yml` must already be in the commit the tag points to; you cannot tag first and add the workflow later. For the first release, commit the workflows together with this version, make sure CI is green, then tag.
- `.gitattributes` makes `.bat` and `.ps1` always CRLF, and `git archive` (the Release zip) applies it too. After adding the file, re-normalise the existing files once: `git add --renormalize .`, then commit.
- Do not create the Release by hand: a hand-made one has no `SHA256SUMS.txt` and no version check. To redo one, delete the tag and the Release and push again (`git tag -d vX.Y.Z`, `git push origin :refs/tags/vX.Y.Z`).
- The workflows were only verified in the sandbox for YAML and the shell steps; the Windows jobs have not run on a real runner. Look at the Actions tab after the first push; failures are annotated with `::error` on the file and line.
