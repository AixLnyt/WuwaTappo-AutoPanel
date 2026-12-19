  // ============================================================
  // 05-i18n  --  介面語言（繁體中文、简体中文、English）
  // ============================================================
  // 語言的決定順序：
  //   1. 面板內「語言」按鈕手動選的（CFG.lang，存在 localStorage；選「自動」就走下面）
  //   2. Tappo 本身的語言（根元素的 class locale-xx）：tw → 繁體、zh → 簡體、en → English
  //   3. 安裝時選的語言（window.__wtLang0，由 inject.ps1 注入）
  //   4. 瀏覽器語言：zh-TW／zh-HK／zh-MO → 繁體、其他 zh → 簡體；其他一律 English
  // 注意：開發者工具的「輸出內容」（請求統計、名稱探測…）維持繁體中文，回報問題時比較好對照。
  var LANGS = ['zh-TW', 'zh-CN', 'en'];
  var LANG_NAME = { 'zh-TW': '繁體中文', 'zh-CN': '简体中文', 'en': 'English' };
  var STR = {
    'zh-TW': {
      "lang.t": "語言 / 语言 / Language",
      "lang.auto": "自動",
      "lang.sub": "「自動」跟著 Tappo 的語言；Tappo 用其他語言時，改用安裝時選的語言。",
      "st.total": "總點擊數",
      "st.avail": "可用點數",
      "st.left": "上方寶箱",
      "st.right": "下方寶箱",
      "ready": "可開",
      "auto.run.t": "自動開箱",
      "auto.run.d": "寶箱冷卻結束後，自動開啟上方與下方寶箱。",
      "auto.synth.t": "自動合成",
      "auto.synth.d": "開箱後，自動把重複物品每 5 個合成 1 個（已收藏的、每種最後 1 件不會動）。",
      "want.t": "目標點數",
      "want.none": "未設定",
      "want.set": "已排定 {0}，下次開箱時一併送出",
      "want.ph": "例 9000000000000000",
      "btn.apply": "套用",
      "btn.max": "最大",
      "hist.t": "開箱紀錄",
      "btn.copy": "複製",
      "btn.clear": "清空",
      "btn.selall": "全選",
      "hist.empty": "尚無紀錄。開箱或合成的結果會出現在這裡。",
      "log.t": "執行紀錄",
      "log.empty": "目前沒有紀錄。動作結果會出現在這裡。",
      "place.left": "上方寶箱",
      "place.right": "下方寶箱",
      "place.synth": "合成",
      "type.character_skin": "角色",
      "type.accessory": "配件",
      "type.emote": "表情",
      "type.item": "物品",
      "rar.common": "普通物品",
      "rar.uncommon": "非凡物品",
      "rar.rare": "稀有物品",
      "rar.epic": "史詩物品",
      "dev.diag": "診斷",
      "dev.netStats": "請求統計",
      "dev.dumpStyles": "複製原生樣式",
      "dev.timeline": "複製時間軸",
      "dev.atlas": "圖鑑",
      "dev.reload": "重新載入",
      "dev.probe": "探測圖片",
      "dev.probeNames": "探測名稱",
      "dev.manual": "手動開箱",
      "upd.banner": "有新版本 {0}（目前 {1}）",
      "upd.btn": "複製下載連結",
      "upd.copied": "已複製下載連結，請貼到瀏覽器開啟",
      "upd.later": "稍後",
      "flash.empty": "沒有內容",
      "flash.copyfail": "複製失敗，請手動選取",
      "flash.nohist": "沒有紀錄",
      "flash.copied": "已複製到剪貼簿",
      "flash.needTarget": "請輸入目標點數",
      "flash.lowTarget": "目標不可低於目前 {0}",
      "flash.scheduled": "已排定 {0}",
      "flash.runOn": "自動開箱已開啟",
      "flash.runOff": "自動開箱已關閉",
      "flash.synOn": "自動合成已開啟",
      "flash.synOff": "自動合成已關閉",
      "flash.devOn": "開發者工具已展開",
      "flash.devOff": "開發者工具已收起",
      "log.tokRenewed": "權杖已由伺服器更新",
      "busy.note": "（過去 60 秒：本工具 {0} 次、原生 {1} 次）",
      "log.native80022": "原生請求 80022：{0}",
      "log.capture": "側錄 {0}",
      "busy.renew": "網路繁忙（續期），暫停 60s {0}",
      "busy.sync": "網路繁忙（同步），暫停 60s {0}",
      "busy.open": "網路繁忙（開箱），退避 {0}s {1}",
      "busy.synth": "網路繁忙（合成），暫停 60s {0}",
      "sync.fail": "同步失敗 {0}",
      "sync.err": "同步錯誤 {0}",
      "open.ok": "{0} 開箱成功，點數 {1}",
      "open.reward": "獎勵：{0}",
      "open.cool": "{0} 冷卻中，{1}s",
      "open.70003": "點數低於伺服器值，餘裕加到 {0} 後重新同步",
      "open.10038": "點數不可下修，重新同步",
      "open.70005": "可用點數不足，下次補 1000 點再送",
      "open.login": "登入失效（{0}），請重新登入",
      "open.locked": "寶箱尚未解鎖",
      "open.fail": "開箱失敗 {0} {1}",
      "open.err": "開箱錯誤 {0}",
      "open.wait": "（{0} 秒後再試）",
      "synth.autoStart": "自動合成：開始",
      "synth.start": "開始合成重複品",
      "synth.end": "合成結束，共 {0} 次",
      "synth.none": "沒有可合成的重複品",
      "synth.noneN": "沒有可合成的重複品，共 {0} 次",
      "synth.fail": "合成失敗 {0}",
      "synth.item": "合成 → {0}",
      "synth.ok": "合成成功 {0}",
      "synth.err": "合成錯誤 {0}",
      "img.done": "圖片映射完成 {0} 筆，命中 {1}",
      "img.fail": "圖片映射失敗",
      "img.noUrl": "清單位址缺失",
      "img.srcAll": "來源 {0} → 全部 base 皆失敗",
      "img.srcOk": "來源 {0} → {1} 筆，命中 {2}，base 可用 {3}",
      "img.srcErr": "來源失敗 {0}：{1}",
      "atlas.loaded": "圖鑑已載入 {0} 筆",
      "atlas.suffix": "表情後綴：{0}{1}",
      "atlas.unk": "；未對照：{0}",
      "atlas.fail": "圖鑑載入失敗 {0}",
      "dict.fail": "名稱字典：每個主機都讀取失敗",
      "dict.loaded": "名稱字典（{0}）：角色/皮膚 {1}、表情 {2}、系列 {3}、配件 {4}",
      "dict.cover": "名稱涵蓋：字典命中 {0} / {1}{2}",
      "dict.miss": "；未命中例：{0}",
      "roles.none": "角色名稱：在前端檔案裡找不到",
      "roles.ok": "角色名稱：{0} 筆（語系 {1}）",
      "roles.fail": "角色名稱讀取失敗 {0}"
    },
    'zh-CN': {
      "lang.t": "語言 / 语言 / Language",
      "lang.auto": "自动",
      "lang.sub": "“自动”跟随 Tappo 的语言；Tappo 使用其他语言时，改用安装时选择的语言。",
      "st.total": "总点击数",
      "st.avail": "可用点数",
      "st.left": "上方宝箱",
      "st.right": "下方宝箱",
      "ready": "可开",
      "auto.run.t": "自动开箱",
      "auto.run.d": "宝箱冷却结束后，自动开启上方与下方宝箱。",
      "auto.synth.t": "自动合成",
      "auto.synth.d": "开箱后，自动把重复物品每 5 个合成 1 个（已收藏的、每种最后 1 件不会动）。",
      "want.t": "目标点数",
      "want.none": "未设置",
      "want.set": "已排定 {0}，下次开箱时一并发送",
      "want.ph": "例 9000000000000000",
      "btn.apply": "应用",
      "btn.max": "最大",
      "hist.t": "开箱记录",
      "btn.copy": "复制",
      "btn.clear": "清空",
      "btn.selall": "全选",
      "hist.empty": "暂无记录。开箱或合成的结果会显示在这里。",
      "log.t": "运行日志",
      "log.empty": "目前没有日志。操作结果会显示在这里。",
      "place.left": "上方宝箱",
      "place.right": "下方宝箱",
      "place.synth": "合成",
      "type.character_skin": "角色",
      "type.accessory": "配件",
      "type.emote": "表情",
      "type.item": "物品",
      "rar.common": "普通物品",
      "rar.uncommon": "非凡物品",
      "rar.rare": "稀有物品",
      "rar.epic": "史诗物品",
      "dev.diag": "诊断",
      "dev.netStats": "请求统计",
      "dev.dumpStyles": "复制原生样式",
      "dev.timeline": "复制时间轴",
      "dev.atlas": "图鉴",
      "dev.reload": "重新加载",
      "dev.probe": "探测图片",
      "dev.probeNames": "探测名称",
      "dev.manual": "手动开箱",
      "upd.banner": "有新版本 {0}（当前 {1}）",
      "upd.btn": "复制下载链接",
      "upd.copied": "已复制下载链接，请粘贴到浏览器打开",
      "upd.later": "稍后",
      "flash.empty": "没有内容",
      "flash.copyfail": "复制失败，请手动选取",
      "flash.nohist": "没有记录",
      "flash.copied": "已复制到剪贴板",
      "flash.needTarget": "请输入目标点数",
      "flash.lowTarget": "目标不能低于当前 {0}",
      "flash.scheduled": "已排定 {0}",
      "flash.runOn": "自动开箱已开启",
      "flash.runOff": "自动开箱已关闭",
      "flash.synOn": "自动合成已开启",
      "flash.synOff": "自动合成已关闭",
      "flash.devOn": "开发者工具已展开",
      "flash.devOff": "开发者工具已收起",
      "log.tokRenewed": "令牌已由服务器更新",
      "busy.note": "（过去 60 秒：本工具 {0} 次、原生 {1} 次）",
      "log.native80022": "原生请求 80022：{0}",
      "log.capture": "侧录 {0}",
      "busy.renew": "网络繁忙（续期），暂停 60s {0}",
      "busy.sync": "网络繁忙（同步），暂停 60s {0}",
      "busy.open": "网络繁忙（开箱），退避 {0}s {1}",
      "busy.synth": "网络繁忙（合成），暂停 60s {0}",
      "sync.fail": "同步失败 {0}",
      "sync.err": "同步错误 {0}",
      "open.ok": "{0} 开箱成功，点数 {1}",
      "open.reward": "奖励：{0}",
      "open.cool": "{0} 冷却中，{1}s",
      "open.70003": "点数低于服务器值，余量加到 {0} 后重新同步",
      "open.10038": "点数不可下调，重新同步",
      "open.70005": "可用点数不足，下次补 1000 点再发送",
      "open.login": "登录失效（{0}），请重新登录",
      "open.locked": "宝箱尚未解锁",
      "open.fail": "开箱失败 {0} {1}",
      "open.err": "开箱错误 {0}",
      "open.wait": "（{0} 秒后再试）",
      "synth.autoStart": "自动合成：开始",
      "synth.start": "开始合成重复品",
      "synth.end": "合成结束，共 {0} 次",
      "synth.none": "没有可合成的重复品",
      "synth.noneN": "没有可合成的重复品，共 {0} 次",
      "synth.fail": "合成失败 {0}",
      "synth.item": "合成 → {0}",
      "synth.ok": "合成成功 {0}",
      "synth.err": "合成错误 {0}",
      "img.done": "图片映射完成 {0} 条，命中 {1}",
      "img.fail": "图片映射失败",
      "img.noUrl": "清单地址缺失",
      "img.srcAll": "来源 {0} → 全部 base 均失败",
      "img.srcOk": "来源 {0} → {1} 条，命中 {2}，base 可用 {3}",
      "img.srcErr": "来源失败 {0}：{1}",
      "atlas.loaded": "图鉴已加载 {0} 条",
      "atlas.suffix": "表情后缀：{0}{1}",
      "atlas.unk": "；未对照：{0}",
      "atlas.fail": "图鉴加载失败 {0}",
      "dict.fail": "名称字典：每个主机都读取失败",
      "dict.loaded": "名称字典（{0}）：角色/皮肤 {1}、表情 {2}、系列 {3}、配件 {4}",
      "dict.cover": "名称覆盖：字典命中 {0} / {1}{2}",
      "dict.miss": "；未命中示例：{0}",
      "roles.none": "角色名称：在前端文件里找不到",
      "roles.ok": "角色名称：{0} 条（语言 {1}）",
      "roles.fail": "角色名称读取失败 {0}"
    },
    'en': {
      "lang.t": "語言 / 语言 / Language",
      "lang.auto": "Auto",
      "lang.sub": "\"Auto\" follows the language of Tappo; if Tappo uses another language, the language chosen at install time is used.",
      "st.total": "Total clicks",
      "st.avail": "Available points",
      "st.left": "Upper chest",
      "st.right": "Lower chest",
      "ready": "Ready",
      "auto.run.t": "Auto open",
      "auto.run.d": "Opens the upper and lower chests automatically as soon as their cooldown ends.",
      "auto.synth.t": "Auto synthesis",
      "auto.synth.d": "After opening, merges duplicate items 5 into 1 (favourites and the last copy of each item are never touched).",
      "want.t": "Target points",
      "want.none": "Not set",
      "want.set": "Scheduled {0}; sent with the next opening",
      "want.ph": "e.g. 9000000000000000",
      "btn.apply": "Apply",
      "btn.max": "Max",
      "hist.t": "Open log",
      "btn.copy": "Copy",
      "btn.clear": "Clear",
      "btn.selall": "Select all",
      "hist.empty": "No records yet. Results of openings and synthesis appear here.",
      "log.t": "Run log",
      "log.empty": "Nothing logged yet. Results of actions appear here.",
      "place.left": "Upper chest",
      "place.right": "Lower chest",
      "place.synth": "Synthesis",
      "type.character_skin": "Character",
      "type.accessory": "Accessory",
      "type.emote": "Emote",
      "type.item": "Item",
      "rar.common": "Common",
      "rar.uncommon": "Uncommon",
      "rar.rare": "Rare",
      "rar.epic": "Epic",
      "dev.diag": "Diagnostics",
      "dev.netStats": "Request stats",
      "dev.dumpStyles": "Copy native style",
      "dev.timeline": "Copy timeline",
      "dev.atlas": "Atlas",
      "dev.reload": "Reload",
      "dev.probe": "Probe images",
      "dev.probeNames": "Probe names",
      "dev.manual": "Manual open",
      "upd.banner": "New version {0} is available (you have {1})",
      "upd.btn": "Copy download link",
      "upd.copied": "Link copied - paste it into your browser",
      "upd.later": "Later",
      "flash.empty": "Nothing to copy",
      "flash.copyfail": "Copy failed, please select the text manually",
      "flash.nohist": "No records",
      "flash.copied": "Copied to the clipboard",
      "flash.needTarget": "Enter a target value",
      "flash.lowTarget": "The target cannot be lower than the current {0}",
      "flash.scheduled": "Scheduled {0}",
      "flash.runOn": "Auto open is on",
      "flash.runOff": "Auto open is off",
      "flash.synOn": "Auto synthesis is on",
      "flash.synOff": "Auto synthesis is off",
      "flash.devOn": "Developer tools shown",
      "flash.devOff": "Developer tools hidden",
      "log.tokRenewed": "Token renewed by the server",
      "busy.note": "(last 60 s: this tool {0}, native {1} requests)",
      "log.native80022": "Native request got 80022: {0}",
      "log.capture": "Captured {0}",
      "busy.renew": "Busy (token renewal), pausing 60s {0}",
      "busy.sync": "Busy (sync), pausing 60s {0}",
      "busy.open": "Busy (open), backing off {0}s {1}",
      "busy.synth": "Busy (synthesis), pausing 60s {0}",
      "sync.fail": "Sync failed {0}",
      "sync.err": "Sync error {0}",
      "open.ok": "{0} opened, points {1}",
      "open.reward": "Reward: {0}",
      "open.cool": "{0} on cooldown, {1}s",
      "open.70003": "Points are below the server value; margin raised to {0}, syncing again",
      "open.10038": "Points cannot be lowered; syncing again",
      "open.70005": "Not enough available points; next time 1000 will be added",
      "open.login": "Login expired ({0}); please sign in again",
      "open.locked": "The chest is not unlocked yet",
      "open.fail": "Open failed {0} {1}",
      "open.err": "Open error {0}",
      "open.wait": " (retrying in {0} s)",
      "synth.autoStart": "Auto synthesis: start",
      "synth.start": "Synthesizing duplicates",
      "synth.end": "Synthesis finished, {0} times",
      "synth.none": "No duplicates to synthesize",
      "synth.noneN": "No more duplicates to synthesize, {0} times in total",
      "synth.fail": "Synthesis failed {0}",
      "synth.item": "Synthesized -> {0}",
      "synth.ok": "Synthesis succeeded {0}",
      "synth.err": "Synthesis error {0}",
      "img.done": "Image mapping done: {0} entries, {1} matched",
      "img.fail": "Image mapping failed",
      "img.noUrl": "Catalog URL missing",
      "img.srcAll": "Source {0} -> every base failed",
      "img.srcOk": "Source {0} -> {1} entries, {2} matched, base usable {3}",
      "img.srcErr": "Source failed {0}: {1}",
      "atlas.loaded": "Atlas loaded: {0} entries",
      "atlas.suffix": "Emote suffixes: {0}{1}",
      "atlas.unk": "; unmapped: {0}",
      "atlas.fail": "Atlas failed to load {0}",
      "dict.fail": "Name dictionary: every host failed",
      "dict.loaded": "Name dictionary ({0}): characters/skins {1}, emotes {2}, series {3}, accessories {4}",
      "dict.cover": "Name coverage: dictionary matched {0} / {1}{2}",
      "dict.miss": "; unmatched examples: {0}",
      "roles.none": "Character names: not found in the front-end files",
      "roles.ok": "Character names: {0} entries (locale {1})",
      "roles.fail": "Failed to read character names {0}"
    }
  };
  var LANG = 'zh-TW';

  function mapLoc(x){
    x = String(x || '').toLowerCase().replace(/-/g, '_');
    if (/^(tw|hk|mo|zh_tw|zh_hk|zh_mo|zh_hant.*)$/.test(x)) return 'zh-TW';
    if (/^(zh|cn|sg|zh_cn|zh_sg|zh_hans.*)$/.test(x)) return 'zh-CN';
    if (/^en(_.*)?$/.test(x)) return 'en';
    return '';
  }
  function tappoLoc(){
    var e = document.querySelector('[class*="locale-"]');
    var m = /locale-([a-z_-]+)/i.exec((e && e.className) || '');
    return m ? mapLoc(m[1]) : '';
  }
  function detectLang(){
    var c = (typeof CFG === 'object' && CFG && CFG.lang) || 'auto';
    if (LANGS.indexOf(c) >= 0) return c;
    var a = tappoLoc();
    if (a) return a;
    a = mapLoc(window.__wtLang0 || '');
    if (a) return a;
    var nl = String((navigator && (navigator.language || (navigator.languages || [])[0])) || '');
    if (/^zh/i.test(nl)) return /(tw|hk|mo|hant)/i.test(nl) ? 'zh-TW' : 'zh-CN';
    return 'en';
  }
  function refreshLang(){
    var n = detectLang();
    if (n === LANG) return false;
    LANG = n;
    return true;
  }
  // tr(key, a0, a1, ...)：取目前語言的字串，{0} {1} 換成參數；沒有時退回英文、再退回 key
  function tr(k){
    var s = (STR[LANG] && STR[LANG][k]);
    if (s == null) s = STR.en[k];
    if (s == null) s = k;
    var a = arguments;
    return String(s).replace(/\{(\d+)\}/g, function(m, i){ var v = a[Number(i) + 1]; return v == null ? '' : v; });
  }
  // 靜態文字（build 時建立的元素）帶 data-i18n，切換語言時整批更新
  function applyI18n(){
    if (!page) return;
    var n, i;
    n = page.querySelectorAll('[data-i18n]');
    for (i = 0; i < n.length; i++) n[i].textContent = tr(n[i].getAttribute('data-i18n'));
    n = page.querySelectorAll('[data-i18n-ph]');
    for (i = 0; i < n.length; i++) n[i].placeholder = tr(n[i].getAttribute('data-i18n-ph'));
  }
  function setLang(choice){
    CFG.lang = LANGS.indexOf(choice) >= 0 ? choice : 'auto';
    saveCfg();
    refreshLang();
    applyI18n();
    render(true);
  }
  // 類型、稀有度、位置的顯示名稱
  var TYPE_KEY = { character_skin: 'type.character_skin', skin: 'type.character_skin', character_skin_atlas: 'type.character_skin',
                   accessory: 'type.accessory', accessory_atlas: 'type.accessory', emote: 'type.emote', emote_atlas: 'type.emote' };
  function typeLabel(tp){ return tr(TYPE_KEY[tp] || 'type.item'); }
  function rarLabel(r){
    var k = String(r || '').toLowerCase();
    return /^(common|uncommon|rare|epic)$/.test(k) ? tr('rar.' + k) : (r || '');
  }
  function placeLabel(p){ return tr(p === 'left' ? 'place.left' : p === 'right' ? 'place.right' : 'place.synth'); }
  // 版本比較：a 比 b 新回傳 true（只比數字段）
  function newer(a, b){
    var x = String(a || '').replace(/^v/i, '').split('.'), y = String(b || '').replace(/^v/i, '').split('.');
    for (var i = 0; i < 4; i++) {
      var p = parseInt(x[i], 10) || 0, q = parseInt(y[i], 10) || 0;
      if (p !== q) return p > q;
    }
    return false;
  }
