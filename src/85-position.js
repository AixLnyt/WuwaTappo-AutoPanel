  // ============================================================
  // 85-position  --  面板位置、原生背景、關閉鈕、開關
  // ============================================================
  function repos(){
    if (!page || !S.open) return;
    var c = document.querySelector('.module-content:not(#wt-page)');
    var r = c ? c.getBoundingClientRect() : null;
    if (r && r.width > 50 && r.height > 50) {
      var k = [r.left, r.top, r.width, r.height].join(',');
      if (page.__k === k) return;
      page.__k = k;
      page.style.left = r.left + 'px';
      page.style.top = r.top + 'px';
      page.style.width = r.width + 'px';
      page.style.height = r.height + 'px';
      page.style.right = 'auto';
      page.style.bottom = 'auto';
    } else {
      var nr = nav && nav.isConnected ? nav.getBoundingClientRect() : { right: 0 };
      page.__k = null;
      page.style.left = Math.max(0, nr.right) + 'px';
      page.style.top = '0';
      page.style.right = '0';
      page.style.bottom = '0';
      page.style.width = 'auto';
      page.style.height = 'auto';
    }
  }

  function ensureBg(){
    if (!page) return;
    var mine = page.querySelector('.wt-bg');
    if (!mine) {
      var nb = document.querySelector('.module-content__bg:not(.wt-bg)');
      if (!nb) return;
      mine = nb.cloneNode(true);
      mine.classList.add('wt-bg');
      page.insertBefore(mine, page.firstChild);
      page.__bgChecked = false;
    }
    if (page.__bgChecked || page.style.display === 'none') return;
    var cs = getComputedStyle(mine), r = mine.getBoundingClientRect();
    var clear = cs.backgroundColor === 'rgba(0, 0, 0, 0)' || cs.backgroundColor === 'transparent';
    var ok = r.height > 50 && (cs.backgroundImage !== 'none' || !clear || mine.children.length > 0);
    page.__bgChecked = true;
    if (ok) { page.classList.remove('no-nbg'); log('native bg: ok'); }
    else { mine.parentNode.removeChild(mine); page.classList.add('no-nbg'); log('native bg: fallback'); }
  }

  var wasOpen = false;
  function place(){
    kickSync(700);
    if (!page) return;
    if (S.open) {
      page.style.display = '';
      repos();
      ensureBg();
      var lab = document.querySelector('.tab-btn__label');
      if (lab) page.style.fontFamily = getComputedStyle(lab).fontFamily;
      document.documentElement.classList.add('wt-open');
      syncClose();
      if (!wasOpen && host) host.scrollTop = 0;
      wasOpen = true;
      swapActive();
    } else {
      page.style.display = 'none';
      document.documentElement.classList.remove('wt-open');
      wasOpen = false;
      unswapActive();
    }
  }

  function offsetPos(root, off){
    var n = root.firstChild;
    while (n) {
      if (n.nodeType === 3) {
        if (off <= n.length) return { n: n, o: off };
        off -= n.length;
      }
      n = n.nextSibling;
    }
    return { n: root, o: root.childNodes.length };
  }
