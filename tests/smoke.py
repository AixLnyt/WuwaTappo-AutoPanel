#!/usr/bin/env python3
"""煙霧測試：在模擬的面板 DOM（mock.html）裡載入組裝後的腳本，用假的 API 與假的時鐘驗證行為。

需求：pip install playwright && playwright install chromium
執行：python tests/smoke.py
這不是真實 app 的測試；真實環境只能靠執行紀錄驗證。
"""
import json
import re as _re
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tests'))
from build_bundle import build  # noqa: E402

BUNDLE = build()
OBSERVER = (ROOT / 'observer.js').read_text(encoding='utf-8')
MOCK_URL = (ROOT / 'tests' / 'mock.html').as_uri()
PD = "new PointerEvent('pointerdown',{bubbles:true,composed:true})"
RESULTS = []


def check(name, cond, detail=''):
    RESULTS.append(bool(cond))
    print(('PASS  ' if cond else 'FAIL  ') + name + ('' if cond or not detail else '  <- ' + str(detail)))


# 模擬主程式檔：日文與繁中兩組語系常數，日文故意排在前面（驗證不會挑錯）
MAIN_JS = (
    'const select_role_1108$6="緋雪",select_role_1109$6="洛瑟菈",select_role_1209$6="モーニエ",'
    'select_role_1501$6="ローバー",select_role_1402$6="ヤンヤン",select_role_1412$6="ザンニー",id$6="jp";'
    'const select_role_1108$7="緋雪",select_role_1109$7="洛瑟菈",select_role_1209$7="莫寧",'
    'select_role_1501$7="漂泊者（男）",select_role_1402$7="秧秧",select_role_1412$7="西格莉卡",id$7="tw",lang$7="zh-TW";'
    'const DICT_HOST_FILE_NAME="dict_host.json";'
)

MOCK_API = """
window.__calls = {}; window.__frids = []; window.__posts = [];
const MAIN = %s;
window.fetch = function (u, o) {
  u = String(u);
  const k = u.replace(/https?:\\/\\/[^/]+/, '').replace(/\\?.*/, '');
  window.__calls[k] = (window.__calls[k] || 0) + 1;
  if (o && o.headers && o.headers['X-BLM-FRID']) window.__frids.push(o.headers['X-BLM-FRID']);
  const R = (b) => Promise.resolve(new Response(typeof b === 'string' ? b : JSON.stringify(b),
                                                 { status: 200, headers: Object.assign({ 'content-type': 'application/json' }, window.__dateOff ? { 'Date': new Date(Date.now() + window.__dateOff).toUTCString() } : {}) }));
  if (/index-main\\.js/.test(u)) return R(MAIN);
  if (/json-host\\/dict_host\\.json/.test(u)) return R({ url: { en: 'https://mc.x/dict_en.json', tw: 'https://mc.x/dict_tw.json' } });
  if (/mc\\.x\\/dict_tw\\.json/.test(u)) return R({
        character: { '1209': '莫寧', '1109': '洛瑟菈', 'role_1304_1007.png': '桃夭灼灼' },
        emote: { happy: '開心', triumph: '得逞', 'emote_effort.png': '阿布 · 用力' }, series: { '1001': '經典', '1006': 'Miratsu' },
        accessory: { '1089': '巨布偶' }, web: {}, default: {} });
  if (/chests\\/open/.test(u) && window.__openFail) { window.__posts.push(JSON.parse(o.body)); return Promise.reject(new TypeError('Failed to fetch')); }
  if (/chests\\/open/.test(u) && window.__openCode) { window.__posts.push(JSON.parse(o.body)); return R({ code: window.__openCode, data: {} }); }
  if (/chests\\/open/.test(u) && window.__open80022) { window.__open80022 = 0; return R({ code: 80022, data: {} }); }
  if (/chests\\/open/.test(u) && window.__open70003) { window.__open70003 = 0; window.__posts.push(JSON.parse(o.body)); return R({ code: 70003, data: {} }); }
  if (/chests\\/open/.test(u)) { window.__posts.push(JSON.parse(o.body));
    return R({ code: 0, data: { asset_id: 1, asset_name: 'emote_1209_happy.png', rarity_type: 'common' } }); }
  if (/user\\/me/.test(u)) return R({ code: 0, data: window.__me || { total_click_count: 5000, total_click_consume: 1000,
        left_treasure_chest: Date.now() + 900000, right_treasure_chest: Date.now() + 900000 } });
  if (/common\\/atlas/.test(u)) return R({ code: 0, data: [
        { asset_name: 'emote_1209_happy.png', asset_type: 'emote_atlas', asset_code: '1209', rarity: 'common', asset_id: 5 }] });
  return R({ code: 0, data: {} });
};
document.querySelector('main').className += ' locale-tw';
const l = document.createElement('link'); l.rel = 'modulepreload';
l.href = 'http://tauri.localhost/assets/index-main.js'; document.head.appendChild(l);
localStorage.setItem('wt_roles', JSON.stringify({ v: 1, n: { 1209: 'モーニエ', 1: 'a', 2: 'b', 3: 'c', 4: 'd', 5: 'e' } }));
localStorage.setItem('wt_hist', JSON.stringify([
  { t: '2026-11-17 11:11:50', place: 'right', at: 'emote', aid: 5, nm: 'emote_1209_happy', item: '表情 1209', rarity: 'common', raw: '' },
  { t: '2026-11-17 11:11:40', place: 'left', at: 'character_skin', aid: 6, nm: 'role_1304_1007', item: '角色 1007', rarity: 'Epic', raw: '' },
  { t: '2026-11-17 11:11:30', place: 'left', at: 'character_skin', aid: 7, nm: 'role_1109_1006', item: '角色 1006', rarity: 'Uncommon', raw: '' },
  { t: '2026-11-17 11:11:20', place: 'left', at: 'accessory', aid: 8, nm: 'accessory_1089', item: '配件 1089', rarity: 'common', raw: '' },
  { t: '2026-11-17 11:11:10', place: 'left', at: 'emote', aid: 9, nm: 'emote_effort', item: '表情 effort', rarity: 'common', raw: '' }]));
""" % json.dumps(MAIN_JS)

