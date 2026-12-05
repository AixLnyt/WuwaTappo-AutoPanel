  // ============================================================
  // 47-styledump  --  複製原生樣式（診斷用）
  // ============================================================
  // 把 app 樣式表中與面板外框、導覽、捲軸有關的規則，加上幾個關鍵元素的 computed style，
  // 整理成文字複製到剪貼簿。用來精準對齊原生外觀，不需要手動開 DevTools。
  function dumpNativeStyles(){
    var tokens = ['.module-content', '.module-block', '.panel-content', '.module-panel', '.tab-bar', '.tab-btn',
                  '.panel-close', 'scrollbar', '.setting', '.settings'];
    var out = [], size = 0, LIMIT = 70000;
    function take(rule){
      var t = rule.selectorText || '';
      if (!t) return;
      for (var i = 0; i < tokens.length; i++) {
        if (t.indexOf(tokens[i]) >= 0) {
          var c = rule.cssText;
          if (size + c.length < LIMIT) { out.push(c); size += c.length; }
          return;
        }
      }
    }
    function walk(rules){
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (r.cssRules && !r.selectorText) walk(r.cssRules);
        else take(r);
      }
    }
    for (var i = 0; i < document.styleSheets.length; i++) {
      var sh = document.styleSheets[i];
      if (sh.ownerNode && sh.ownerNode.id === 'wt-style') continue;
      var rules = null;
      try { rules = sh.cssRules; } catch(e){ continue; }
      if (rules) walk(rules);
    }
    function desc(sel){
      var e = document.querySelector(sel);
      if (!e) return sel + ' : (不存在)';
      var r = e.getBoundingClientRect(), c = getComputedStyle(e);
      return sel + ' : rect ' + [r.left, r.top, r.width, r.height].map(Math.round).join(',') +
        ' | border ' + c.borderTopWidth + ' ' + c.borderTopColor + ' | padding ' + c.padding + ' | margin ' + c.margin +
        ' | radius ' + c.borderRadius + ' | bg ' + c.backgroundColor + ' ' + String(c.backgroundImage).slice(0, 80) +
        ' | overflow ' + c.overflow + ' | shadow ' + String(c.boxShadow).slice(0, 120);
    }
    var head = ['/* 計算後樣式 */'].concat(
      ['.module-panel', '.tab-bar', '.module-content:not(#wt-page)', '.module-content__bg:not(.wt-bg)',
       '.module-block', '.panel-content', '.panel-close', '#wt-page', '#wt-page .wt-scroll'].map(desc));
    var text = head.join('\n') + '\n\n/* 樣式表規則（' + out.length + ' 條） */\n' + out.join('\n');
    log('原生樣式：' + out.length + ' 條規則、' + text.length + ' 字元，已複製到剪貼簿');
    copyText(text);
    render();
  }
