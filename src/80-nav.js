  // ============================================================
  // 80-nav  --  側欄 AUTO 按鈕：複製原生按鈕、圖示、選取狀態
  // ============================================================
  var page = null, host = null, nav = null, swapped = null;

  // 側欄的位置、「設定」按鈕都用 class 找（.tab-bar、.tab-btn、.tab-btn__icon--setting），
  // 不看按鈕上的文字，所以 Tappo 用任何語言都找得到。找不到才退回比對繁體／簡體標籤。
  function navBox(){
    var bars = document.querySelectorAll('.tab-bar');
    for (var j = 0; j < bars.length; j++) {
      var bar = bars[j];
      if (bar.id === 'wt-nav' || (bar.closest && bar.closest('#wt-page'))) continue;
      if (bar.querySelectorAll('.tab-btn').length >= 3) return bar;
    }
    var nodes = document.querySelectorAll('nav,div,ul');
    var best = null;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.id === 'wt-page' || n.id === 'wt-nav') continue;
      if (n.closest && n.closest('#wt-page')) continue;
      if (n.children.length < 3) continue;
      var t = n.textContent || '';
      if (t.indexOf('背包') < 0 || (t.indexOf('圖鑑') < 0 && t.indexOf('图鉴') < 0) || (t.indexOf('設定') < 0 && t.indexOf('设置') < 0)) continue;
      best = n;
    }
    return best;
  }

  function labelOf(c){ return (c.textContent || '').replace(/\s/g, ''); }
  function isLabel(c){ return LABELS.indexOf(labelOf(c)) >= 0; }

  function setItemIn(box){
    if (!box) return null;
    var kids = box.children, i;
    for (i = 0; i < kids.length; i++) {
      if (kids[i].querySelector && kids[i].querySelector('.tab-btn__icon--setting')) return kids[i];
    }
    for (i = 0; i < kids.length; i++) {
      var l = labelOf(kids[i]);
      if (l === '設定' || l === '设置') return kids[i];
    }
    return null;
  }

  var ACTIVE_CLS = 'tab-btn--active';
  var BOLT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
    + '<path d="M13.4 2.6 5.2 13.4h5.4l-1.1 8 8.7-11.4h-5.6z" fill="#000" stroke="#000" '
    + 'stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var BOLT_URI = 'url("data:image/svg+xml,' + encodeURIComponent(BOLT_SVG) + '")';

  function textHost(root){
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      if ((n.nodeValue || '').replace(/\s/g, '') === 'AUTO') return n.parentNode;
    }
    return null;
  }

  function swapText(root, to){
    var lab = root.querySelector('.tab-btn__label');
    if (lab) { lab.textContent = to; return true; }
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, done = false;
    while ((n = w.nextNode())) {
      var s = (n.nodeValue || '').replace(/\s/g, '');
      if (s === '設定' || s === '设置') { n.nodeValue = to; done = true; }
    }
    return done;
  }

  function sized(e){
    var r = e.getBoundingClientRect();
    return r.width >= 12 && r.width <= 64 && r.height >= 12 && r.height <= 64;
  }

  function findIcon(root){
    var all = root.querySelectorAll('*'), i, e, cs, tag;
    for (i = 0; i < all.length; i++) {
      e = all[i]; tag = e.tagName.toLowerCase();
      if (!sized(e)) continue;
      cs = getComputedStyle(e);
      if (tag === 'svg' || tag === 'img') return e;
      if (((cs.webkitMaskImage || cs.maskImage || '') + (cs.backgroundImage || '')).indexOf('url') >= 0) return e;
    }
    for (i = 0; i < all.length; i++) {
      e = all[i];
      if (!sized(e) || (e.textContent || '').trim()) continue;
      return e;
    }
    return null;
  }

  function applyBolt(ic){
    var host = ic;
    var tag = ic.tagName.toLowerCase();
    if (tag === 'svg' || tag === 'img') {
      var r = ic.getBoundingClientRect();
      host = el('span', ic.getAttribute('class') || '');
      host.style.cssText = 'display:inline-block;flex:0 0 auto;width:' + r.width + 'px;height:' + r.height + 'px';
      ic.parentNode.replaceChild(host, ic);
    }
    host.innerHTML = '';
    host.setAttribute('data-wt-ico', '1');
    var P = {
      '-webkit-mask-image': BOLT_URI, 'mask-image': BOLT_URI,
      '-webkit-mask-repeat': 'no-repeat', 'mask-repeat': 'no-repeat',
      '-webkit-mask-position': 'center', 'mask-position': 'center',
      '-webkit-mask-size': 'contain', 'mask-size': 'contain',
      'background-image': 'none', 'filter': 'none'
    };
    for (var k in P) host.style.setProperty(k, P[k], 'important');
    host.__c = null;
    return host;
  }

  function mirrorNav(it){
    if (!nav) return;
    var ref = nav.querySelector('.tab-btn:not(#wt-nav):not(.' + ACTIVE_CLS + ')') || nav.querySelector('.tab-btn:not(#wt-nav)');
    if (!ref) return;
    var want = {};
    ref.classList.forEach(function(c){
      if (c !== ACTIVE_CLS && !/hover|focus|press|down/i.test(c)) want[c] = 1;
    });
    (it.__mir || []).forEach(function(c){ if (!want[c]) it.classList.remove(c); });
    Object.keys(want).forEach(function(c){ it.classList.add(c); });
    it.__mir = Object.keys(want).filter(function(c){ return c !== 'tab-btn'; });
    var lab = it.querySelector('.tab-btn__label');
    var nat = ref.querySelector('.tab-btn__label');
    if (lab) lab.style.display = nat ? '' : 'none';
  }

  function syncClose(){
    if (!page) return;
    var orig = document.querySelector('.panel-close:not(.wt-x2)');
    var cl = page.querySelector('.wt-x2');
    if (!S.open || !orig) { if (cl) cl.style.display = 'none'; page.classList.remove('has-nx'); return; }
    if (!cl) {
      cl = orig.cloneNode(true);
      cl.classList.add('wt-x2');
      cl.removeAttribute('id');
      cl.setAttribute('data-wt-act', 'nclose');
      page.appendChild(cl);
    }
    var r = orig.getBoundingClientRect();
    if (r.width < 4) { cl.style.display = 'none'; page.classList.remove('has-nx'); return; }
    var base = 'position:fixed;margin:0;right:auto;bottom:auto;z-index:5;display:;width:' + r.width + 'px;height:' + r.height + 'px;';
    cl.style.cssText = base + 'left:' + r.left + 'px;top:' + r.top + 'px;';
    var c = cl.getBoundingClientRect();
    var dx = r.left - c.left, dy = r.top - c.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) cl.style.cssText = base + 'left:' + (r.left + dx) + 'px;top:' + (r.top + dy) + 'px;';
    page.classList.add('has-nx');
  }

  function syncNavIcon(){
    var it = document.getElementById('wt-nav');
    if (!it) return;
    if (!S.open && !closing && it.classList.contains(ACTIVE_CLS)) it.classList.remove(ACTIVE_CLS);
    mirrorNav(it);
    if (S.open && swapped && nav) {
      var stray = nav.querySelectorAll('.' + ACTIVE_CLS + ':not(#wt-nav)');
      for (var si = 0; si < stray.length; si++) { stray[si].classList.remove(ACTIVE_CLS); swapped.el = stray[si]; }
      if (!it.classList.contains(ACTIVE_CLS)) it.classList.add(ACTIVE_CLS);
    }
    var ic = it.querySelector('[data-wt-ico]');
    if (!ic) return;
    var c = getComputedStyle(textHost(it) || it).color;
    if (ic.__c !== c) { ic.__c = c; ic.style.setProperty('background-color', c, 'important'); }
  }

  var kickUntil = 0, kicking = false, navMO = null;
  function kickSync(ms){
    kickUntil = Date.now() + (ms || 700);
    if (kicking) return;
    kicking = true;
    (function f(){
      syncNavIcon();
      if (Date.now() < kickUntil) requestAnimationFrame(f); else kicking = false;
    })();
  }

  function watchNav(item){
    if (navMO) navMO.disconnect();
    navMO = new MutationObserver(function(muts){
      for (var i = 0; i < muts.length; i++) {
        if (!muts[i].target.hasAttribute || !muts[i].target.hasAttribute('data-wt-ico')) { kickSync(700); return; }
      }
    });
    navMO.observe(item.parentNode, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
    ['mouseenter', 'mouseleave', 'pointerdown', 'pointerup'].forEach(function(t){
      item.addEventListener(t, function(){ kickSync(500); });
    });
  }

  function ensureNav(){
    var existing = document.getElementById('wt-nav');
    if (existing && existing.isConnected) { nav = existing.parentNode; return true; }
    var box = navBox();
    if (!box) return false;
    var anchor = setItemIn(box);
    if (!anchor || !anchor.parentNode) return false;
    var item = anchor.cloneNode(true);
    item.id = 'wt-nav';
    item.removeAttribute('href');
    item.removeAttribute('aria-current');
    item.setAttribute('data-wt-act', 'navOpen');
    swapText(item, 'AUTO');
    anchor.parentNode.insertBefore(item, anchor.nextSibling);
    nav = item.parentNode;
    item.classList.remove(ACTIVE_CLS);
    var ic = findIcon(item);
    if (ic) {
      var h = applyBolt(ic);
      log('nav icon: ' + h.tagName + '.' + (h.className || '-'));
    } else {
      log('nav icon: NOT FOUND');
    }
    syncNavIcon();
    watchNav(item);
    return true;
  }

  function swapActive(){
    if (swapped || !nav) return;
    var it = document.getElementById('wt-nav');
    if (!it) return;
    var a = nav.querySelector('.' + ACTIVE_CLS + ':not(#wt-nav)');
    if (a) a.classList.remove(ACTIVE_CLS);
    it.classList.add(ACTIVE_CLS);
    swapped = { el: a };
  }

  function unswapActive(){
    if (!swapped) return;
    var s2 = swapped;
    swapped = null;
    var it = document.getElementById('wt-nav');
    if (it) it.classList.remove(ACTIVE_CLS);
    if (s2.el && s2.el.isConnected && nav && !nav.querySelector('.' + ACTIVE_CLS + ':not(#wt-nav)')) s2.el.classList.add(ACTIVE_CLS);
  }
