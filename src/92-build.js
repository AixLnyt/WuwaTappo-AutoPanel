  // ============================================================
  // 92-build  --  建立面板 DOM
  // ============================================================
  // 使用者看得到的：語言、更新提示、狀態、自動功能（開關）、目標點數、開箱紀錄、執行紀錄。
  // 所有文字都用 05-i18n.js 的 key（tr）；建立時帶 data-i18n，切換語言時 applyI18n() 整批更新。
  // 開發者工具預設隱藏：連點版本標題 5 次（3 秒內）展開，再連點 5 次收起。
  function ie(tag, cls, key){
    var e = el(tag, cls, tr(key));
    e.setAttribute('data-i18n', key);
    return e;
  }

  function sw(act, cls){
    var b = el('button', 'wt-sw ' + cls);
    b.setAttribute('data-wt-act', act);
    b.setAttribute('role', 'switch');
    b.appendChild(el('span', 'knob'));
    return b;
  }

  // 統一格式：左邊「標題＋說明」，右邊控制項
  function row(titleKey, descKey, ctrl, vcls){
    var r = el('div', 'row set');
    var tx = el('div', 'tx');
    tx.appendChild(ie('div', 'lb2', titleKey));
    if (descKey !== null) tx.appendChild(ie('div', 'sub' + (vcls ? ' ' + vcls : ''), descKey));
    r.appendChild(tx);
    if (ctrl) r.appendChild(ctrl);
    return r;
  }

  function stat(titleKey, vcls){
    var r = el('div', 'row');
    r.appendChild(ie('div', 'lb', titleKey));
    r.appendChild(el('div', 'vv ' + vcls, '—'));
    return r;
  }

  function btn(textKey, act, cls){
    var b = ie('button', 'wt-btn ' + (cls || 'sm'), textKey);
    b.setAttribute('data-wt-act', act);
    return b;
  }

  function build(){
    page = el('div', 'module-content no-nbg');
    page.id = 'wt-page';
    page.style.display = 'none';
    page.style.margin = '0';
    page.style.padding = '0';
    host = el('div', 'wt-scroll common-scrollbar2');
    page.appendChild(host);

    // ---- 標題列（連點標題展開開發者工具）----
    var hdr = el('div', 'hdr');
    var ttl = el('div', 'ttl', 'WT AUTO ' + V);
    ttl.setAttribute('data-wt-act', 'devTap');
    hdr.appendChild(ttl);
    hdr.appendChild(el('div', 'msg'));
    var cl = el('button', 'wt-x', '×');
    cl.setAttribute('data-wt-act', 'close');
    hdr.appendChild(cl);
    host.appendChild(hdr);

    // ---- 有新版本的提示（預設隱藏；資訊由 inject.ps1 常駐程式放進 window.__wtUpd）----
    var bu = el('div', 'box updbox');
    bu.style.display = 'none';
    var ru = el('div', 'row');
    ru.appendChild(el('div', 'updtx'));
    ru.appendChild(btn('upd.btn', 'updCopy', 'sm'));
    ru.appendChild(btn('upd.later', 'updHide', 'sm'));
    bu.appendChild(ru);
    host.appendChild(bu);

    // ---- 語言 ----
    var bl = el('div', 'box');
    bl.appendChild(row('lang.t', 'lang.sub', null));
    var rl = el('div', 'row langrow');
    [['auto', 'lang.auto'], ['zh-TW', ''], ['zh-CN', ''], ['en', '']].forEach(function(c){
      var b = el('button', 'wt-btn sm lang-btn', c[1] ? tr(c[1]) : LANG_NAME[c[0]]);
      if (c[1]) b.setAttribute('data-i18n', c[1]);
      b.setAttribute('data-wt-act', 'lang_' + c[0]);
      rl.appendChild(b);
    });
    bl.appendChild(rl);
    host.appendChild(bl);

    // ---- 狀態 ----
    var b1 = el('div', 'box');
    b1.appendChild(stat('st.total', 'v-total'));
    b1.appendChild(stat('st.avail', 'v-avail'));
    b1.appendChild(stat('st.left', 'v-left'));
    b1.appendChild(stat('st.right', 'v-right'));
    host.appendChild(b1);

    // ---- 自動功能 ----
    var b2 = el('div', 'box');
    b2.appendChild(row('auto.run.t', 'auto.run.d', sw('run', 'sw-run')));
    b2.appendChild(row('auto.synth.t', 'auto.synth.d', sw('autoSynth', 'sw-synth')));
    host.appendChild(b2);

    // ---- 目標點數 ----
    var b3 = el('div', 'box');
    var r4 = row('want.t', 'want.none', null, 'v-want');
    r4.querySelector('.v-want').removeAttribute('data-i18n');   // 這行文字由 render() 依狀態決定
    var inp = el('input', 'inp');
    inp.type = 'text';
    inp.setAttribute('data-wt-in', '1');
    inp.value = S.want ? String(S.want) : '';
    inp.placeholder = tr('want.ph');
    inp.setAttribute('data-i18n-ph', 'want.ph');
    r4.appendChild(inp);
    r4.appendChild(btn('btn.apply', 'apply', 'p'));
    r4.appendChild(btn('btn.max', 'max', ''));
    b3.appendChild(r4);
    host.appendChild(b3);

    // ---- 開箱紀錄 ----
    var b4 = el('div', 'box');
    var r9 = el('div', 'row');
    r9.appendChild(ie('div', 'lb', 'hist.t'));
    r9.appendChild(btn('btn.copy', 'copyHist'));
    r9.appendChild(btn('btn.clear', 'clearHist'));
    b4.appendChild(r9);
    var hb = el('div', 'hist');
    hb.setAttribute('data-wt-sel', '1');
    b4.appendChild(hb);
    host.appendChild(b4);

    // ---- 執行紀錄（預設收合；按鈕文字由 render() 決定，含 ▾／▴）----
    var b5 = el('div', 'box');
    var lb3 = el('button', 'wt-btn sm logbtn', tr('log.t') + ' ▾');
    lb3.setAttribute('data-wt-act', 'logShow');
    lb3.style.width = '100%';
    b5.appendChild(lb3);
    var lg = el('div', 'logbox');
    lg.setAttribute('data-wt-sel', '1');
    lg.appendChild(ie('div', 'ph logph', 'log.empty'));
    var ldiv = el('div', 'l');
    ldiv.setAttribute('data-wt-sel', '1');
    lg.appendChild(ldiv);
    var r10 = el('div', 'row');
    r10.appendChild(btn('btn.selall', 'selAll'));
    r10.appendChild(btn('btn.copy', 'copyLog'));
    r10.appendChild(btn('btn.clear', 'clearLog'));
    lg.appendChild(r10);
    b5.appendChild(lg);
    host.appendChild(b5);

    // ---- 開發者工具（預設隱藏；按鈕文字有翻譯，輸出內容維持繁體中文）----
    var dev = el('div', 'box devbox');
    dev.style.display = 'none';
    function devRow(titleKey, buttons){
      var r = el('div', 'row');
      r.appendChild(ie('div', 'lb', titleKey));
      buttons.forEach(function(d){ r.appendChild(btn(d[0], d[1])); });
      dev.appendChild(r);
    }
    devRow('dev.diag', [['dev.netStats', 'netStats'], ['dev.dumpStyles', 'dumpStyles'], ['dev.timeline', 'timeline']]);
    devRow('dev.atlas', [['dev.reload', 'loadAtlas'], ['dev.probe', 'probe'], ['dev.probeNames', 'probeNames']]);
    devRow('dev.manual', [['place.left', 'open_left'], ['place.right', 'open_right']]);
    host.appendChild(dev);

    host.appendChild(el('div', 'er'));
  }
