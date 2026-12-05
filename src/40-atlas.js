  // ============================================================
  // 40-atlas  --  圖鑑載入與物品名稱解析
  // ============================================================
  function loadAtlas(force){
    if (ATLAS && !force) return Promise.resolve(ATLAS);
    return pickHost().then(function(){
      return plain('/api/common/atlas').then(function(j){
        var d = j.data || j;
        var list = Array.isArray(d) ? d : (d.list || d.items || d.atlas || d.assets || []);
        var m = {};
        list.forEach(function(it){
          if (!it || typeof it !== 'object') return;
          var n = it.asset_name || it.asset || it.file || it.filename;
          if (!n) return;
          m[key(n)] = {
            t: normType(it.asset_type || ''),
            c: it.asset_code || '',
            r: it.rarity || it.rarity_type || '',
            s: it.star_level || 0,
            i: it.asset_id || 0
          };
        });
        ATLAS = m;
        try { localStorage.setItem('wt_atlas', JSON.stringify({ map: m })); } catch(e){}
        log(tr('atlas.loaded', Object.keys(m).length));
        var suf = {};
        Object.keys(m).forEach(function(k){
          var mm = /^emote_\d+_([A-Za-z_]+)/.exec(k);
          if (mm) suf[mm[1]] = (suf[mm[1]] || 0) + 1;
        });
        var unk = Object.keys(suf).filter(function(x){ return !EMO[x.toLowerCase()]; });
        log(tr('atlas.suffix', Object.keys(suf).join(','), unk.length ? tr('atlas.unk', unk.join(',')) : ''));
        render(true);
        loadCatalog();
        return m;
      });
    }).catch(function(e){ log(tr('atlas.fail', e.message)); return {}; });
  }
