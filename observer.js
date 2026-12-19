// observer.js -- 只觀察、不改行為。注入到 app 的其他視窗（桌寵主視窗等），
// 把「原生請求」的統計寫進 localStorage（key: wt_net:<視窗路由>），供 AUTO 面板的「請求統計」讀取。
// 記錄：端點呼叫次數、非 0 回應碼、80022 事件、原生標頭名稱、FRID/CID 樣本、
// WebSocket（socket.io）的事件名稱與次數、連線數與中斷、Pinia store 的 id 與欄位名稱、
// 提示（toast）視窗每次顯示的訊息與時間。不記錄權杖與內容。
(function(){
  if (window.__wtObs) return 'wtObs already';
  var where = String(location.hash || '#/').replace(/^#/, '') || '/';
  var KEY = 'wt_net:' + where;
  var st = null;
  try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e){}
  if (!st || !st.cnt) st = { t0: Date.now(), cnt: {}, err: {}, ev: [], ts: [], frids: [], cids: {}, hn: {} };
  if (!st.ws) st.ws = { host: '', inn: {}, out: {}, err: [], ack: [], sh: {}, min: {} };
  if (!st.ws.cl) { st.ws.cl = []; st.ws.n = 0; }
  if (!st.toast) st.toast = [];
  window.__wtObs = { v: 1, where: where };
  st.alive = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch(e){}
  setInterval(function(){
    st.alive = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch(e){}
  }, 60000);

  var pending = false;
  function later(){
    if (pending) return;
    pending = true;
    setTimeout(function(){ pending = false; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch(e){} }, 1500);
  }
  function path(u){ return String(u || '').replace(/^https?:\/\/[^/]+/, '').replace(/[?#].*$/, '').replace(/^\/api\//, ''); }
  function interesting(p){ return /^(frontend|common)\//.test(p) || /^socket\.io/.test(p); }
  function count(u){
    var p = path(u);
    if (!interesting(p)) return;
    st.cnt[p] = (st.cnt[p] || 0) + 1;
    var now = Date.now();
    st.ts.push(now);
    while (st.ts.length && now - st.ts[0] > 300000) st.ts.shift();
    later();
  }
  function result(m, u, code, status){
    var p = path(u);
    if (!interesting(p)) return;
    var bad = (code !== undefined && code !== null && Number(code) !== 0 && Number(code) !== 200);
    if (bad) {
      var k = p + ' ' + code;
      st.err[k] = (st.err[k] || 0) + 1;
      if (Number(code) === 80022) {
        st.ev.push({ t: Date.now(), m: String(m || 'GET').toUpperCase(), p: p, w: where });
        if (st.ev.length > 30) st.ev.shift();
      }
    }
    if (status >= 400) { var k2 = p + ' http' + status; st.err[k2] = (st.err[k2] || 0) + 1; }
    if (bad || status >= 400) later();
  }

  // ---- WebSocket / socket.io：只記事件名稱與次數；含 80022 的訊息記一小段（長數字遮蔽）----
  function mask(d){ return d.replace(/\d{8,}/g, '#').replace(/[A-Za-z0-9_\-]{24,}/g, '~').slice(0, 160); }
  function frame(dir, d){
    try {
      var o = dir === 'in' ? st.ws.inn : st.ws.out;
      if (typeof d !== 'string') { o['(binary)'] = (o['(binary)'] || 0) + 1; later(); return; }
      // socket.io 封包：42 事件、43 ack（對事件的回應）、44 連線錯誤；2／3 是 ping／pong
      var kind = d.charAt(0) === '4' ? d.charAt(1) : '';
      var ack = kind === '3' || kind === '4';
      var m = ack ? null : /^4\d(?:\/[^,]*,)?\d*\["([^"]{1,60})"/.exec(d);
      var name = ack ? (kind === '3' ? '(ack)' : '(connect_error)') : (m ? m[1] : (d.charAt(0) === '2' ? '(ping)' : d.charAt(0) === '3' ? '(pong)' : '(' + d.charAt(0) + ')'));
      o[name] = (o[name] || 0) + 1;
      // 每分鐘的計數（保留最近 240 分鐘）：rc 收／送、cr 送、ack 收、含 800xx 字樣的訊息數。供 80022 對時間用
      if (!st.ws.min) st.ws.min = {};
      var mk = String(Math.floor(Date.now() / 60000));
      if (!st.ws.min[mk]) {
        st.ws.min[mk] = {};
        var lim = Number(mk) - 240;
        for (var kk in st.ws.min) if (Number(kk) < lim) delete st.ws.min[kk];
      }
      var bk = st.ws.min[mk];
      var ck = name === 'rc' ? (dir === 'in' ? 'ri' : 'ro') : name === 'cr' ? (dir === 'in' ? 'ci' : 'co') : ack ? 'ak' : '';
      if (ck) bk[ck] = (bk[ck] || 0) + 1;
      if (/\b800\d\d\b/.test(d)) bk.e = (bk.e || 0) + 1;
      if (dir === 'in' && ack) {
        // 記 ack 的實際長相：最近 6 筆樣本與「樣式」次數（長數字與長字串遮蔽），用來看 ack 裡的回應碼到底是什麼
        if (!st.ws.ack) st.ws.ack = [];
        st.ws.ack.push({ t: Date.now(), s: mask(d) });
        if (st.ws.ack.length > 6) st.ws.ack.shift();
        if (!st.ws.sh) st.ws.sh = {};
        var sk = d.replace(/"[^"]{16,}"/g, '"~"').replace(/\d+/g, '#').slice(0, 70);
        if (st.ws.sh[sk] || Object.keys(st.ws.sh).length < 12) st.ws.sh[sk] = (st.ws.sh[sk] || 0) + 1;
      }
      if (d.indexOf('80022') >= 0) {
        st.ws.err.push({ t: Date.now(), d: dir, e: name, s: mask(d) });
        if (st.ws.err.length > 10) st.ws.err.shift();
      }
      later();
    } catch(e){}
  }
  try {
    var OWS = window.WebSocket && window.WebSocket.prototype;
    if (OWS && typeof OWS.send === 'function' && !OWS.__wtObs) {
      OWS.__wtObs = 1;
      var wsSend = OWS.send;
      OWS.send = function(d){
        try {
          if (!this.__wtl) {
            this.__wtl = 1;
            st.ws.host = String(this.url || '').replace(/^wss?:\/\//, '').split(/[/?]/)[0];
            st.ws.n++;   // 看過的連線（實例）數：重連會讓它增加
            this.addEventListener('message', function(ev){ frame('in', ev.data); });
            this.addEventListener('close', function(ev){
              st.ws.cl.push({ t: Date.now(), k: 'close', c: ev.code, r: String(ev.reason || '').slice(0, 60) });
              if (st.ws.cl.length > 20) st.ws.cl.shift();
              later();
            });
            this.addEventListener('error', function(){
              st.ws.cl.push({ t: Date.now(), k: 'error', c: 0, r: '' });
              if (st.ws.cl.length > 20) st.ws.cl.shift();
              later();
            });
          }
          frame('out', d);
        } catch(e){}
        return wsSend.apply(this, arguments);
      };
    }
  } catch(e){}

  // ---- Pinia：只記 store id 與欄位名；與寶箱／點數有關的數值欄位另記數值（排除 token 類欄位）----
  function piniaProbe(){
    try {
      var app = (document.getElementById('app') || {}).__vue_app__;
      var p = app && ((app.config && app.config.globalProperties && app.config.globalProperties.$pinia) ||
                      (app._context && app._context.provides && app._context.provides.pinia));
      if (!p || !p._s || typeof p._s.forEach !== 'function') return;
      var out = {};
      p._s.forEach(function(store, id){
        var keys = Object.keys(store.$state || {}).filter(function(k){ return !/token|auth|secret|password|cookie/i.test(k); });
        var vals = {};
        keys.forEach(function(k){
          var v = store.$state[k];
          if (/treasure|click|chest|consume|total|server/i.test(k) && (typeof v === 'number' || typeof v === 'boolean')) vals[k] = v;
        });
        out[id] = { keys: keys.slice(0, 50), vals: vals };
      });
      st.pinia = out;
      later();
    } catch(e){}
  }
  // ---- 提示（toast）視窗：記錄每次顯示的文字與時間，用來和其他事件對時間 ----
  if (where === '/toast') {
    var lastToast = 0;
    var tw = function(){
      try {
        var txt = String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').trim();
        if (!txt) return;
        var now = Date.now();
        if (now - lastToast < 1500) return;
        lastToast = now;
        var m = /\[(\d{3,6})\]/.exec(txt);
        st.toast.push({ t: now, c: m ? m[1] : '', s: txt.slice(0, 60) });
        if (st.toast.length > 30) st.toast.shift();
        later();
      } catch(e){}
    };
    try { new MutationObserver(tw).observe(document.documentElement, { childList: true, subtree: true, characterData: true }); } catch(e){}
  }

  setTimeout(piniaProbe, 4000);
  setInterval(piniaProbe, 120000);

  try {
    var oo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(m, u){ this.__om = m; this.__ou = u; return oo.apply(this, arguments); };
    var oh = XMLHttpRequest.prototype.setRequestHeader;
    XMLHttpRequest.prototype.setRequestHeader = function(k, v){
      try {
        var lk = String(k).toLowerCase();
        if (!st.hn[lk]) { st.hn[lk] = 1; later(); }
        if (lk === 'x-blm-frid') { st.frids.push(String(v)); if (st.frids.length > 20) st.frids.shift(); }
        else if (lk === 'x-blm-cid') { st.cids[String(v)] = 1; if (Object.keys(st.cids).length > 10) st.cids = {}; }
      } catch(e){}
      return oh.apply(this, arguments);
    };
    var os = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function(b){
      var self = this;
      try {
        count(this.__ou);
        this.addEventListener('loadend', function(){
          try {
            var r = self.response;
            if (typeof r === 'string') { try { r = JSON.parse(r); } catch(e2){ r = null; } }
            result(self.__om, self.__ou, r && r.code, self.status);
          } catch(e3){}
        });
      } catch(e){}
      return os.apply(this, arguments);
    };
    var of = window.fetch;
    window.fetch = function(input, init){
      var u = typeof input === 'string' ? input : (input && input.url);
      var m = (init && init.method) || (input && input.method) || 'GET';
      var p = of.apply(this, arguments);
      try {
        if (interesting(path(u))) {
          count(u);
          p.then(function(r){
            try { r.clone().json().then(function(j){ result(m, u, j && j.code, r.status); }, function(){ result(m, u, undefined, r.status); }); } catch(e){}
          }, function(){});
        }
      } catch(e){}
      return p;
    };
  } catch(e){ return 'wtObs failed ' + e.message; }
  return 'wtObs ok ' + where;
})();
