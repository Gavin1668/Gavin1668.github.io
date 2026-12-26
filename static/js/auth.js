/* 登录 / 注册：直连 Supabase Auth 的 REST 接口，不引 SDK、不引 CDN。
   配置在 auth-config.js。没配 URL 和 key 时，所有按钮只弹说明，不做假登录。 */
(function () {
  'use strict';

  var CFG = window.BFQ_AUTH || {};
  var BASE = (CFG.supabaseUrl || '').replace(/\/+$/, '');
  var KEY = CFG.supabaseAnonKey || '';
  var READY = !!(BASE && KEY);
  var STORE = 'bfq-auth-session';
  var session = null;
  var busy = false;

  /* ---------- 会话存取 ---------- */
  function loadSession() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.access_token) return null;
      return s;
    } catch (e) { return null; }
  }

  function saveSession(s) {
    session = s;
    try {
      if (s) localStorage.setItem(STORE, JSON.stringify(s));
      else localStorage.removeItem(STORE);
    } catch (e) { /* 隐私模式下写不进去，忽略 */ }
  }

  function expiresAt(s) {
    return (s.expires_at || 0) * 1000 || (Date.now() + (s.expires_in || 3600) * 1000);
  }

  function withFreshToken() {
    if (!session) return Promise.reject(new Error('还没登录'));
    if (Date.now() < expiresAt(session) - 60000) return Promise.resolve(session.access_token);
    if (!session.refresh_token) return Promise.reject(new Error('登录状态过期了，重新登录一下'));
    return api('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: session.refresh_token }
    }).then(function (d) {
      saveSession(normalize(d));
      return session.access_token;
    });
  }

  function normalize(d) {
    var s = {
      access_token: d.access_token,
      refresh_token: d.refresh_token,
      expires_in: d.expires_in,
      expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600),
      user: d.user || null
    };
    return s;
  }

  /* ---------- REST ---------- */
  function api(path, opt) {
    opt = opt || {};
    var headers = { apikey: KEY, 'Content-Type': 'application/json' };
    if (opt.token) headers.Authorization = 'Bearer ' + opt.token;
    return fetch(BASE + path, {
      method: opt.method || 'GET',
      headers: headers,
      body: opt.body ? JSON.stringify(opt.body) : undefined
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
        if (!res.ok) {
          var msg = (data && (data.error_description || data.msg || data.message || data.error)) || ('请求失败 ' + res.status);
          var err = new Error(msg);
          err.status = res.status;
          err.code = data && (data.error_code || data.code);
          throw err;
        }
        return data;
      });
    });
  }

  /* ---------- 错误说人话 ---------- */
  function humanize(err) {
    var m = String((err && err.message) || err || '');
    var low = m.toLowerCase();
    if (low.indexOf('invalid login credentials') > -1) return '邮箱或密码不对';
    if (low.indexOf('email not confirmed') > -1) return '邮箱还没验证，先去收件箱点确认链接';
    if (low.indexOf('user already registered') > -1) return '这个邮箱注册过了，直接登录';
    if (low.indexOf('password should be') > -1) return '密码太短，至少 6 位';
    if (low.indexOf('unable to validate email') > -1 || low.indexOf('invalid email') > -1) return '邮箱格式不对';
    if (low.indexOf('rate limit') > -1 || low.indexOf('too many') > -1 || (err && err.status === 429)) return '试得太频繁了，等一两分钟再来';
    if (low.indexOf('signups not allowed') > -1) return '站点关掉了注册开关，去 Supabase 后台打开';
    if (low.indexOf('failed to fetch') > -1 || low.indexOf('networkerror') > -1) return '连不上身份服务，检查网络或配置里的项目地址';
    return m || '出了点问题';
  }

  /* ---------- OAuth 回跳：把 # 后面的 token 收进 storage ---------- */
  function absorbHash() {
    var h = location.hash || '';
    if (h.indexOf('access_token=') === -1) return false;
    var p = {};
    h.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
    });
    if (p.error) {
      history.replaceState(null, '', location.pathname + location.search);
      return false;
    }
    saveSession({
      access_token: p.access_token,
      refresh_token: p.refresh_token,
      expires_in: parseInt(p.expires_in, 10) || 3600,
      expires_at: p.expires_at ? parseInt(p.expires_at, 10) : Math.floor(Date.now() / 1000) + 3600,
      user: null
    });
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  }

  /* ---------- 界面 ---------- */
  var ENTRY_ID = 'bfqAuthEntry';
  var MODAL_ID = 'bfqAuthModal';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }

  /* ---------- 主题同步：存在 Supabase Auth 的 user_metadata 里，不用建表 ---------- */
  var THEME_KEY = 'blogtheme';

  function isLoggedIn() { return !!(session && session.access_token); }

  function readTheme() {
    return (document.body && document.body.classList.contains('dark')) ? 'dark' : 'light';
  }

  function applyTheme(t) {
    if (t !== 'dark' && t !== 'light') return;
    if (document.body) document.body.classList.toggle('dark', t === 'dark');
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
  }

  function themeFromUser(u) {
    var m = u && u.user_metadata;
    return (m && (m.theme === 'dark' || m.theme === 'light')) ? m.theme : null;
  }

  function pushTheme(t) {
    if (!isLoggedIn()) return;
    var meta = (session.user && session.user.user_metadata) || {};
    if (meta.theme === t) return;
    var merged = {}, k;
    for (k in meta) if (Object.prototype.hasOwnProperty.call(meta, k)) merged[k] = meta[k];
    merged.theme = t;
    withFreshToken().then(function (tok) {
      return api('/auth/v1/user', { method: 'PUT', token: tok, body: { data: merged } });
    }).then(function (u) {
      if (!u || !session) return;
      session.user = u;
      saveSession(session);
      dispatch();
    }).catch(function () { /* 存不上不打断浏览 */ });
  }

  var lastTheme = null;
  function watchTheme() {
    if (!document.body || !window.MutationObserver) return;
    lastTheme = readTheme();
    new MutationObserver(function () {
      var t = readTheme();
      if (t === lastTheme) return;
      lastTheme = t;
      pushTheme(t);
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  function dispatch() {
    try { document.dispatchEvent(new CustomEvent('bfqauthchange')); } catch (e) {}
  }

  function label() {
    if (session && (session.user || session.access_token)) {
      var u = session.user || {};
      var who = (u.user_metadata && (u.user_metadata.user_name || u.user_metadata.full_name)) || u.email || '已登录';
      return { text: String(who).charAt(0).toUpperCase(), authed: true, who: who };
    }
    return { text: '登录', authed: false, who: '' };
  }

  function mountEntry() {
    var host = document.querySelector('.blog-actions');
    if (!host) return;
    var old = document.getElementById(ENTRY_ID);
    if (old) old.remove();
    var st = label();
    var b = document.createElement('button');
    b.id = ENTRY_ID;
    b.type = 'button';
    b.className = 'bfq-auth-entry' + (st.authed ? ' is-in' : '');
    b.setAttribute('aria-label', st.authed ? '账号：' + st.who : '登录或注册');
    b.title = st.authed ? st.who + '（点击管理）' : '登录 / 注册';
    b.textContent = st.text;
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (document.body.classList.contains('bfqAuthBusy')) return;
      if (st.authed) openMenu(b);
      else openModal('login');
    });
    host.insertBefore(b, host.firstChild);
  }

  function modalHTML() {
    var notice = READY ? '' :
      '<div class="bfq-auth-warn">' +
      '<b>身份服务还没接上</b>' +
      '<p>这套界面已经写好，缺的是两个配置值。做完下面两步，邮箱和 GitHub 就能真登录：</p>' +
      '<ol>' +
      '<li>去 supabase.com 建一个免费项目</li>' +
      '<li>Project Settings → API 里复制 Project URL 和 anon public key，填进 <code>static/js/auth-config.js</code></li>' +
      '</ol>' +
      '<p class="dim">手机号要接短信通道，不是填个 key 能解决的，放在下面单独说明。</p>' +
      '</div>';

    return '' +
      '<div class="bfq-auth-mask" data-close="1"></div>' +
      '<div class="bfq-auth-box" role="dialog" aria-modal="true" aria-labelledby="bfqAuthTitle">' +
      '<button class="bfq-auth-x" type="button" data-close="1" aria-label="关闭">×</button>' +
      '<div class="bfq-auth-tabs" role="tablist">' +
      '<button class="bfq-tab on" type="button" role="tab" data-tab="login" aria-selected="true">登录</button>' +
      '<button class="bfq-tab" type="button" role="tab" data-tab="register" aria-selected="false">注册</button>' +
      '</div>' +
      notice +
      '<div class="bfq-pane" data-pane="login">' +
      '<h3 id="bfqAuthTitle">欢迎回来</h3>' +
      '<label class="bfq-field"><span>邮箱</span><input type="email" name="email" autocomplete="username" placeholder="you@example.com"></label>' +
      '<label class="bfq-field"><span>密码</span><input type="password" name="password" autocomplete="current-password" placeholder="至少 6 位"></label>' +
      '<div class="bfq-err" role="alert"></div>' +
      '<button class="bfq-submit" type="button" data-act="login">登录</button>' +
      '<div class="bfq-links"><a href="#" data-act="forgot">忘记密码</a><a href="#" data-act="to-register">没有账号，注册一个</a></div>' +
      '</div>' +
      '<div class="bfq-pane" data-pane="register" hidden>' +
      '<h3>注册一个账号</h3>' +
      '<label class="bfq-field"><span>邮箱</span><input type="email" name="email" autocomplete="email" placeholder="you@example.com"></label>' +
      '<label class="bfq-field"><span>密码</span><input type="password" name="password" autocomplete="new-password" placeholder="至少 6 位"></label>' +
      '<label class="bfq-field"><span>再输一次</span><input type="password" name="password2" autocomplete="new-password" placeholder="重复密码"></label>' +
      '<div class="bfq-err" role="alert"></div>' +
      '<button class="bfq-submit" type="button" data-act="register">注册</button>' +
      '<p class="bfq-hint">注册后 Supabase 会发一封确认邮件，点里面的链接才算生效。</p>' +
      '</div>' +
      '<div class="bfq-or"><span>或</span></div>' +
      '<div class="bfq-oauth">' +
      '<button class="bfq-gh" type="button" data-act="github">' +
      '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>' +
      '用 GitHub 登录</button>' +
      '<button class="bfq-way" type="button" data-act="phone">手机号<span>需短信通道</span></button>' +
      '</div>' +
      '<div class="bfq-err bfq-err--wide is-note" role="status"></div>' +
      '</div>';
  }

  function ensureModal() {
    if (document.getElementById(MODAL_ID)) return document.getElementById(MODAL_ID);
    var m = document.createElement('div');
    m.id = MODAL_ID;
    m.className = 'bfq-auth-modal';
    m.hidden = true;
    m.innerHTML = modalHTML();
    document.body.appendChild(m);
    bindModal(m);
    return m;
  }

  function openModal(tab) {
    var m = ensureModal();
    m.hidden = false;
    document.documentElement.classList.add('bfq-auth-lock');
    switchTab(m, tab || 'login');
    var f = m.querySelector('.bfq-pane:not([hidden]) input');
    if (f) setTimeout(function () { f.focus(); }, 30);
  }

  function closeModal() {
    var m = document.getElementById(MODAL_ID);
    if (!m) return;
    m.hidden = true;
    document.documentElement.classList.remove('bfq-auth-lock');
    var e = document.getElementById(ENTRY_ID);
    if (e) e.focus();
  }

  function switchTab(m, tab) {
    m.querySelectorAll('.bfq-tab').forEach(function (t) {
      var on = t.dataset.tab === tab;
      t.classList.toggle('on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    m.querySelectorAll('.bfq-pane').forEach(function (p) {
      p.hidden = p.dataset.pane !== tab;
    });
    setErr(m, '');
    m.querySelectorAll('.bfq-err').forEach(function (b) { b.classList.remove('on'); b.textContent = ''; });
  }

  function setErr(root, msg, wide) {
    var box = wide ? root.querySelector('.bfq-err--wide')
      : (root.querySelector('.bfq-pane:not([hidden]) .bfq-err') || root.querySelector('.bfq-err--wide'));
    if (!box) return;
    box.textContent = msg || '';
    box.classList.toggle('on', !!msg);
    if (msg && typeof box.scrollIntoView === 'function') {
      try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
    }
  }

  function setBusy(root, on, txt) {
    busy = on;
    var btns = root.querySelectorAll('.bfq-submit');
    btns.forEach(function (b) {
      b.disabled = on;
      if (on) { b.dataset.old = b.textContent; b.textContent = txt || '处理中…'; }
      else if (b.dataset.old) { b.textContent = b.dataset.old; }
    });
  }

  function val(root, name) {
    var el = root.querySelector('.bfq-pane:not([hidden]) input[name="' + name + '"]');
    return el ? el.value.trim() : '';
  }

  /* ---------- 登录后的下拉菜单：我的工作台 / 退出 ---------- */
  var MENU_ID = 'bfqAuthMenu';

  function closeMenu() {
    var mm = document.getElementById(MENU_ID);
    if (mm && mm.parentNode) mm.parentNode.removeChild(mm);
    document.removeEventListener('click', onDocClick, true);
    document.removeEventListener('keydown', onMenuKey, true);
  }

  function onDocClick(e) {
    var mm = document.getElementById(MENU_ID);
    if (!mm) return;
    if (mm.contains(e.target)) return;
    var en = document.getElementById(ENTRY_ID);
    if (en && (en === e.target || en.contains(e.target))) return;
    closeMenu();
  }

  function onMenuKey(e) { if (e.key === 'Escape') closeMenu(); }

  function openMenu(btn) {
    if (document.getElementById(MENU_ID)) { closeMenu(); return; }
    var u = session.user || {};
    var meta = u.user_metadata || {};
    var name = meta.user_name || meta.full_name || u.email || '已登录';
    var mail = u.email || '';
    var host = btn.parentNode;
    if (host && window.getComputedStyle && window.getComputedStyle(host).position === 'static') {
      host.style.position = 'relative';
    }
    var mm = document.createElement('div');
    mm.id = MENU_ID;
    mm.className = 'bfq-menu';
    mm.setAttribute('role', 'menu');
    mm.innerHTML =
      '<div class="bfq-menu-head"><b>' + esc(name) + '</b>' + (mail ? '<span>' + esc(mail) + '</span>' : '') + '</div>' +
      '<a class="bfq-menu-item" role="menuitem" href="/dashboard/">我的工作台</a>' +
      '<button class="bfq-menu-item is-danger" role="menuitem" type="button" data-act="logout">退出登录</button>';
    host.appendChild(mm);
    mm.querySelector('[data-act="logout"]').addEventListener('click', doLogout);
    setTimeout(function () {
      document.addEventListener('click', onDocClick, true);
      document.addEventListener('keydown', onMenuKey, true);
    }, 0);
  }

  function doLogout() {
    withFreshToken().then(function (t) {
      return api('/auth/v1/logout', { method: 'POST', token: t });
    }).catch(function () { /* token 已经废了也照样退出 */ }).then(function () {
      saveSession(null);
      closeModal();
      closeMenu();
      mountEntry();
      dispatch();
    });
  }

  /* ---------- 各动作 ---------- */
  function needConfig(root) {
    if (READY) return false;
    setErr(root, '身份服务还没配，填好 auth-config.js 里的两个值才能登录');
    return true;
  }

  function doLogin(root) {
    if (needConfig(root)) return;
    var email = val(root, 'email');
    var pass = val(root, 'password');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr(root, '邮箱写得不对');
    if (pass.length < 6) return setErr(root, '密码至少 6 位');
    setErr(root, '');
    setBusy(root, true, '登录中…');
    api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: pass } })
      .then(function (d) {
        saveSession(normalize(d));
        return refreshUser();
      })
      .then(function () {
        setBusy(root, false);
        closeModal();
        mountEntry();
        dispatch();
      })
      .catch(function (e) {
        setBusy(root, false);
        setErr(root, humanize(e));
      });
  }

  function doRegister(root) {
    if (needConfig(root)) return;
    var email = val(root, 'email');
    var p1 = val(root, 'password');
    var p2 = val(root, 'password2');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr(root, '邮箱写得不对');
    if (p1.length < 6) return setErr(root, '密码至少 6 位');
    if (p1 !== p2) return setErr(root, '两次密码不一样');
    setErr(root, '');
    setBusy(root, true, '注册中…');
    api('/auth/v1/signup', { method: 'POST', body: { email: email, password: p1 } })
      .then(function (d) {
        setBusy(root, false);
        if (d && d.access_token) {
          saveSession(normalize(d));
          return refreshUser().then(function () { closeModal(); mountEntry(); dispatch(); });
        }
        var box = root.querySelector('.bfq-pane[data-pane="register"]');
        box.querySelector('.bfq-hint').textContent = '注册成功，去 ' + email + ' 收确认邮件，点链接回来就能登录。';
        setErr(root, '');
      })
      .catch(function (e) {
        setBusy(root, false);
        setErr(root, humanize(e));
      });
  }

  function doForgot(root) {
    if (needConfig(root)) return;
    var email = val(root, 'email');
    if (!email) return setErr(root, '先填邮箱，我把重置链接发过去');
    setErr(root, '');
    api('/auth/v1/recover', { method: 'POST', body: { email: email } })
      .then(function () { setErr(root, '重置邮件发出去了，去收件箱点链接'); })
      .catch(function (e) { setErr(root, humanize(e)); });
  }

  function doGithub(root) {
    if (!READY) return setErr(root, '身份服务还没配，GitHub 登录暂时连不上');
    var back = location.origin + location.pathname;
    location.href = BASE + '/auth/v1/authorize?provider=github&redirect_to=' + encodeURIComponent(back);
  }

  var WAYS = {
    phone: '手机号登录要接一条短信通道：Supabase 只认 Twilio / MessageBird / Vonage，国内号大约 4-5 分钱一条，还得用外币卡；换成阿里云短信就要自己写一个云函数去对接，实名和模板报备也跑不掉。想上就在配置里加 sms 通道，我再把这块补上。'
  };

  function bindModal(m) {
    m.addEventListener('click', function (e) {
      var t = e.target;
      if (t.getAttribute('data-close') === '1' || t.closest('[data-close="1"]')) return closeModal();

      var tab = t.closest('.bfq-tab');
      if (tab) return switchTab(m, tab.dataset.tab);

      var act = t.closest('[data-act]');
      if (!act) return;
      var a = act.dataset.act;
      e.preventDefault();

      if (a === 'login') return doLogin(m);
      if (a === 'register') return doRegister(m);
      if (a === 'forgot') return doForgot(m);
      if (a === 'to-register') return switchTab(m, 'register');
      if (a === 'github') return doGithub(m);
      if (WAYS[a]) {
        m.querySelectorAll('.bfq-pane .bfq-err').forEach(function (b) { b.classList.remove('on'); b.textContent = ''; });
        setErr(m, WAYS[a], true);
        return;
      }
    });

    m.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
        var pane = e.target.closest('.bfq-pane');
        if (pane) pane.querySelector('.bfq-submit').click();
      }
    });
  }

  function refreshUser() {
    return withFreshToken().then(function (t) {
      return api('/auth/v1/user', { token: t });
    }).then(function (u) {
      if (session && u) { session.user = u; saveSession(session); }
      if (u) { var th = themeFromUser(u); if (th) applyTheme(th); }
      return u;
    }).catch(function () { return null; });
  }

  /* ---------- 启动 ---------- */
  function start() {
    session = loadSession();
    if (absorbHash()) session = loadSession();
    mountEntry();
    watchTheme();
    if (session) refreshUser().then(function () { mountEntry(); dispatch(); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeModal(); closeMenu(); }
    });
    window.addEventListener('storage', function (e) {
      if (e.key !== STORE) return;
      session = loadSession();
      mountEntry();
      dispatch();
    });
  }

  /* ---------- 给页面（工作台等）用的接口 ---------- */
  window.BFQAuth = {
    isLoggedIn: isLoggedIn,
    getUser: function () { return (session && session.user) ? session.user : null; },
    openLogin: function (tab) { openModal(tab || 'login'); },
    getTheme: readTheme,
    setTheme: function (t) { applyTheme(t); },
    logout: doLogout
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
