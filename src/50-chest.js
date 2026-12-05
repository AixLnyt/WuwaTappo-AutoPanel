  // ============================================================
  // 50-chest  --  同步、開箱、合成（所有會打 API 的邏輯）
  // ============================================================
  var SYNC_MS = 60000;

  // 官方客戶端每次請求前都會續期（權杖約 15 分鐘滑動過期）；我們每 10 分鐘續期一次即可
  function keepAlive(){
    var now = Date.now();
    if (now - (S.renew || 0) < 600000) return Promise.resolve();
    S.renew = now;
    return api('user/renew-token').then(function(j){
      if (Number(j.code) === 80022) {
        S.gap = Math.max(S.gap || 0, Date.now() + 60000);
        log(tr('busy.renew', busyNote('renew')));
      }
    }).catch(function(){});
  }
  function refresh(silent, force){
    var t0 = Date.now();
    if (!force && t0 - S.sync < SYNC_MS) return Promise.resolve();
    if (!tok()) return Promise.resolve();   // 還沒有權杖：不送請求，也不計入節流
    S.sync = t0;
    return keepAlive().then(function(){ return api('user/me'); }).then(function(j){
      if (Number(j.code) === 80022) {
        S.gap = Math.max(S.gap || 0, Date.now() + 60000);
        log(tr('busy.sync', busyNote('sync')));
        return;
      }
      if (!(j.code === 0 || j.code === 200)) { if (!silent) log(tr('sync.fail', j.code)); return; }
      var d = j.data || j;
      var now = Date.now();
      S.total = Number(d.total_click_count || 0);
      S.consume = Number(d.total_click_consume || 0);
      S.left = Number(d.left_treasure_chest || 0);
      S.right = Number(d.right_treasure_chest || 0);
      if (S.left > now) S.next.left = S.left;
      if (S.right > now) S.next.right = S.right;
      render();
    }).catch(function(e){ if (!silent) log(tr('sync.err', e.message)); });
  }

  function parseReward(d, txt){
    d = d || {};
    var nm = key(d.asset_name || '');
    var at = normType(d.asset_type || '');
    if (!nm) {
      var m = /asset_name=(\S+)/.exec(txt || '');
      if (m) nm = key(m[1]);
    }
    var info = ATLAS && ATLAS[nm];
    var rarity = d.rarity_type || (info && info.r) || '';
    var aid = d.asset_id || (info && info.i) || 0;
    if (!at) at = normType((info && info.t) || '') || inferType(nm);
    return { nm: nm, at: at, rarity: rarity, aid: aid };
  }

  function pushHist(place, d, txt){
    var p = parseReward(d, txt);
    var item = pretty(p.nm, p.at);
    HIST.unshift({ t: stamp(), place: place, at: p.at, aid: p.aid, nm: p.nm, item: item, rarity: p.rarity, raw: txt });
    saveHist();
    var nmz = nameOf(p.nm);
    return (nmz ? nmz + ' ' : '') + item + (p.rarity ? ' · ' + rarLabel(p.rarity) : '');
  }

  // 伺服器時鐘差（毫秒）；讀不到伺服器 Date 標頭時為 0
  function SKEW_MS(){ return typeof SKEW === 'number' ? SKEW : 0; }

  function openOne(place, fixed, manual){
    if (S.busy) return Promise.resolve();
    S.busy = true;
    return refresh(true, true).then(function(){   // 開箱前一定同步（每 30 分鐘才一次）
      // 同步後才知道真正的冷卻時間；自動模式還沒到時間就不送請求
      if (!manual && Date.now() + SKEW_MS() < Math.max(S.next[place] || 0, Number(S[place]) || 0) + 5000) return;
      // click_num：官方客戶端送的是「目前累計總點數」，伺服器以「總點數 − 已消耗」判斷可用點數是否 ≥ 1000。
      // 可用點數足夠時不再每次 +1000（不虛增點數）；不足或曾收到 70005 才補 1000。
      var cn = Math.floor(fixed || 0);
      if (cn <= S.total) {
        // 伺服器總點數會隨使用者真實的鍵鼠輸入（socket rc 事件）持續增加；剛同步完到送出之間只要多一點，
        // 恰好等於總點數的 click_num 就會被拒絕（70003）。所以留一點餘裕，被拒就加倍，成功後逐步縮回。
        var avail = S.total - S.consume;
        var base = (S.bump || avail < 1000) ? S.total + 1000 : S.total;
        cn = Math.floor(base + (S.margin || 200));
      }
      return api('chests/open', { method: 'POST', body: { place: place, click_num: cn } }).then(function(j){
        var c = Number(j.code);
        if (c === 0 || c === 200) {
          S.total = cn;
          S.consume += 1000;
          if (S.autoSynth) S.synthDue = Date.now() + 15000;
          S.bump = false;
          S.margin = Math.max(200, Math.floor((S.margin || 200) / 2));
          S.fail = 0;
          var d = j.data || {};
          var txt = d.asset_name ? 'asset_id=' + d.asset_id + ' asset_name=' + d.asset_name + ' rarity_type=' + (d.rarity_type || '') : '';
          log(tr('open.ok', placeLabel(place), cn));
          log(tr('open.reward', pushHist(place, d, txt)));
          S.next[place] = Date.now() + 1800 * 1000;
          S.gap = Date.now() + 15000 + Math.floor(Math.random() * 7000);
          render();
          return refresh(true, true);
        }
        if (c === 70006) {
          var nt = Number((j.data && (j.data.next_time || j.data.left_treasure_chest)) || 0);
          S.next[place] = nt > Date.now() ? nt : Date.now() + 60000;
          S.gap = Date.now() + 10000;
          log(tr('open.cool', placeLabel(place), secs(S.next[place])));
          render();
          return;
        }
        if (c === 80022) {
          S.fail++;
          var wait = Math.round(Math.min(300, 60 * Math.pow(2, S.fail - 1)) * (0.8 + Math.random() * 0.4));
          S.gap = Date.now() + wait * 1000;
          log(tr('busy.open', wait, busyNote('open')));
          render();
          return;
        }
        if (c === 70003) { S.margin = Math.min(4000, (S.margin || 200) * 2); S.gap = Date.now() + 8000; log(tr('open.70003', S.margin)); return refresh(true, true); }
        if (c === 10038) { S.gap = Date.now() + 8000; log(tr('open.10038')); return refresh(true, true); }
        if (c === 70005) { S.bump = true; S.gap = Date.now() + 8000; log(tr('open.70005')); return refresh(true, true); }
        if (c === 10002 || c === 10003 || c === 10007 || c === 90002) { log(tr('open.login', c)); return; }
        if (c === 60003) { log(tr('open.locked')); return; }
        log(tr('open.fail', c, j.msg || j.message || ''));
      });
    }).catch(function(e){ log(tr('open.err', e.message)); })
      .then(function(){ S.busy = false; });
  }

  function synth(auto){
    if (S.busy) return Promise.resolve();
    S.busy = true;
    log(auto ? tr('synth.autoStart') : tr('synth.start'));
    var done = 0;
    function step(){
      if (done >= 60) { log(tr('synth.end', done)); S.busy = false; return; }
      return api('bags/list', { method: 'POST', body: {} }).then(function(j){
        var list = (j.data || []).filter(function(x){ return Number(x.quantity || 0) > 1; });
        var g = {};
        list.forEach(function(x){
          var k = normType(x.asset_type) + ':' + x.rarity;
          (g[k] = g[k] || []).push(x.asset_id);
        });
        var pick = null;
        for (var k in g) if (g[k].length >= 5) { pick = g[k].slice(0, 5); break; }
        if (!pick) { log(done ? tr('synth.noneN', done) : tr('synth.none')); S.busy = false; return; }
        return api('assets/synthesis/same-level', { method: 'POST', body: { asset_ids: pick } }).then(function(r){
          if (Number(r.code) === 80022) { S.gap = Date.now() + 60000; log(tr('busy.synth', busyNote('synth'))); S.busy = false; return; }
          if (Number(r.code) !== 0) { log(tr('synth.fail', r.code)); S.busy = false; return; }
          done++;
          var d = r.data || {};
          if (d.asset_name) log(tr('synth.item', pushHist('synth', d, '')));
          else log(tr('synth.ok', done));
          render();
          return new Promise(function(res){ setTimeout(res, 2500); }).then(step);
        });
      }).catch(function(e){ log(tr('synth.err', e.message)); S.busy = false; });
    }
    return step();
  }
