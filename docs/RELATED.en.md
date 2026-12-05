> [繁體中文](RELATED.md) | [简体中文](RELATED.zh-CN.md) | **English**

# Notes on related projects

Notes on the projects other people have written for Wuwa Tappo, with two goals: find endpoints and techniques we have not used, and look for clues about `80022`. Every finding is marked with its source and an evidence level (✅ read the source code or documents directly, 🔶 inferred from documents, ❓ not read).

> This is "the part that has been read". A project or file marked ❓ was not read because fetching was restricted or the source was not read; it does not mean it has no content.

## Overview of projects

| Project | Type | How much was read |
|---|---|---|
| [AAA-Battery/WuwaTappo-Auto-Claim](https://github.com/AAA-Battery/WuwaTappo-Auto-Claim) | Python, auto-claims chests, also uses CDP + an HKLM policy key | ✅ README and `core.py` |
| [gufei233/WuwaTappoUID](https://github.com/gufei233/WuwaTappoUID) | GsCore bot plug-in: account, atlas, 24-hour auto-opening and synthesis | ✅ README, `docs/SYNTHESIS.md`; ❓ source code |
| [DanielToyama/WuwaTappoNative](https://github.com/DanielToyama/WuwaTappoNative) | Native rewrite of the pet (supports the CN and global servers) | 🔶 README, PR #1, release notes; ❓ source code |
| [Fantasicrap/Wuwatappo_Helper](https://github.com/Fantasicrap/Wuwatappo_Helper) | **Modified official exe** (v1.0.5): connection management, input mapping, auto-opening | 🔶 README |
| [kano0222/WuwaTappo-helper](https://github.com/kano0222/WuwaTappo-helper) | Background idle tool: connects to the pet over CDP, tops up points, auto-claims | 🔶 README |
| [Chuniex-0631/WuwaTappo-Companion-Tools](https://github.com/Chuniex-0631/WuwaTappo-Companion-Tools) | C#, UI Automation: F24 auto-clicker, dual-slot chest monitor | 🔶 README (does not use the API) |
| [Averionx/WuwaTappo-FullAtlas](https://github.com/Averionx/WuwaTappo-FullAtlas) | Modified front end, full local atlas | 🔶 README; analysed earlier |
| [i02Zane/WuwaTappoPlus](https://github.com/i02Zane/WuwaTappoPlus) | CDP injection script | 🔶 README summary |
| [Henoru/AutoWuwaToppa](https://github.com/Henoru/AutoWuwaToppa) | API-level auto-clicking and opening | 🔶 README (summary of the reverse-engineered protocol) |
| [To0Ru/AutoTappo](https://github.com/To0Ru/AutoTappo) | Native window clicking | ❓ content not read yet |

## 1. The opening flow (from Auto-Claim's `core.py`, ✅)

**`user/me` has a field we did not use, `total_click_consume`**

- `total_click_count`: the **cumulative total points (gross)**.
- `total_click_consume`: the **consumed points**.
- Available points = `total_click_count − total_click_consume`. Opening needs available points >= 1000, and after success `consume` goes up by 1000.

**The `click_num` of `chests/open` is "the current cumulative total", not +1000**

Auto-Claim sends `click_num = gross` and only sends when enough points are available. Our old versions (<= 1.2.20) sent `total + 1000` for every opening, i.e. over-reported 1000 points each time. Since 1.2.21: when available points >= 1000 the current total is sent directly; only when they fall short or `70005` arrives are 1000 added.

**Headers only need `Authorization` and a new `X-BLM-FRID` for every request**

- `X-BLM-FRID` = `uuid4().hex` (32 lower-case hex digits, no hyphens), **regenerated for every request**. This confirms our 1.2.17 change.
- **`X-BLM-CID` is not sent at all and requests still succeed.** So CID is not required; since 1.2.21 we only send it when the app already stores one, and we **no longer write our own value into `localStorage.KURO_YCK_REQ_CID`**.
- It also sends `Accept: application/json`, `Origin: http://tauri.localhost` and a custom `User-Agent` (an external program identifying itself; we do not need it inside the browser).

**Timing and retries**

- It uses the response's `Date` header to correct the server time and waits **1 more second** after the cooldown ends before sending (so a server that judges by whole seconds does not fire early). We now wait 1.5 s extra; the browser usually cannot read a cross-origin `Date` header, so we keep the approach of local clock plus buffer.
- The polling interval is at most about 30 seconds; the two chests are handled **one after the other**.
- Error classes: auth codes `{10002, 10003, 90002}` (**`90002` was one we did not recognise**); `70003–70006` wait about 30 s and retry; other rejections wait 120 s; a non-200 HTTP status counts as a transport error and is retried later.
- **No special handling for `80022`;** it just falls under "other" and waits 120 s. So it gives no reason for 80022.

**Note: the "current total" cannot be sent exactly**

After we did exactly that in 1.2.21, the user received 11 consecutive `70003` (points lower than the server value) while typing. The server's total keeps growing with real input; Auto-Claim can do it because it sends immediately after syncing and also maintains the local pending points in the Pinia store. 1.2.22 changed to "total + adaptive margin" (see [API.en.md](API.en.md#31-account-and-chests-apifrontend)).

**Syncing with the front-end state**

Auto-Claim updates the **main window's Pinia store** over CDP so the points and chest state shown on the pet match the server, and hides the chest controls during auto-claiming so the user cannot click by hand. That is exactly the fix for our known limitation "the chest button on the pet does not refresh after an API opening". We still do not know the store's id and field names: the 1.2.21 observer records the Pinia store ids, field names and the values related to chests / points (excluding token fields) in the pet window; once collected we will implement the sync.

## 2. Synthesis (from WuwaTappoUID's `docs/SYNTHESIS.md`, ✅)

| Kind | Endpoint | Condition |
|---|---|---|
| **Tier-up synthesis** | `assets/synthesis` | **10 items** of the same category and rarity → one tier up |
| **Same-tier synthesis** | `assets/synthesis/same-level` | **5 items** of the same category and rarity → another item of the same rarity |

- Favourites are skipped; at least 1 of every item is kept.
- The bag is refreshed after every success.
- The field name of the request body is not written in the document (❓). For same-tier we have confirmed `{asset_ids:[…]}`; for tier-up we assume the same, and the panel's "capture" can still confirm it by doing one by hand in the app.

## 2b. Design points of other projects

- **kano0222 (background idle tool, 🔶 README):** "do not top up or claim while the connection failed or while waiting to retry"; **do not resend operations with an unknown result** (on a timeout or lost response compare with the server state first instead of resending); the chest countdown follows the server state.
- **Wuwatappo_Helper (🔶 README):** auto-chest is off by default; **wait at least 5 more seconds after the countdown ends** before claiming, check the claim conditions, and retry with back-off after a failure (our 1.2.22 also uses 5 seconds); the names it shows come from the official dictionary (character names, series names), consistent with the dictionary structure we found. It is a modified exe (v1.0.5); the official v1.0.5 already has kicking, host transfer and more.
- **Companion-Tools (🔶 README):** does not use the API; uses UI Automation and F24 clicking; treats the number shown on the pet as the "available points balance", with 1000 per chest and 2000 for both, consistent with `total_click_count − total_click_consume` of `user/me`.

## 3. Account and other fields

- `user/me`: `id` is an auto-increment database number (5 digits); `player_id` is the in-game UID (9–10 digits). (WuwaTappoNative PR #1, 🔶)
- On the global server the WebSocket and the API share a domain; the asset download host is `https://wutheringwaves-wuwatappo.kurogames-global.com`. (same source)
- WuwaTappoUID offers server-side 24-hour auto-opening and synthesis, i.e. calling the same endpoints heavily for a long time also works, which means **call frequency alone is not a necessary cause of 80022** (🔶, its retry and alert logic was not read).

## 4. Conclusions about 80022

So far **no project explains the cause of 80022**. What we can be sure of:

1. The request rates of the other projects are similar to ours after the fixes (about once per 30 minutes per side, `user/me` about every 30–60 seconds), and they do not handle it specially.
2. We had three differences from the official client, all fixed: the fixed FRID (1.2.17), the unnecessary `X-BLM-CID` (1.2.21), and the `click_num` that over-reported 1000 points each time (1.2.21).
3. The native window receives 80022 itself, so the cause cannot be sought only in our requests.

For the diagnostics that follow, see [API.en.md](API.en.md#80022-network-busy).
