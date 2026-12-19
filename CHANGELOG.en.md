> [繁體中文](CHANGELOG.md) | [简体中文](CHANGELOG.zh-CN.md) | **English**

# Changelog

Version numbers match `V` in `src/00-config.js`. Newest first. ⚠️ marks a problem that was known at the time and not solved yet.

**A note on sources:** this project went through two phases of development.

- **1.0.0–1.2.7:** taken from the records left by an earlier conversation (another AI assistant); the format and details follow the original and were not re-checked. That conversation later moved to another chat, so the details of 1.2.8 are lost and only the outline from the handover document remains.
- **From 1.2.9:** compiled from the actual changes after taking over, and run against the mock DOM and fake API (see `tests/`).

## 1.3.3
- **Fix: when the local clock differs from the server's by a few seconds, the wait still forced a sync every second** (a follow-up to 1.3.2). `openOne` set a pause only when the wait was 6 seconds or less, but the timer fires on local time; with the local clock 12 seconds ahead of the server, the real wait is about 16.5 seconds, which is over the limit, so no pause was set and `user/me` was synced every second. A new test (the response `Date` header 12 seconds behind) made 11 syncs in 10 seconds on 1.3.2; with the limit raised to 30 seconds it makes 4 or fewer, and the opening is still sent on time.
- Docs: the README has a new "Support status" table (✅ done / 🚧 in progress / ❌ not supported). The evidence levels in the technical docs (✅ / 🔶 / ❓) are unchanged; they are a separate set of marks. The README and docs now use `docs/assets/logo.png`, compressed to 512 px.
- CI: `actions/checkout` and `actions/setup-python` in the workflows moved to the major versions that run on Node 24, which removes the Node 20 deprecation warnings.
- Tests 129 → 132.

## 1.3.2
- **Fix: no back-off after a failed opening, so it was retried every second** (found by an outside review reading the code; I wrote tests that reproduce it on 1.3.1 and it was **confirmed**). The error branches of `openOne` logged a line and returned without setting a pause, while the main timer runs "forced sync + open" again every second:
  - Login expired (`10002` / `10003` / `90002`), too many requests (`10007`), chest not unlocked (`60003`), an unknown error code, a network failure (fetch failing): in the tests 1.3.1 resent the opening 40 times in 40 seconds, with a sync request every second as well (about 2 requests per second until the state changed).
  - The stretch right after a cooldown ends, while it still waits "5 more seconds": a forced `user/me` sync every second, about 5 extra per chest per round.
  - Now: a new `errWait()` exponential back-off (60 s start for login expiry, 120 s for `10007`, cap 600 s; 15 s start for network errors, cap 120 s; ±20% jitter); login expiry / `10007` / network errors pause everything, while `60003` (300 s start, cap 1800 s) and unknown codes only delay that side's chest; one success resets it. The 5-second wait now only pauses until that moment (when the cooldown is still far off it does **not** set a global pause &mdash; a development version did that and delayed auto-synthesis, caught by a flaky test).
  - The log gets a "(retrying in N s)" suffix (a new string `open.wait` in three languages).
  - ⚠️ This gap only appears when an opening **fails**, so it **does not prove it is the cause of 80022**; it was fixed to keep the "request rate of this tool" variable clean in the 80022 control experiment.
- Tests 118 → 129: the 11 new ones fail on 1.3.1 (40 openings in 40 s on login expiry, 30 in 30 s on a network error, 5 forced syncs in 4 s of waiting) and pass now.
- Two other points of the review: no `pending` / `unconfirmed` state &mdash; in practice the server cooldown (`70006`) prevents a duplicate opening and a record may only go missing, so it stays on the roadmap; records still live in localStorage &mdash; planned for 1.4.x.
- Version 1.3.1 → 1.3.2; the success path of opening, synthesis and the sync cadence are unchanged.

