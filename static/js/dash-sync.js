/* 个人工作台 · 云端同步：书签 / 倒计时 / 默认搜索引擎 / 背景与布局偏好
   + 上档：图标风格与 Dock / 壁纸库 / 笔记 / 待办（V=3）
   只在这个页面有 .dashboard-page 时才干活；没登录就完全退回本机存储，不弹任何东西。
   依赖：/js/auth-config.js（Supabase 地址与 publishable key）、/js/auth.js（登录状态）。
   表结构：supabase/dash_settings.sql —— 一人一行 JSON，RLS 只许本人读写。

   冲突规则：本机有未同步改动（dashDirty=1）就先推上去，否则以云端为准。
   书签这种"两边同时改"的场景没有做三方合并，谁后改谁生效。 */
(function () {
  'use strict';

  var CFG = window.BFQ_AUTH || {};
  var BASE = (CFG.supabaseUrl || '').replace(/\/+$/, '');
  var KEY = CFG.supabaseAnonKey || '';
  var STORE = 'bfq-auth-session';
  var TABLE = 'dash_settings';
  var V = 3;

  var page = document.querySelector('.dashboard-page');
  if (!page || !BASE || !KEY) return;

  var applying = false;
  var timer = null;
  var syncedFor = null;
  var hintEl = null;

  function q(id) { return document.getElementById(id); }
  function hint(text) { if (hintEl) hintEl.textContent = text; }

  /* ---------- 会话 ---------- */
  function session() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE) || 'null');
      return (s && s.access_token) ? s : null;
    } catch (e) { return null; }
  }

  function saveSession(s) {
    try { if (s) localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {}
  }

  function uid() {
    var s = session();
    return (s && s.user && s.user.id) || null;
  }

  function fresh() {
    var s = session();
    if (!s) return Promise.resolve(null);
    var exp = (s.expires_at || 0) * 1000;
    if (exp && Date.now() < exp - 60000) return Promise.resolve(s.access_token);
    if (!s.refresh_token) return Promise.reject(new Error('登录过期了'));
    return fetch(BASE + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok || !d.access_token) throw new Error('登录过期了');
        return d;
      });
    }).then(function (d) {
      s.access_token = d.access_token;
      s.refresh_token = d.refresh_token || s.refresh_token;
      s.expires_at = d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600);
      if (d.user) s.user = d.user;
      saveSession(s);
      return s.access_token;
    });
  }

  /* 走了 GitHub 回跳时，刚拿到的会话里还没有 user，补一次 */
  function ensureUser() {
    if (uid()) return Promise.resolve(uid());
    return fresh().then(function (tok) {
      if (!tok) return null;
      return fetch(BASE + '/auth/v1/user', {
        headers: { apikey: KEY, Authorization: 'Bearer ' + tok }
      }).then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (u) {
        if (!u || !u.id) return null;
        var s = session();
        if (s) { s.user = u; saveSession(s); }
        return u.id;
      });
    });
  }

  /* ---------- 表读写 ---------- */
  function db(method, query, body, prefer) {
    return fresh().then(function (tok) {
      var headers = { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
      if (prefer) headers.Prefer = prefer;
      return fetch(BASE + '/rest/v1/' + TABLE + (query || ''), {
        method: method,
        headers: headers,
        body: body ? JSON.stringify(body) : undefined
      }).then(function (r) {
        return r.text().then(function (t) {
          if (!r.ok) {
            var e = new Error(String(t || r.status).slice(0, 200));
            e.status = r.status;
            throw e;
          }
          return t ? JSON.parse(t) : null;
        });
      });
    });
  }

  /* ---------- 本机读写 ---------- */
  function readLocal() {
    var o = { v: V, bm: null, cd: null, se: '' };
    try { o.bm = JSON.parse(localStorage.getItem('dashBmGroups') || 'null'); } catch (e) {}
    try { o.cd = JSON.parse(localStorage.getItem('dashCds') || 'null'); } catch (e) {}
    o.se = localStorage.getItem('dashSe') || '';
    try { o.pref = JSON.parse(localStorage.getItem('dashPrefs') || 'null'); } catch (e) {}
    /* 上档新增：图标风格与 Dock / 壁纸库 / 笔记 / 待办。
       本机上传的壁纸图（dashWallImg，可能几百 KB）不同步，只同步选中的是哪张。 */
    try { o.hub = JSON.parse(localStorage.getItem('dashHub') || 'null'); } catch (e) {}
    try { o.wall = JSON.parse(localStorage.getItem('dashWall') || 'null'); } catch (e) {}
    try {
      var nt = localStorage.getItem('dashNotes');
      if (nt !== null) o.notes = nt;
    } catch (e) {}
    try { o.todos = JSON.parse(localStorage.getItem('dashTodos') || 'null'); } catch (e) {}
    return o;
  }

  function repaint() {
    if (typeof window.dashRenderBmTabs === 'function') window.dashRenderBmTabs();
    if (typeof window.dashRenderBms === 'function') window.dashRenderBms();
    if (typeof window.dashRenderCds === 'function') window.dashRenderCds();
  }

  function writeLocal(d) {
    applying = true;
    try {
      if (d.bm) localStorage.setItem('dashBmGroups', JSON.stringify(d.bm));
      if (d.cd) localStorage.setItem('dashCds', JSON.stringify(d.cd));
      if (d.se) {
        localStorage.setItem('dashSe', d.se);
        var sel = q('dashEngine');
        if (sel) sel.value = d.se;
      }
      if (d.pref) {
        localStorage.setItem('dashPrefs', JSON.stringify(d.pref));
        try { document.dispatchEvent(new CustomEvent('dashprefschanged')); } catch (e) {}
      }
      if (d.hub) localStorage.setItem('dashHub', JSON.stringify(d.hub));
      if (d.wall) localStorage.setItem('dashWall', JSON.stringify(d.wall));
      if (typeof d.notes === 'string') localStorage.setItem('dashNotes', d.notes);
      if (d.todos) localStorage.setItem('dashTodos', JSON.stringify(d.todos));
    } catch (e) {}
    repaint();
    try { document.dispatchEvent(new CustomEvent('dashcloudloaded')); } catch (e) {}
    setTimeout(function () { applying = false; }, 0);
  }

  /* ---------- 错误说人话 ---------- */
  function hintOf(e) {
    var msg = String((e && e.message) || '');
    if (e && e.status === 404) return '云端表还没建，去 Supabase 跑一次 SQL';
    if (/42P01|does not exist/i.test(msg)) return '云端表还没建，去 Supabase 跑一次 SQL';
    if (e && e.status === 401) return '登录过期了，刷新一下页面';
    if (e && (e.status === 403 || /row-level security|permission denied/i.test(msg))) return '云端权限没配好（RLS 策略）';
    return '同步失败，改动先存在本机';
  }

  /* ---------- 推 / 拉 ---------- */
  function push() {
    if (applying || !uid()) return Promise.resolve(false);
    var payload = readLocal();
    payload.t = Date.now();
    hint('同步中…');
    return db('POST', '?on_conflict=user_id', { user_id: uid(), data: payload }, 'resolution=merge-duplicates,return=minimal')
      .then(function () {
        try { localStorage.removeItem('dashDirty'); } catch (e) {}
        hint('已同步到账号');
        return true;
      })
      .catch(function (e) { hint(hintOf(e)); return false; });
  }

  function pull() {
    hint('读取云端设置…');
    return db('GET', '?select=data,updated_at')
      .then(function (rows) {
        var d = rows && rows[0] && rows[0].data;
        if (d && d.v) {
          writeLocal(d);
          try { localStorage.removeItem('dashDirty'); } catch (e) {}
          hint('已从账号载入');
          return true;
        }
        return push(); /* 云端还是空的：把本机这份推上去 */
      })
      .catch(function (e) { hint(hintOf(e)); return false; });
  }

  /* ---------- 本地一改就排一次同步 ---------- */
  var SYNC_KEYS = {
    dashBmGroups: 1, dashCds: 1, dashSe: 1, dashPrefs: 1,
    dashHub: 1, dashWall: 1, dashNotes: 1, dashTodos: 1
  };

  function queue(wait) {
    if (!session()) return;
    clearTimeout(timer);
    hint('等待同步…');
    timer = setTimeout(push, wait || 1200);
  }

  function watchWrites() {
    try {
      var proto = Object.getPrototypeOf(localStorage);
      var orig = proto.setItem;
      if (orig.__bfqPatched) return;
      var patched = function (k, v) {
        orig.call(this, k, v);
        if (applying) return;
        if (SYNC_KEYS[k]) {
          try { orig.call(this, 'dashDirty', '1'); } catch (e) {}
          /* 笔记是边打边存，给它长一点的静默期，免得每 1.7 秒推一次 */
          queue(k === 'dashNotes' ? 4000 : 1200);
        }
      };
      patched.__bfqPatched = true;
      proto.setItem = patched;
    } catch (e) { /* 隐私模式下改不了，就算了，只存本机 */ }
  }

  /* ---------- 启动 ---------- */
  function ensureHintNode() {
    hintEl = q('syncHint');
    if (hintEl) return;
    var card = document.querySelector('.dash-card[data-id="account"]');
    if (!card) return;
    hintEl = document.createElement('div');
    hintEl.className = 'th-hint';
    hintEl.id = 'syncHint';
    hintEl.textContent = '—';
    card.appendChild(hintEl);
  }

  /* 页面一打开，脚本会先把"默认书签"写进本机；这种写入不算用户改动，
     否则第一次登录会把云端数据覆盖成默认的几个书签。 */
  var SEED_URLS = {
    'https://github.com': 1,
    'https://juejin.cn': 1,
    'https://sspai.com': 1,
    'https://developer.mozilla.org': 1,
    '/tools/dimensional-chain-calculator.html': 1,
    '/tools/bookmarks.html': 1,
    'https://4kvgyn6n4s4um.doubaoapps.com/app/app_17fsr1zh4yc': 1
  };

  function looksLikeSeed(groups) {
    if (!Array.isArray(groups)) return true;
    var n = 0;
    for (var i = 0; i < groups.length; i++) {
      var bms = (groups[i] && groups[i].bookmarks) || [];
      for (var j = 0; j < bms.length; j++) {
        n++;
        if (!SEED_URLS[bms[j] && bms[j].url]) return false;
      }
    }
    return n <= 7;
  }

  function init() {
    ensureHintNode();
    var gateP = document.querySelector('.dash-gate-card p');
    if (gateP) gateP.textContent = '登录后，外观、书签、倒计时、搜索引擎都会跟着账号走，换设备也在。';

    if (!session()) { hint('没登录，设置只存这台设备'); return; }
    ensureUser().then(function (id) {
      if (!id) { hint('没登录，设置只存这台设备'); return; }
      if (syncedFor === id) return;
      syncedFor = id;
      var dirty = false;
      try { dirty = localStorage.getItem('dashDirty') === '1'; } catch (e) {}
      var groups = null;
      try { groups = JSON.parse(localStorage.getItem('dashBmGroups') || 'null'); } catch (e) {}
      if (dirty && looksLikeSeed(groups)) dirty = false;
      if (dirty) push(); else pull();
    }).catch(function () { hint('登录过期了，刷新一下页面'); });
  }

  ensureHintNode();
  watchWrites();
  init();

  document.addEventListener('bfqauthchange', function () {
    if (!session()) syncedFor = null;
    init();
  });
  window.addEventListener('storage', function (e) {
    if (e.key === STORE) { syncedFor = null; init(); }
  });
})();
