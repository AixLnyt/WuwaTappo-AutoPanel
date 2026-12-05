> [繁體中文](INTERNALS.md) | [简体中文](INTERNALS.zh-CN.md) | **English**

# Front-end reverse-engineering notes

This document records the structure and data sources of the Wuwa Tappo (Global) front end, which is what the AUTO panel relies on. API details are in [API.en.md](API.en.md); the architecture of the program itself is in [DEVELOPMENT.en.md](DEVELOPMENT.en.md).

> **Version:** the observed app is **v1.0.4** (the "current version" on the settings page). Bundle file names (such as `index-CBYJTno0.js`) and the `$N` suffixes mentioned below **change with every version**; do not hard-code them, the program always finds things by structure.

**Evidence levels**

| Mark | Meaning |
|---|---|
| ✅ | Observed directly (DOM dump, run log, probe output) |
| 🔶 | Inferred from observations, not independently verified |
| ❓ | Unknown or unverified |

## 1. Tech stack

Source: the app's own "open-source notices" page (`#/oss-notice`) and the CDP version info.

| Layer | Content |
|---|---|
| Shell | Tauri 2 (2.10.3 per the handover notes), WebView2 (`Edg/157.0.4341.46` at run time) |
| Front end | Vue 3.5.34, vue-router 4.6.4, pinia 3.0.4, vue-i18n 11.4.2, axios 1.16.0, socket.io-client 2.5.0 |
| Tauri plugins | autostart, deep-link, dialog, log, opener, process, updater, notification, single-instance |
| Rust side | `rdev 0.5.0-2` (global keyboard / mouse listener, used to count clicks), `reqwest`, `rustls`, `windows 0.61.3`, `webview2-com` |
| Fonts | 975MaruSC, GenSenRounded, NanumGothic, Prompt (all SIL OFL 1.1) |
| Identity | bundle id `com.kuro.wuwatappo.global`; installed by default to `C:\Program Files\WuwaTappoGlobal\WuwaTappo.exe` (the tool does not depend on this location, see the detection embedded in `WuwaTappoAuto.bat`); the folders `com.kuro.wuwatappo.global` under `%APPDATA%` / `%LOCALAPPDATA%` do not depend on the install location |

HTTP goes through axios, i.e. **XMLHttpRequest**, so intercepting requests means hooking `XMLHttpRequest`, not just `fetch`.

## 2. Windows and routes

The app consists of several **independent WebView windows**, each one a hash route (✅):

| Route | Purpose | Notes |
|---|---|---|
| `#/` (`index.html#/`) | **Pet main window:** transparent, always on top; the pet, the chest buttons, the click count | Most native requests come from here |
| `#/panel` | **Panel window:** Bag / Atlas / Synthesis / Multiplayer / Settings | AUTO is injected here |
| `#/toast` | Toast window; shows messages like "Network busy, please try again later [80022]" | Triggered by errors of native requests |
| `#/login` `#/update` `#/about` `#/oss-notice` | Sign-in, update, about, open-source notices | Pop-up style |

Key points:

- The windows have **independent JS environments** but are **same-origin (`tauri.localhost`) and share `localStorage`**. `observer.js` uses this: it records requests in the pet window, writes them to `wt_net:<route>`, and the panel reads them back (see [DEVELOPMENT.en.md](DEVELOPMENT.en.md)).
- CDP's `/json` lists the target of every window, with the route in `url`; the injection script picks the panel by it (`*panel*`).

## 3. DOM of the panel window

✅ Taken from a real dump. The root is `main.panel-window-root.locale-tw` (`locale-<locale>` marks the current locale; the AUTO panel also uses it to decide which language to show, see DEVELOPMENT §11). The text on the sidebar buttons changes with the language, so the program does not rely on text and finds the buttons by the classes `.tab-btn__icon--bag / --atlas / --exchange / --room / --setting / --toggle` instead.

```
main.panel-window-root.locale-tw
├─ button.panel-resize-handle--n|s|e|w     resize handles on the four sides
├─ svg.panel-resize-corner--nw|ne|se|sw    resize handles on the four corners
└─ div.module-panel
   ├─ div.tab-bar                           left navigation
   │  ├─ div.tab-logo
   │  ├─ button.tab-btn  ×5                 Bag, Atlas, Synthesis, Multiplayer, Settings
   │  │    ├─ span.tab-btn__icon.tab-btn__icon--{bag|atlas|exchange|room|setting|toggle}
   │  │    └─ span.tab-btn__label
   │  └─ button.tab-btn (collapse)           icon--toggle
   ├─ div.module-content                    right-hand content area
   │  ├─ div.module-content__bg             background pattern, frame, rounded corners
   │  └─ div.module-block.<tab>-module > div.panel-content …
   └─ button.panel-close                    diamond close button at the top right
```

