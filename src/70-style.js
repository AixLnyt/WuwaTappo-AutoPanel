  // ============================================================
  // 70-style  --  樣式注入（CSS 內容在 style.css）
  // ============================================================
  function style(){
    if (document.getElementById('wt-style')) return;
    var st = el('style'); st.id = 'wt-style';
    st.textContent = CSS_TEXT;
    document.head.appendChild(st);
  }
