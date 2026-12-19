  // ============================================================
  // 10-api  --  權杖攔截、請求標頭、api() 與主機挑選
  // ============================================================
  // 請求統計與原生標頭樣本（診斷 80022 用）
  var NET = { t0: Date.now(), nat: {}, our: {}, natTs: [], ourTs: [], frids: [], cids: {} };
  function netPath(u){
    return String(u || '').replace(/^https?:\/\/[^/]+/, '').replace(/[?#].*$/, '').replace(/^\/api\//, '');
  }
  function netCount(side, u){
    var p = netPath(u);
    if (!/^(frontend|common)\//.test(p)) return;
    var o = side === 'our' ? NET.our : NET.nat;
    o[p] = (o[p] || 0) + 1;
    var ts = side === 'our' ? NET.ourTs : NET.natTs, now = Date.now();
    ts.push(now);
    while (ts.length && now - ts[0] > 300000) ts.shift();
  }
  function recent(ts, ms){
    var now = Date.now(), n = 0;
    for (var i = ts.length - 1; i >= 0 && now - ts[i] <= ms; i--) n++;
    return n;
  }
  // 讀取 observer.js 寫在 localStorage 的原生請求統計（各視窗一份：wt_net:<路由>）
  function readObs(){
    var o = { cnt: {}, err: {}, ev: [], ts: [], frids: [], cids: {}, hn: {}, wins: [], live: [], ws: { host: '', inn: {}, out: {}, err: [], ack: [], sh: {}, min: {}, cl: [], n: 0 }, pinia: {}, toast: [] };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!/^wt_net:/.test(k)) continue;
        var s = JSON.parse(localStorage.getItem(k) || 'null');
        if (!s) continue;
        o.wins.push(k.slice(7));
        o.live.push(k.slice(7) + ' ' + (s.alive ? Math.max(0, Math.round((Date.now() - s.alive) / 60000)) + ' 分前仍在運行' : '無心跳'));
        var x;
        for (x in s.cnt) o.cnt[x] = (o.cnt[x] || 0) + s.cnt[x];
        for (x in s.err) o.err[x] = (o.err[x] || 0) + s.err[x];
        for (x in s.cids) o.cids[x] = 1;
        for (x in s.hn) o.hn[x] = 1;
        o.ev = o.ev.concat(s.ev || []);
        o.ts = o.ts.concat(s.ts || []);
        o.frids = o.frids.concat(s.frids || []);
        if (s.ws) {
          if (s.ws.host) o.ws.host = s.ws.host;
          for (x in s.ws.inn) o.ws.inn[x] = (o.ws.inn[x] || 0) + s.ws.inn[x];
          for (x in s.ws.out) o.ws.out[x] = (o.ws.out[x] || 0) + s.ws.out[x];
          o.ws.err = o.ws.err.concat(s.ws.err || []);
          o.ws.ack = o.ws.ack.concat(s.ws.ack || []);
          for (x in s.ws.min) { var mb = o.ws.min[x] = o.ws.min[x] || {}; for (var y in s.ws.min[x]) mb[y] = (mb[y] || 0) + s.ws.min[x][y]; }
          for (x in s.ws.sh) o.ws.sh[x] = (o.ws.sh[x] || 0) + s.ws.sh[x];
          o.ws.cl = o.ws.cl.concat(s.ws.cl || []);
          o.ws.n += s.ws.n || 0;
        }
        if (s.pinia) for (x in s.pinia) o.pinia[x] = s.pinia[x];
        if (s.toast) o.toast = o.toast.concat(s.toast);
      }
    } catch(e){}
    return o;
  }
  // where：是哪個動作收到 80022。有帶就同時存進 localStorage（wt_busy，最近 50 筆），重開 app 後還在
  function busyNote(where){
    var o = readObs(), our = recent(NET.ourTs, 60000), nat = recent(NET.natTs, 60000) + recent(o.ts, 60000);
    if (where) {
      try {
        var a = JSON.parse(localStorage.getItem('wt_busy') || '[]');
        a.push({ t: Date.now(), w: where, o: our, n: nat });
        evt('busy', { w: where, o: our, n: nat });
        localStorage.setItem('wt_busy', JSON.stringify(a.slice(-50)));
      } catch(e){}
    }
    return tr('busy.note', our, nat);
  }
  // 時間軸匯出（給 80022 對時間用）：我們的開箱事件、80022、原生 WebSocket 每分鐘計數、提示視窗時間、ack 樣本。
  // 不含權杖與請求內容。所有時間是毫秒時間戳；tz 是本機時區（分鐘，+480＝UTC+8），對 app 日誌（UTC）時用。
  function timeline(){
    var o = readObs(), busy = [];
    try { busy = JSON.parse(localStorage.getItem('wt_busy') || '[]'); } catch(e){}
    var mins = Object.keys(o.ws.min).sort().map(function(k){
      var b = { t: Number(k) * 60000 };
      for (var x in o.ws.min[k]) b[x] = o.ws.min[k][x];
      return b;
    });
    return JSON.stringify({
      v: V, lang: LANG, now: Date.now(), tz: -new Date().getTimezoneOffset(),
      state: { total: S.total, consume: S.consume, margin: S.margin, run: S.run, autoSynth: S.autoSynth },
      evt: EVT, busy: busy, min: mins, toast: o.toast.slice(-50), wsErr: o.ws.err.slice(-10),
      ack: o.ws.ack.slice(-6), shapes: o.ws.sh, close: o.ws.cl.slice(-30)
    });
  }
  function netStats(){
    var mins = Math.max(1, Math.round((Date.now() - NET.t0) / 60000));
    function fmt(o){
      var ks = Object.keys(o).sort();
      return ks.length ? ks.map(function(k){ return k + '×' + o[k]; }).join('，') : '（無）';
    }
    var ob = readObs();
    log('請求統計（面板載入後 ' + mins + ' 分）');
    log('  本工具：' + fmt(NET.our));
    log('  原生（面板視窗）：' + fmt(NET.nat));
    if (!ob.wins.length) {
      log('  原生（其他視窗）：觀察器未運行。請用新版 WuwaTappoAuto.bat 重跑，並確認 log.txt 有「observer -> … observer ok」');
    } else {
      log('  觀察器：' + ob.live.join('；'));
      log('  原生（各視窗合計）：' + fmt(ob.cnt));
      var ek = Object.keys(ob.err).sort();
      log('  原生非 0 回應：' + (ek.length ? ek.map(function(k){ return k + '×' + ob.err[k]; }).join('，') : '（無）'));
      ob.ev.sort(function(a, b){ return a.t - b.t; }).slice(-5).forEach(function(e){
        var d = new Date(e.t);
        log('  80022（原生）：' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2) + ' ' + e.m + ' ' + e.p + ' @' + e.w);
      });
    }
    var fr = NET.frids.concat(ob.frids), u = {}, n = fr.length;
    fr.forEach(function(f){ u[f] = 1; });
    log('  原生 FRID 樣本 ' + n + ' 筆，不重複 ' + Object.keys(u).length + ' 個' + (n ? '，格式長度 ' + fr[n - 1].length : '') +
        '；CID 不重複 ' + Object.keys(NET.cids).length + ' 個');
    var hn = Object.keys(ob.hn);
    if (hn.length) log('  原生標頭名稱：' + hn.sort().join(', '));
    function fmtN(o){
      var ks = Object.keys(o).sort(function(a, b){ return o[b] - o[a]; }).slice(0, 12);
      return ks.length ? ks.map(function(k){ return k + '×' + o[k]; }).join('，') : '（無）';
    }
    if (ob.ws.host || Object.keys(ob.ws.inn).length || Object.keys(ob.ws.out).length) {
      log('  WebSocket ' + (ob.ws.host || '') + ' 收：' + fmtN(ob.ws.inn));
      log('  WebSocket 送：' + fmtN(ob.ws.out));
      ob.ws.err.slice(-4).forEach(function(e){
        var d = new Date(e.t);
        log('  WebSocket 含 80022（' + (e.d === 'in' ? '收' : '送') + ' ' + e.e + '）' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2) + ' ' + e.s);
      });
      if (Object.keys(ob.ws.sh).length) log('  WebSocket ack／連線錯誤的樣式（# 代表數字）：' + fmtN(ob.ws.sh));
      ob.ws.ack.sort(function(a, b){ return a.t - b.t; }).slice(-3).forEach(function(e){
        log('  WebSocket 最近的 ack（收）' + hms(e.t) + ' ' + e.s);
      });
    } else if (ob.wins.length) log('  WebSocket：尚未觀察到（連線在觀察器注入前建立，且之後還沒有送出訊息）');
    function hms(t){ var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2); }
    if (ob.ws.n) log('  WebSocket 連線數 ' + ob.ws.n + '（重連會增加）；最近的中斷／錯誤：' +
      (ob.ws.cl.length ? ob.ws.cl.sort(function(a, b){ return a.t - b.t; }).slice(-5).map(function(e){ return hms(e.t) + ' ' + e.k + (e.c ? ' code=' + e.c : '') + (e.r ? ' ' + e.r : ''); }).join('；') : '（無）'));
    var tl = ob.toast.sort(function(a, b){ return a.t - b.t; }).slice(-6);
    log('  提示視窗出現過（最近 ' + tl.length + ' 筆，用來和上面的時間對照）：' + (tl.length ? tl.map(function(e){ return hms(e.t) + ' ' + (e.c ? '[' + e.c + ']' : e.s); }).join('；') : '（無）'));
    try {
      var bz = JSON.parse(localStorage.getItem('wt_busy') || '[]').slice(-6);
      log('  本工具收到的 80022（最近 ' + bz.length + ' 筆）：' + (bz.length ? bz.map(function(e){ return hms(e.t) + ' ' + e.w; }).join('；') : '（無）'));
    } catch(e){}
    Object.keys(ob.pinia).forEach(function(id){
      var p = ob.pinia[id];
      log('  Pinia ' + id + '：' + p.keys.join(',') + (Object.keys(p.vals).length ? ' ｜數值 ' + JSON.stringify(p.vals) : ''));
    });
    render();
  }

  function installSniffer(){
    if (window.__wtSniff) return;
    window.__wtSniff = 1;
    var grab = function(v){ if (v) TOK = String(v).replace(/^Bearer\s+/i, ''); };
    // 側錄 app 自己送出的合成請求（只記方法、路徑與 body），用來確認請求格式
    var rec = function(m, u, b){
      u = String(u || '');
      if (!/\/assets\/synthesis/.test(u)) return;
      var body = typeof b === 'string' ? b : (b == null ? '' : '[' + Object.prototype.toString.call(b) + ']');
      log(tr('log.capture', String(m || 'GET').toUpperCase() + ' ' + u.replace(/^https?:\/\/[^/]+/, '') + ' ' + body.slice(0, 300)));
    };
    var oo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(m, u){
      this.__wtm = m; this.__wtu = u;
      return oo.apply(this, arguments);
    };
    var osd = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function(b){
      var self = this;
      try {
        rec(this.__wtm, this.__wtu, b);
        netCount('nat', this.__wtu);
        this.addEventListener('loadend', function(){
          try {
            var r = self.response;
            if (typeof r === 'string') { try { r = JSON.parse(r); } catch(e2){ r = null; } }
            if (r && Number(r.code) === 80022) {
              log(tr('log.native80022', String(self.__wtm || 'GET').toUpperCase() + ' ' + netPath(self.__wtu) + ' ' + busyNote()));
            }
          } catch(e3){}
        });
      } catch(e){}
      return osd.apply(this, arguments);
    };
    var of = window.fetch;
    window.fetch = function(input, init){
      try {
        var fu = typeof input === 'string' ? input : (input && input.url);
        if (init && init.__wt) netCount('our', fu);
        else { rec(init && init.method, fu, init && init.body); netCount('nat', fu); }
      } catch(e){}
      try {
        var h = (init && init.headers) || (input && input.headers);
        if (h) {
          if (typeof h.get === 'function') grab(h.get('authorization'));
          else if (Array.isArray(h)) h.forEach(function(p){ if (/^authorization$/i.test(p[0])) grab(p[1]); });
          else for (var k in h) if (/^authorization$/i.test(k)) grab(h[k]);
        }
      } catch(e){}
      return of.apply(this, arguments);
    };
    var os = XMLHttpRequest.prototype.setRequestHeader;
    XMLHttpRequest.prototype.setRequestHeader = function(k, v){
      if (/^authorization$/i.test(k)) grab(v);
      else if (/^x-blm-frid$/i.test(k)) { NET.frids.push(String(v)); if (NET.frids.length > 20) NET.frids.shift(); }
      else if (/^x-blm-cid$/i.test(k)) NET.cids[String(v)] = 1;
      return os.apply(this, arguments);
    };
  }
  installSniffer();

  function rnd32(){
    var a = new Uint8Array(16), s = '', i;
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256);
    for (i = 0; i < 16; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }
  // CID 是 app 自己維護的會話指紋，只讀不寫；沒有就不送（其他專案不送 CID 也能正常呼叫）
  function cid(){
    try { return localStorage.getItem('KURO_YCK_REQ_CID') || ''; } catch(e){ return ''; }
  }

  // 伺服器時間：若回應標頭有 Date（跨域通常讀不到），記下與本機時鐘的差，開箱排程用
  var SKEW = 0;
  // 官方客戶端每個請求都帶新的 X-BLM-FRID；固定不變的值會被當成重複請求。
  // 格式依最近一次看到的原生值決定（UUID 或 32 位 hex）。
  function frid(){
    var last = NET.frids.length ? NET.frids[NET.frids.length - 1] : '';
    if (!last) { var of2 = readObs().frids; last = of2.length ? of2[of2.length - 1] : ''; }
    var r = rnd32();
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(last)) {
      return r.slice(0, 8) + '-' + r.slice(8, 12) + '-4' + r.slice(13, 16) + '-a' + r.slice(17, 20) + '-' + r.slice(20, 32);
    }
    return r;
  }
  function tok(){
    if (TOK) return TOK;
    var m = /kuro_infoToken=([^;]+)/.exec(document.cookie);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function api(path, opt){
    opt = opt || {};
    var t = tok();
    if (!t) return Promise.reject(new Error('no token'));
    var h = { 'Authorization': 'Bearer ' + t, 'X-BLM-FRID': frid() };
    var c0 = cid();
    if (c0) h['X-BLM-CID'] = c0;
    if (opt.body !== undefined) h['Content-Type'] = 'application/json';
    return fetch(API + path, {
      method: opt.method || 'GET', headers: h,
      body: opt.body === undefined ? undefined : JSON.stringify(opt.body),
      credentials: 'include', cache: 'no-store', __wt: 1
    }).then(function(r){
      try {
        // 伺服器會在回應標頭 Authorization 發新權杖（CORS 有公開此標頭）；有的話更新
        var na = r.headers.get('Authorization');
        if (na && String(na).replace(/^Bearer\s+/i, '') !== TOK) {
          TOK = String(na).replace(/^Bearer\s+/i, '');
          log(tr('log.tokRenewed'));
        }
        var dh = r.headers.get('Date');
        if (dh && !isNaN(Date.parse(dh))) SKEW = Date.parse(dh) - Date.now();
      } catch(e){}
      return r.json().catch(function(){ return { code: r.status }; }).then(function(j){
        if (j && typeof j === 'object') { if (j.code === undefined) j.code = r.status; j.__http = r.status; }
        return j;
      });
    });
  }

  function plain(path, base){
    return fetch((base || HOST) + path, { cache: 'no-store', __wt: 1 }).then(function(r){ return r.json(); });
  }

  function pickHost(){
    if (IMGBASE) return Promise.resolve(IMGBASE);
    var i = 0;
    function next(){
      if (i >= HOSTS.length) return Promise.resolve('');
      var h = HOSTS[i++];
      return plain('/api/common/activity-config', h).then(function(j){
        var d = j.data || j;
        if (j.code !== 0 && j.code !== 200) return next();
        HOST = h; API = h + '/api/frontend/';
        return next();
      }).catch(next);
    }
    return next();
  }