Behaviour (✅ unless marked otherwise):

- The **selected state** is the class `tab-btn--active`. Vue manages it; we only toggle it on the DOM (we never touch Vue state).
- Icons are drawn by CSS (`mask-image` / `background-image`), **not** `<svg>` or `<img>`, so after cloning a button we have to swap the icon ourselves (see `80-nav.js`).
- **Collapse:** natively it removes `.tab-btn__label` and changes the button state; pressing "Collapse" also **switches the tab to "Settings"** as a side effect. So the cloned button has to be synchronised against the native buttons every so often (`mirrorNav`).
- **Stacking:** `.panel-close` lives in the stacking context of `.module-panel`. An element on top of it (our panel, `position: fixed` with a huge `z-index`) covers it completely, and just adjusting `z-index` does not help. The fix is to clone a close button at the same position on the panel and forward clicks to the native one (`syncClose`).
- The app calls `stopPropagation` on events in the **capture phase** of `document`, so `onclick` attached to elements never fires; this project marks elements with `data-wt-act` and dispatches everything in one place in the `document` capture phase.
- Tauri's drag regions (`-webkit-app-region: drag`) swallow clicks, so the panel and all its children are set to `no-drag`.

## 4. DOM of the atlas page and the pet window

**Atlas page** (✅):

- Grouping: `.atlas-group` → title `.atlas-type`, in the form `Epic (0/10)` (owned / total) → `.atlas-list--virtual` (**virtual scrolling**, only visible items are rendered).
- Items: `.atlas-item`, with modifier classes `--unowned` `--active` `--clickable` and the categories `--emote` `--character_skin` `--accessory` (unowned ones carry the `_atlas` suffix); thumbnails `.atlas-thumb--{epic|rare|uncommon|common}`.
- `<img alt="name" src=".../character_atlas/<uuid>.png?v=…&t=…">`: **`alt` is the display name**, but virtual scrolling shows only a few entries at a time, so it is no good for collecting all names.
- Totals per rarity (✅, summing the titles gives 899): **Epic 10, Rare 118, Uncommon 282, Common 489**.

**Pet main window** (✅):

```
main.container
├─ div.room-cats-shell            pets of other players (multiplayer)
└─ div.pet-dock
   ├─ div.cat-wrap
   │  ├─ div.cat-mainbox.cat-stack      the pet itself, three images stacked:
   │  │    img.cat-stack__face   emote
   │  │    img.cat-stack__base   character
   │  │    img.cat-stack__layer  accessory (offset with transform)
   │  ├─ div.reward-anchor--left   > button.reward-btn    upper chest
   │  └─ div.reward-anchor--right  > button.reward-btn    lower chest
   └─ div.pet-info-container        click count (.text), gear (.settings-btn)
```

`html` carries the CSS variables `--window-opacity` and `--pet-scale`.

## 5. Data

### 5.1 Atlas API (`GET /api/common/atlas`)

✅ 899 entries, public. Fields: `asset_id`, `asset_name`, `asset_code`, `asset_type`, `star_level`, `region_code`, `series_name`, `rarity`. **There is no name and no image URL.** `star_level` is currently always 0, `region_code` and `series_name` are currently always empty strings.

```json
{"asset_id":2873,"asset_name":"role_1606_1006.png","asset_code":"1006","asset_type":"character_skin_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Uncommon"}
{"asset_id":2832,"asset_name":"emote_1212_triumph.png","asset_code":"1212","asset_type":"emote_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Rare"}
{"asset_id":1587,"asset_name":"accessory_1112.png","asset_code":"1112","asset_type":"accessory_atlas","star_level":0,"region_code":"","series_name":"","rarity":"Rare"}
```

### 5.2 `asset_name` naming rules

| Category | `asset_type` | `asset_name` | Meaning of `asset_code` |
|---|---|---|---|
| Character (skin) | `character_skin_atlas` | `role_<character id>_<skin id>.png`, e.g. `role_1606_1006.png` | **skin id** |
| Emote | `emote_atlas` | `emote_<character id>_<mood>.png`, e.g. `emote_1212_triumph.png` | **character id** |
| Accessory | `accessory_atlas` | `accessory_<id>.png`, e.g. `accessory_1112.png` | accessory id |

