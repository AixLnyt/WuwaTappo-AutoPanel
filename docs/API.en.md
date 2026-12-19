> [繁體中文](API.md) | [简体中文](API.zh-CN.md) | **English**

# API reference

This document collects the HTTP API used by the front end of Wuwa Tappo (Global) and the behaviour we measured. The API is **undocumented** and may change after any official update. For the front-end structure and data sources see [INTERNALS.en.md](INTERNALS.en.md).

**Evidence levels:** ✅ observed directly　🔶 inferred　❓ unverified

## 1. Hosts

| Purpose | Address |
|---|---|
| API | `https://api-wutheringwaves-wuwatappo.kurogames-global.com` |
| API fallback | `https://api-mc-wuwatappo.kurogames-global.com` (switched to automatically when the main host fails) |
| Images / resources | `https://mc-wuwatappo.kurogames-global.com` (taken from `assets_host` in `activity-config`) |
| Resource fallback | `https://wutheringwaves-wuwatappo.kurogames-global.com` |

API path prefixes: `/api/frontend/` (login required) and `/api/common/` (public).

## 2. Request headers

```http
Authorization: Bearer <kuro_infoToken>
X-BLM-CID: <session fingerprint, localStorage.KURO_YCK_REQ_CID>
X-BLM-FRID: <a new random value for every request>
Content-Type: application/json            (POST only)
```

| Header | Description |
|---|---|
| `Authorization` | The server also issues a new token in the **response header** `Authorization` (CORS `Access-Control-Expose-Headers` exposes it); since 1.2.21 we update whenever we see one. `kuro_infoToken` is an **HttpOnly** cookie that `document.cookie` cannot read. How we get it: hook `XMLHttpRequest.prototype.setRequestHeader` (the app uses axios) and `window.fetch` and intercept `Authorization`; fallback: a 64-digit hex string in cookies / localStorage / sessionStorage |
| `X-BLM-CID` | The app stores it in `localStorage.KURO_YCK_REQ_CID` (✅). **Not required:** Auto-Claim succeeds without sending it at all (✅ source code). 🔶 Another project's notes say it comes from the response header `x-request-id`. This project only sends it when the app already has one, and never writes it |
| `X-BLM-FRID` | **A new value for every request** (✅ Auto-Claim source: `uuid4().hex`, 32 lower-case hex digits). This project <= 1.2.16 sent one fixed value for its whole lifetime, which the server may treat as duplicate requests; since 1.2.17 every request gets a new value, in the format of the most recently intercepted native value (UUID or 32-digit hex) |

**Headers the server announces as allowed** (CORS `Access-Control-Allow-Headers`, ✅ from the old handover document): `Authorization, Timestamp, Signature, Token, Ver, Version, AppKey, lang, istest, pre-release`. `Timestamp` / `Signature` / `AppKey` look like signing headers, but Auto-Claim succeeds with only `Authorization` + `X-BLM-FRID`, so no signature is actually needed.

**Headers native requests really carry** (✅ recorded by the observer in the pet window): `accept, authorization, content-type, x-blm-cid, x-blm-frid`; FRID is 32 hex digits and differs for every request. So native **does** send CID, the server just does not enforce it. You can re-verify this in your environment with *Request stats* in the panel's developer tools.

Token lifetime 🔶 about 15 minutes (sliding expiry). The official client calls `user/renew-token` before every request; this project renews every 10 minutes.

## 3. Endpoints

Responses are always `{ "code": <number>, "data": … }`; `code` `0` (or `200`) means success.

### 3.1 Account and chests (`/api/frontend/`)

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `user/me` | — | Account data, see the table below |
| GET | `user/renew-token` | — | Renew the token |
| POST | `user/logout` | `{click_num}` | Sign out; the points must not be lower than the server value |
| POST | `chests/open` | `{place, click_num}` | Open a chest |
| POST | `bags/list` | `{}` | The bag; every entry of `data[]` has `asset_id`, `asset_type`, `rarity`, `quantity` |
| POST | `assets/synthesis/same-level` | `{asset_ids:[5 ids]}` | **Same-tier synthesis:** 5 items of the same kind and rarity produce an item of the same rarity ✅ |
| POST | `assets/synthesis` | ❓ | **Tier-up synthesis:** 🔶 10 items for a higher rarity; the body field name is unverified (maybe `ids` or `asset_ids`). Do it once by hand on the app's synthesis page and the run log will "capture" the real body |
| GET | `assets/favorites` | — | Favourites |
| POST | `assets/favorites/cancel` | `{asset_id}` | Remove a favourite |
| POST | `assets/role/emote` | `{asset_id}` | Change the emote |
| POST | `assets/role/character/role` | `{asset_id}` | Change the character |
| POST | `assets/role/accessory/accessory` | `{asset_id}` | Change the accessory |
| POST | `redeems/use` | `{code}` | Redeem code |
| GET | `presets` | — | Presets |
| — | `rooms*`, `/socket.io` | — | Multiplayer (rooms and socket.io events, not documented yet) |

