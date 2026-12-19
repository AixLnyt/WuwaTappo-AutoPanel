  // ============================================================
  // 99-boot  --  掛載、計時器、啟動
  // ============================================================
  function mount(){
    var langChanged = refreshLang();   // Tappo 切換語言、或面板「語言」改成自動時，跟著更新
    style();
    if (!page) build();
    else if (langChanged) { applyI18n(); render(true); }
    if (page.parentNode !== document.body) document.body.appendChild(page);
    ensureNav();
    place();
    render();
    var now = Date.now();
    if (!ATLAS) {
      if (now - S.atlasTry > 120000) { S.atlasTry = now; loadAtlas(true); }
    } else if (hitCount(IMG) === 0 && now - S.catTry > 120000) {
      S.catTry = now; loadCatalog();
    }
    if (!DICT && now - S.dictTry > 120000) {
      S.dictTry = now;
      loadDict().then(function(d){ if (d) render(true); });
    }
    if (DICT && ATLAS && !S.covLogged) { S.covLogged = true; nameCoverage(); }
    if (!ROLES && now - S.roleTry > 120000) {
      S.roleTry = now;
      loadRoles().then(function(r){ if (r) render(true); });
    }
    refresh(true);
  }

  window.__wt = {
    v: V, place: mount, state: S, api: api, open: openOne, synth: synth,
    atlas: loadAtlas, catalog: loadCatalog, probe: probe, names: probeNames, refresh: refresh, log: log, img: imgUrl,
    setLang: setLang, lang: function(){ return LANG; }, tr: tr, timeline: timeline
  };

  // 每秒檢查一次。自動開箱與自動合成各有開關、互相獨立；有請求進行中（busy）或在退避期間（gap）都先等
  setInterval(function(){
    var now = Date.now();
    if (S.busy || now < (S.gap || 0)) { render(); return; }
    if (S.run) {
      if (S.syn) refresh(true);
      if (now >= S.next.left && (S.left === 0 || now >= S.left)) openOne('left', S.want || 0);
      else if (now >= S.next.right && (S.right === 0 || now >= S.right)) openOne('right', S.want || 0);
    } else render();
    // 自動合成：開箱成功後約 15 秒（或剛打開開關時）執行一次
    if (S.autoSynth && S.synthDue && now >= S.synthDue && !S.busy) { S.synthDue = 0; synth(true); }
  }, 1000);

  setInterval(function(){ if (!document.getElementById('wt-nav')) { ensureNav(); place(); } }, 1500);
  setInterval(syncNavIcon, 250);
  setInterval(function(){ if (S.open) { repos(); syncClose(); } }, 300);
  window.addEventListener('resize', place);

  function boot(){
    if (!document.body) return setTimeout(boot, 300);
    try { mount(); } catch(e){ ERR = 'boot: ' + e.message; }
  }
  boot();
  setInterval(function(){ if (document.body) mount(); }, 2000);

  return 'wt ' + V + ' loaded';