def page(pw, mock=''):
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1100, 'height': 900})
    pg.errors = []
    pg.on('pageerror', lambda e: pg.errors.append(str(e)))
    pg.clock.install()
    pg.goto(MOCK_URL)
    if mock:
        pg.evaluate(mock)
    return b, pg


def log_lines(pg):
    return pg.evaluate("document.querySelector('#wt-page .l').textContent").split('\n')


def main():
    with sync_playwright() as pw:
        # 1. 載入與導覽按鈕
        b, pg = page(pw, MOCK_API)
        check('載入回傳版本字串', 'loaded' in pg.evaluate(BUNDLE))
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(3000)
        check('AUTO 按鈕已建立', pg.evaluate("!!document.getElementById('wt-nav')"))
        pg.evaluate(f"document.getElementById('wt-nav').dispatchEvent({PD})")
        pg.clock.run_for(800)
        act = pg.evaluate("[...document.querySelectorAll('.tab-btn--active')].map(e=>e.id)")
        check('開啟後只有 AUTO 是選取狀態', act == ['wt-nav'], act)
        check('面板位置與原生內容區相同', pg.evaluate(
            "(()=>{const a=document.getElementById('wt-page').getBoundingClientRect(),"
            "b=document.querySelector('.module-content:not(#wt-page)').getBoundingClientRect();"
            "return Math.abs(a.left-b.left)<1&&Math.abs(a.top-b.top)<1&&Math.abs(a.width-b.width)<1})()"))
        check('原生關閉鈕有複製到面板上', pg.evaluate("!!document.querySelector('#wt-page .wt-x2')"))
        pg.evaluate("[...document.querySelectorAll('.tab-btn')].find(e=>e.querySelector('.tab-btn__icon--toggle')).dispatchEvent(%s)" % PD)
        pg.evaluate("""(()=>{document.querySelectorAll('.tab-btn:not(#wt-nav)').forEach(e=>e.classList.remove('tab-btn--active'));
          [...document.querySelectorAll('.tab-btn:not(#wt-nav)')].find(e=>e.querySelector('.tab-btn__icon--setting')).classList.add('tab-btn--active');
          document.querySelectorAll('.tab-btn:not(#wt-nav) .tab-btn__label').forEach(e=>e.remove());})()""")
        pg.clock.run_for(800)
        check('按「收起」後 AUTO 仍開啟', pg.evaluate("window.__wt.state.open"))
        check('收起後只剩 AUTO 選取、文字隱藏', pg.evaluate(
            "[...document.querySelectorAll('.tab-btn--active')].map(e=>e.id).join()") == 'wt-nav' and pg.evaluate(
            "document.querySelector('#wt-nav .tab-btn__label').style.display") == 'none')
        pg.evaluate("document.querySelectorAll('.tab-btn:not(#wt-nav)')[0].dispatchEvent(%s)" % PD)
        pg.clock.run_for(300)
        check('點其他分頁後面板關閉', not pg.evaluate("window.__wt.state.open"))
        check('無 JS 例外', not pg.errors, pg.errors)
        b.close()

        # 2. 請求量（80022 的主因之一是請求過密）
        b, pg = page(pw, MOCK_API)
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(120000)
        c = pg.evaluate('window.__calls')
        check('120 秒內 user/me ≤ 4 次', c.get('/api/frontend/user/me', 0) <= 4, c)
        check('120 秒內圖鑑 ≤ 2 次', c.get('/api/common/atlas', 0) <= 2, c)
        check('冷卻中不送開箱請求', '/api/frontend/chests/open' not in c, c)
        check('續期 120 秒內最多 1 次', c.get('/api/frontend/user/renew-token', 0) <= 1, c)
        b.close()

        # 3. 名稱、FRID、觀察器合併
        b, pg = page(pw, MOCK_API)
        pg.evaluate(OBSERVER)
        pg.evaluate(BUNDLE)
        pg.evaluate("""(()=>{for(let i=0;i<3;i++){const x=new XMLHttpRequest();x.open('POST','https://a.example/api/frontend/chests/open');
          x.setRequestHeader('X-BLM-FRID','1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4be'+i);x.setRequestHeader('X-BLM-CID','c1');
          x.setRequestHeader('Authorization','Bearer '+'a'.repeat(64));try{x.send('{}')}catch(e){}
          if(i<2){Object.defineProperty(x,'response',{value:{code:80022}});x.dispatchEvent(new Event('loadend'));}}})()""")
        pg.clock.run_for(5000)
        pg.evaluate(f"document.getElementById('wt-nav').dispatchEvent({PD})")
        pg.clock.run_for(600)
        names = pg.evaluate("[...document.querySelectorAll('#wt-page .hrow .hn')].map(e=>e.textContent)")
        check('角色名稱取到繁中（不是日文）', names and '莫寧・開心' in names[0], names)
        check('稀有皮膚用字典裡的專屬名稱', any('桃夭灼灼' in n for n in names), names)
        check('一般皮膚 = 角色・系列', any('洛瑟菈・Miratsu' in n for n in names), names)
        check('配件用字典名稱', any('巨布偶' in n for n in names), names)
        check('舊版快取被作廢', pg.evaluate("JSON.parse(localStorage.getItem('wt_roles')).v") == 2)
        fr = pg.evaluate('window.__frids')
        check('我方 FRID 每個請求都不同', fr and len(fr) == len(set(fr)), fr)
        check('FRID 格式跟隨原生（UUID）', fr and len(fr[0]) == 36, fr[:1])
        pg.evaluate("document.querySelector('[data-wt-act=\"netStats\"]').dispatchEvent(%s)" % PD)
        pg.clock.run_for(500)
        txt = '\n'.join(log_lines(pg))
        check('請求統計列出觀察器與 80022 事件', '觀察器' in txt and '80022（原生）' in txt, txt[:300])
        check('請求統計列出原生標頭名稱', 'x-blm-frid' in txt)
        b.close()

        # 4. 字典探測
        b, pg = page(pw, MOCK_API)
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(2000)
        pg.evaluate("window.__wt.names()")
        pg.clock.run_for(3000)
        txt = '\n'.join(log_lines(pg))
        check('字典索引是「語系 -> 網址」物件時會依語系挑 tw', '字典採用：tw' in txt and '桃夭灼灼' in txt, txt[-400:])
        check('無 JS 例外（字典）', not pg.errors, pg.errors)
        b.close()

        # 4b. 使用者介面：開關、設定持久化、開發者工具、捲動區的「牆」
        b, pg = page(pw, MOCK_API)
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(3000)
        pg.evaluate(f"document.getElementById('wt-nav').dispatchEvent({PD})")
        pg.clock.run_for(600)
        cls = lambda sel: pg.evaluate("document.querySelector('%s').className" % sel)
        check('自動開箱預設開啟、自動合成預設關閉', 'on' in cls('.sw-run').split() and 'on' not in cls('.sw-synth').split(), [cls('.sw-run'), cls('.sw-synth')])
        check('使用者介面沒有舊的多餘按鈕', pg.evaluate("!document.querySelector('[data-wt-act=\"syn\"],[data-wt-act=\"synth\"],[data-wt-act=\"createTray\"],[data-wt-act=\"adv\"]')"))
        check('開發者工具預設隱藏', pg.evaluate("getComputedStyle(document.querySelector('.devbox')).display") == 'none')
        pg.evaluate("document.querySelector('.sw-run').dispatchEvent(%s)" % PD)
        pg.clock.run_for(300)
        check('關掉自動開箱會存進 wt_cfg', pg.evaluate("JSON.parse(localStorage.getItem('wt_cfg')).run") is False)
        pg.evaluate("document.querySelector('.sw-synth').dispatchEvent(%s)" % PD)
        pg.clock.run_for(6000)
        check('打開自動合成會存進 wt_cfg 並開始合成', pg.evaluate("JSON.parse(localStorage.getItem('wt_cfg')).autoSynth") is True and '自動合成：開始' in '\n'.join(log_lines(pg)))
        for _ in range(5):
            pg.evaluate("document.querySelector('.ttl').dispatchEvent(%s)" % PD)
        pg.clock.run_for(300)
        check('連點標題 5 次展開開發者工具', pg.evaluate("getComputedStyle(document.querySelector('.devbox')).display") != 'none')
        g = pg.evaluate("(()=>{const c=getComputedStyle(document.querySelector('#wt-page .wt-scroll'));return [c.top,c.right,c.bottom,c.paddingRight,c.paddingLeft]})()")
        check('捲動區上緣 92px、右 26px、下 32px（對齊原生的牆與滑桿）', g[:3] == ['92px', '26px', '32px'] and g[3] == '27px', g)
        names = pg.evaluate("[...document.querySelectorAll('#wt-page .hrow .hn')].map(e=>e.textContent)")
        check('初始贈送表情（沒有角色編號）用字典的「阿布 · 用力」', any('阿布 · 用力' in n for n in names), names)
        b.close()

        # 4c. 80022 事件會被持久記錄
        b, pg = page(pw, MOCK_API)
        pg.evaluate("window.__me = { total_click_count: 5000, total_click_consume: 1000, left_treasure_chest: Date.now() - 60000, right_treasure_chest: Date.now() + 900000 }")
        pg.evaluate("window.__open80022 = 1")
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(5000)
        pg.evaluate(f"document.getElementById('wt-nav').dispatchEvent({PD})")
        pg.clock.run_for(300)
        busy = pg.evaluate("JSON.parse(localStorage.getItem('wt_busy')||'[]')")
        check('我方收到 80022 時記進 wt_busy（含動作名稱）', len(busy) == 1 and busy[0]['w'] == 'open', busy)
        check('紀錄有「網路繁忙（開箱）」', '網路繁忙（開箱）' in '\n'.join(log_lines(pg)))
        b.close()

        # 4d. 觀察器：提示視窗出現時間、WebSocket 連線與中斷
        b, pg = page(pw, MOCK_API)
        pg.evaluate("location.hash = '#/toast'")
        pg.evaluate(OBSERVER)
        pg.evaluate("document.body.insertAdjacentHTML('beforeend', '<div class=\"toast-overlay-root\">網路繁忙，請稍後再試 [80022]</div>')")
        pg.clock.run_for(3000)
        st = json.loads(pg.evaluate("localStorage.getItem('wt_net:/toast')"))
        check('觀察器記到提示視窗的訊息與代碼', st['toast'] and st['toast'][0]['c'] == '80022', st.get('toast'))
        b.close()
        b, pg = page(pw, MOCK_API)
        pg.evaluate(OBSERVER)
        pg.evaluate("(()=>{const w=new WebSocket('ws://127.0.0.1:9'); try{w.send('42[\"x\",1]')}catch(e){} })()")
        pg.wait_for_timeout(800)
        pg.clock.run_for(3000)
        st = json.loads(pg.evaluate("localStorage.getItem('wt_net:/')"))
        check('觀察器記到 WebSocket 連線數與中斷', st['ws']['n'] >= 1 and len(st['ws']['cl']) >= 1, st['ws'])
        b.close()

        # 5. 開箱的 click_num 策略與冷卻緩衝
        b, pg = page(pw, MOCK_API)
        pg.evaluate("window.__me = { total_click_count: 5000, total_click_consume: 1000, left_treasure_chest: Date.now() - 60000, right_treasure_chest: Date.now() + 900000 }")
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(5000)
        posts = pg.evaluate('window.__posts')
        check('冷卻已過的那側有開箱', len(posts) >= 1 and posts[0].get('place') == 'left', posts)
        check('click_num = 總點數 + 餘裕 200（不是 +1000）', posts and posts[0].get('click_num') == 5200, posts)
        check('冷卻中的那側不開', all(p.get('place') == 'left' for p in posts), posts)
        b.close()
        b, pg = page(pw, MOCK_API)
        pg.evaluate("window.__open70003 = 1")
        pg.evaluate("window.__me = { total_click_count: 5000, total_click_consume: 1000, left_treasure_chest: Date.now() - 60000, right_treasure_chest: Date.now() + 900000 }")
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(20000)
        posts = pg.evaluate('window.__posts')
        check('收到 70003 後餘裕加倍並重送（5200 -> 5400）', len(posts) >= 2 and posts[0]['click_num'] == 5200 and posts[1]['click_num'] == 5400, posts)
        check('不寫入 app 的 KURO_YCK_REQ_CID', pg.evaluate("localStorage.getItem('KURO_YCK_REQ_CID')") is None)
        b.close()

        # 6. 觀察器：WebSocket 事件名稱與 Pinia 探測
        b, pg = page(pw, MOCK_API)
        pg.evaluate("""document.getElementById('app').__vue_app__ = { config: { globalProperties: { $pinia: { _s: new Map([
            ['user', { $state: { left_treasure_chest: 123, total_click_count: 9, token: 'SECRET', nickname: 'x' } }]]) } } } };""")
        pg.evaluate(OBSERVER)
        pg.evaluate("""(()=>{const w=new WebSocket('ws://127.0.0.1:9');
            try{w.send('42["sync",{"total":123456789012}]')}catch(e){}
            try{w.send('42["error",{"code":80022,"uid":123456789012}]')}catch(e){} })()""")
        pg.clock.run_for(6000)
        st = json.loads(pg.evaluate("localStorage.getItem('wt_net:/')"))
        check('觀察器記到 WebSocket 事件名稱', st['ws']['out'].get('sync') == 1, st.get('ws'))
        check('含 80022 的 WebSocket 訊息被記下且長數字遮蔽', st['ws']['err'] and '#' in st['ws']['err'][0]['s'], st['ws']['err'])
        check('Pinia 記到欄位與寶箱數值', st['pinia']['user']['vals'].get('left_treasure_chest') == 123, st.get('pinia'))
        check('Pinia 不記 token 欄位', 'token' not in st['pinia']['user']['keys'], st['pinia']['user'])
        b.close()

        # 7. 觀察器：socket.io 的 ack（43）要和事件分開記，並保留 ack 的樣本
        b, pg = page(pw, MOCK_API)
        pg.evaluate(OBSERVER)
        pg.evaluate("""(()=>{const w=new WebSocket('ws://127.0.0.1:9'); window.__w=w;
            try{w.send('42["rc",1]')}catch(e){}
            try{w.send('42["cr",1]')}catch(e){}
            w.dispatchEvent(new MessageEvent('message',{data:'431[{"code":80022,"uid":123456789012}]'}));
            w.dispatchEvent(new MessageEvent('message',{data:'432["ok"]'}));
            w.dispatchEvent(new MessageEvent('message',{data:new ArrayBuffer(4)})); })()""")
        pg.clock.run_for(6000)
        st = json.loads(pg.evaluate("localStorage.getItem('wt_net:/')"))
        check('ack 記成 (ack)，不當成事件名稱', st['ws']['inn'].get('(ack)') == 2 and 'ok' not in st['ws']['inn'], st['ws']['inn'])
        check('二進位訊息有計數', st['ws']['inn'].get('(binary)') == 1, st['ws']['inn'])
        check('ack 樣本與樣式被記下且長數字遮蔽', len(st['ws']['ack']) == 2 and '#' in st['ws']['ack'][0]['s'] and sum(st['ws']['sh'].values()) == 2, st['ws'])
        check('含 80022 的 ack 也進 err', any(e['e'] == '(ack)' for e in st['ws']['err']), st['ws']['err'])
        bk = list(st['ws'].get('min', {}).values())
        check('觀察器記每分鐘的 rc／cr／ack 計數與含 800xx 的訊息數', len(bk) == 1 and bk[0].get('ro') == 1 and bk[0].get('co') == 1 and bk[0].get('ak') == 2 and bk[0].get('e') == 1, bk)
        b.close()

        # 9. 多語言：繁體中文／简体中文／English、跟著 Tappo 的語言、不依賴原生按鈕文字、更新提示
        b, pg = page(pw, MOCK_API)
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(3000)
        tx = lambda k: pg.evaluate("document.querySelector('[data-i18n=\"%s\"]').textContent" % k)
        check('預設跟著 Tappo（locale-tw）→ 繁體中文', pg.evaluate('window.__wt.lang()') == 'zh-TW' and tx('auto.run.t') == '自動開箱', tx('auto.run.t'))
        pg.evaluate("window.__wt.setLang('en')")
        pg.clock.run_for(1200)
        check('切到 English：標籤與提示', tx('auto.run.t') == 'Auto open' and tx('st.total') == 'Total clicks' and tx('btn.apply') == 'Apply', tx('auto.run.t'))
        check('English：輸入框提示與目前語言按鈕', pg.evaluate("document.querySelector('.inp').placeholder") == 'e.g. 9000000000000000' and pg.evaluate("document.querySelector('.lang-btn.on').getAttribute('data-wt-act')") == 'lang_en')
        hrows = pg.evaluate("[...document.querySelectorAll('.hist .hrow')].map(r => r.textContent)")
        check('English：開箱紀錄的位置與類型依目前語言', any('Lower chest' in r for r in hrows) and any('Accessory 1089' in r for r in hrows) and any('Epic' in r for r in hrows), hrows)
        cjk = pg.evaluate("""(()=>{const bad=[]; const re=/[\\u3400-\\u9fff]/;
          const skip=e=>e.closest('.hist,.lang-btn,.ttl,.logbox')||e.getAttribute('data-i18n')==='lang.t';
          document.querySelectorAll('#wt-page *').forEach(e=>{ if(e.children.length||skip(e))return; if(re.test(e.textContent||'')||re.test(e.placeholder||'')) bad.push(e.textContent); });
          return bad;})()""")
        check('English：面板上沒有殘留的中文（歷史紀錄名稱、語言按鈕、先前已寫入的執行紀錄除外）', not cjk, cjk)
        pg.evaluate("window.__wt.setLang('zh-CN')")
        pg.clock.run_for(1200)
        hr = pg.evaluate("[...document.querySelectorAll('.hist .hr')].map(r => r.textContent)")
        check('切到简体中文：標籤與稀有度', tx('auto.run.t') == '自动开箱' and tx('st.avail') == '可用点数' and '史诗物品' in hr, (tx('auto.run.t'), hr))
        check('語言選擇存進 localStorage', pg.evaluate("JSON.parse(localStorage.getItem('wt_cfg')).lang") == 'zh-CN')
        pg.evaluate("window.__wt.setLang('auto'); document.querySelector('main').className = 'panel-window-root locale-en'")
        pg.clock.run_for(2500)
        check('自動：Tappo 切到 en → English', pg.evaluate('window.__wt.lang()') == 'en')
        pg.evaluate("document.querySelector('main').className = 'panel-window-root locale-zh'")
        pg.clock.run_for(2500)
        check('自動：Tappo 切到 zh → 简体中文', pg.evaluate('window.__wt.lang()') == 'zh-CN')
        pg.evaluate("document.querySelector('main').className = 'panel-window-root locale-jp'; window.__wtLang0 = 'zh-TW'")
        pg.clock.run_for(2500)
        check('自動：Tappo 用其他語言 → 安裝時選的語言', pg.evaluate('window.__wt.lang()') == 'zh-TW')
        pg.evaluate("delete window.__wtLang0")
        pg.clock.run_for(2500)
        check('自動：沒有任何線索 → English（瀏覽器語言 en-US）', pg.evaluate('window.__wt.lang()') == 'en')
        keys = pg.evaluate("[...new Set([...document.querySelectorAll('[data-i18n],[data-i18n-ph]')].map(e => e.getAttribute('data-i18n') || e.getAttribute('data-i18n-ph')))]")
        for lg in ('zh-TW', 'zh-CN', 'en'):
            pg.evaluate("window.__wt.setLang('%s')" % lg)
            miss = pg.evaluate("(ks => ks.filter(k => window.__wt.tr(k) === k))(%s)" % json.dumps(keys))
            check('面板上所有 data-i18n 的 key 在 %s 都有翻譯' % lg, not miss and len(keys) > 20, miss)
        check('多語言無 JS 例外', not pg.errors, pg.errors)
        b.close()

        # 9b. Tappo 的側欄文字是英文時，AUTO 按鈕仍能建立（不依賴原生按鈕文字）
        b, pg = page(pw, MOCK_API)
        pg.evaluate("""(()=>{const L=['Bag','Atlas','Multiplayer','Settings','Collapse'];
          document.querySelectorAll('.tab-btn .tab-btn__label').forEach((e,i)=>{e.textContent=L[i];});
          document.querySelector('main').className='panel-window-root locale-en';})()""")
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(3000)
        check('英文側欄：AUTO 按鈕已建立且文字是 AUTO', pg.evaluate("(document.querySelector('#wt-nav .tab-btn__label')||{}).textContent") == 'AUTO')
        check('英文側欄：AUTO 緊接在「設定」按鈕後面', pg.evaluate("document.getElementById('wt-nav').previousElementSibling.querySelector('.tab-btn__icon--setting') !== null"))
        check('英文側欄：面板語言是 English', pg.evaluate('window.__wt.lang()') == 'en')
        check('英文側欄無 JS 例外', not pg.errors, pg.errors)
        b.close()

        # 9c. 更新提示（資訊由 inject.ps1 常駐程式放進 window.__wtUpd）
        b, pg = page(pw, MOCK_API)
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(2500)
        shown = lambda: pg.evaluate("getComputedStyle(document.querySelector('#wt-page .updbox')).display") != 'none'
        check('沒有更新資訊時不顯示提示', not shown())
        pg.evaluate("window.__wtUpd = { v: '1.0.0', url: 'https://example.com/r' }")
        pg.clock.run_for(2500)
        check('對方版本比較舊時不顯示提示', not shown())
        pg.evaluate("window.__wtUpd = { v: '99.1.0', url: 'https://example.com/r' }")
        pg.clock.run_for(2500)
        check('有新版本時顯示提示與版本號', shown() and '99.1.0' in pg.evaluate("document.querySelector('#wt-page .updtx').textContent"))
        pg.evaluate("document.querySelector('[data-wt-act=\"updHide\"]').dispatchEvent(%s)" % PD)
        pg.clock.run_for(2500)
        check('按「稍後」後隱藏，並記住這個版本', not shown() and pg.evaluate("localStorage.getItem('wt_upd_hide')") == '99.1.0')
        pg.evaluate("window.__wtUpd = { v: '99.2.0', url: 'https://example.com/r' }")
        pg.clock.run_for(2500)
        check('更新的版本出現時再次顯示', shown())
        check('更新提示無 JS 例外', not pg.errors, pg.errors)
        b.close()

        # 10. 80022 的資料：結構化事件與「複製時間軸」
        b, pg = page(pw, MOCK_API)
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(3000)
        pg.evaluate("document.querySelector('[data-wt-act=\"open_left\"]').dispatchEvent(%s)" % PD)
        pg.clock.run_for(4000)
        ev = json.loads(pg.evaluate("localStorage.getItem('wt_evt') || '[]'"))
        kinds = [e['k'] for e in ev]
        check('開箱前後各記一筆事件（pre、open）', 'pre' in kinds and 'open' in kinds, kinds)
        op = next((e for e in ev if e['k'] == 'open'), {})
        check('open 事件含位置、送出的 click_num、與伺服器總點數的差（d）、餘裕、回應碼', op.get('p') == 'left' and 'cn' in op and 'tot' in op and op.get('d') == op.get('cn', 0) - op.get('tot', 0) and op.get('d', 0) >= 200 and 'code' in op, op)
        tl = pg.evaluate("window.__wt.timeline()")
        tj = json.loads(tl)
        v_src = _re.search(r"var V = '([^']+)'", (ROOT / 'src' / '00-config.js').read_text(encoding='utf-8')).group(1)
        check('時間軸匯出是合法 JSON，含版本、時區、事件、每分鐘計數、提示視窗', tj.get('v') == v_src and 'tz' in tj and tj.get('evt') and 'min' in tj and 'toast' in tj, list(tj))
        check('時間軸匯出不含權杖與標頭', 'a' * 20 not in tl and 'Bearer' not in tl and 'Authorization' not in tl)
        pg.evaluate("document.querySelector('[data-wt-act=\"timeline\"]').dispatchEvent(%s)" % PD)
        pg.clock.run_for(500)
        check('「複製時間軸」按鈕可按、沒有 JS 例外', not pg.errors, pg.errors)
        b.close()

        # 11. 開箱失敗時的退避：不能每秒重送（外部審查指出的缺口；程式碼與測試都已確認）
        def due_page(left_ago_ms):
            b_, pg_ = page(pw, MOCK_API + "window.__me = { total_click_count: 5000, total_click_consume: 1000, left_treasure_chest: Date.now() - %d, right_treasure_chest: Date.now() + 900000 };" % left_ago_ms)
            pg_.evaluate(BUNDLE)
            pg_.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
            return b_, pg_
        me_calls = lambda pg_: pg_.evaluate("Object.entries(window.__calls).filter(([k]) => /user\\/me/.test(k)).reduce((a, [, v]) => a + v, 0)")
        # 11a. 登入失效（10003）：第一次之後至少暫停 48 秒，之後越等越久
        b, pg = due_page(60000)
        pg.evaluate("window.__openCode = 10003")
        pg.clock.run_for(40000)
        n40 = len(pg.evaluate('window.__posts'))
        check('收到 10003 後 40 秒內只送 1 次開箱（不是每秒重送）', n40 == 1, n40)
        pg.clock.run_for(80000)
        n120 = len(pg.evaluate('window.__posts'))
        check('第二次等得更久：120 秒內共 2 次', n120 == 2, n120)
        check('登入失效期間 user/me 同步量也受控（120 秒內 <= 6）', me_calls(pg) <= 6, me_calls(pg))
        b.close()
        # 11b. 太密（10007）、未知錯誤碼、寶箱尚未解鎖（60003）：不重送
        for code in (10007, 12345, 60003):
            b, pg = due_page(60000)
            pg.evaluate("window.__openCode = %d" % code)
            pg.clock.run_for(40000)
            check('收到 %d 後 40 秒內只送 1 次開箱' % code, len(pg.evaluate('window.__posts')) == 1, pg.evaluate('window.__posts'))
            b.close()
        # 11c. 網路錯誤（fetch 失敗）：退避，不是每秒重送
        b, pg = due_page(60000)
        pg.evaluate("window.__openFail = 1")
        pg.clock.run_for(30000)
        nf = len(pg.evaluate('window.__posts'))
        check('網路錯誤時 30 秒內最多重試 2 次', 1 <= nf <= 2, nf)
        b.close()
        # 11d. 冷卻剛結束、還沒到「多等 5 秒」：不要每秒做一次強制同步
        b, pg = due_page(500)
        pg.clock.run_for(4000)
        check('冷卻剛結束的前 4 秒還不送出', len(pg.evaluate('window.__posts')) == 0)
        check('等待的 4 秒內 user/me 不超過 3 次（原本每秒一次）', me_calls(pg) <= 3, me_calls(pg))
        pg.clock.run_for(4000)
        check('過了 5 秒後送出開箱', len(pg.evaluate('window.__posts')) == 1, pg.evaluate('window.__posts'))
        b.close()
        # 11f. 本機時鐘比伺服器快 12 秒（回應的 Date 標頭落後）：計時器提早觸發，要等的時間超過 6 秒也不能每秒強制同步
        b, pg = page(pw, MOCK_API + "window.__dateOff = -12000; window.__me = { total_click_count: 5000, total_click_consume: 1000, left_treasure_chest: Date.now() - 500, right_treasure_chest: Date.now() + 900000 };")
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(10000)
        check('時鐘差 12 秒、等待超過 6 秒時，10 秒內 user/me 不超過 4 次（原本每秒一次）', me_calls(pg) <= 4, me_calls(pg))
        check('時鐘差下，尚未到時間前不送出開箱', len(pg.evaluate('window.__posts')) == 0, pg.evaluate('window.__posts'))
        pg.clock.run_for(12000)
        check('時鐘差下，到時間後仍會送出開箱', len(pg.evaluate('window.__posts')) == 1, pg.evaluate('window.__posts'))
        b.close()
        # 11e. 冷卻還很久（例如剛開機、還沒同步）時，不能因此設全域暫停（會延後另一側寶箱與自動合成）
        b, pg = page(pw, MOCK_API)
        pg.evaluate(BUNDLE)
        pg.evaluate("fetch('https://x/y',{headers:{Authorization:'Bearer '+'a'.repeat(64)}})")
        pg.clock.run_for(3500)
        gap_ahead = pg.evaluate("window.__wt.state.gap - Date.now()")
        check('冷卻還很久時沒有設全域暫停（S.gap 不在未來）', gap_ahead <= 0, gap_ahead)
        b.close()

        # 8. 靜態檢查（沙盒跑不了 PowerShell，至少確認檔案衛生、括號與引號配對）
        bat = (ROOT / 'WuwaTappoAuto.bat').read_bytes()
        check('WuwaTappoAuto.bat 純 ASCII（cmd 會把中文讀成亂碼）', all(c < 128 for c in bat))
        for f in sorted((ROOT / 'tools').glob('*.bat')):
            check(f.name + ' 純 ASCII', all(c < 128 for c in f.read_bytes()))
        btxt = bat.decode('ascii')
        labels = set(_re.findall(r'^:(\w+)', btxt, _re.M))
        gotos = set(_re.findall(r'goto (\w+)', btxt))
        check('.bat 的 goto 目標都存在', gotos <= labels, sorted(gotos - labels))
        check('.bat 以 -Action 呼叫 inject.ps1', 'inject.ps1' in btxt and '-Action' in btxt)
        inj = (ROOT / 'inject.ps1').read_bytes()
        check('inject.ps1 有 BOM（含中文介面）', inj[:3] == b'\xef\xbb\xbf')
        itxt = inj.decode('utf-8-sig').replace('\r\n', '\n')
        check('inject.ps1 的 param 是第一個陳述式', _re.search(r"^\s*(#.*\n)*param\(\[switch\]\$Watch, \[ValidateSet\('menu'", itxt) is not None)
        m0 = itxt.index('# ---- 選單、安裝')
        m1 = itxt.index("if ($Watch) {\n  $log")
        w1 = itxt.index('\n$js = Build-Bundle\n')
        for nm, blk in (('選單區塊', itxt[m0:m1]), ('-Watch 區塊', itxt[m1:w1])):
            check('inject.ps1 的' + nm + '括號配對', blk.count('{') == blk.count('}') and blk.count('(') == blk.count(')') and blk.count('[') == blk.count(']'))
            odd = [i + 1 for i, l in enumerate(blk.split('\n')) if not l.lstrip().startswith('#') and _re.sub(r'"[^"]*"', '', l).count("'") % 2 == 1]
            check('inject.ps1 的' + nm + '每行單引號成對', not odd, odd[:5])
        check('選單文字是繁體中文', '安裝（建議）' in itxt and '解除安裝' in itxt)
        # 三種語言的字典要完整、佔位符一致，程式裡用到的 key 都要存在
        js = (ROOT / 'src' / '05-i18n.js').read_text(encoding='utf-8')
        def js_block(name, nxt):
            s = js.index("'" + name + "': {"); e = js.index(nxt, s + 5) if nxt else js.index('\n  };', s)
            return dict(_re.findall(r'^\s+"([^"]+)":\s*"((?:[^"\\]|\\.)*)"', js[s:e], _re.M))
        d_tw, d_cn, d_en = js_block('zh-TW', "'zh-CN': {"), js_block('zh-CN', "'en': {"), js_block('en', None)
        check('面板字典：三種語言的 key 完全相同', set(d_tw) == set(d_cn) == set(d_en) and len(d_tw) > 100, (len(d_tw), len(d_cn), len(d_en)))
        ph = lambda s: sorted(set(_re.findall(r'\{\d+\}', s)))
        check('面板字典：每個 key 的 {0} {1} 佔位符在三種語言一致', all(ph(d_tw[k]) == ph(d_cn[k]) == ph(d_en[k]) for k in d_tw), [k for k in d_tw if not (ph(d_tw[k]) == ph(d_cn[k]) == ph(d_en[k]))])
        used = set()
        for f in (ROOT / 'src').glob('*.js'):
            if f.name != '05-i18n.js':
                used |= set(_re.findall(r"\btr\('([A-Za-z0-9_.]+)'", f.read_text(encoding='utf-8')))
        check('程式裡 tr() 用到的 key 都在字典裡', used <= set(d_en), sorted(used - set(d_en)))
        check('英文字典沒有中文', not any(_re.search(r'[\u3400-\u9fff]', v) for k, v in d_en.items() if k != 'lang.t'), [k for k, v in d_en.items() if _re.search(r'[\u3400-\u9fff]', v) and k != 'lang.t'])
        check('簡體字典沒有明顯的繁體字', not any(c in ''.join(d_cn.values()) for c in '體開點數錄從應變設選項寶'), [c for c in '體開點數錄從應變設選項寶' if c in ''.join(d_cn.values())])
        # inject.ps1 選單字典
        blk = itxt[m0:m1]
        def ps_keys(lang, nxt):
            s = blk.index("'" + lang + "' = @{"); e = blk.index(nxt, s + 5) if nxt else blk.index('\n}\n', s)
            return dict(_re.findall(r"^\s+'([^']+)' = '((?:[^']|'')*)'", blk[s:e], _re.M))
        p_tw, p_cn, p_en = ps_keys('zh-TW', "'zh-CN' = @{"), ps_keys('zh-CN', "'en' = @{"), ps_keys('en', None)
        check('選單字典：三種語言的 key 完全相同', set(p_tw) == set(p_cn) == set(p_en) and len(p_tw) > 90, (len(p_tw), len(p_cn), len(p_en)))
        pused = set(_re.findall(r"\bT '([A-Za-z0-9_.]+)'", itxt)) | set(_re.findall(r"\(T \$m\[\$s\]\)", itxt) and [])
        pused |= set(_re.findall(r"= '(src\.[a-z.]+)'", itxt))
        check('選單用到的 key 都在字典裡', pused <= set(p_en), sorted(pused - set(p_en)))
        check('選單英文字典沒有中文（語言名稱 menu.7 除外）', not any(_re.search(r'[\u3400-\u9fff]', v) for k, v in p_en.items() if k != 'menu.7'))
        check('選單簡體字典沒有明顯的繁體字（語言名稱 menu.7 除外）', not any(c in ''.join(v for k, v in p_cn.items() if k != 'menu.7') for c in '體開點數錄從應變設選項寶'))
        # GitHub Actions、.gitattributes、版本一致
        ci_t = (ROOT / '.github' / 'workflows' / 'ci.yml').read_text(encoding='utf-8')
        rel_t = (ROOT / '.github' / 'workflows' / 'release.yml').read_text(encoding='utf-8')
        check('ci.yml：Ubuntu 跑煙霧測試（先安裝 Playwright 與 Chromium）', 'runs-on: ubuntu-latest' in ci_t and 'pip install playwright' in ci_t and 'playwright install' in ci_t and 'python tests/smoke.py' in ci_t)
        check('ci.yml：用 Windows PowerShell 5.1 解析 .ps1 並檢查 BOM／ASCII', 'runs-on: windows-latest' in ci_t and 'shell: powershell' in ci_t and 'ParseFile' in ci_t and '0xEF' in ci_t and '*.bat' in ci_t)
        check("release.yml：只在 v* tag 觸發、檢查 tag 與版本一致、附 SHA256SUMS、自動產生說明", "tags: ['v*']" in rel_t and 'SHA256SUMS.txt' in rel_t and 'generate_release_notes: true' in rel_t and 'src/00-config.js' in rel_t)
        try:
            import yaml as _y
            for _f in ('ci.yml', 'release.yml'):
                _y.safe_load((ROOT / '.github' / 'workflows' / _f).read_text(encoding='utf-8'))
            check('workflow 檔案是合法 YAML', True)
        except ImportError:
            pass
        ga = (ROOT / '.gitattributes').read_text(encoding='utf-8')
        check('.gitattributes：.bat 與 .ps1 一律 CRLF、發佈 zip 排除 .github', '*.bat text eol=crlf' in ga and '*.ps1 text eol=crlf' in ga and '.github/ export-ignore' in ga)
        ver = _re.search(r"var V = '([^']+)'", (ROOT / 'src' / '00-config.js').read_text(encoding='utf-8')).group(1)
        vers = {}
        for _f in ('README.md', 'README.zh-CN.md', 'README.en.md'):
            vers[_f] = ('version-' + ver) in (ROOT / _f).read_text(encoding='utf-8')
        for _f in ('CHANGELOG.md', 'CHANGELOG.zh-CN.md', 'CHANGELOG.en.md'):
            vers[_f] = ('## ' + ver + '\n') in (ROOT / _f).read_text(encoding='utf-8').replace('\r\n', '\n')
        check('版本號（%s）與三份 README 徽章、三份 CHANGELOG 一致' % ver, all(vers.values()), vers)
        # 說明文件：每份都有三種語言、簡體要和繁體原稿同步、連結與錨點都要存在
        import make_zh_cn as _mz
        docs_all = ['README', 'CHANGELOG', 'docs/API', 'docs/DEVELOPMENT', 'docs/INTERNALS', 'docs/RELATED']
        miss = [d + sfx for d in docs_all for sfx in ('.md', '.zh-CN.md', '.en.md') if not (ROOT / (d + sfx)).exists()]
        check('每份文件都有繁體、简体、English 三個版本', not miss, miss)
        norm = lambda s: s.replace('\r\n', '\n')
        stale = [d for d in docs_all if norm((ROOT / (d + '.zh-CN.md')).read_text(encoding='utf-8')) != norm(_mz.convert(ROOT / (d + '.md')))]
        check('简体文件和繁體原稿同步（改了繁體要執行 tests/make_zh_cn.py）', not stale, stale)
        trad = set(_mz.CMAP) - set('余')
        resid = {}
        for d in docs_all:
            body = '\n'.join(l for l in (ROOT / (d + '.zh-CN.md')).read_text(encoding='utf-8').split('\n') if '繁體中文' not in l)
            r = sorted({c for c in body if c in trad})
            if r: resid[d] = ''.join(r)
        check('简体文件沒有殘留的繁體字', not resid, resid)
        longcjk = {}
        for d in docs_all:
            body = '\n'.join(l for l in (ROOT / (d + '.en.md')).read_text(encoding='utf-8').split('\n') if '繁體中文' not in l and '《鳴潮》' not in l)
            hits = _re.findall(r'[\u3400-\u9fff]{6,}', body)
            if hits: longcjk[d] = hits[:3]
        check('English 文件裡沒有整句中文（人名、介面詞等短詞除外）', not longcjk, longcjk)
        for d in docs_all:
            for sfx, others in (('.md', ('.zh-CN.md', '.en.md')), ('.zh-CN.md', ('.md', '.en.md')), ('.en.md', ('.md', '.zh-CN.md'))):
                head = '\n'.join((ROOT / (d + sfx)).read_text(encoding='utf-8').split('\n')[:40])
                stem = pathlib.Path(d).name
                ok = all((stem + o) in head for o in others)
                if not ok:
                    check('%s%s 開頭有另外兩種語言的連結' % (d, sfx), False, head[:200])
        check('文件開頭的語言連結都齊全', True)
        def slug(h):
            return _re.sub(r'[^\w\- ]', '', h.strip().lower()).replace(' ', '-')
        def anchors(path):
            out, fence = set(), False
            for l in path.read_text(encoding='utf-8').split('\n'):
                if l.startswith('```'): fence = not fence; continue
                m = None if fence else _re.match(r'^#{1,6}\s+(.*)$', l)
                if m: out.add(slug(m.group(1)))
            return out
        badl, nanc = [], 0
        for d in docs_all:
            for sfx in ('.md', '.zh-CN.md', '.en.md'):
                f = ROOT / (d + sfx)
                for m in _re.finditer(r'\]\(([^)\s]+)\)|href="([^"]+)"', f.read_text(encoding='utf-8')):
                    url = m.group(1) or m.group(2)
                    if url.startswith(('http', 'mailto:')): continue
                    pth, _, anc = url.partition('#')
                    tgt = (f.parent / pth).resolve() if pth else f
                    if pth and not tgt.exists(): badl.append((f.name, url, '檔案不存在')); continue
                    if anc and tgt.suffix == '.md':
                        nanc += 1
                        if anc not in anchors(tgt): badl.append((f.name, url, '錨點不存在'))
        check('文件裡的相對連結與錨點都存在（共檢查 %d 個錨點）' % nanc, not badl and nanc > 20, badl[:5])
        check('文件裡沒有留下佔位符 @@N@@', not any('@@N@@' in (ROOT / (d + s)).read_text(encoding='utf-8') for d in docs_all for s in ('.md', '.zh-CN.md', '.en.md')))
        check('LICENSE 是 MIT 且版權所有人是 AixLnyt', 'MIT License' in (ROOT / 'LICENSE').read_text(encoding='utf-8') and 'AixLnyt' in (ROOT / 'LICENSE').read_text(encoding='utf-8'))
        for f in sorted((ROOT / 'tools').glob('*.ps1')):
            check(f.name + ' 有 BOM', f.read_bytes()[:3] == b'\xef\xbb\xbf')

    ok = sum(RESULTS)
    print('\n%d / %d 通過' % (ok, len(RESULTS)))
    sys.exit(0 if ok == len(RESULTS) else 1)


if __name__ == '__main__':
    main()
