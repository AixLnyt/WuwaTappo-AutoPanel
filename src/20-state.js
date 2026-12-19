  // ============================================================
  // 20-state  --  執行狀態、紀錄、共用小工具
  // ============================================================
  // 使用者設定（開關）存在 localStorage，重開 app 後保留
  var CFG = {};
  try { CFG = JSON.parse(localStorage.getItem('wt_cfg') || '{}') || {}; } catch(e) { CFG = {}; }
  function saveCfg(){
    try { localStorage.setItem('wt_cfg', JSON.stringify({ run: S.run, autoSynth: S.autoSynth, lang: CFG.lang || 'auto' })); } catch(e){}
  }

  var S = {
    total: 0, left: 0, right: 0, next: { left: 0, right: 0 },
    want: 0, run: CFG.run !== false, autoSynth: !!CFG.autoSynth, synthDue: 0, syn: true, busy: false, sync: 0, atlasTry: 0, catTry: 0, roleTry: 0, renew: 0, consume: 0, bump: false, margin: 200, dictTry: 0, covLogged: false,
    dev: false, devTaps: 0, devT0: 0, logShow: false, gap: 0, fail: 0, msg: '', open: false
  };
  var LOG = [], ERR = '', HIST = [];

  try { HIST = JSON.parse(localStorage.getItem('wt_hist') || '[]'); } catch(e) { HIST = []; }
  // 結構化事件（給 80022 的時間對照用；最近 400 筆，存在 localStorage.wt_evt）。
  // k 是種類：pre（開箱前同步到的狀態）、open（開箱結果，d＝送出的 click_num 比伺服器總點數多多少）、busy（我們收到 80022）
  var EVT = [];
  try { EVT = JSON.parse(localStorage.getItem('wt_evt') || '[]'); } catch(e){}
  function evt(k, d){
    var o = { t: Date.now(), k: k };
    for (var x in d) o[x] = d[x];
    EVT.push(o);
    if (EVT.length > 400) EVT = EVT.slice(-400);
    try { localStorage.setItem('wt_evt', JSON.stringify(EVT)); } catch(e){}
  }

  function saveHist(){
    if (HIST.length > 400) HIST.length = 400;
    try { localStorage.setItem('wt_hist', JSON.stringify(HIST)); } catch(e){}
  }

  function el(t, c, x){
    var e = document.createElement(t);
    if (c) e.className = c;
    if (x !== undefined) e.textContent = x;
    return e;
  }

  function log(m){
    var d = new Date();
    LOG.unshift(('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2) + '  ' + m);
    if (LOG.length > 120) LOG.pop();
    render();
  }

  function stamp(){
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + ' '
      + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  }
  function secs(ms){ return Math.max(0, Math.ceil((ms - Date.now()) / 1000)); }
  function num(n){
    n = Number(n) || 0;
    if (n > 9e15) return n.toExponential(3);
    return n.toLocaleString('en-US');
  }