## 1.3.1
- **GitHub Actions:** `ci.yml` (smoke tests and a syntax check of the assembled bundle on Ubuntu; on Windows every `.ps1` is parsed with **Windows PowerShell 5.1**, `.ps1` files must have a BOM and `.bat` files must be pure ASCII; a trailing-whitespace check) and `release.yml` (pushing a `v*` tag creates a Release with `WuwaTappoAuto-<tag>.zip` and `SHA256SUMS.txt` and generated notes; it checks that the tag matches the version in `src/00-config.js`, and a tag containing `-` is treated as a pre-release). The parsing uses 5.1 rather than PowerShell 7 on Ubuntu: what 7 parses, 5.1 may not.
- **`.gitattributes`:** `.bat` and `.ps1` always use CRLF (cmd may fail to find labels in a `.bat` with LF only), and the released zip does not contain `.github/`. Verified in the sandbox with `git archive`: even when the repo stores LF, the archived `.bat` / `.ps1` come out with CRLF (the release workflow checks that too).
- **Collecting data for 80022:** new structured events in `localStorage.wt_evt` &mdash; the state synced before an opening (`pre`), the opening result (`open`, with how far the `click_num` we sent was above the server total `d`, the margin `m` and the response code) and the 80022s we received (`busy`), the latest 400 kept; the observer now keeps **per-minute** WebSocket counts (rc in / out, cr, ack, messages mentioning 800xx; 240 minutes kept). The developer tools get a new "**Copy timeline**" that exports the events, `wt_busy`, the per-minute counts, toast times and ack samples as JSON (no token; the time zone is included so it can be matched with the UTC app log); `window.__wt.timeline()` works too.
- Tests 106 → 118: event recording, timeline export (including "no token leaks"), observer per-minute counts, the workflow files, `.gitattributes`, and the version matching the badges and CHANGELOGs.
- ⚠️ GitHub Actions was only verified in the sandbox for YAML syntax and the shell steps of the release (including failing when the tag does not match, and the zip line-ending check); it **has not run on real GitHub yet**: look at the Actions tab after the first push.
- Opening and synthesis logic unchanged; version 1.3.0 → 1.3.1.

## 1.3.0
- **Three languages: Traditional Chinese, Simplified Chinese, English**, covering three places:
  - **Menu (`WuwaTappoAuto.bat`)**: the first run asks for the language (the suggestion follows the system language) and stores it in `wuwatappo.lang`; the menu gets a new **[7] Language** option to change it; every message, install, uninstall, status, find Tappo and update check is in three languages. The menu and install dictionary is `$I18N` in `inject.ps1`; the output of `tools\check-update.ps1` and `tools\log-summary.ps1` also follows `wuwatappo.lang`.
  - **AUTO panel (inside Tappo)**: new `src/05-i18n.js` (three dictionaries, `tr()`, language detection); a new "Language" row at the top of the panel (Auto / 繁體中文 / 简体中文 / English). "Auto" follows the language of Tappo (root node `locale-xx`: tw → Traditional, zh → Simplified, en → English); if Tappo uses another language the install-time choice (`window.__wtLang0`) is used, then the browser language, finally English. When Tappo switches language the panel follows within 2 seconds. UI text, notices, run-log messages and the button labels of the developer tools are in three languages; the **output** of the developer tools stays in Traditional Chinese.
  - **Documents:** every `.md` (README, CHANGELOG, docs/API, INTERNALS, RELATED, DEVELOPMENT) has a Traditional Chinese (default file name), `.zh-CN.md` and `.en.md` version, with language links at the top. `HANDOVER.md` is an internal document that stays on the local machine (`.gitignore`) and remains in Traditional Chinese.