- `asset_type` **carries the `_atlas` suffix**; strip it before comparing.
- `rarity` is inconsistent in case: `common` (lower case), `Uncommon`, `Rare`, `Epic`.
- Counts per atlas category: emotes 504, accessories 135, character skins 260 (899 in total).

**Mood suffixes and their Traditional Chinese names**

| Suffix | Name (zh-TW) | Rarity | Evidence |
|---|---|---|---|
| `happy` | 開心 (happy) | Common | ✅ |
| `effort` | 用力 (exert) | Common | ✅ |
| `stunned` | 呆住 (dazed) | Common | ✅ |
| `idle` | 待機 (idle) | Common | ✅ |
| `surprised` | 驚喜 (surprised) | Uncommon | ✅ |
| `triumph` | 得逞 (smug) | Rare | ✅ |
| `pain` | 痛苦 (hurt) | Common | ✅ |
| `angry` | 生氣 (angry) | Uncommon | ✅ |
| `threaten` | 威脅 (threaten) | Uncommon | ✅ (not `threat`) |

The nine suffixes that actually occur in the atlas are `triumph, threaten, surprised, angry, stunned, happy, effort, pain, idle`, all mapped. When the atlas loads, the log has a line "Emote suffixes: …; unmapped: …", and any new suffix later shows up under "unmapped". The rarity grouping (Rare = triumph; Uncommon = surprised / threaten / angry; Common = the rest) is inferred from the grouping of the native atlas names.

**Skin id** 🔶: `1006` corresponds to the "Miratsu" series (Uncommon; in the atlas the series name is "<character name>・Miratsu"). The other ids (1001, 1003, 1004, 1005) all appear under Common; their names are unconfirmed.

### 5.3 Image catalog (appearance asset catalog)

✅ How to get it:

```
GET {assets_host}/app/json-host/appearance_asset_host.json   -> { "url": "…/app/asset-json/appearance_asset.json?t=…" }
GET that url                                                  -> the catalog JSON
```

The catalog has six dicts at the top level, all keyed by the `asset_id` string: `character_skin` (260), `accessory` (135), `emote` (504), and the matching `*_atlas` ones.

| Field | Description |
|---|---|
| `url` | Image path, **relative to the root of the resource host** (not `/app/asset-json/`), with a `?v=` cache version |
| `game_role_id` | The matching character id; 0 if none. Emotes and skins have a value |
| `height_light_id` | Only in `*_atlas` entries: the `asset_id` of the real (non-atlas) entry |
| `offset_x` `offset_y` `my_offset_x` `my_offset_y` | Offsets when the pet images are stacked |
| `body1` … | Extra layers of a character skin (nested objects, also with `url` and offsets) |

**The catalog has no name field at all** (✅ searching the whole catalog for `洛瑟菈, 得逞, 待機, 開心, Miratsu, 桃夭灼灼, 巨布偶` gave no hit).

Atlas id to image: `catalog[type][atlas_id].height_light_id` → `catalog[type][height_light_id].url`; URL = `{resource host}/` + `url`.

## 6. Where names come from

Neither the atlas API nor the catalog has names; the names are **in the front-end code**.

### 6.1 i18n constants (✅ already used for character names)

The main program file (`assets/index-<hash>.js`) bundles the text of all languages **directly as constants**, like:

```js
const select_role_1109$9 = "洛瑟菈", select_role_1501$9 = "漂泊者（男）", …
```

`$N` is a suffix added by rollup to avoid name clashes, **one set per language, the numbers change with the build**. Every set in the same file has `id$N="<locale id>"` and `lang$N="…"`, so those are used to map the language. Observed in v1.0.4:

| Suffix | `id` | `lang` | Language | Constants |
|---|---|---|---|---|
| `$1` | `pt` | `pt-BR` | Portuguese | 244 |
| `$5` | `kr` | `kr` | Korean | 233 |
| `$6` | `jp` | `jp` | Japanese | 233 |
| `$7` | `tw` | `zh-TW` | **Traditional Chinese** | 240 |
| `$8` | `en` | `en` | English | 217 |
| `$9` | `zh` | `zh` | Simplified Chinese | 239 |

(Only the six largest sets are listed; `$2`, `$3`, `$4` and other languages were not in the output.)

