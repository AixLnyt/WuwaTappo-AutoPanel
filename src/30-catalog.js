  // ============================================================
  // 30-catalog  --  物品名稱格式、圖片目錄對映、縮圖載入
  // ============================================================
  function pretty(nm, at){
    var k = key(nm);
    var info = ATLAS && ATLAS[k];
    var t = normType((info && info.t) || '') || inferType(k) || normType(at || '');
    var code = (info && info.c) || '';
    if (!code) {
      var m = /^(?:role|skin)_(\d+)/.exec(k) || /^(?:accessory|emote)_(\d+)/.exec(k);
      code = m ? m[1] : '';
    }
    var head = typeLabel(t);
    return code ? head + ' ' + code : head;
  }

  // 歷史紀錄的「類型 編號」不存字串，依目前語言重算（舊紀錄沒有 nm 時才用當時存的 item）
  function itemOf(h){ return h.nm ? pretty(h.nm, h.at) : (h.item || ''); }

  function loadBlob(u){
    if (IMGC[u] !== undefined) return Promise.resolve(IMGC[u]);
    if (IMGP[u]) return IMGP[u];
    IMGP[u] = fetch(u, { cache: 'force-cache' }).then(function(r){
      if (!r.ok) throw new Error('http ' + r.status);
      return r.blob();
    }).then(function(b){
      var o = URL.createObjectURL(b);
      IMGC[u] = o;
      return o;
    }).catch(function(){
      IMGC[u] = '';
      return '';
    });
    return IMGP[u];
  }

  function thumb(url){
    var w = el('span', 'imgw');
    if (!url) { w.textContent = '?'; return w; }
    var im = el('img');
    im.setAttribute('data-wt-sel', '1');
    w.appendChild(im);
    var hit = IMGC[url];
    if (hit) { im.src = hit; return w; }
    loadBlob(url).then(function(b){
      if (b) { im.src = b; return; }
      im.onerror = function(){ w.textContent = '?'; w.classList.add('bad'); };
      im.src = url;
    });
    return w;
  }

  function imgUrl(at, aid){
    if (!IMGBASE || !aid) return '';
    var u = IMG[normType(at) + ':' + aid];
    return u ? IMGBASE + u : '';
  }

  function pickUrl(cat, T, id){
    var sets = [cat[T], cat[T + '_atlas']];
    for (var s = 0; s < sets.length; s++) {
      var d = sets[s];
      if (!d || !d[id]) continue;
      var e = d[id];
      var hl = e.height_light_id;
      if (hl) {
        for (var s2 = 0; s2 < sets.length; s2++) {
          var d2 = sets[s2];
          if (d2 && d2[hl] && d2[hl].url) return d2[hl].url;
        }
      }
      if (e.url) return e.url;
    }
    return '';
  }

  function atlasIds(){
    var m = {};
    if (!ATLAS) return m;
    for (var k in ATLAS) {
      var e = ATLAS[k];
      if (!e.i) continue;
      var T = normType(e.t);
      (m[T] = m[T] || {})[e.i] = 1;
    }
    return m;
  }

  function buildMap(cat, want){
    var map = {}, n = 0;
    TYPES.forEach(function(T){
      var sets = [cat[T], cat[T + '_atlas']];
      var ids = {};
      sets.forEach(function(d){ if (d && typeof d === 'object') for (var id in d) ids[id] = 1; });
      for (var id in ids) {
        var u = pickUrl(cat, T, id);
        if (!u) continue;
        map[T + ':' + id] = String(u).replace(/^\/+/, '');
        n++;
      }
    });
    return { map: map, n: n };
  }

  function hitCount(map){
    if (!ATLAS) return 0;
    var c = 0;
    for (var k in ATLAS) {
      var e = ATLAS[k];
      if (e.i && map[normType(e.t) + ':' + e.i]) c++;
    }
    return c;
  }

  function testBase(base, sample){
    if (!sample) return Promise.resolve(false);
    return fetch(base + sample).then(function(r){ return r.ok; }).catch(function(){ return false; });
  }

  function fetchCat(host){
    return plain('/app/json-host/appearance_asset_host.json', host).then(function(p){
      if (!p.url) throw new Error(tr('img.noUrl'));
      var origin;
      try { origin = new URL(p.url, host).origin; } catch(e){ origin = host; }
      return fetch(new URL(p.url, host).href, { cache: 'no-store' })
        .then(function(r){ return r.json(); })
        .then(function(cat){ return { cat: cat, origin: origin }; });
    });
  }

  function loadCatalog(){
    if (hitCount(IMG) > 0) return Promise.resolve(IMG);
    var list = [];
    var cur = (IMGBASE || '').replace(/\/+$/, '');
    if (cur) list.push(cur);
    IMGHOSTS.forEach(function(h){ if (list.indexOf(h) < 0) list.push(h); });

    var want = atlasIds();
    var i = 0;

    function finish(b){
      IMG = b.map; IMGBASE = b.base;
      IMGC = {}; IMGP = {};
      try { localStorage.setItem('wt_img', JSON.stringify({ v: IMGV, base: IMGBASE, map: IMG })); } catch(e){}
      log(tr('img.done', b.n, b.h));
      render(true);
      return IMG;
    }

    function next(){
      if (i >= list.length) { log(tr('img.fail')); return Promise.resolve(IMG); }
      var h = list[i++];
      return fetchCat(h).then(function(r){
        var b = buildMap(r.cat, want);
        var hit = hitCount(b.map);
        var sample = '';
        for (var k in b.map) { sample = b.map[k]; break; }
        var cands = [r.origin + '/', r.origin + '/app/asset-json/'];
        var c = 0;
        function tryBase(){
          if (c >= cands.length) { log(tr('img.srcAll', h.replace(/^https:\/\//, ''))); return next(); }
          var base = cands[c++];
          return testBase(base, sample).then(function(ok){
            if (!ok) return tryBase();
            log(tr('img.srcOk', h.replace(/^https:\/\//, ''), b.n, hit, base));
            return finish({ map: b.map, n: b.n, h: hit, base: base });
          });
        }
        return tryBase();
      }).catch(function(e){ log(tr('img.srcErr', h.replace(/^https:\/\//, ''), e.message)); return next(); });
    }
    return next();
  }
