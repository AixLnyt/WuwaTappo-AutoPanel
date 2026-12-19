  // ============================================================
  // 60-actions  --  按鈕動作表與事件派送
  // ============================================================
  function flash(m){
    S.msg = m;
    render();
    setTimeout(function(){ if (S.msg === m) { S.msg = ''; render(); } }, 2500);
  }

  function copyText(t, okMsg){
    if (!t) return flash(tr('flash.empty'));
    var ta = el('textarea');
    ta.value = t;
    ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch(e){ ok = false; }
    document.body.removeChild(ta);
    flash(ok ? okMsg : tr('flash.copyfail'));
  }

  function copyHist(){
    if (!HIST.length) return flash(tr('flash.nohist'));
    var t = HIST.map(function(h){
      return h.t + '  ' + placeLabel(h.place) + '  ' + itemOf(h) + ' · ' + rarLabel(h.rarity) + (h.raw ? '  [' + h.raw + ']' : '');
    }).join('\r\n');
    copyText(t, tr('flash.copied'));
  }

  function selAll(){
    var e = page && page.querySelector('.l');
    if (!e) return;
    var r = document.createRange();
    r.selectNodeContents(e);
    var s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }

  function probe(){
    if (ATLAS) log('命中 ' + hitCount(IMG) + ' / ' + Object.keys(ATLAS).length);
    log('映射筆數 ' + Object.keys(IMG).length + '，base ' + (IMGBASE || '無'));
    var sample = '';
    for (var k in IMG) { sample = IMGBASE + IMG[k]; break; }
    log(sample ? '樣本網址 ' + sample : '樣本網址 （無）');
    if (sample) {
      fetch(sample).then(function(r){
        log('抓取 ' + r.status + ' ' + (r.headers.get('content-type') || '?'));
        return r.blob();
      }).then(function(b){ log('blob ' + b.size + 'B'); })
        .catch(function(e){ log('抓取失敗 ' + e.message); });
      var im = new Image();
      im.onload = function(){ log('img 載入 ' + im.naturalWidth + 'x' + im.naturalHeight); };
      im.onerror = function(){ log('img 載入失敗'); };
      im.src = sample;
    }
    render();
  }

  var ACT = {
    navOpen: function(){ S.open = !S.open; place(); },
    nclose: function(){
      S.open = false;
      place();
      var o = document.querySelector('.panel-close:not(.wt-x2)');
      if (o) o.click();
    },
    close: function(){ S.open = false; place(); },
    apply: function(){
      var n = Math.floor(Number(S.want) || 0);
      if (n <= 0) return flash(tr('flash.needTarget'));
      if (n < S.total) return flash(tr('flash.lowTarget', num(S.total)));
      S.want = n;
      flash(tr('flash.scheduled', num(n)));
    },
    max: function(){ S.want = 9e15; flash(tr('flash.scheduled', '9e15')); },
    run: function(){ S.run = !S.run; saveCfg(); flash(S.run ? tr('flash.runOn') : tr('flash.runOff')); render(); },
    autoSynth: function(){
      S.autoSynth = !S.autoSynth;
      if (S.autoSynth) S.synthDue = Date.now() + 2000;
      saveCfg();
      flash(S.autoSynth ? tr('flash.synOn') : tr('flash.synOff'));
      render();
    },
    // 連點版本標題 5 次（3 秒內）展開／收起開發者工具
    devTap: function(){
      var n = Date.now();
      if (n - S.devT0 > 3000) { S.devT0 = n; S.devTaps = 0; }
      S.devTaps++;
      if (S.devTaps >= 5) { S.devTaps = 0; S.dev = !S.dev; flash(S.dev ? tr('flash.devOn') : tr('flash.devOff')); }
      render();
    },
    logShow: function(){ S.logShow = !S.logShow; render(); },
    copyLog: function(){ copyText(LOG.join('\n'), tr('flash.copied')); },
    selAll: selAll,
    clearLog: function(){ LOG = []; render(); },
    loadAtlas: function(){ loadAtlas(true); },
    probe: probe,
    probeNames: function(){ probeNames(); },
    netStats: function(){ netStats(); },
    dumpStyles: function(){ dumpNativeStyles(); },
    copyHist: copyHist,
    clearHist: function(){ HIST = []; saveHist(); render(true); },
    timeline: function(){ copyText(timeline(), tr('flash.copied')); },
    lang_auto: function(){ setLang('auto'); },
    'lang_zh-TW': function(){ setLang('zh-TW'); },
    'lang_zh-CN': function(){ setLang('zh-CN'); },
    lang_en: function(){ setLang('en'); },
    updCopy: function(){ var u = window.__wtUpd; if (u && u.url) copyText(u.url, tr('upd.copied')); },
    updHide: function(){ var u = window.__wtUpd; try { if (u && u.v) localStorage.setItem('wt_upd_hide', u.v); } catch(e){} render(); },
    open_left: function(){ openOne('left', 0, true); },
    open_right: function(){ openOne('right', 0, true); }
  };

  document.addEventListener('pointerdown', function(e){
    var p = e.composedPath ? e.composedPath() : [];
    var act = null, onNav = false, onSelf = false;
    var it = document.getElementById('wt-nav');
    for (var i = 0; i < p.length; i++) {
      var n = p[i];
      if (!n || !n.getAttribute) continue;
      if (n === it) onSelf = true;
      if (n === nav) onNav = true;
      if (n.getAttribute('data-wt-in') !== null) { try { n.focus(); } catch(x){} return; }
      if (n.getAttribute('data-wt-act')) { act = n.getAttribute('data-wt-act'); break; }
    }
    if (act) { e.preventDefault(); e.stopPropagation(); if (ACT[act]) ACT[act](); return; }
    var tb = e.target && e.target.closest ? e.target.closest('.tab-btn') : null;
    var isToggle = !!(tb && tb.querySelector('.tab-btn__icon--toggle'));
    if (S.open && onNav && !onSelf && !isToggle) closeAfterNav();
  }, true);

  document.addEventListener('pointerdown', function(e){
    var t = e.target;
    if (S.open && t && t.closest && t.closest('.panel-close:not(.wt-x2)')) { S.open = false; place(); }
  }, true);

  document.addEventListener('input', function(e){
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute('data-wt-in') !== null) S.want = Number(t.value) || 0;
  }, true);

  var closing = false;
  function closeAfterNav(){
    if (closing) return;
    closing = true;
    var fin = function(){
      window.removeEventListener('hashchange', fin);
      closing = false;
      S.open = false;
      place();
    };
    window.addEventListener('hashchange', fin);
    setTimeout(fin, 0);
  }