> ⚠️ **You cannot tell the language from the names alone.** Many character names in Japanese and Traditional Chinese are the same Han characters (such as 緋雪 and 白芷), and matching only such names picks the Japanese set; this once produced "モルトフィー・待機" in the log. The correct way is to map by `id$N`; the code is `pickRoleGroup` in `45-names.js`.

Constant prefixes of each set (✅ from the statistics):

| Prefix | Count | Content |
|---|---|---|
| `select_role_<character id>` | 55 entries + 1 label `select_role` | Character names |
| `select_series_<id>` | 7 entries + 1 label `select_series` | Series names, e.g. `1005` pixel series, `1006` creator collaboration series · Miratsu, `1007` costume series (Simplified Chinese wording) |
| `nav_bags` `nav_atlas` `nav_synthesis` `nav_rooms` | 1 each | Navigation texts |
| `synthesis_text_1…3` | 3 | "Materials needed for synthesis" etc. (Chinese sets only) |
| `id` `lang` | 1 each | Locale identification |

Confirmed character ids (✅): `1108` 緋雪, `1109` 洛瑟菈, `1103` 白芷, `1601` 桃祈, `1209` 莫寧, `1402` 秧秧, `1412` 西格莉卡, `1501` Rover (male), `1502` Rover (female). The full 55 entries are parsed from the main program file at run time and cached in `localStorage.wt_roles`.

### 6.2 How names are composed

| Category | Rule | State |
|---|---|---|
| Emote | `character name・mood`, e.g. `emote_1109_triumph` → 洛瑟菈・得逞 | ✅ |
| Regular skin | `character name・series name` (such as "洛可可・Miratsu", "愛彌斯・畫素"); the series name is looked up in `series[skin id]` | ✅ |
| Rare skin | A separate name without the character name (such as "桃夭灼灼", "呢絨夢", "星火永明（女）"); look up `character["role_<character>_<skin>.png"]` | ✅ |
| Accessory | A separate name (such as "巨布偶", "持刃貴族"); look up `accessory[accessory id]` | ✅ |

### 6.3 Dictionary files (the real source of names)

The main program file contains:

```js
function buildDictHostIndexUrl(e){ return `${normalizeAssetsHost(e)}/app/json-host/${DICT_HOST_FILE_NAME}` }   // DICT_HOST_FILE_NAME = "dict_host.json"
const DISPLAY_NAME_JOIN = "・";
```

The app downloads the dictionary JSON of the matching language and joins the names with "・". Structure and usage are in the next section. The app's `$i18n` (vue-i18n) **cannot be found** on the panel's `#app`, so `$t()` cannot be used directly; searching the front-end resources for "得逞" or "待機" only hits a hard-coded list on the "About" page, i.e. the names are not in the i18n constants but in the remote dictionary.

## 7. The dictionary (✅ probe output, already used for display names)

**Index** `{resource host}/app/json-host/dict_host.json` returns a `url` that is a "locale → URL" object; there are ten locales at the moment: `de, en, es, fr, jp, kr, pt_br, th, tw, zh` (Traditional Chinese is `tw`, Simplified Chinese `zh`). One JSON per locale: `/app/dict/<locale>.json?t=<timestamp>`.

**Top level of `tw.json`**

| Key | Entries | Content |
|---|---|---|
| `character` | 66 | **Character id → name** (`"1108":"緋雪"`, `"1109":"洛瑟菈"`…, about 55 entries) plus the **exclusive names of rare skins**, keyed `role_<character>_<skin>.png` (`"role_1304_1007.png":"桃夭灼灼"`, `"role_1209_1007.png":"呢絨夢"`, `"role_1501_1007.png":"星火永明（男）"`, `"role_1502_1007.png":"星火永明（女）"`…) |
| `emote` | 18 | Nine **mood → name** entries (`"happy":"開心"`, `"idle":"待機"`, `"pain":"痛苦"`, `"stunned":"呆住"`, `"surprised":"驚喜"`, `"triumph":"得逞"`…) + nine starting-gift emotes (`"emote_happy.png":"阿布 · 開心"` etc.) |
| `series` | 6 | **Skin id → series name:** `1001` Classic, `1002` 團團團團轉, `1003` ARE, `1004` CHUBBY, `1005` Pixel, `1006` Miratsu |
| `accessory` | 135 | **Accessory id → name** (`"1085":"持刃貴族"`, `"1089":"巨布偶"`…) |
| `default` | 7 | Messages (such as "The user is already in another room") |
| `web` | 290 | Texts of the "About" page and other web pages (HTML), unrelated to names |

