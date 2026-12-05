  // ============================================================
  // 45-names  --  物品名稱（圖鑑 API 沒有名稱欄位，名稱在 app 前端）
  // ============================================================
  // 名稱來源（✅ 探測確認）：app 從「字典檔」組出顯示名稱，字典是每個語系一個 JSON：
  //   {資源主機}/app/json-host/dict_host.json -> { url: { tw: ".../app/dict/tw.json?t=…", en: …, … } }
  //   tw.json 頂層：character（角色編號->名稱，另有 "role_<角色>_<皮膚>.png"->稀有皮膚專屬名稱）、
  //                 emote（情緒->名稱）、series（皮膚編號->系列名）、accessory（配件編號->名稱）、web、default
  //   顯示名稱用「・」連接：表情 = 角色・情緒；一般皮膚 = 角色・系列；稀有皮膚用專屬名稱；配件 = 配件名稱。
  // 字典載入失敗時，退回主程式檔內的 select_role_<編號>$N 常數（只有角色名稱）。
  var ROLES = null;
  // 表情後綴 -> 中文（九種，皆已由圖鑑資料與原生介面名稱對照確認）。
  // 圖鑑載入時紀錄會有「表情後綴：…；未對照：…」，之後若出現新後綴會列在這裡。
  var EMO = {
    happy: '開心', effort: '用力', pain: '痛苦', stunned: '呆住', idle: '待機',
    angry: '生氣', surprised: '驚喜', threaten: '威脅', triumph: '得逞'
  };

  var DICT = null;   // { accessory, character, emote, series }；字典載入後才有
  var DICT_FILE = 'dict_host.json';

  function dictName(k){
    var d = DICT, m;
    if (!d) return '';
    m = /^emote_(\d+)_([A-Za-z_]+)$/.exec(k);
    if (m) { var w = d.character[m[1]], e = d.emote[m[2]]; return (w && e) ? w + '・' + e : ''; }
    m = /^emote_([A-Za-z_]+)$/.exec(k);
    if (m) return d.emote[k + '.png'] || '';
    m = /^role_(\d+)_(\d+)$/.exec(k);
    if (m) {
      if (d.character[k + '.png']) return d.character[k + '.png'];
      var w2 = d.character[m[1]], s2 = d.series[m[2]];
      return w2 ? w2 + (s2 ? '・' + s2 : '') : '';
    }
    m = /^accessory_(\d+)$/.exec(k);
    return m ? (d.accessory[m[1]] || '') : '';
  }

  function nameOf(nm){
    var k = key(nm), n = dictName(k);
    if (n) return n;
    var m = /^emote_(\d+)_([A-Za-z_]+)/.exec(k);
    if (m) {
      var who = ROLES && ROLES[m[1]];
      return who ? who + '・' + (EMO[m[2].toLowerCase()] || m[2]) : '';
    }
    m = /^role_(\d+)_\d+/.exec(k);
    return m ? ((ROLES && ROLES[m[1]]) || '') : '';
  }

  function appLocale(){
    var lm = /locale-([a-z_-]+)/i.exec((document.querySelector('[class*="locale-"]') || {}).className || '');
    return (lm ? lm[1] : 'tw').toLowerCase().replace('-', '_');
  }

  function loadDict(){
    if (DICT) return Promise.resolve(DICT);
    try {
      var c = JSON.parse(localStorage.getItem('wt_dict') || 'null');
      if (c && c.v === 1 && c.d && c.d.character && Date.now() - c.t < 86400000) { DICT = c.d; return Promise.resolve(DICT); }
    } catch(e){}
    var hosts = IMGHOSTS.slice(), loc = appLocale();
    function tryHost(){
      if (!hosts.length) { log(tr('dict.fail')); return Promise.resolve(null); }
      var h = hosts.shift();
      return plain('/app/json-host/' + DICT_FILE, h).then(function(j){
        var url = j && j.url;
        if (url && typeof url === 'object') url = url[loc] || url.tw || url.zh_tw || url.zh;
        if (!url) throw new Error('字典索引沒有語系 ' + loc);
        return fetch(url, { cache: 'no-store', __wt: 1 }).then(function(r){ return r.json(); });
      }).then(function(d){
        if (!d || !d.character) throw new Error('字典格式不符');
        DICT = { accessory: d.accessory || {}, character: d.character || {}, emote: d.emote || {}, series: d.series || {} };
        try { localStorage.setItem('wt_dict', JSON.stringify({ v: 1, t: Date.now(), loc: loc, d: DICT })); } catch(e){}
        log(tr('dict.loaded', loc, Object.keys(DICT.character).length, Object.keys(DICT.emote).length, Object.keys(DICT.series).length, Object.keys(DICT.accessory).length));
        return DICT;
      }).catch(function(){ return tryHost(); });
    }
    return tryHost();
  }

  // 用圖鑑檢查字典涵蓋率，並列出幾筆對不到的，供下次修正
  function nameCoverage(){
    if (!DICT || !ATLAS) return;
    var ks = Object.keys(ATLAS), hit = 0, miss = [];
    ks.forEach(function(k){ if (dictName(key(k))) hit++; else if (miss.length < 6) miss.push(key(k)); });
    log(tr('dict.cover', hit, ks.length, miss.length ? tr('dict.miss', miss.join(',')) : ''));
  }

  function parseRoleGroups(t){
    var re = /select_role_(\d+)(?:\$(\d+))?=["'`]([^"'`]*)["'`]/g, m, g = {};
    while ((m = re.exec(t))) { var k = m[2] || '0'; (g[k] = g[k] || {})[m[1]] = m[3]; }
    return g;
  }

  // 各語系打包後有自己的常數：id$N="tw"、lang$N="zh-TW"。用它對應後綴 N 與語系。
  function parseLocaleIds(t){
    var re = /\bid\$(\d+)=["']([a-z-]+)["']/g, m, o = {};
    while ((m = re.exec(t))) o[m[1]] = m[2];
    return o;
  }

  function pickRoleGroup(groups, loc, ids){
    var alias = { cn: 'zh', ja: 'jp', ko: 'kr', 'zh-tw': 'tw', 'zh-cn': 'zh' };
    var want = alias[loc] || loc, k;
    for (k in ids) if (ids[k] === want && groups[k]) return groups[k];
    // 找不到語系常數時的後備：繁中的 1209 是「莫寧」，日文是片假名，簡中是「莫宁」
    var ks = Object.keys(groups);
    if (loc === 'tw') for (var i = 0; i < ks.length; i++) if (groups[ks[i]]['1209'] === '莫寧') return groups[ks[i]];
    return null;
  }

  function loadRoles(){
    if (ROLES) return Promise.resolve(ROLES);
    try {
      var c = JSON.parse(localStorage.getItem('wt_roles') || 'null');
      if (c && c.v === 2 && c.n && Object.keys(c.n).length > 5) { ROLES = c.n; return Promise.resolve(ROLES); }
    } catch(e){}
    var lm = /locale-([a-z-]+)/i.exec((document.querySelector('[class*="locale-"]') || {}).className || '');
    var loc = lm ? lm[1].toLowerCase() : 'tw';
    var queue = assetUrls().slice(0, 25);
    function step(){
      if (!queue.length) { log(tr('roles.none')); return Promise.resolve(null); }
      return fetch(queue.shift(), { cache: 'force-cache', __wt: 1 }).then(function(r){ return r.text(); }).then(function(t){
        var g = parseRoleGroups(t), pick = Object.keys(g).length ? pickRoleGroup(g, loc, parseLocaleIds(t)) : null;
        if (!pick || Object.keys(pick).length < 5) return step();
        ROLES = pick;
        try { localStorage.setItem('wt_roles', JSON.stringify({ v: 2, loc: loc, n: pick })); } catch(e){}
        log(tr('roles.ok', Object.keys(pick).length, loc));
        return ROLES;
      }).catch(function(e){ log(tr('roles.fail', e.message)); return step(); });
    }
    return step();
  }

  // ---- 探測（找皮膚、配件、表情名稱的來源）----
  var NAME_NEEDLES = ['洛瑟菈', '得逞', '待機', '開心', '开心', 'Miratsu', '桃夭灼灼', '巨布偶', 'json-host', 'DICT_HOST_FILE_NAME'];

  function i18nMessages(){
    try {
      var app = (document.getElementById('app') || {}).__vue_app__;
      var gp = app && app.config && app.config.globalProperties;
      var i = gp && gp.$i18n;
      if (!i) return null;
      var loc = i.locale;
      if (loc && typeof loc === 'object' && 'value' in loc) loc = loc.value;
      var msgs = null;
      if (typeof i.getLocaleMessage === 'function') msgs = i.getLocaleMessage(loc);
      if (!msgs && i.messages) {
        var m = i.messages;
        if (m && m.value) m = m.value;
        msgs = m && m[loc];
      }
      return msgs ? { loc: loc, msgs: msgs } : null;
    } catch(e){ return null; }
  }

  function msgText(v){
    if (typeof v === 'string') return v;
    try {
      if (typeof v === 'function') return Function.prototype.toString.call(v).slice(0, 240);
      if (v && typeof v === 'object') return JSON.stringify(v).slice(0, 240);
    } catch(e){}
    return '';
  }

  function isMsgLeaf(v){
    return typeof v === 'string' || typeof v === 'function' ||
      (v && typeof v === 'object' && (v.type !== undefined || v.b !== undefined || v.body !== undefined));
  }

  function walkMsgs(o, path, needle, out, depth){
    if (!o || typeof o !== 'object' || depth > 6 || out.length >= 8) return;
    for (var k in o) {
      var v = o[k];
      var p = path ? path + '.' + k : k;
      if (isMsgLeaf(v)) {
        var t = msgText(v);
        if (t.indexOf(needle) >= 0) out.push({ p: p, t: t.slice(0, 60) });
      } else walkMsgs(v, p, needle, out, depth + 1);
      if (out.length >= 8) return;
    }
  }

  function assetUrls(){
    var seen = {}, list = [];
    function add(u){
      if (!u) return;
      try { u = new URL(u, location.href).href; } catch(e){ return; }
      if (/\/assets\/[^?#]+\.js/.test(u) && !seen[u]) { seen[u] = 1; list.push(u); }
    }
    var nodes = document.querySelectorAll('script[src],link[rel="modulepreload"]');
    for (var i = 0; i < nodes.length; i++) add(nodes[i].src || nodes[i].href);
    return list;
  }

  // 圖片目錄（appearance_asset.json）：記錄各分類的欄位與樣本，並搜尋名稱
  function probeCatalog(){
    return fetchCat(IMGHOSTS[0]).then(function(r){
      var cat = r.cat || {};
      log('名稱探測 目錄分類：' + Object.keys(cat).join(','));
      Object.keys(cat).forEach(function(k){
        var d = cat[k];
        if (!d || typeof d !== 'object') return;
        var ids = Object.keys(d);
        if (!ids.length) return;
        log('名稱探測 目錄 ' + k + '（' + ids.length + ' 筆）樣本：' + JSON.stringify(d[ids[0]]).slice(0, 260));
      });
      var text = JSON.stringify(cat);
      NAME_NEEDLES.forEach(function(n){
        var at = text.indexOf(n);
        log('名稱探測 目錄 [' + n + '] ' + (at < 0 ? '無' : '…' + text.slice(Math.max(0, at - 70), at + 70) + '…'));
      });
    }).catch(function(e){ log('名稱探測：目錄讀取失敗 ' + e.message); });
  }

  // 統計 name$N="值" 這類常數（各語系打包後的樣子）：每個後綴群組的數量與前綴分布
  function summarizeConsts(u, t){
    var re = /([A-Za-z_][A-Za-z0-9_]*?)\$(\d+)="([^"]{0,40})"/g, m, g = {};
    while ((m = re.exec(t))) {
      var gk = m[2], pre = m[1].replace(/_?\d+$/, '');
      var o = g[gk] = g[gk] || { n: 0, p: {}, s: {} };
      o.n++;
      o.p[pre] = (o.p[pre] || 0) + 1;
      if (!o.s[pre]) o.s[pre] = m[1] + '=' + m[3];
    }
    Object.keys(g).sort(function(x, y){ return g[y].n - g[x].n; }).slice(0, 6).forEach(function(gk){
      var o = g[gk];
      if (o.n < 20) return;
      var top = Object.keys(o.p).sort(function(x, y){ return o.p[y] - o.p[x]; }).slice(0, 8)
        .map(function(p){ return p + '×' + o.p[p] + '（' + o.s[p] + '）'; }).join('；');
      log('名稱探測 常數 $' + gk + '（' + o.n + ' 筆）：' + top);
    });
  }

  // 主程式檔裡有 buildDictHostIndexUrl()：{assets_host}/app/json-host/{DICT_HOST_FILE_NAME}，
  // 結構與 appearance_asset_host.json 相同（索引檔 -> 內含 url -> 實際字典 JSON）。
  // 皮膚、配件名稱很可能就在這個「字典」裡，這裡把它抓下來並記錄結構與樣本。
  function probeDict(file){
    log('名稱探測 字典檔名：' + file);
    var hosts = IMGHOSTS.slice();
    function tryHost(){
      if (!hosts.length) { log('名稱探測：字典索引每個主機都讀取失敗'); return Promise.resolve(null); }
      var h = hosts.shift();
      return plain('/app/json-host/' + file, h).then(function(j){
        log('名稱探測 字典索引（' + h.replace(/^https?:\/\//, '') + '）：' + JSON.stringify(j).slice(0, 200));
        var url = j && (j.url || (j.data && j.data.url));
        if (!url) return j;
        if (typeof url === 'object') {
          // 實測：url 是 { de, en, es, … } 各語系字典的網址。依目前語系挑一個
          var lm = /locale-([a-z-]+)/i.exec((document.querySelector('[class*="locale-"]') || {}).className || '');
          var want = lm ? lm[1].toLowerCase() : 'tw';
          var keys = Object.keys(url);
          log('名稱探測 字典語系：' + keys.join(','));
          var pick = [want, 'tw', 'zh-tw', 'zh_tw', 'zh-hant', 'zh'].filter(function(k){ return url[k]; })[0];
          if (!pick) { log('名稱探測：字典沒有對應的語系（要找 ' + want + '）'); return null; }
          log('名稱探測 字典採用：' + pick + ' → ' + String(url[pick]).replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, ''));
          url = url[pick];
        }
        return fetch(url, { cache: 'no-store', __wt: 1 }).then(function(r){ return r.json(); });
      }).catch(function(){ return tryHost(); });
    }
    return tryHost().then(function(d){
      if (!d || typeof d !== 'object') return;
      var ks = Object.keys(d);
      log('名稱探測 字典頂層（' + ks.length + '）：' + ks.slice(0, 12).join(','));
      ks.slice(0, 8).forEach(function(k){
        var v = d[k], isObj = v && typeof v === 'object';
        var first = isObj ? v[Object.keys(v)[0]] : v;
        log('名稱探測 字典 ' + k + '（' + (Array.isArray(v) ? 'array' : typeof v) + (isObj ? ' ' + Object.keys(v).length + ' 筆' : '') +
            '）樣本：' + String(JSON.stringify(first)).slice(0, 220));
      });
      var text = JSON.stringify(d);
      NAME_NEEDLES.forEach(function(n){
        var at = text.indexOf(n);
        if (at >= 0) log('名稱探測 字典 [' + n + '] …' + text.slice(Math.max(0, at - 70), at + 70) + '…');
      });
    }).catch(function(e){ log('名稱探測：字典讀取失敗 ' + e.message); });
  }

  function probeNames(){
    log('名稱探測：開始');
    var im = i18nMessages();
    if (!im) {
      log('名稱探測：找不到 i18n 訊息（$i18n）');
    } else {
      log('名稱探測：i18n locale=' + im.loc + '，頂層 ' + Object.keys(im.msgs).slice(0, 12).join(','));
      NAME_NEEDLES.forEach(function(n){
        var out = [];
        walkMsgs(im.msgs, '', n, out, 0);
        out.forEach(function(x){ log('名稱探測 i18n [' + n + '] ' + x.p + ' = ' + x.t); });
        if (!out.length) log('名稱探測 i18n [' + n + '] 無');
      });
    }
    var queue = assetUrls(), seen = {}, fetched = 0, hits = 0, dictFile = null;
    var pc = probeCatalog();
    function step(){
      if (!queue.length || fetched >= 40) {
        log('名稱探測：資源檔掃描完成，共 ' + fetched + ' 檔，命中 ' + hits);
        return dictFile ? probeDict(dictFile).then(render) : (render(), Promise.resolve());
      }
      var u = queue.shift();
      if (seen[u]) return step();
      seen[u] = 1;
      fetched++;
      return fetch(u, { cache: 'force-cache' }).then(function(r){ return r.text(); }).then(function(t){
        var re = /["'`]\.\/([A-Za-z0-9_\-]+\.js)["'`]/g, m;
        while ((m = re.exec(t))) {
          var nu = new URL('./' + m[1], u).href;
          if (!seen[nu]) queue.push(nu);
        }
        var dm = /DICT_HOST_FILE_NAME(?:\$\d+)?\s*=\s*["'`]([^"'`]+)["'`]/.exec(t);
        if (dm && !dictFile) dictFile = dm[1];
        if (/\$\d+="/.test(t)) summarizeConsts(u, t);
        NAME_NEEDLES.forEach(function(n){
          var at = t.indexOf(n);
          if (at < 0) return;
          hits++;
          log('名稱探測 檔案 ' + u.replace(/^.*\//, '').replace(/\?.*$/, '') + ' [' + n + '] …' +
              t.slice(Math.max(0, at - 70), at + 70).replace(/\s+/g, ' ') + '…');
        });
      }).catch(function(e){ log('名稱探測：讀取失敗 ' + e.message); }).then(step);
    }
    return pc.then(step);
  }