**`data` of `user/me`**

| Field | Type | Description |
|---|---|---|
| `total_click_count` | number | Server-side cumulative total clicks (gross) |
| `total_click_consume` | number | **Consumed points.** Available points = `total_click_count − total_click_consume` (✅ Auto-Claim) |
| `left_treasure_chest` | number | Cooldown end of the upper chest, **Unix milliseconds** |
| `right_treasure_chest` | number | Cooldown end of the lower chest, **Unix milliseconds** |

**`chests/open`**

```json
{ "place": "left", "click_num": 9000000000931634 }
```

- `place` only accepts `left` (upper chest) or `right` (lower chest); other values and extra parameters are ignored.
- `click_num` is the **cumulative total**; it must be >= the server's `total_click_count` and is **monotonic non-decreasing** (✅). The official client and Auto-Claim send "the current total", and the server decides whether it can open by "available points >= 1000" (✅). **In practice it must not equal the total exactly:** the server's total keeps growing with the user's real keyboard and mouse input (socket `rc` events, about 2 per second), so even a tiny gap between syncing and sending returns `70003`. 1.2.21 hit `70003` eleven times in a row because of this (✅ measured). Since 1.2.22: `click_num = total + margin`, the margin starts at 200, doubles when rejected (up to 4000) and shrinks step by step after successes, and a sync always happens before opening.
- On success `data` contains `asset_id`, `asset_name`, `asset_type`, `rarity_type`, `click_consume`; after success that chest starts its cooldown.
- Every opening consumes 1000 points.

### 3.2 Public data (`/api/common/`) and resources