**Composition rules** (code: `dictName` in `45-names.js`)

| Category | `asset_name` | Display name |
|---|---|---|
| Emote | `emote_<character>_<mood>.png` | `character[character]` ・ `emote[mood]` (洛瑟菈・得逞) |
| Rare skin | `role_<character>_<skin>.png` and `character` has this key | `character[that key]` (桃夭灼灼) |
| Regular skin | `role_<character>_<skin>.png` | `character[character]` ・ `series[skin]` (洛可可・Miratsu) |
| Accessory | `accessory_<id>.png` | `accessory[id]` (巨布偶) |

The dictionary is downloaded again every 24 hours (cached in `localStorage.wt_dict`). After the atlas loads, the log has a line "Name coverage: dictionary matched N / 899; unmatched examples: …".

## 8. Multiplayer (socket.io fields)

✅ From the old handover document (parsing the main program's cache file): the socket sync payload contains `room_no` (9-character room number, up to 20 players), `player_id`, `role_id`, `server_id`, `my_x`, `my_y`, `left_treasure`, `right_treasure`, `total_click`, `game_user`, `request_id`, `server_time`, `dk_http`, `assets_host`, `assets_json`.

- That is, the pet **keeps syncing its own chest and total-point state to the server**, which is why "the pet state was not updated after an API opening" may be linked to `80022` (see [API.en.md](API.en.md#80022-network-busy), 🔶 hypothesis).
- The old handover document confirms the front end has **no kick implementation at all**; no room-related HTTP endpoints were found.
- **Measured WebSocket** (✅ observer, 97 minutes): the host is the API domain itself (`api-wutheringwaves-wuwatappo.kurogames-global.com`). Events sent: `rc` ×11029, `cr` ×193, `rd` ×5, ping ×232; received: `rc` ×34530, `ro` ×3, messages of type `4` ×198 (these are socket.io acks, matching the 193 `cr` events; since 1.2.24 the observer records them as `(ack)`), pong ×232. **The meaning of the event names is unconfirmed;** `rc` is very frequent (about 2 per second), presumably continuous reporting of clicks and syncing of the other people in the room, 🔶.
- **Pinia** (✅ observer): the pet window has a store `GlobalState` with the fields `userInfo, loginInfo, requestCode, insideUrl, gamepkgId, nowTime, lang, userInfoShow, needReload, countdownEndTime, sdkPlayerQuery, localClickCount, serverClickSpend` (the numeric fields `localClickCount` and `serverClickSpend` were both 0 at the time). To make the pet show the server-synchronised state, these fields are the most likely thing to update; not verified yet.
- **Native request headers** (✅): `accept, authorization, content-type, x-blm-cid, x-blm-frid`; FRID is 32 digits (hex, different for every request). Within one minute the native window made only `common/atlas`×1 and `frontend/bags/list`×2.
- The official **v1.0.5** is out (🔶 per the Wuwatappo_Helper notes); the new version has kicking, host transfer and so on, so room-related endpoints may exist in the new version. We observed v1.0.4.
- Account: the `id` in `user/me` is an auto-increment database number (5 digits); `player_id` is the in-game UID.
- The app's own log: `%LOCALAPPDATA%\com.kuro.wuwatappo.global\logs\Wuwa Tappo.log` (`[API]` is only printed on failure; there are also `[SOCKET]` and `[AUTH]`).
- WebView2 cache: `%LOCALAPPDATA%\com.kuro.wuwatappo.global\EBWebView\Default\Cache\Cache_Data\data_*` lets you read the main program's source.

## 9. Open questions

- The nine starting-gift emotes (`emote_happy.png`…) in the dictionary's `emote` are not used at the moment (they belong to the accessory "Abu", which is not in the atlas).
- Tray menu: the original menu cannot be modified; the separate-icon approach was removed; measured permissions in [API.en.md §7](API.en.md#7-tauri-ipc-permissions-panel-window-historical-measurements).
- Update window: why the official new version did not pop up an update window is unconfirmed (see `tools\CheckUpdate.bat`). The update address inside the main program file is `https://wutheringwaves-wuwatappo.kurogames-global.com/app/json-host/latest-global_host.json` (✅).
- The trigger condition of `80022`: the native pet window receives it as well, see [API.en.md](API.en.md#80022-network-busy).
- The chest buttons on the pet itself do not refresh right away after an API opening (the app's own state is not notified).
