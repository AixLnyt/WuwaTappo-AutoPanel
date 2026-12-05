  // ============================================================
  // 00-config  --  設定、常數、型別／稀有度對照
  // ============================================================
  var V = '1.3.0';
  var IMGV = '4';
  if (window.__wt && window.__wt.v === V) { try { window.__wt.place(); } catch(e){} return 'already ' + V; }

  var HOSTS = ['https://api-wutheringwaves-wuwatappo.kurogames-global.com',
               'https://api-mc-wuwatappo.kurogames-global.com'];
  var IMGHOSTS = ['https://mc-wuwatappo.kurogames-global.com',
                  'https://wutheringwaves-wuwatappo.kurogames-global.com'];
  var HOST = HOSTS[0];
  var API = HOST + '/api/frontend/';
  var TOK = '';
  var IMGBASE = '';
  var ATLAS = null;
  var IMG = {};
  var IMGC = {}, IMGP = {};
  var TYPES = ['character_skin', 'accessory', 'emote'];
  var LABELS = ['背包', '圖鑑', '合成', '多人連線', '設定', '收起', '图鉴', '多人联机', '设置'];   // 只在後備偵測用；主要靠 class 找側欄，不依賴語言

  try {
    var cached = JSON.parse(localStorage.getItem('wt_atlas') || 'null');
    if (cached && cached.map) ATLAS = cached.map;
  } catch(e){}
  try {
    var ci = JSON.parse(localStorage.getItem('wt_img') || 'null');
    if (ci && ci.map && ci.v === IMGV) { IMG = ci.map; IMGBASE = ci.base || ''; }
  } catch(e){}

  function key(n){ return String(n || '').replace(/\.png$/i, ''); }

  // 類型、稀有度、位置的顯示名稱在 05-i18n.js：typeLabel()、rarLabel()、placeLabel()

  function normType(t){
    t = String(t || '').replace(/_atlas$/i, '');
    return t === 'skin' ? 'character_skin' : t;
  }
  function inferType(k){
    if (/^role_|^skin_/.test(k)) return 'character_skin';
    if (/^emote_/.test(k)) return 'emote';
    if (/^accessory_/.test(k)) return 'accessory';
    return '';
  }