- **Fix: the AUTO tab could not find its place when Tappo was not in Traditional Chinese.** The old version located the sidebar and the "Settings" button by the text on the sidebar buttons (背包, 圖鑑, 設定), which failed with Tappo in English, Simplified Chinese or any other language. It now uses classes (`.tab-bar`, `.tab-btn`, `.tab-btn__icon--setting`, `.tab-btn__label`) and no text at all; only if nothing is found does it fall back to matching Traditional / Simplified text.
- **The place, type and rarity of history records are now computed in the current language at display time** (previously a type label such as "Accessory 1055" was a string stored when the record was made). The action field of `wt_busy` now stores English codes (`renew` / `sync` / `open` / `synth`).
- **Update notice:** when a new version is published on GitHub the menu shows a yellow line at the top (menu [6] checks right away and opens the download page) and the AUTO panel shows a "New version x.y.z" banner at the top (copy download link / later). The resident helper checks at most every 6 hours and the result is cached for 12 hours (`update.json`); it looks at the latest GitHub Release first, and if there is no Release reads the version number in `src/00-config.js` on the `main` branch. It only reads the public version number and sends no data; an empty file `watch.noupdate` turns it off. See [docs/DEVELOPMENT.en.md §12](docs/DEVELOPMENT.en.md#12-releases-and-update-notices).
- **License:** added `LICENSE` (MIT, copyright holder AixLnyt); README badge and "License" section. Project URL `https://github.com/AixLnyt/WuwaTappo-AutoPanel`.
- New tests: complete dictionaries with consistent placeholders in the three languages, switching language, following Tappo's language, an English sidebar still finds AUTO, update notice display and "Later", menu dictionary and file hygiene; all 106 pass.
- ⚠️ The menu's PowerShell and the update check have not been tested with a real PowerShell and a real GitHub connection (the sandbox has neither PowerShell nor network); please press [6] in the menu to see the update-check result first and then report.
- The opening and synthesis logic of the panel is unchanged; version 1.2.28 → 1.3.0.

## 1.2.28
- **The menu is now in Chinese:** the 1.2.27 menu was embedded in the `.bat`, which has to be pure ASCII (cmd reads Chinese as garbage), so it could only be English and users could not read it. The menu, install, uninstall, status, find app and run-once logic and all messages moved into `inject.ps1`, which has a BOM (new parameter `-Action menu|install|uninstall|status|find|run`), all in Traditional Chinese; `WuwaTappoAuto.bat` shrank to a small launcher that only elevates and calls `inject.ps1`.
- Side effect (a good one): there is no need to pass an exit code from PowerShell back to cmd (the `exit 2` scheme of 1.2.27 was never verified); the whole flow now lives in one PowerShell; registry writes use `Set-ItemProperty` / `Remove-ItemProperty` instead of calling `reg.exe`.
- `tools\RestoreDefaults.bat` now calls `WuwaTappoAuto.bat uninstall` (which also stops the helper and removes the detection setting).
- Static checks (section 8 of `tests/smoke.py`) updated: `.bat` pure ASCII, `goto` targets exist, `inject.ps1` has a BOM, `param` is the first statement, brackets and per-line single quotes of the menu and `-Watch` blocks match; tests 62 → 64.
- ⚠️ Still not run in a real PowerShell and with the real app; whether Chinese displays correctly in the console (`[Console]::OutputEncoding` set to UTF-8) is unverified too, please report with a screenshot.
- The panel and opening logic are unchanged; version 1.2.27 → 1.2.28 (the embedded English menu of 1.2.27 was replaced).

## 1.2.27
- **"Install once, never click again":** `WuwaTappoAuto.bat` became a menu (1 install, 2 run once, 3 uninstall, 4 status, 5 find app; the arguments `install` / `uninstall` / `status` / `find` / `run` also work). Option 1 writes the WebView2 debug-port setting, creates the shortcut `WuwaTappoAuto.lnk` in the user's Startup folder and starts the resident helper right away. From then on the user just opens Tappo and the panel and AUTO appears by itself; restarting Tappo or reopening the panel is injected again automatically.
- **`inject.ps1 -Watch` (resident mode):** a hidden PowerShell that checks the `WuwaTappo` process every 3 seconds; once it has the debug port it reads `/json` and injects any panel window (URL contains `panel`) that has not been injected yet (every window is recorded by target id; every 30 seconds `typeof window.__wt` confirms AUTO is still there, otherwise it injects again); the observer is injected into the pet main window and others (confirmed every 120 s). Single instance (named mutex); the log goes to `watch.log` (starts over beyond 512 KB); failures are retried after 10 s; an empty file `watch.pause` pauses it and `watch.noobserver` skips the observer. The original one-shot injection (without `-Watch`) behaves as before.
- If manual mode (2) sees the resident helper running it no longer injects itself (so the two do not push script chunks into the same panel at the same time and interleave them).
- Uninstall stops the helper, removes the shortcut and asks whether to remove the WebView2 debug setting too.
- When re-launching elevated the arguments are passed along; `%~f0` is no longer placed in a parenthesised block (a path containing `)`, such as `Program Files (x86)`, made cmd fail to parse it).
- Tests 49 → 62. New static checks (section 8 of `tests/smoke.py`): `.bat` pure ASCII, the marker line is unique, every `goto` target exists, brackets of the embedded PowerShell and the `-Watch` block match, `.ps1` has a BOM.
- ⚠️ **The embedded PowerShell and `-Watch` have not been run in a real PowerShell with the real app.** Please press 4 (status) in the menu first, then 1 (install), restart Tappo and report `watch.log`. Known trade-offs: the debug port and the helper stay around (uninstall removes them); if the panel window is "reloaded", AUTO is restored within 30 seconds at most; if the app runs as administrator and the helper does not, process detection still works but is unverified.
- The panel and opening logic are unchanged; version 1.2.26 → 1.2.27.

## 1.2.26
- **The logic that detects where the app is moved into `WuwaTappoAuto.bat` itself** (1.2.25 split it into the three files `tools\start-app.ps1`, `app-path.ps1` and `FindApp.bat`, and the user had to run FindApp first, which was too much trouble). The PowerShell is embedded at the end of the `.bat`, after the `#PS_BEGIN` marker line (pure ASCII; cmd never reads it after `exit`), and the `.bat` runs it with `[scriptblock]::Create`. The three files were removed.
- Usage: just run `WuwaTappoAuto.bat`. To only see what was detected run `WuwaTappoAuto.bat find` (cmd) or `.\WuwaTappoAuto.bat find` (PowerShell needs the `.\`) in a terminal in the project folder; no administrator rights, the app is untouched.
- Detection order: `wuwatappo.path` → running process → uninstall info → installer registry values → App Paths → shortcuts → common folders on every fixed drive (`Program Files`, `Program Files (x86)`, `Games`…). A hit is written to `wuwatappo.path` automatically (added to `.gitignore`) and used directly next time; if the remembered path becomes invalid it is detected again. Only if nothing is found is the user asked to drag `WuwaTappo.exe` into the window.
- Starting / restarting the app is done in PowerShell now, so a path with Chinese characters causes no trouble. Behaviour is unchanged: close the old one, wait 4 s, start, wait 12 s; if the app exits right after starting, clear `msedgewebview2` and try once more.
- `tools\check-update.ps1` no longer hard-codes the path: it uses `wuwatappo.path`, the running process and the default location, and prints the source.
- ⚠️ The embedded PowerShell and `check-update.ps1` have not been run in a real PowerShell (only bracket matching, pure ASCII and a unique marker line were checked). Known limits: the executable must be named `WuwaTappo.exe`; a `.bat` path containing a single quote `'` makes the embedded command fail; if UAC uses another administrator account, `%LOCALAPPDATA%` becomes that account's.
- The panel and opening logic are unchanged; version 1.2.24 → 1.2.26 (1.2.25 was an intermediate version replaced by this one).

## 1.2.24
- **The observer records socket.io acks:** `43` (ack) and `44` (connect error) are separated from event names and recorded as `(ack)` / `(connect_error)` (they used to be lumped into `(4)`, and an ack whose first element was a string was taken for an event name); the latest 6 ack samples and the count of each "shape" are kept (long numbers and strings of 24+ characters masked); binary messages are counted as `(binary)`. "Request stats" additionally prints "ack / connect error shapes" and "latest acks". Purpose: the app log shows that 80022 is the ack result code of the `cr` event, but the observer never saw the string `80022` in any message; to tell whether the code comes from the server or is generated by the front end we have to see what an ack really looks like.
- **Fixed the time range of `tools\log-summary.ps1`:** the time format in the app log is `[2026-12-01][04:10:19]` (date and time in two separate brackets), and the old rule only matched times inside message bodies, so both "time range" and the time of every line were wrong. They are read correctly now; it also adds per-day counts of ack codes, the gap between consecutive acks, the sequence of codes, and a reminder that "log time is UTC". ⚠️ This `.ps1` has not been run in a real PowerShell (only bracket matching and the regular expressions were checked).
- Tests 45 → 49 (4 new for ack / binary messages).
- Documents: the README gets a header block (icon, description, badges, Chinese / English switch) and `README.en.md`; `docs/assets/logo.png` is an icon drawn for this project; `.gitignore` adds `tools/*.txt` and `__pycache__/` and drops leftovers of the old layout; API.md records the new evidence about 80022 from the app log; HANDOVER updated (the official app is on 1.0.6 now and the update problem no longer reproduces).
- The program logic (open, synthesis, sync) is unchanged.

## 1.2.23
- **The UI became a "user edition":** status (total clicks, available points, the two chests) / automation (two switches, **Auto open** and **Auto synthesis**) / target points / open log / run log (collapsed by default). Every item is unified as "title + one line of explanation + control", and the switches imitate the native settings page; switch settings are stored in `wt_cfg` and kept after restarting the app.
- **Auto synthesis** replaces the "synthesize duplicates" button: it runs about 15 seconds after an opening (or right after the switch is turned on), independently of auto open. Removed the "Auto sync" option (it is always every 60 s) and the "scheduled / interval" row (the state of the target points became a small line under the title).
- All developer and diagnostic buttons moved into the **developer tools that are hidden by default** (click the title 5 times to expand); the **tray icon feature was removed** (redundant, and after opening AUTO from the tray you could not switch to Bag / Atlas / Synthesis).
- **The walls and the slider of the scroll area now line up with the native settings page:** there is a wall at the bottom too (35 px from the frame); the slider is 28 px from the frame (34 px in the last version, too far inward) and the data rows are 28 px from the slider. Measured from screenshots of the same window size.
- Names: starting-gift emotes (no character id, such as `emote_effort`) are looked up in the dictionary as "Abu · Exert".
- **80022 diagnostics:** the observer is also injected into the toast window and records every message shown with its time; it records the WebSocket connection count and `close` / `error`; when we receive 80022 it is stored in `wt_busy` (still there after restarting the app). Request stats lists them all to line up the times.
- Added `tools\CheckUpdate.bat` (why no update prompt appeared) and `tools\RestoreDefaults.bat` (restore the WebView2 setting); `LogSummary` gets socket errors and update-related lines.
- Documents: the README gets "The AUTO panel" and "Restore and uninstall"; the API notes record the latest evidence about 80022.

## 1.2.22
- **Names are complete:** character, emote, skin and accessory names come from the official dictionary (`/app/json-host/dict_host.json` → `/app/dict/<locale>.json`). Emote = character・mood; regular skin = character・series; rare skins use their own names; accessories look up the accessory table. After loading the log says "Name coverage: dictionary matched N / 899". If the dictionary fails it falls back to the character constants of the main program file.
- **Fixed the opening regression of 1.2.21:** with `click_num` exactly equal to the total, the user got consecutive `70003` as soon as they typed (11 in a row measured). Changed to "total + adaptive margin" (starting at 200, doubled when rejected, shrunk after success), always syncing before opening; waits 5 more seconds after the cooldown ends.
- **Tray:** the default icon has no permission (`plugin:app|default_window_icon not allowed by ACL`), so a 32×32 icon drawn on a canvas via `plugin:image|new` is used instead.
- **UI:** the scroll area now starts about 92 px below the wave band, and content scrolled up is clipped there, like the "invisible wall" of the native settings page.
- **Fixed `tools\LogSummary.bat` / `log-summary.ps1` not running:** the `.bat` contained Chinese that cmd took for commands, and the `.ps1` had no BOM and was read as ANSI; they are now an ASCII `.bat` and a UTF-8 BOM `.ps1`. `inject.ps1` got a BOM too.
- Documents: INTERNALS gained the dictionary structure, Pinia `GlobalState`, WebSocket events and native headers; RELATED covers three more projects; the README gained descriptions of the advanced-area buttons.

## 1.2.21
- **Fixed the observer not being injected into the pet main window:** the old version injected at most 4 windows, which were used up by pop-ups such as toast / update / about / open-source notices, so the pet main window that sends the native requests was not injected. Now the pet main window comes first, then the login window, pop-ups are skipped, up to 6.
- New in the observer: WebSocket (socket.io) event names and counts, messages containing `80022` (long numbers masked), Pinia store ids / field names and chest / point values (token fields excluded).
- **The opening logic now matches other projects:** `total_click_consume` is parsed and an "available points" row added; when available points >= 1000 `click_num` is the current total instead of +1000 every time; only `70005` adds 1000; waits 1.5 s extra after the cooldown; auth codes now include `10002` and `90002`.
- No longer writes a self-generated value into the app's `localStorage.KURO_YCK_REQ_CID`; without a CID it is not sent.
- Reads the `Authorization` header of responses to renew the token; tries to read `Date` for time correction.
- Fixed tray creation failing (`missing required key handler`): a `handler` is needed when creating the Menu too.
- Fixed the dictionary probe: the `url` of the index is a "locale → URL" object that was treated as a string, so every host failed; it now picks by the current locale.
- **Panel borders aligned with the native settings page** (measured from screenshots): removed the self-assigned background colour (so the native 10 px `#eed4b8` band on the left shows), the scroll container is inset 32 px on the right (slider 35 px from the frame, as native), padding fine-tuned.
- Added: Advanced → copy native style; `tools/LogSummary.bat` (statistics of the app's own log, to find which request received 80022); `docs/RELATED.md` (notes on related projects).

## 1.2.20
- Added "create icon / remove icon": creates a separate AUTO tray icon through Tauri IPC (right-click "Open AUTO panel"). The existing tray menu cannot be modified.
- The observer writes at start-up and with a heartbeat every minute, so the panel can tell "no data" from "not running".
- Emote mood suffixes follow the actual records: `pain`, `angry`, `threaten` (`threat` was a wrong guess before).

## 1.2.19
- The name probe follows the "dictionary file" (`DICT_HOST_FILE_NAME`): downloads the index and the dictionary, records the structure and searches for names.

## 1.2.18
- Added `observer.js`: injected into the pet main window and other windows to count native requests and `80022`; `inject.ps1` injects it automatically after the panel injection succeeds.
- Fixed character names showing in Japanese: the `id$N` constants are now used to map the locale; the `wt_roles` cache went to v2.
- Added "probe tray".

## 1.2.17
- `X-BLM-FRID` is generated anew for every request, its format following native.
- `renew-token` every 10 minutes.
- Added "request stats"; `80022` records now carry the number of requests in the last 60 seconds.
- Character names: parsed from the `select_role_*` constants of the main program file; emotes show "character・mood".

## 1.2.16
- The name probe now includes the fields and samples of the image catalog.

## 1.2.15
- Added "probe names"; "captures" the synthesis requests the app sends itself.
- Removed the extra atlas reload caused by guessing name fields.

## 1.2.14
- **Fixed too-dense requests:** sync at most once per 60 seconds, the mount loop no longer syncs every 2 seconds, the cooldown is checked before opening, 80022 pauses everything with random jitter, synthesis slowed down.
- Rarity names and colours follow the official ones: green = Common, blue = Uncommon, purple = Rare, gold = Epic.
- Pressing "Collapse" in AUTO no longer jumps away.

## 1.2.13
- Clones the native close button onto the panel; collapsed mode syncs (text, state class); the records and log use the same scrollbar as the panel; records show item names (tried to get them from the atlas API).
- ⚠️ Known problem: "reload atlas to get names" had no cooldown and reloaded every 2 seconds when the API had no name field (fixed in 1.2.14).

## 1.2.12
- The panel fits the native content area (position, rounded corners and background all taken from native); clicking another tab closes it at once; `place()` no longer resets the scroll position every 2 seconds.

## 1.2.11
- Redid the panel style with colours sampled from screenshots of the native UI (data rows, buttons, inputs, close button).
- Icon colour syncs live (MutationObserver + per frame).

## 1.2.10
- The icon is now a solid rounded lightning bolt made with a CSS mask; the AUTO button clones the native "Settings" button, so the style matches native.

## 1.2.9
- The sidebar AUTO button now clones the native button (replacing the approach of detecting a glowing node and comparing classes).

## 1.2.8
- Single-file `inject.js` (about 900 lines): token interception, auto open, open log, image mapping, synthesising duplicates, log copy, log redraw that keeps the selection.
- Details lost (see the note on sources above); the content comes from the handover document.
- ⚠️ Known problems: the navigation button looks different from native (solved in 1.2.9); names are still codes such as "Character 1006".

## 1.2.7
- The sidebar button now "borrows" the `className` difference of the native selected node: keeps the idle classes, only adds the selected classes, and the selected node is switched to the idle classes at the same time.
- No longer covers the background with transparency; the whole class set is replaced instead to avoid leftover borders.
- ⚠️ Known problem: if the idle sample caught the logo node, text ghosting and double highlighting appeared.

## 1.2.6
- The navigation overrides the background, shadow and text colour of the selected node with `!important`, restoring them one by one on close.
- The AUTO button gets the same shadow as the native ones.
- ⚠️ Known problem: `!important` could not cover the capsule on a child layer, leaving a "Settings" outline behind.

## 1.2.5
- Scans the whole navigation with computed style and suppresses every node that has a background colour, including child layers.
- The close button became a round `×`; panel background, cards and scrollbar use the colours sampled from native.
- Navigation font size, icon size and spacing enlarged to the native proportions.

## 1.2.4
- The panel is aligned with native across the board: cream background, frameless light cards, capsule buttons, thin scrollbar.
- Record rows no longer print the rarity twice (only the tag on the right is kept).
- The selected state became solid cream with dark brown text.

## 1.2.3
- The panel now closes only when `hashchange` really happens (400 ms safety), removing the flash of the old page when switching tabs.
- While the panel is open the background colour of the other navigation items is forced transparent.
- AUTO supports collapsing with a second click.

## 1.2.2
- The navigation item uses its own style (transparent background, square icon + text, slight hover brightening, background only while open).
- Decides in the `pointerdown` capture phase whether a click landed on the navigation, and if so closes the panel.
- Removed the "close on clicking another navigation item" listener that had been lost earlier.

## 1.2.1
- Navigation detection now looks at the three strings "Bag / Atlas / Settings" (the old check used "Online" while the real text is "Multiplayer", which made the whole check fail).
- The button is inserted right below "Settings", with the style copied from the Settings button.
- Does `refresh` before taking the value before opening, and waits 8 s after `70003`.

## 1.2.0
- The panel became a separate tab: an `AUTO` item is inserted in the left navigation and opens a full-page overlay aligned with the right edge of the navigation.
- No longer inserts into the settings-page DOM, which solves the panel being torn down by Vue after switching tabs.
- The base interval was lengthened to 15–22 s and the `80022` back-off start raised to 60 s.

## 1.1.9
- The asset base is now the root of the host (following `urljoin(host + '/', value)` of `sync_cache.py`).
- Both base candidates are tested before being adopted, and the one that returns 200 is taken.
- The image mapping cache carries a version number to avoid reusing an old base.

## 1.1.8
- Fixed 404: the base is derived from the asset catalog URL itself instead of the host used to fetch the pointer file.
- The log placeholder text hides once there is content; the run log is expanded by default.
- Caches got a version key and old mappings are invalidated automatically.

## 1.1.7
- The probe gained three live measurements: `fetch` status, `Image` loading, i18n availability.
- The `?` in a record row is only shown when the blob fails.

## 1.1.6
- Fixed `normType()` not stripping the `_atlas` suffix, which made every key prefix mismatch.
- Matches went from 0 to 899 / 899.
- The `TYPE` table gained the `_atlas` variants.

## 1.1.5
- Added a reverse index: scans `height_light_id` to build aliases.
- Separates the statistics of "direct hits" and "reverse hits".
- ⚠️ Known problem: the suffix was not stripped, so both were 0.

## 1.1.4
- The catalog also scans the `*_atlas` dicts.
- When the hits are 0 it fetches again from the other asset host.
- The probe prints the hit count and sample keys.

## 1.1.3
- Fixed retrying every second when `70006` has no `next_time`: now `+60s` and a 10 s pause.
- When `user/me` returns a future time it is taken directly as the cooldown basis.
- The type of a synthesis result is derived from the file-name prefix; old records lacking `asset_type` get it back from the atlas when drawn.

## 1.1.2
- The panel went back to a card at the bottom of the settings page, removing the floating `W` button.
- Expanded by default; "collapse" only folds the content and keeps the title row.
- The deepest container containing "display language / quit app" is used as the mount point.

## 1.1.1
- Removed the `findPrefix()` prefix guessing and went through the `height_light_id` mapping of `appearance_asset_host.json` → `appearance_asset.json`.
- Images load as blobs and are cached, falling back to a direct link only on failure.
- The asset host comes from `activity-config`, with an `api-mc-` fallback added.

## 1.1.0
- Export got `flash()` feedback (the title row flashes the number of entries).
- The log updates only when its content changes and restores the selection by relative offset from the end.
- The gap between two openings became a random 9–13 s; `80022` exponential back-off 30 → 300 s.

## 1.0.9
- The reward field is parsed from the raw `asset_id=X asset_name=Y rarity_type=Z` into "category id · rarity".
- Time became 24-hour.
- Record rows became structured `hrow`s and no longer print the raw string.

## 1.0.8
- The probe scans the image entries of `performance.getEntriesByType('resource')`.
- The output separates "item images" from "others".

## 1.0.7
- Added a "probe images" button that lists the actual `src` of the page's `img` elements.
- Added an automatic test of prefix candidates that remembers the one that works.
- Confirmed that the atlas API has no name and image fields.

## 1.0.6
- Atlas keys carried `.png` and did not match the record values, so `info` was always null.
- `key()` now strips the extension before comparing.

## 1.0.5
- Fixed `ReferenceError: copy is not defined`: renamed to `copyLog` and pasted the whole file again.

## 1.0.4
- Confirmed that `left_treasure_chest` / `right_treasure_chest` are Unix milliseconds (they were taken for seconds and the countdown showed 1.79e12).
- Now compared directly with `Date.now()`.

## 1.0.3
- `render()` overwrote the button `className`, wiping the `run` / `syn` identifiers so the text did not update.
- Uses the `.run` / `.syn` selectors with full class strings instead.

## 1.0.2
- The button `onclick` did not fire (the app calls `stopPropagation` in the capture phase of `document`).
- Everything is now dispatched from the `document` capture phase through `data-wt-act`.

## 1.0.1
- The panel could not be clicked at all (`-webkit-app-region: drag` swallowed the events).
- The panel and all its children are marked `no-drag`.

## 1.0.0
- First release. Three programs (`WuwaTappoAuto.bat` / `inject.ps1` / `inject.js`); the version number was changed from `v76` of the handover document to `1.0.0`.
- Injection channel: HKLM policy key + `--remote-debugging-port=0` + reading the port from `DevToolsActivePort`.
- Features: token interception, auto open, open log, log, export, atlas loading.
- The panel is injected at the bottom of the settings page in the native card style.