| Method | Path | Description |
|---|---|---|
| GET | `/api/common/atlas` | The atlas, 899 entries, **no token needed**. Fields and samples in [INTERNALS.en.md §5.1](INTERNALS.en.md#51-atlas-api-get-apicommonatlas) |
| GET | `/api/common/activity-config` | Healthcheck; returns `data.assets_host`, `data.assets_json_ts` |
| GET | `{resource host}/app/json-host/appearance_asset_host.json` | Image catalog index, `{ "url": "…appearance_asset.json?t=…" }` |
| GET | the `url` of the index above | The image catalog; structure in [INTERNALS.en.md §5.3](INTERNALS.en.md#53-image-catalog-appearance-asset-catalog) |
| GET | `{resource host}/app/json-host/<DICT_HOST_FILE_NAME>` | 🔶 The "dictionary" index, may contain names; the file name is inside the main program file, see [INTERNALS.en.md §6.3](INTERNALS.en.md#63-dictionary-files-the-real-source-of-names) |

Image URL = `{resource host}/` + the `url` of a catalog entry, e.g.
`https://mc-wuwatappo.kurogames-global.com/character/41dd9bb6-2191-405b-be64-e09cb969add6.png?v=1791270689726` (✅ returns `200 image/png`, 560×560).

## 4. Response codes

| Code | Meaning | How we handle it |
|---|---|---|
| `0` / `200` | Success | — |
| `10002` | Unauthorized (no `Authorization` sent) | Authentication class (✅ curl test in the old handover document: `401 {"code":10002,"message":"Unauthorized"}`) |
| `10003` | Invalid token | Sign in again or grab the token again (`401 {"code":10003,"message":"Invalid token"}`) |
| `90002` | Authentication class (Auto-Claim treats it as "sign in again") | Handled like `10002` / `10003` |
| `10007` | Requests too dense / forbidden | Slow down and wait for it to lift |
| `10038` | Logout points lower than the server value | Use the current total (forced sync) |
| `60003` | Redeem code already used / chest not unlocked | — |
| `70003` | Client points lower than the server value | Force a sync, send again, pause 8 s |
| `70004` | No chest at the moment | Wait for the cycle to produce one |
| `70005` | No available points | Add 1000 points and send again (automatic since 1.2.21) |
| `70006` | Chest on cooldown | Read `data.next_time`; wait 60 s if absent |
| `70008` | ❓ Two contradicting claims: "activity not started" or "malformed request" | Unverified |
| `80020` | The toast text is the same "Network busy, please try again later" (✅ screenshot `[80020]`; the user first described it as "network error", which the screenshot disproved); appears in the socket `cr` ack | See below |
| `80013` | ❓ Only seen in the socket `cr` ack, mostly the first ack after a reconnect | See below |
| `80022` | Network busy, please try again later (✅ toast screenshot; same text as 80020); can appear both over HTTP and in the socket `cr` ack | See below |

### 80022 (network busy)

The app pops up a toast window (`#/toast`) saying "Network busy, please try again later [80022]".

**New evidence from the app log (✅ the user's `Wuwa Tappo.log`, 12,392 lines, 2026-11-23 to 12-01; analysed on 2026-12-02)**

- **The log time is UTC.** The boot time `12-01 16:05:36` in the log matches the injection time `12-02 00:05:48` (UTC+8) in the user's local log.txt. Add your time zone when comparing times.
- In this log 80022 is **not an HTTP response code:** the `[API]` failures are only `chests/open` 70006 ×2, 70003 ×1 and `bags/list` 10002 ×1, **no 80022 at all**. 80022 appears in lines of the form `[SOCKET] ack cr c=<code>`, 3,536 of them: `80022` ×3,321, `80020` ×199, `80013` ×16.
- `cr` is a socket.io event sent **about every 30 seconds** (gap between consecutive acks: 30 s ×3,010, 31 s ×245, the rest 90 / 120 s and a few long gaps caused by sleep or shutdown). Successful acks are not logged, so every ack in the log is an error code; there is no 60-second hole during a bad period, which means **every single `cr` failed during that time**.
- **The pattern in a bad period is very regular:** one round is 60 acks (30 minutes): first 3 × `80020`, then 57 × `80022`, repeated forever (the longest connection had 1,273 entries, the sequence being `AAA` + `B`×57 repeated). The first ack after each reconnect is usually `80013`.
- **When a connection enters the bad state is not fixed:** 6, 31, 92, 241 and 393 minutes after connecting (5 connections); before that nothing is logged (success is not logged).
- Reconnect storms: `11-26 10:45–10:52` and `11-30 01:42–01:48` (local time) each have a series of `transport close` events, reconnecting after 5–10 s each time. The log has **no app boot (`boot`) lines** in these two periods, so they were not caused by restarts; the cause is unknown (network, wake from sleep or the server side, none verified).
- Another event unrelated to 80022: at `12-01 16:09:57` (local time) the app's WebView2 browser process exited with `0xC0000005`, 3 seconds after the app booted and 7 seconds **before** `inject.ps1` started, followed by `CDP not answering` in log.txt. So this crash happened **before** our injection; cause unknown, the next start (`12-02 00:05`) was fine.
- The update problem no longer reproduces: 1.0.6 installed, the server announces 1.0.6, the log says `up_to_date`.

**Interpretation (🔶)**

- The toast text of 80020 and 80022 is **the same**, so the toast alone cannot tell which code it was; read the `[code]` at its bottom right. In the log 80022 comes every 30 seconds and 80020 three times every 30 minutes; the toasts the user sees are far rarer than every 30 seconds, so the toast is not shown for every error ack (there is throttling, or it is only shown in some cases); which code and which condition triggers it is unconfirmed. Judge it with the toast times and `[code]` listed by "Request stats" against the ack times in the log (remember UTC).

- 80022 is most likely the ack result of the `cr` heartbeat, and a **regular state** rather than an occasional rate limit: the 30-minute rhythm matches the chest cooldown (30 minutes), but there is **no evidence** of a causal link, and no way to tell whether it is related to this tool.
- The observer used to scan every string message and **never found `80022`** (whether that observation period overlapped the bad periods of the log is not recorded). If it did overlap, the code does not appear literally in the socket messages (perhaps the front end converts an ack timeout / error into 80022), or the ack is a binary message (the old observer skipped those). The 1.2.24 observer records ack samples and shapes and counts binary messages to tell these cases apart.
- The log does not record this tool's request times (success is not logged), so "bad period starts" cannot be compared directly with "we opened a chest". A controlled experiment is needed (below).
- 1.0.6 adds "randomly send emotes while typing", "randomly change character and accessory" and "PS5 controller input", which may change socket traffic. The log does not record when the app went from 1.0.4 to 1.0.6, so before / after cannot be compared.

**Next steps (in order)**

1. Run 1.2.24 or later until a toast appears (or the log shows an `80022` ack), immediately open the developer tools and press "Request stats", and paste "WebSocket ack / connect error shapes" and "latest acks". With the real content of the ack we can tell who produces the code. Since 1.3.1 please also press "Copy timeline" and paste the JSON: it contains, for each of our openings, how far the `click_num` we sent was above the server total, the per-minute counts of `rc` / `cr` / acks and the toast times, so it can be lined up directly with the app log (UTC).
2. Controlled experiment (same length each, e.g. 3 hours; count the error codes of `ack cr` and the toasts): A = `RestoreDefaults.bat`, then just open the app, no injection; B = injected but "Auto open" off; C = injected with "Auto open" on. A against B shows whether the observer and panel matter, B against C whether auto-open matters.
3. After each run, run `tools\LogSummary.bat` (since 1.2.24 it lists per-day counts, gaps and the sequence of codes), remembering the log time is UTC.

**Known (✅)**

- In a measured 213 minutes this tool sent only 222 × `user/me`, 16 × `chests/open` and 21 × `renew-token`, **all 16 openings succeeded**, and no request of ours received 80022.
- The toast still appeared, so at least part of it comes from **requests of the native pet window itself**, which the panel window cannot see.

**Problems that once made our requests too dense (fixed)**

- The main loop synced `user/me` every second, and the 2-second mount loop synced again (about 1.4 per second).
- A bug in 1.2.13 made the atlas reload every 2 seconds.
- A fixed `X-BLM-FRID`.

**Things that were tried but did not solve it** (recorded in the [CHANGELOG](../CHANGELOG.en.md))

- 1.1.0: 9–13 s random gap between two openings, exponential back-off on 80022 from 30 to 300 s.
- 1.2.0: gap lengthened to 15–22 s, back-off start raised to 60 s.
- These only adjusted the rhythm of "opening", yet 80022 still appeared; only later did we find that the sync and atlas request loops were the main cause of our excess requests.

**Measured (✅):** 1.2.21 ran for about 100 minutes without `80022`; this is a single sample and does not prove the problem is solved.

**User observation (✅):** when the whole panel is opened, the 80022 toast **moves together with the panel**. The toast is positioned by "the window that is currently open", so this only explains where it appears, not which window sent the request.

**Hypothesis to verify (🔶):** the user is the host of their own room, and the pet keeps syncing position, chests and total points over socket.io (fields in [INTERNALS.en.md](INTERNALS.en.md#8-multiplayer-socketio-fields)). Opening through the API changes the server-side chest and point state while the pet itself (not notified) keeps syncing the old state, so the server may answer 80022. The observer now records WebSocket event names and messages containing 80022 to verify this.

**The most direct clue: the app's own log (✅)**

The app writes failed requests to `%LOCALAPPDATA%\com.kuro.wuwatappo.global\logs\Wuwa Tappo.log`, in the form `[ERROR][app] [API] POST api/frontend/chests/open code=70006 request_id=…` (successes are not printed). Running `tools\LogSummary.bat` summarises which endpoints and codes failed, the lines containing 80022 and the socket events, and saves them to `tools\log-summary.txt`.

**Evidence so far (✅ the user's long 1.2.21 observation)**

- Native HTTP made only `common/activity-config`×21, `common/atlas`×3, `frontend/bags/list`×4 and `frontend/user/me`×5 in about 28 hours, with **no non-zero response code at all** (the observer's XHR/fetch never recorded `80022`).
- No WebSocket text message contained the string `80022` either (yet `ack cr c=80022` is abundant in the app log; how the two fit together is described above under "New evidence from the app log").
- Still the user saw the toast: **rarely right after starting, more and more as it ran longer.**
- Inference 🔶: `80022` may not be (only) an HTTP response code but a code the front end generates itself when the connection misbehaves, e.g. a socket disconnect / reconnect or a request timeout. We now compare the toast times with the WebSocket disconnect times to verify this.

**Current diagnostic tools**

- `observer.js` is injected into the pet window and other windows and records the endpoints, response codes, `80022` events and header names of native requests.
- *Request stats* in the panel's developer tools aggregates this data; on 80022 the log gets "this tool / native count in the last 60 s", and the event (time and action) is stored in `localStorage.wt_busy`, which survives restarting the app.
- The observer is also injected into the **toast window** and records every message shown and its time, plus the WebSocket connection count and disconnects / errors (`close` code, `error`), to line up "when the toast appeared" with other events.
- Control experiment: do not run `WuwaTappoAuto.bat`, just open the app and leave it for a while to see whether the toast still appears.

**Still unconfirmed (❓):** which native request triggers it, and whether it has to do with us pushing the server-side `click_num` very high.

## 5. Game mechanics

- `click_num` is a **cumulative total** and can only go up. Beyond `Number.MAX_SAFE_INTEGER` (about 9.007×10¹⁵) JavaScript numbers can no longer represent it exactly and the client display freezes at `999999999999999+`; this is irreversible but harmless. Always compute with `Math.floor`.
- The two chests are **stacked vertically** in the game: `left` = upper, `right` = lower.
- The cooldown is about 1800 seconds; each 30-minute active cycle produces 1 chest, at most 2 are banked, and the timer pauses while both slots are full.
- **Points only go up:** the server rejects a `click_num` lower than the current total (`70003` / `10038`), so the displayed total can only increase and never be lowered; the margin we over-report with every opening also accumulates. This is a server rule, not a bug.
- There is no known way around the cooldown: `place` only has two values, extra parameters are ignored, `PUT user/me` returns 405, signing in again does not reset it, and `activity-config` is only a healthcheck.
- Beginner guarantee: the first opening always yields a character, the second always an accessory; the exclusive emotes of a character only enter the drop pool once you own that character.
- Starting gifts: the character "Rover (male / female) · Classic", the accessory "Abu", and the emotes "Abu · Happy / Exert / Hurt / Dazed / Angry / Surprised / Threaten / Smug".

### Rarity

| Colour | Chinese | English | Opening chance | Atlas total |
|---|---|---|---|---|
| Green | 普通物品 | Common | 90% | 489 |
| Blue | 非凡物品 | Uncommon | 9.5% | 282 |
| Purple | 稀有物品 | Rare | 0.49% | 118 |
| Gold | 史詩物品 | Epic | 0.01% | 10 |

The `rarity` field of the API is inconsistent in case (`common`, `Uncommon`, `Rare`, `Epic`); lower-case it before comparing.

## 6. Request pacing of this project

| Action | Frequency |
|---|---|
| `user/me` sync | Automatic sync at most every 60 s; a forced sync only after a successful opening, `70003` or `10038` |
| `user/renew-token` | Every 10 minutes (checked together with the sync) |
| Opening | Only when each side's cooldown has ended; 15–22 s between two (with jitter); the cooldown is checked before sending |
| Synthesis | 2.5 s between steps; stops immediately on `80022` |
| Atlas / image catalog | Once each at start-up; retried every 120 s only on failure |
| `80022` back-off | About 60 → 120 → 240 → 300 s (±20%), all automatic requests pause meanwhile |
| Back-off after a failed opening | Login expiry (`10002` / `10003` / `90002`) starts at 60 s, `10007` at 120 s, network errors at 15 s, doubling each time up to 600 / 600 / 120 s (±20%), pausing everything; `60003` (300 s start, cap 1800 s) and unknown codes only delay that side's chest; reset after a success (since 1.3.2) |

## 7. Tauri IPC permissions (panel window, historical measurements)

We once tried to use Tauri IPC to create a separate tray icon (so the user could open AUTO from the bottom right). It turned out redundant and flawed (after opening from the tray you could not switch to other tabs) and was **removed**, but the measured permissions are kept as a record (✅):

| Command | Result |
|---|---|
| `plugin:tray\|get_by_id` | Allowed (id=`main` returns `null`, there is no tray icon with that id) |
| `plugin:tray\|set_tooltip` / `set_menu`, `plugin:menu\|items` | Allowed (calling with an invalid rid only returns "resource id invalid", which means the permission check passed) |
| `plugin:menu\|new`, `plugin:tray\|new` | Allowed; creating a `Menu` **also needs a `handler`** (Channel), otherwise it returns `missing required key handler` |
| `plugin:image\|new` | Allowed (builds an image from raw RGBA); `plugin:image\|from_bytes` is unavailable (the `image-ico` / `image-png` Cargo features are missing) |
| `plugin:app\|default_window_icon` | **Not allowed** (`not allowed by ACL`) |
| `plugin:window\|unminimize` (and presumably `show`, `set_focus`) | **Not allowed** |
| `window.__TAURI__` | Absent (`withGlobalTauri` is not enabled); only `window.__TAURI_INTERNALS__` exists |

Conclusion: **the app's own tray menu cannot be modified** (it is built on the Rust side; JS cannot get at its menu or know its id); a separate icon can be created, but without permission to bring the window up it is of little use.
