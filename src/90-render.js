  // ============================================================
  // 90-render  --  畫面更新（數值、按鈕、開箱紀錄、執行紀錄）
  // ============================================================
  function applyLog(){
    var ldiv = page && page.querySelector('.l');
    if (!ldiv) return;
    var txt = LOG.join('\n');
    if (ldiv.textContent === txt) return;
    var sel = window.getSelection(), saved = null;
    if (sel && sel.rangeCount && ldiv.contains(sel.anchorNode) && ldiv.contains(sel.focusNode)) {
      var r = sel.getRangeAt(0);
      var total = ldiv.textContent.length;
      var pre = document.createRange();
      pre.selectNodeContents(ldiv);
      pre.setEnd(r.startContainer, r.startOffset);
      var s0 = pre.toString().length;
      pre.setEnd(r.endContainer, r.endOffset);
      var s1 = pre.toString().length;
      saved = { a: total - s0, b: total - s1 };
    }
    ldiv.textContent = txt;
    if (saved) {
      var len = txt.length;
      var ra = Math.max(0, len - saved.a), rb = Math.max(0, len - saved.b);
      try {
        var lo = Math.min(ra, rb), hi = Math.max(ra, rb);
        var p1 = offsetPos(ldiv, lo), p2 = offsetPos(ldiv, hi);
        var nr = document.createRange();
        nr.setStart(p1.n, p1.o);
        nr.setEnd(p2.n, p2.o);
        sel.removeAllRanges();
        sel.addRange(nr);
      } catch(e){}
    }
  }

  function render(force){
    if (!page) return;
    var t = page.querySelector('.v-total'); if (t) t.textContent = num(S.total);
    var av = page.querySelector('.v-avail'); if (av) av.textContent = S.total ? num(Math.max(0, S.total - S.consume)) : '—';
    var w = page.querySelector('.v-want');
    if (w) w.textContent = S.want ? tr('want.set', num(S.want)) : tr('want.none');
    var l = page.querySelector('.v-left');
    if (l) l.textContent = S.left ? (secs(S.left) > 0 ? secs(S.left) + 's' : tr('ready')) : '—';
    var r = page.querySelector('.v-right');
    if (r) r.textContent = S.right ? (secs(S.right) > 0 ? secs(S.right) + 's' : tr('ready')) : '—';
    var m = page.querySelector('.msg'); if (m) m.textContent = S.msg;
    var e = page.querySelector('.er'); if (e) e.textContent = ERR;

    var s1 = page.querySelector('.sw-run');
    if (s1) { s1.className = 'wt-sw sw-run' + (S.run ? ' on' : ''); s1.setAttribute('aria-checked', S.run ? 'true' : 'false'); }
    var s2 = page.querySelector('.sw-synth');
    if (s2) { s2.className = 'wt-sw sw-synth' + (S.autoSynth ? ' on' : ''); s2.setAttribute('aria-checked', S.autoSynth ? 'true' : 'false'); }
    var dv = page.querySelector('.devbox'); if (dv) dv.style.display = S.dev ? '' : 'none';
    var lg = page.querySelector('.logbox'); if (lg) lg.style.display = S.logShow ? '' : 'none';
    var lbtn = page.querySelector('.logbtn'); if (lbtn) lbtn.textContent = tr('log.t') + (S.logShow ? ' ▴' : ' ▾');

    // 語言按鈕：目前選的那個亮起來
    var lbs = page.querySelectorAll('.lang-btn');
    var lc = (CFG.lang && LANGS.indexOf(CFG.lang) >= 0) ? CFG.lang : 'auto';
    for (var li = 0; li < lbs.length; li++) {
      var on = lbs[li].getAttribute('data-wt-act') === 'lang_' + lc;
      lbs[li].className = 'wt-btn sm lang-btn' + (on ? ' on' : '');
    }

    // 有新版本的提示（資訊由 inject.ps1 常駐程式放進 window.__wtUpd）
    var ub = page.querySelector('.updbox');
    if (ub) {
      var u = window.__wtUpd, hid = '';
      try { hid = localStorage.getItem('wt_upd_hide') || ''; } catch(e){}
      var showU = !!(u && u.v && newer(u.v, V) && !(hid && !newer(u.v, hid)));
      ub.style.display = showU ? '' : 'none';
      if (showU) { var ut = ub.querySelector('.updtx'); if (ut) ut.textContent = tr('upd.banner', u.v, V); }
    }

    applyLog();

    var ph = page.querySelector('.logph');
    if (ph) ph.style.display = LOG.length ? 'none' : '';

    var hb = page.querySelector('.hist');
    if (hb) {
      var sig = LANG + '#' + Object.keys(IMG).length + '#' + HIST.slice(0, 40).map(function(h){ return h.t + h.item + h.aid + nameOf(h.nm); }).join('|');
      if (force || hb.getAttribute('data-sig') !== sig) {
        hb.setAttribute('data-sig', sig);
        hb.innerHTML = '';
        if (!HIST.length) hb.appendChild(el('div', 'ph', tr('hist.empty')));
        HIST.slice(0, 40).forEach(function(h){
          var at = h.at, aid = h.aid;
          if ((!at || !aid) && ATLAS && ATLAS[h.nm]) {
            var f = ATLAS[h.nm];
            at = at || f.t;
            aid = aid || f.i;
          }
          var row = el('div', 'hrow');
          row.appendChild(el('span', 'ht', h.t.slice(11)));
          row.appendChild(el('span', 'hp', placeLabel(h.place)));
          row.appendChild(thumb(imgUrl(at, aid)));
          var hn = el('span', 'hn');
          var nmz = nameOf(h.nm);
          if (nmz) { hn.appendChild(el('span', 'hnn', nmz)); hn.appendChild(el('span', 'hnc', ' ' + itemOf(h))); }
          else hn.textContent = itemOf(h);
          row.appendChild(hn);
          if (h.rarity) row.appendChild(el('span', 'hr r-' + String(h.rarity).toLowerCase(), rarLabel(h.rarity)));
          row.title = (h.raw || '') + ' | ' + (imgUrl(at, aid) || '-');
          hb.appendChild(row);
        });
      }
    }
  }
